import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import express, { NextFunction, Request, Response } from 'express';
import JSZip from 'jszip';
import 'dotenv/config';
import type { ChapterId } from './src/game/types.ts';
import type { VoiceCharacterId } from './src/voice/voiceTypes.ts';
import {
  loadManifest,
  MANIFEST_PATH,
  PROJECT_ROOT,
  PUBLIC_AUDIO_DIR,
  resolveSafeVoiceFilePath,
  runVoiceGenerationBatch,
  scanAndSyncManifest,
} from './scripts/voicePipeline.ts';

const PORT = 3000;
const ADMIN_HASH_FILE = path.resolve(PROJECT_ROOT, '.voice-studio-admin.json');

interface ActiveBatchState {
  running: boolean;
  cancelRequested: boolean;
  startedAt: string | null;
  finishedAt: string | null;
  totalInBatch: number;
  completedInBatch: number;
  generatedNow: number;
  failedNow: number;
  requestsMade: number;
  currentId: string | null;
  lastError: string | null;
}

const batchState: ActiveBatchState = {
  running: false,
  cancelRequested: false,
  startedAt: null,
  finishedAt: null,
  totalInBatch: 0,
  completedInBatch: 0,
  generatedNow: 0,
  failedNow: 0,
  requestsMade: 0,
  currentId: null,
  lastError: null,
};

// In-memory developer session tokens (never persisted in browser localStorage)
const sessions = new Map<string, number>();
const SESSION_TTL_MS = 4 * 60 * 60 * 1000;

// Basic per-IP login throttle
const authAttempts = new Map<string, { count: number; resetAt: number }>();

function hashPasscode(passcode: string, saltHex: string): string {
  return crypto.scryptSync(passcode, saltHex, 64).toString('hex');
}

