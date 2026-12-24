import crypto from 'node:crypto';
import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import 'dotenv/config';
import type { ChapterId } from './src/game/types.ts';
import type { VoiceCharacterId } from './src/voice/voiceTypes.ts';

const PROJECT_ROOT = process.cwd();
const DIST_DIR = path.resolve(PROJECT_ROOT, 'dist');
const PUBLIC_DIR = path.resolve(PROJECT_ROOT, 'public');
const PUBLIC_AUDIO_DIR = path.resolve(PUBLIC_DIR, 'audio');
const DIST_AUDIO_DIR = path.resolve(DIST_DIR, 'audio');
const ADMIN_HASH_FILE = path.resolve(PROJECT_ROOT, '.voice-studio-admin.json');

const IS_PRODUCTION = process.env.NODE_ENV === 'production';
const PARSED_PORT = Number(process.env.PORT);
const PORT = Number.isInteger(PARSED_PORT) && PARSED_PORT > 0 ? PARSED_PORT : 3000;

type VoicePipelineModule = typeof import('./scripts/voicePipeline.ts');
let voicePipelinePromise: Promise<VoicePipelineModule> | null = null;

function loadVoicePipeline(): Promise<VoicePipelineModule> {
  if (!voicePipelinePromise) {
    voicePipelinePromise = import('./scripts/voicePipeline.ts');
  }
  return voicePipelinePromise;
}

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

function getEnvVoiceStudioSecret(): string | null {
  const raw = process.env.VOICE_STUDIO_PASSCODE ?? process.env.VOICE_STUDIO_PASSWORD ?? '';
  const trimmed = raw.trim();
  return trimmed.length >= 4 ? trimmed : null;
}

function isVoiceStudioEnabled(): boolean {
  // In production (e.g. Cloud Run), Voice Studio is disabled by default unless explicitly configured.
  if (IS_PRODUCTION) {
    return getEnvVoiceStudioSecret() !== null;
  }
  return true;
}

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
  if (IS_PRODUCTION) return null;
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
  if (getEnvVoiceStudioSecret() !== null) {
    return true;
  }
  const stored = await getStoredAdminHash();
  return stored !== null;
}

