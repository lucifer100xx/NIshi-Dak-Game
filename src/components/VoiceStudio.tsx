import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  FileJson,
  Lock,
  Play,
  RefreshCw,
  Square,
  Volume2,
  X,
  AlertTriangle,
  Sparkles,
} from 'lucide-react';
import { VoiceCharacterId, VoiceManifest, VoiceManifestEntry } from '../voice/voiceTypes';
import { CHARACTER_VOICE_REGISTRY } from '../voice/voiceRegistry';

interface BatchStatus {
  running: boolean;
  cancelRequested: boolean;
  totalInBatch: number;
  completedInBatch: number;
  generatedNow: number;
  failedNow: number;
  requestsMade: number;
  currentId: string | null;
  lastError: string | null;
}

interface VoiceStudioProps {
  onClose: () => void;
}

export const VoiceStudio: React.FC<VoiceStudioProps> = ({ onClose }) => {
  // Auth token stays in React state ONLY (never persisted in localStorage)
  const [token, setToken] = useState<string | null>(null);
  const [studioEnabled, setStudioEnabled] = useState<boolean>(true);
  const [passcodeConfigured, setPasscodeConfigured] = useState<boolean | null>(null);
  const [hasGeminiKey, setHasGeminiKey] = useState(false);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const [manifest, setManifest] = useState<VoiceManifest | null>(null);
  const [batch, setBatch] = useState<BatchStatus | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [chapterFilter, setChapterFilter] = useState<string>('all');
  const [speakerFilter, setSpeakerFilter] = useState<string>('all');
  const [previewEntry, setPreviewEntry] = useState<VoiceManifestEntry | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    fetch('/api/dev/voices/auth-status')
      .then((r) => r.json())
      .then((data: { enabled?: boolean; passcodeConfigured: boolean; hasGeminiKey: boolean }) => {
        setStudioEnabled(data.enabled !== false);
        setPasscodeConfigured(data.passcodeConfigured);
        setHasGeminiKey(data.hasGeminiKey);
      })
      .catch(() => {
        setAuthError('Unable to reach local Voice Studio server.');
      });
  }, []);

  const fetchStudioStatus = useCallback(async (authToken: string) => {
    try {
      const res = await fetch('/api/dev/voices/status', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.status === 401) {
        setToken(null);
        setAuthError('Developer session expired. Sign in again.');
        return;
      }
      const data = (await res.json()) as {
        hasGeminiKey: boolean;
        batch: BatchStatus;
        manifest: VoiceManifest;
      };
      setHasGeminiKey(data.hasGeminiKey);
      setBatch(data.batch);
      setManifest(data.manifest);
    } catch {
      setStatusMessage('Failed to fetch Voice Studio status.');
    }
  }, []);

  useEffect(() => {
    if (!token) return;
    void fetchStudioStatus(token);
  }, [token, fetchStudioStatus]);

  useEffect(() => {
    if (!token || !batch?.running) return;
    const timer = window.setInterval(() => {
      void fetchStudioStatus(token);
    }, 1800);
    return () => window.clearInterval(timer);
  }, [token, batch?.running, fetchStudioStatus]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    setAuthError(null);
    try {
      const endpoint = passcodeConfigured ? '/api/dev/voices/auth/login' : '/api/dev/voices/auth/claim';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcodeInput }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        setAuthError(data.error || 'Authentication failed.');
      } else {
        setToken(data.token);
        setPasscodeConfigured(true);
        setPasscodeInput('');
      }
    } catch {
      setAuthError('Network error while authenticating.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleScan = async () => {
    if (!token) return;
    setStatusMessage('Scanning all game scripts & Horror Director for Bengali dialogues...');
    const res = await fetch('/api/dev/voices/scan', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = (await res.json()) as { manifest?: VoiceManifest; error?: string };
    if (res.ok && data.manifest) {
      setManifest(data.manifest);
      setStatusMessage(`Scanned ${data.manifest.stats.totalLines} dialogues (${data.manifest.stats.generatedCount} generated, ${data.manifest.stats.pendingCount} pending).`);
    } else {
      setStatusMessage(data.error || 'Scan failed.');
    }
  };

  const triggerGeneration = async (payload: {
    chapter?: string;
    character?: VoiceCharacterId;
    ids?: string[];
    force?: boolean;
    limit?: number;
  }) => {
    if (!token) return;
    setStatusMessage('Starting server-side Gemini TTS voice generation...');
    const res = await fetch('/api/dev/voices/generate', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ ...payload, authorized: true }),
    });
    const data = (await res.json()) as { started?: boolean; batch?: BatchStatus; error?: string };
    if (res.ok && data.batch) {
      setBatch(data.batch);
      setStatusMessage('Voice generation running on server...');
    } else {
      setStatusMessage(data.error || 'Could not start generation.');
    }
  };

  const handleStop = async () => {
    if (!token) return;
    await fetch('/api/dev/voices/stop', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    setStatusMessage('Cancellation requested—finishing active request cleanly.');
  };

  const handlePreview = (entry: VoiceManifestEntry) => {
    if (entry.status !== 'generated') return;
    if (audioRef.current) {
      audioRef.current.pause();
    }
    const audio = new Audio(`${entry.audioPath}?t=${Date.now()}`);
    audioRef.current = audio;
    setPreviewEntry(entry);
    audio.onended = () => setPreviewEntry(null);
    audio.play().catch(() => setPreviewEntry(null));
  };

  const handleDownloadManifest = () => {
    if (!manifest) return;
    const blob = new Blob([JSON.stringify(manifest, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'voice-manifest.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadZip = async () => {
    if (!token) return;
    setStatusMessage('Packaging generated Bengali MP3 assets + manifest into ZIP...');
    const res = await fetch('/api/dev/voices/export-zip', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      setStatusMessage('Failed to export ZIP package.');
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'nishi-bengali-voices.zip';
    a.click();
    URL.revokeObjectURL(url);
    setStatusMessage('Downloaded nishi-bengali-voices.zip.');
  };

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
    };
  }, []);

  const filteredEntries = (manifest?.entries ?? []).filter((e) => {
    if (chapterFilter !== 'all' && e.chapter !== chapterFilter) return false;
    if (speakerFilter !== 'all' && e.speaker !== speakerFilter) return false;
    return true;
  });

  return (
    <div className="fixed inset-0 z-50 bg-[#05080d]/96 text-slate-100 flex flex-col font-sans">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-[#090e17]">
        <div>
          <p className="text-[11px] uppercase tracking-[0.26em] text-amber-400">
            Developer Tool · Hidden From Public Players
          </p>
          <h1 className="text-xl font-semibold text-slate-100 mt-0.5">
            NISHI Bengali Voice Studio (Gemini 3.8 TTS)
          </h1>
        </div>
        <button
          onClick={onClose}
          className="flex items-center gap-2 px-3 py-1.5 rounded border border-slate-700 hover:bg-slate-800 text-xs text-slate-300"
        >
          <X className="w-4 h-4" /> Close Studio
        </button>
      </div>

      {/* Developer Passcode Gate */}
      {!studioEnabled ? (
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="w-full max-w-md bg-[#0c1320] border border-slate-800 rounded-xl p-6 space-y-3 shadow-2xl">
            <div className="flex items-center gap-3 text-amber-300">
              <Lock className="w-5 h-5" />
              <h2 className="text-lg font-semibold">Voice Studio Disabled</h2>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Developer Voice Studio is disabled in this production deployment. Pre-generated Bengali voice assets continue to play normally in-game. To enable Voice Studio, configure <code className="text-slate-200">VOICE_STUDIO_PASSCODE</code> on the server.
            </p>
            <button
              onClick={onClose}
              className="w-full py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium text-sm transition"
            >
              Return to Game
            </button>
          </div>
        </div>
      ) : !token ? (
        <div className="flex-1 flex items-center justify-center p-6">
          <form
            onSubmit={handleAuthSubmit}
            className="w-full max-w-md bg-[#0c1320] border border-slate-800 rounded-xl p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center gap-3 text-amber-300">
              <Lock className="w-5 h-5" />
              <h2 className="text-lg font-semibold">
                {passcodeConfigured ? 'Developer Passcode Required' : 'Set One-Time Developer Passcode'}
              </h2>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              {passcodeConfigured
                ? 'Enter the server developer passcode to access Gemini TTS batch generation and asset export.'
                : 'No VOICE_STUDIO_PASSCODE is set yet. Create a developer passcode (min 6 characters) to lock this tool.'}
            </p>
            <input
              type="password"
              value={passcodeInput}
              onChange={(e) => setPasscodeInput(e.target.value)}
              placeholder="Enter developer passcode"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#070b12] border border-slate-700 text-sm text-slate-100 focus:outline-none focus:border-amber-500"
              autoFocus
            />
            {authError && <p className="text-xs text-red-400">{authError}</p>}
            <button
              type="submit"
              disabled={authBusy || passcodeInput.trim().length < 4}
              className="w-full py-2.5 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-slate-950 font-semibold text-sm transition"
            >
              {authBusy ? 'Verifying...' : passcodeConfigured ? 'Unlock Voice Studio' : 'Save Passcode & Unlock'}
            </button>
          </form>
        </div>
      ) : (
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Summary Stats & Controls */}
          <div className="px-6 py-4 border-b border-slate-800/80 bg-[#080d15] space-y-3">
            <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
              <div className="bg-[#0d1421] border border-slate-800 rounded-lg p-3">
                <div className="text-[11px] uppercase text-slate-400">Discovered</div>
                <div className="text-xl font-bold text-slate-100">{manifest?.stats.totalLines ?? 0}</div>
              </div>
              <div className="bg-[#0d1421] border border-emerald-900/50 rounded-lg p-3">
                <div className="text-[11px] uppercase text-emerald-400">Generated</div>
                <div className="text-xl font-bold text-emerald-300">{manifest?.stats.generatedCount ?? 0}</div>
              </div>
              <div className="bg-[#0d1421] border border-amber-900/50 rounded-lg p-3">
                <div className="text-[11px] uppercase text-amber-400">Pending</div>
                <div className="text-xl font-bold text-amber-300">{manifest?.stats.pendingCount ?? 0}</div>
              </div>
              <div className="bg-[#0d1421] border border-red-900/40 rounded-lg p-3">
                <div className="text-[11px] uppercase text-red-400">Failed</div>
                <div className="text-xl font-bold text-red-300">{manifest?.stats.failedCount ?? 0}</div>
              </div>
              <div className="bg-[#0d1421] border border-slate-800 rounded-lg p-3">
                <div className="text-[11px] uppercase text-slate-400">Audio Size</div>
                <div className="text-xl font-bold text-slate-200">
                  {((manifest?.stats.totalBytes ?? 0) / (1024 * 1024)).toFixed(2)} MB
                </div>
              </div>
              <div className="bg-[#0d1421] border border-slate-800 rounded-lg p-3">
                <div className="text-[11px] uppercase text-slate-400">Voice Runtime</div>
                <div className="text-xl font-bold text-slate-200">
                  {Math.round(manifest?.stats.totalDurationSec ?? 0)}s
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleScan}
                disabled={batch?.running}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-xs font-medium"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Scan All Dialogues
              </button>
              <button
                onClick={() => triggerGeneration({ force: false })}
                disabled={batch?.running || !hasGeminiKey}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-slate-950 text-xs font-semibold"
              >
                <Sparkles className="w-3.5 h-3.5" /> Generate Missing Voices
              </button>
              {chapterFilter !== 'all' && (
                <button
                  onClick={() => triggerGeneration({ chapter: chapterFilter, force: false })}
                  disabled={batch?.running || !hasGeminiKey}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-amber-900/60 border border-amber-600/40 hover:bg-amber-900 text-amber-200 text-xs"
                >
                  Generate Filtered Chapter
                </button>
              )}
              {batch?.running && (
                <button
                  onClick={handleStop}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-red-700 hover:bg-red-600 text-white text-xs font-semibold"
                >
                  <Square className="w-3.5 h-3.5" /> Stop Batch
                </button>
              )}
              <div className="ml-auto flex items-center gap-2">
                <button
                  onClick={handleDownloadManifest}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded border border-slate-700 hover:bg-slate-800 text-xs"
                >
                  <FileJson className="w-3.5 h-3.5" /> Export Manifest
                </button>
                <button
                  onClick={handleDownloadZip}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded border border-emerald-700/60 bg-emerald-950/40 hover:bg-emerald-900/50 text-emerald-200 text-xs"
                >
                  <Download className="w-3.5 h-3.5" /> Download Voices ZIP
                </button>
              </div>
            </div>

            {/* Active Batch Banner */}
            {(batch?.running || statusMessage || batch?.lastError) && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded bg-[#0e1726] border border-slate-800 text-xs">
                <div className="flex items-center gap-2 text-slate-200">
                  {batch?.running ? (
                    <>
                      <Clock className="w-3.5 h-3.5 text-amber-400" />
                      <span>
                        Generating {batch.completedInBatch}/{batch.totalInBatch} · Current: {batch.currentId ?? '...'}
                      </span>
                    </>
                  ) : (
                    <span>{statusMessage || 'Ready.'}</span>
                  )}
                </div>
                {batch?.lastError && (
                  <span className="text-red-300 truncate max-w-md flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" /> {batch.lastError}
                  </span>
                )}
              </div>
            )}

            {/* Filters */}
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <label className="flex items-center gap-1.5 text-slate-400">
                Chapter:
                <select
                  value={chapterFilter}
                  onChange={(e) => setChapterFilter(e.target.value)}
                  className="bg-[#0d1421] border border-slate-700 rounded px-2 py-1 text-slate-200"
                >
                  <option value="all">All Chapters</option>
                  <option value="prologue">Prologue</option>
                  <option value="chapter1">Chapter 1</option>
                  <option value="chapter2">Chapter 2</option>
                  <option value="chapter3">Chapter 3</option>
                  <option value="chapter4">Chapter 4</option>
                  <option value="chapter5">Chapter 5</option>
                  <option value="chapter6">Chapter 6</option>
                  <option value="global">Global / Ambient</option>
                </select>
              </label>
              <label className="flex items-center gap-1.5 text-slate-400">
                Character:
                <select
                  value={speakerFilter}
                  onChange={(e) => setSpeakerFilter(e.target.value)}
                  className="bg-[#0d1421] border border-slate-700 rounded px-2 py-1 text-slate-200"
                >
                  <option value="all">All Characters</option>
                  {Object.values(CHARACTER_VOICE_REGISTRY).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nameEn} ({c.voiceName})
                    </option>
                  ))}
                </select>
              </label>
              <span className="text-slate-500">Showing {filteredEntries.length} lines</span>
            </div>
          </div>

          {/* Live Preview Subtitle Banner */}
          {previewEntry && (
            <div className="px-6 py-2.5 bg-amber-950/40 border-b border-amber-700/40 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <Volume2 className="w-4 h-4 text-amber-400 shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm text-amber-100 font-medium truncate">{previewEntry.textBn}</div>
                  <div className="text-xs text-slate-300 truncate">{previewEntry.textEn}</div>
                </div>
              </div>
              <span className="text-[11px] text-amber-300 shrink-0">{previewEntry.durationSec}s</span>
            </div>
          )}

          {/* Dialogue Table */}
          <div className="flex-1 overflow-y-auto px-6 py-3">
            <div className="space-y-2">
              {filteredEntries.map((entry) => (
                <div
                  key={entry.id}
                  className="p-3 rounded-lg bg-[#0b111c] border border-slate-800/80 flex flex-col md:flex-row md:items-center gap-3"
                >
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="font-mono text-amber-300">{entry.id}</span>
                      <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-200">
                        {entry.displaySpeakerEn} → {entry.voiceName}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-400">
                        {entry.chapter}
                      </span>
                      <span className="text-slate-400">
                        {entry.emotion} · {entry.horrorPreset} · {entry.model}
                      </span>
                    </div>
                    <p className="text-sm text-slate-100">{entry.textBn}</p>
                    <p className="text-xs text-slate-400">{entry.textEn}</p>
                    {entry.errorMessage && (
                      <p className="text-[11px] text-red-400 truncate">Error: {entry.errorMessage}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {entry.status === 'generated' ? (
                      <>
                        <span className="flex items-center gap-1 text-xs text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {entry.durationSec}s · {Math.round(entry.fileSizeBytes / 1024)}KB
                        </span>
                        <button
                          onClick={() => handlePreview(entry)}
                          className="p-1.5 rounded bg-emerald-900/50 hover:bg-emerald-800 text-emerald-200"
                          title="Preview audio with Bengali subtitle"
                        >
                          <Play className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => triggerGeneration({ ids: [entry.id], force: true })}
                          disabled={batch?.running || !hasGeminiKey}
                          className="px-2 py-1 rounded border border-slate-700 hover:bg-slate-800 text-[11px] text-slate-300 disabled:opacity-50"
                        >
                          Regenerate
                        </button>
                      </>
                    ) : (
                      <button
                        onClick={() => triggerGeneration({ ids: [entry.id], force: true })}
                        disabled={batch?.running || !hasGeminiKey}
                        className="px-2.5 py-1 rounded bg-amber-600/90 hover:bg-amber-500 text-slate-950 text-xs font-semibold disabled:opacity-50"
                      >
                        Generate
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