function safeHexEqual(aHex: string, bHex: string): boolean {
  const a = Buffer.from(aHex, 'hex');
  const b = Buffer.from(bHex, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

async function getStoredAdminHash(): Promise<{ salt: string; hash: string } | null> {
  try {
    const raw = await fs.readFile(ADMIN_HASH_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as { salt?: string; hash?: string };
    if (parsed.salt && parsed.hash) return { salt: parsed.salt, hash: parsed.hash };
    return null;
  } catch {
    return null;
  }
}

async function isPasscodeConfigured(): Promise<boolean> {
  if (process.env.VOICE_STUDIO_PASSCODE && process.env.VOICE_STUDIO_PASSCODE.trim().length >= 4) {
    return true;
  }
  const stored = await getStoredAdminHash();
  return stored !== null;
}

async function verifyPasscode(passcode: string): Promise<boolean> {
  const envPass = process.env.VOICE_STUDIO_PASSCODE?.trim();
  if (envPass && envPass.length >= 4) {
    const a = crypto.createHash('sha256').update(passcode).digest();
    const b = crypto.createHash('sha256').update(envPass).digest();
    return crypto.timingSafeEqual(a, b);
  }
  const stored = await getStoredAdminHash();
  if (!stored) return false;
  const computed = hashPasscode(passcode, stored.salt);
  return safeHexEqual(computed, stored.hash);
}

function issueSessionToken(): string {
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, Date.now() + SESSION_TTL_MS);
  return token;
}

function checkRateLimit(req: Request): boolean {
  const ip = req.ip || 'local';
  const now = Date.now();
  const entry = authAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    authAttempts.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  entry.count++;
  return entry.count <= 15;
}

function requireDevAuth(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Developer authentication required.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const expiresAt = sessions.get(token);
  if (!expiresAt || Date.now() > expiresAt) {
    sessions.delete(token);
    res.status(401).json({ error: 'Session expired. Please re-authenticate.' });
    return;
  }
  next();
}

const VALID_CHAPTERS = new Set<string>([
  'prologue',
  'chapter1',
  'chapter2',
  'chapter3',
  'chapter4',
  'chapter5',
  'chapter6',
  'global',
]);

const VALID_CHARACTERS = new Set<string>(['arif', 'maya', 'dadi', 'boatman', 'nishi', 'narrator']);

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '512kb' }));

  // Serve generated Bengali voice assets & voice-manifest.json directly with clean headers
  app.use(
    '/audio',
    express.static(PUBLIC_AUDIO_DIR, {
      etag: true,
      maxAge: '1h',
    }),
  );

  // --- Developer-Only Voice Studio Auth & Status ---
  app.get('/api/dev/voices/auth-status', async (_req, res) => {
    const configured = await isPasscodeConfigured();
    res.json({
      passcodeConfigured: configured,
      hasGeminiKey: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0),
    });
  });

  app.post('/api/dev/voices/auth/claim', async (req, res) => {
    if (!checkRateLimit(req)) {
      res.status(429).json({ error: 'Too many authentication attempts. Try again shortly.' });
      return;
    }
    if (await isPasscodeConfigured()) {
      res.status(403).json({ error: 'Developer passcode is already configured.' });
      return;
    }
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (passcode.length < 6 || passcode.length > 64) {
      res.status(400).json({ error: 'Passcode must be between 6 and 64 characters.' });
      return;
    }
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = hashPasscode(passcode, salt);
    await fs.writeFile(ADMIN_HASH_FILE, JSON.stringify({ salt, hash, createdAt: new Date().toISOString() }, null, 2), {
      mode: 0o600,
    });
    const token = issueSessionToken();
    res.json({ token });
  });

  app.post('/api/dev/voices/auth/login', async (req, res) => {
    if (!checkRateLimit(req)) {
      res.status(429).json({ error: 'Too many authentication attempts. Try again shortly.' });
      return;
    }
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (!passcode || !(await verifyPasscode(passcode))) {
      res.status(401).json({ error: 'Invalid developer passcode.' });
      return;
    }
    const token = issueSessionToken();
    res.json({ token });
  });

  // --- Protected Developer Voice Studio Endpoints ---
  app.get('/api/dev/voices/status', requireDevAuth, async (_req, res) => {
    let manifest = await loadManifest();
    if (!manifest) {
      manifest = await scanAndSyncManifest();
    }
    res.json({
      hasGeminiKey: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0),
      batch: batchState,
      manifest,
    });
  });

  app.post('/api/dev/voices/scan', requireDevAuth, async (_req, res) => {
    try {
      const manifest = await scanAndSyncManifest();
      res.json({ ok: true, manifest });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Dialogue scan failed.';
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/dev/voices/generate', requireDevAuth, async (req, res) => {
    if (batchState.running) {
      res.status(409).json({ error: 'A voice generation batch is already running.' });
      return;
    }
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({ error: 'GEMINI_API_KEY is not configured in the server environment.' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    if (body.authorized !== true) {
      res.status(400).json({ error: 'Explicit developer authorization is required before calling Gemini TTS.' });
      return;
    }

    const chapter = typeof body.chapter === 'string' && VALID_CHAPTERS.has(body.chapter) ? (body.chapter as ChapterId | 'global') : undefined;
    const character = typeof body.character === 'string' && VALID_CHARACTERS.has(body.character) ? (body.character as VoiceCharacterId) : undefined;
    const force = body.force === true;
    const limit = typeof body.limit === 'number' && Number.isFinite(body.limit) ? Math.max(1, Math.min(80, Math.floor(body.limit))) : undefined;

    // Validate requested IDs strictly against discovered manifest allowlist
    const manifest = await scanAndSyncManifest();
    const validIds = new Set(manifest.entries.map((e) => e.id));
    let ids: string[] | undefined;
    if (Array.isArray(body.ids) && body.ids.length > 0) {
      ids = body.ids.filter((id): id is string => typeof id === 'string' && validIds.has(id));
      if (ids.length === 0) {
        res.status(400).json({ error: 'No valid manifest dialogue IDs were provided.' });
        return;
      }
    }

    batchState.running = true;
    batchState.cancelRequested = false;
    batchState.startedAt = new Date().toISOString();
    batchState.finishedAt = null;
    batchState.totalInBatch = 0;
    batchState.completedInBatch = 0;
    batchState.generatedNow = 0;
    batchState.failedNow = 0;
    batchState.requestsMade = 0;
    batchState.currentId = null;
    batchState.lastError = null;

    // Run generation asynchronously so status polling reflects live progress
    void runVoiceGenerationBatch({
      chapter,
      character,
      ids,
      force,
      limit,
      concurrency: 2,
      shouldCancel: () => batchState.cancelRequested,
      onProgress: (p) => {
        batchState.totalInBatch = p.totalInBatch;
        batchState.completedInBatch = p.completedInBatch;
        batchState.currentId = p.currentId;
        if (p.status === 'generated') batchState.generatedNow++;
        if (p.status === 'failed') {
          batchState.failedNow++;
          batchState.lastError = p.error ?? 'Generation failed';
        }
      },
    })
      .then((result) => {
        batchState.requestsMade = result.requestsMade;
        batchState.totalInBatch = result.totalTargeted;
      })
      .catch((err) => {
        batchState.lastError = err instanceof Error ? err.message : String(err);
      })
      .finally(() => {
        batchState.running = false;
        batchState.finishedAt = new Date().toISOString();
      });

    res.json({ started: true, batch: batchState });
  });

  app.post('/api/dev/voices/stop', requireDevAuth, (_req, res) => {
    if (batchState.running) {
      batchState.cancelRequested = true;
    }
    res.json({ ok: true, cancelRequested: batchState.cancelRequested });
  });

  app.get('/api/dev/voices/export-zip', requireDevAuth, async (_req, res) => {
    try {
      const manifest = (await loadManifest()) ?? (await scanAndSyncManifest());
      const zip = new JSZip();
      const manifestRaw = await fs.readFile(MANIFEST_PATH, 'utf-8');
      zip.file('voice-manifest.json', manifestRaw);

      for (const entry of manifest.entries) {
        if (entry.status !== 'generated') continue;
        try {
          const safePath = resolveSafeVoiceFilePath(entry);
          const buf = await fs.readFile(safePath);
          const relInsideZip = entry.audioPath.replace(/^\/audio\//, '');
          zip.file(relInsideZip, buf);
        } catch {
          // Skip unreadable asset
        }
      }

      const zipBuf = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="nishi-bengali-voices.zip"');
      res.send(zipBuf);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'ZIP export failed.';
      res.status(500).json({ error: msg });
    }
  });

  // --- Vite Dev Middleware / Production Static Serving ---
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(PROJECT_ROOT, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[NISHI Server] Listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[NISHI Server Fatal]', err);
  process.exit(1);
});