async function verifyPasscode(passcode: string): Promise<boolean> {
  const envPass = getEnvVoiceStudioSecret();
  if (envPass) {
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

function requireVoiceStudioEnabled(_req: Request, res: Response, next: NextFunction): void {
  if (!isVoiceStudioEnabled()) {
    res.status(503).json({
      error: 'Voice Studio is disabled in this deployment.',
    });
    return;
  }
  next();
}

function requireDevAuth(req: Request, res: Response, next: NextFunction): void {
  if (!isVoiceStudioEnabled()) {
    res.status(503).json({ error: 'Voice Studio is disabled in this deployment.' });
    return;
  }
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

const VALID_CHARACTERS = new Set<string>([
  'arif',
  'maya',
  'dadi',
  'boatman',
  'nishi',
  'narrator',
  'villager_male',
  'villager_female',
  'villager_elder',
]);

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '512kb' }));

  // Lightweight unauthenticated health check for Cloud Run / container probes
  app.get('/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  // Serve pre-generated Bengali voice assets & voice-manifest.json
  const audioStaticDirs = IS_PRODUCTION
    ? [DIST_AUDIO_DIR, PUBLIC_AUDIO_DIR]
    : [PUBLIC_AUDIO_DIR, DIST_AUDIO_DIR];

  for (const dir of audioStaticDirs) {
    if (fsSync.existsSync(dir)) {
      app.use(
        '/audio',
        express.static(dir, {
          etag: true,
          maxAge: '1h',
        }),
      );
    }
  }

  // --- Optional Developer-Only Voice Studio Auth & Status ---
  app.get('/api/dev/voices/auth-status', async (_req, res) => {
    const enabled = isVoiceStudioEnabled();
    if (!enabled) {
      res.json({
        enabled: false,
        passcodeConfigured: false,
        hasGeminiKey: false,
      });
      return;
    }
    const configured = await isPasscodeConfigured();
    res.json({
      enabled: true,
      passcodeConfigured: configured,
      hasGeminiKey: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0),
    });
  });

  app.post('/api/dev/voices/auth/claim', requireVoiceStudioEnabled, async (req, res) => {
    if (IS_PRODUCTION) {
      res.status(403).json({
        error: 'One-time passcode claim is disabled in production. Set VOICE_STUDIO_PASSCODE in server environment variables.',
      });
      return;
    }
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

  app.post('/api/dev/voices/auth/login', requireVoiceStudioEnabled, async (req, res) => {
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

  // --- Protected Developer Voice Studio Endpoints (lazy-loaded on demand) ---
  app.get('/api/dev/voices/status', requireDevAuth, async (_req, res) => {
    try {
      const { loadManifest, scanAndSyncManifest } = await loadVoicePipeline();
      let manifest = await loadManifest();
      if (!manifest) {
        manifest = await scanAndSyncManifest();
      }
      res.json({
        hasGeminiKey: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0),
        batch: batchState,
        manifest,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load Voice Studio status.';
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/dev/voices/scan', requireDevAuth, async (_req, res) => {
    try {
      const { scanAndSyncManifest } = await loadVoicePipeline();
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

    const chapter =
      typeof body.chapter === 'string' && VALID_CHAPTERS.has(body.chapter)
        ? (body.chapter as ChapterId | 'global')
        : undefined;
    const character =
      typeof body.character === 'string' && VALID_CHARACTERS.has(body.character)
        ? (body.character as VoiceCharacterId)
        : undefined;
    const force = body.force === true;
    const limit =
      typeof body.limit === 'number' && Number.isFinite(body.limit)
        ? Math.max(1, Math.min(80, Math.floor(body.limit)))
        : undefined;

    try {
      const { scanAndSyncManifest, runVoiceGenerationBatch } = await loadVoicePipeline();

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
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to initialize voice generation pipeline.';
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/dev/voices/stop', requireDevAuth, (_req, res) => {
    if (batchState.running) {
      batchState.cancelRequested = true;
    }
    res.json({ ok: true, cancelRequested: batchState.cancelRequested });
  });

  app.get('/api/dev/voices/export-zip', requireDevAuth, async (_req, res) => {
    try {
      const [{ loadManifest, scanAndSyncManifest, MANIFEST_PATH, resolveSafeVoiceFilePath }, { default: JSZip }] =
        await Promise.all([loadVoicePipeline(), import('jszip')]);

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
  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(
      express.static(DIST_DIR, {
        etag: true,
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          } else {
            res.setHeader('Cache-Control', 'public, max-age=3600');
          }
        },
      }),
    );

    const indexHtmlPath = path.join(DIST_DIR, 'index.html');
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API route not found.' });
        return;
      }
      if (
        req.path.startsWith('/audio/') ||
        req.path.startsWith('/assets/') ||
        req.path.startsWith('/src/assets/')
      ) {
        res.status(404).send('Asset not found');
        return;
      }
      if (!fsSync.existsSync(indexHtmlPath)) {
        res.status(500).send('Production build not found. Run npm run build first.');
        return;
      }
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(indexHtmlPath);
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `[NISHI Server] Listening on http://0.0.0.0:${PORT} (env=${process.env.NODE_ENV || 'development'}, voiceStudio=${isVoiceStudioEnabled() ? 'enabled' : 'disabled'})`,
    );
  });

  const shutdown = (signal: string) => {
    console.log(`[NISHI Server] Received ${signal}, shutting down gracefully...`);
    server.close(() => process.exit(0));
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

startServer().catch((err) => {
  console.error('[NISHI Server Fatal]', err);
  process.exit(1);
});
