import {measureVoiceLevels,nishiVoiceGain} from './VoiceLevel.ts';
import { withVoiceDeadline } from './VoiceDeadline.ts';
import type { AudioManager } from '../game/AudioManager';
import type { ChapterId, VoiceDiagnosticsSnapshot, VoiceFallbackMode } from '../game/types';
import type { HorrorEffectPreset, VoiceManifest, VoiceManifestEntry } from './voiceTypes';
import { VoiceRequestGate, type VoiceRequestTicket } from './VoiceRequestGate.ts';

export interface PlayVoiceOptions {
  id?: string;
  textBn?: string;
  speakerKey?: string;
  pan?: number;
  worldPos?: { x: number; y: number; z: number };
  horrorPreset?: HorrorEffectPreset;
  isWhisper?: boolean;
  isInnerThought?: boolean;
  priority?: 'cinematic' | 'story' | 'ambient';
  onStart?: (entry: VoiceManifestEntry, durationSec: number, usingFallbackSpeech?: boolean) => void;
  onEnded?: () => void;
  onError?: (reason: string) => void;
}

export interface MainVoicePlaybackState {
  active: boolean;
  paused: boolean;
  entryId: string | null;
  speaker: string | null;
  isInnerThought: boolean;
  usingFallbackSpeech: boolean;
  elapsedSec: number;
  durationSec: number;
  progress: number;
}

interface ActiveVoicePlayback {
  source: AudioBufferSourceNode;
  lfoOscillators: OscillatorNode[];
  entry: VoiceManifestEntry;
  priority: 'cinematic' | 'story' | 'ambient';
  isInnerThought: boolean;
  cleanupNodes: AudioNode[];
  endedCalled: boolean;
  startedAtCtxTime: number;
  pausedAtCtxTime: number | null;
  accumulatedPauseSec: number;
  durationSec: number;
  onEnded?: () => void;
}

interface ActiveFallbackSpeech {
  utterance: SpeechSynthesisUtterance;
  entryId: string;
  speaker: string;
  isInnerThought: boolean;
  startedAtMs: number;
  pausedAtMs: number | null;
  accumulatedPauseMs: number;
  estimatedDurationSec: number;
  endedCalled: boolean;
  onEnded?: () => void;
}

function normalizeBn(text: string): string {
  return text
    .replace(/[“”"'`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Offline-ready 3D Spatial Bengali Voice Playback Engine.
 * - Loads /audio/voice-manifest.json at startup (never calls Gemini API during gameplay).
 * - Preloads current chapter voices and caches decoded AudioBuffers for zero-lag playback.
 * - Applies 8 real-time Web Audio FX presets (dry human, intimate centered inner monologue,
 *   distant mist, behind door, bamboo whisper, pond reflection, supernatural imitation, final encounter).
 * - Positions external voices in 3D space via Web Audio PannerNode; keeps inner thoughts centered with zero attenuation.
 * - Provides honest, strictly Bengali Web Speech API fallback (bn-BD / bn-IN / bn*) ONLY when an MP3 is missing
 *   and fallbackMode === 'auto', and exposes truthful runtime diagnostics.
 */
export class VoiceAudioEngine {
  private audioManager: AudioManager;
  private manifest: VoiceManifest | null = null;
  private byId = new Map<string, VoiceManifestEntry>();
  private byTextBn = new Map<string, VoiceManifestEntry>();
  private bufferCache = new Map<string, AudioBuffer>();
  private loadingPromises = new Map<string, Promise<AudioBuffer | null>>();

  private readonly requestGate = new VoiceRequestGate();
  private activeMain: ActiveVoicePlayback | null = null;
  private activeAmbient: ActiveVoicePlayback | null = null;
  private activeFallback: ActiveFallbackSpeech | null = null;
  private reverbImpulse: AudioBuffer | null = null;
  private voiceAnalyser: AnalyserNode | null = null;
  private analyserData: Uint8Array<ArrayBuffer> | null = null;
  private manifestLoaded = false;
  private manifestPromise: Promise<void> | null = null;
  private manifestRetryAt = 0;
  private listenerPos = { x: 0, y: 1.4, z: 0 };
  private isPaused = false;

  private fallbackMode: VoiceFallbackMode = 'auto';
  private reducedHorrorIntensity = false;
  private reducedLoudSounds = false;
  private activeChapter: ChapterId | 'global' = 'prologue';
  private readonly maxCachedBuffers = 24;
  private preloadGeneration = 0;
  private disposed = false;
  private detectedBengaliVoice: SpeechSynthesisVoice | null = null;
  private lastPlayedId: string | null = null;
  private lastPlaybackMode: 'mp3' | 'speech_fallback' | 'subtitle_only' | 'none' = 'none';
  private lastFallbackReason: string | null = null;

  constructor(audioManager: AudioManager) {
    this.audioManager = audioManager;
    this.refreshBrowserSpeechVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.addEventListener?.('voiceschanged', () => {
          this.refreshBrowserSpeechVoices();
        });
      } catch {
        // Ignore browsers without addEventListener on speechSynthesis
      }
    }
  }

  public setFallbackMode(mode: VoiceFallbackMode): void {
    this.fallbackMode = mode;
    if (mode === 'subtitles_only') {
      this.stopMain();
    } else if (mode !== 'auto' && this.activeFallback) {
      this.requestGate.cancel();
      this.stopFallbackSpeech(true);
      this.audioManager.setDucking(false);
    }
  }

  public setAccessibilityOptions(reducedHorrorIntensity: boolean, reducedLoudSounds: boolean): void {
    this.reducedHorrorIntensity = reducedHorrorIntensity;
    this.reducedLoudSounds = reducedLoudSounds;
  }

  public getFallbackMode(): VoiceFallbackMode {
    return this.fallbackMode;
  }

  public refreshBrowserSpeechVoices(): SpeechSynthesisVoice | null {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      this.detectedBengaliVoice = null;
      return null;
    }
    try {
      const voices = window.speechSynthesis.getVoices();
      // Strictly match real Bengali voices only (bn-BD preferred, then bn-IN, then bn*)
      const bnBD = voices.find((v) => v.lang.toLowerCase() === 'bn-bd');
      const bnIN = voices.find((v) => v.lang.toLowerCase() === 'bn-in');
      const bnAny = voices.find((v) => v.lang.toLowerCase().startsWith('bn'));
      this.detectedBengaliVoice = bnBD ?? bnIN ?? bnAny ?? null;
    } catch {
      this.detectedBengaliVoice = null;
    }
    return this.detectedBengaliVoice;
  }

  public getDiagnostics(): VoiceDiagnosticsSnapshot {
    const entries = this.manifest?.entries ?? [];
    const generatedMp3Count = entries.filter((e) => e.status === 'generated').length;
    const totalLines = entries.length;
    const browserSpeechSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;
    if (browserSpeechSupported && !this.detectedBengaliVoice) {
      this.refreshBrowserSpeechVoices();
    }
    return {
      manifestLoaded: this.manifestLoaded,
      totalLines,
      generatedMp3Count,
      pendingCount: Math.max(0, totalLines - generatedMp3Count),
      fallbackMode: this.fallbackMode,
      browserSpeechSupported,
      bengaliSpeechVoiceAvailable: this.detectedBengaliVoice !== null,
      bengaliSpeechVoiceName: this.detectedBengaliVoice
        ? `${this.detectedBengaliVoice.name} (${this.detectedBengaliVoice.lang})`
        : null,
      lastPlayedId: this.lastPlayedId,
      lastPlaybackMode: this.lastPlaybackMode,
      lastFallbackReason: this.lastFallbackReason,
    };
  }

  public async loadManifest(): Promise<void> {
    if (this.manifestLoaded || this.disposed) return;
    if (this.manifestPromise) return this.manifestPromise;
    // Temporary offline failures must not permanently disable all recorded voice.
    if (Date.now() < this.manifestRetryAt) return;

    const job = (async () => {
      const data = await withVoiceDeadline<VoiceManifest | null>(async (signal) => {
        const res = await fetch('/audio/voice-manifest.json', { cache: 'no-cache', signal });
        if (!res.ok) return null;
        const payload = (await res.json()) as VoiceManifest;
        if (!Array.isArray(payload?.entries) || payload.entries.some((e) =>
          !e || typeof e.id !== 'string' || typeof e.textBn !== 'string' || !e.spatial)) return null;
        return payload;
      }, 4500);
      if (this.disposed) return;
      if (!data) {
        this.manifestRetryAt = Date.now() + 5000;
        return;
      }
      this.manifest = data;
      this.byId.clear();
      this.byTextBn.clear();
      for (const entry of data.entries) {
        this.byId.set(entry.id, entry);
        const norm = normalizeBn(entry.textBn);
        if (!this.byTextBn.has(norm)) this.byTextBn.set(norm, entry);
      }
      this.manifestLoaded = true;
    })();
    this.manifestPromise = job;
    try {
      await job;
    } finally {
      if (this.manifestPromise === job) this.manifestPromise = null;
    }
  }

  public findEntry(id?: string, textBn?: string): VoiceManifestEntry | null {
    const byId = id ? this.byId.get(id) : undefined;
    if (!textBn) return byId ?? null;
    const norm = normalizeBn(textBn);
    // A changed script must never play a different old recording just because its ID matches.
    if (byId && normalizeBn(byId.textBn) === norm) return byId;
    const exact = this.byTextBn.get(norm);
    if (exact) return exact;
    // Retain exact stable IDs for callers with no text, but prefer a clear fallback
    // (browser speech/subtitles) over a wrong near-match when a line was edited.
    return null;
  }

  public preloadChapter(chapter: ChapterId): void {
    this.activeChapter = chapter;
    const generation = ++this.preloadGeneration;
    // Keep the most relevant decoded voices, not every recording from past chapters.
    for (const cachedId of this.bufferCache.keys()) {
      const entry = this.byId.get(cachedId);
      if (entry && entry.chapter !== chapter && entry.chapter !== 'global' &&
          this.activeMain?.entry.id !== cachedId && this.activeAmbient?.entry.id !== cachedId) {
        this.bufferCache.delete(cachedId);
      }
    }
    void this.loadManifest().then(async () => {
      if (!this.manifest || this.disposed || generation !== this.preloadGeneration) return;
      // Two background decodes at a time, and only a small look-ahead.
      // DialogueController preloads the next active line independently.
      const targets = this.manifest.entries
        .filter((e) => e.status === 'generated' && e.chapter === chapter)
        .slice(0, 6);
      for (let i = 0; i < targets.length; i += 2) {
        if (this.disposed || generation !== this.preloadGeneration) return;
        await Promise.all(targets.slice(i, i + 2).map((entry) => this.loadBuffer(entry)));
      }
    });
  }

  /** Preload+decode one line ahead of time so subtitle and voice start together. */
  public preloadLine(id?: string, textBn?: string): void {
    void this.loadManifest().then(() => {
      const entry = this.findEntry(id, textBn);
      if (entry && entry.status === 'generated') void this.loadBuffer(entry);
    });
  }

  public updateListener(x: number, y: number, z: number): void {
    this.listenerPos.x = x;
    this.listenerPos.y = y;
    this.listenerPos.z = z;
    const ctx = this.audioManager.getContext();
    if (!ctx) return;
    const listener = ctx.listener;
    try {
      if (listener.positionX) {
        listener.positionX.setTargetAtTime(x, ctx.currentTime, 0.04);
        listener.positionY.setTargetAtTime(y, ctx.currentTime, 0.04);
        listener.positionZ.setTargetAtTime(z, ctx.currentTime, 0.04);
        listener.forwardX.setTargetAtTime(0, ctx.currentTime, 0.04);
        listener.forwardY.setTargetAtTime(0, ctx.currentTime, 0.04);
        listener.forwardZ.setTargetAtTime(-1, ctx.currentTime, 0.04);
        listener.upX.setTargetAtTime(0, ctx.currentTime, 0.04);
        listener.upY.setTargetAtTime(1, ctx.currentTime, 0.04);
        listener.upZ.setTargetAtTime(0, ctx.currentTime, 0.04);
      } else if (typeof listener.setPosition === 'function') {
        listener.setPosition(x, y, z);
      }
    } catch {
      // Safe fallback on older Web Audio implementations
    }
  }

  private async loadBuffer(entry: VoiceManifestEntry): Promise<AudioBuffer | null> {
    if (this.disposed || entry.status !== 'generated') return null;
    const cached = this.bufferCache.get(entry.id);
    if (cached) {
      this.bufferCache.delete(entry.id);
      this.bufferCache.set(entry.id, cached);
      return cached;
    }
    if (this.loadingPromises.has(entry.id)) {
      return this.loadingPromises.get(entry.id)!;
    }

    const ctx = this.audioManager.getContext();
    if (!ctx) return null;

    const promise = (async () => {
      try {
        // A bad mobile network or stuck decode cannot hold a story line forever.
        const decoded = await withVoiceDeadline<AudioBuffer | null>(async (signal) => {
          const res = await fetch(entry.audioPath, { signal });
          if (!res.ok) return null;
          const arrBuf = await res.arrayBuffer();
          if (arrBuf.byteLength < 256 || signal.aborted) return null;
          return await ctx.decodeAudioData(arrBuf);
        }, 7500);
        if (!decoded || this.disposed) return null;
        while (this.bufferCache.size >= this.maxCachedBuffers) {
          const evict = [...this.bufferCache.keys()].find((key) =>
            this.activeMain?.entry.id !== key && this.activeAmbient?.entry.id !== key);
          if (evict === undefined) break;
          this.bufferCache.delete(evict);
        }
        this.bufferCache.set(entry.id, decoded);
        return decoded;
      } catch {
        return null;
      } finally {
        this.loadingPromises.delete(entry.id);
      }
    })();

    this.loadingPromises.set(entry.id, promise);
    return promise;
  }

  private getReverbImpulse(ctx: AudioContext): AudioBuffer {
    if (this.reverbImpulse && this.reverbImpulse.sampleRate === ctx.sampleRate) {
      return this.reverbImpulse;
    }
    const len = Math.floor(ctx.sampleRate * 2.0);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const ch = buf.getChannelData(c);
      for (let i = 0; i < len; i++) {
        const decay = Math.pow(1 - i / len, 2.7);
        ch[i] = (Math.random() * 2 - 1) * decay * 0.6;
      }
    }
    this.reverbImpulse = buf;
    return buf;
  }

  public getMainPlaybackState(): MainVoicePlaybackState {
    if (this.activeFallback) {
      const fb = this.activeFallback;
      const nowMs = fb.pausedAtMs ?? performance.now();
      const elapsedSec = Math.max(
        0,
        Math.min(fb.estimatedDurationSec, (nowMs - fb.startedAtMs - fb.accumulatedPauseMs) / 1000),
      );
      const durationSec = Math.max(0.5, fb.estimatedDurationSec);
      return {
        active: true,
        paused: this.isPaused || fb.pausedAtMs !== null,
        entryId: fb.entryId,
        speaker: fb.speaker,
        isInnerThought: fb.isInnerThought,
        usingFallbackSpeech: true,
        elapsedSec,
        durationSec,
        progress: Math.min(0.99, elapsedSec / durationSec),
      };
    }

    const ctx = this.audioManager.getContext();
    if (!this.activeMain || !ctx) {
      return {
        active: false,
        paused: this.isPaused,
        entryId: null,
        speaker: null,
        isInnerThought: false,
        usingFallbackSpeech: false,
        elapsedSec: 0,
        durationSec: 0,
        progress: 0,
      };
    }
    const nowCtx = this.activeMain.pausedAtCtxTime ?? ctx.currentTime;
    const elapsedSec = Math.max(
      0,
      Math.min(
        this.activeMain.durationSec,
        nowCtx - this.activeMain.startedAtCtxTime - this.activeMain.accumulatedPauseSec,
      ),
    );
    const durationSec = Math.max(0.05, this.activeMain.durationSec);
    return {
      active: true,
      paused: this.isPaused || this.activeMain.pausedAtCtxTime !== null || ctx.state === 'suspended',
      entryId: this.activeMain.entry.id,
      speaker: this.activeMain.entry.speaker,
      isInnerThought: this.activeMain.isInnerThought,
      usingFallbackSpeech: false,
      elapsedSec,
      durationSec,
      progress: Math.min(1, elapsedSec / durationSec),
    };
  }

  /**
   * Returns smoothed 0..1 voice amplitude for real-time jaw/mouth animation.
   * Always returns 0 when paused, idle, or during internal monologue (Arif's inner thoughts never move his lips!).
   */
  public getVoiceAmplitude(): number {
    if (this.activeFallback && !this.isPaused && !this.activeFallback.isInnerThought) {
      // Gentle procedural lip motion while fallback speech is speaking external dialogue
      const t = performance.now() * 0.014;
      return 0.25 + Math.abs(Math.sin(t) * Math.cos(t * 0.63)) * 0.45;
    }
    if (!this.activeMain || this.isPaused || this.activeMain.isInnerThought || !this.voiceAnalyser || !this.analyserData) {
      return 0;
    }
    this.voiceAnalyser.getByteTimeDomainData(this.analyserData);
    let sumSq = 0;
    for (let i = 0; i < this.analyserData.length; i++) {
      const v = (this.analyserData[i] - 128) / 128;
      sumSq += v * v;
    }
    const rms = Math.sqrt(sumSq / this.analyserData.length);
    return Math.min(1, rms * 3.6);
  }

  private tryPlayBengaliFallbackSpeech(
    options: PlayVoiceOptions,
    entry: VoiceManifestEntry | null,
    reason: string,
    ticket: VoiceRequestTicket,
  ): boolean {
    if (!this.requestGate.isCurrent(ticket)) return false;
    const priority = options.priority ?? entry?.priority ?? 'story';
    if (priority === 'ambient') {
      // Ambient lines never use browser speech; only a nonverbal cue when no
      // recording was available, keeping the existing horror atmosphere.
      if (this.fallbackMode === 'auto') {
        this.audioManager.playSubtitleCue(entry?.speaker ?? options.speakerKey ?? 'nishi',
          Boolean(options.isWhisper), false, options.pan ?? entry?.spatial?.pan ?? 0);
      }
      return false;
    }
    if (this.fallbackMode !== 'auto') {
      this.lastPlayedId = entry?.id ?? options.id ?? null;
      this.lastPlaybackMode = 'subtitle_only';
      this.lastFallbackReason = `${reason} (fallback disabled: ${this.fallbackMode})`;
      return false;
    }

    const spokenText = (options.textBn ?? entry?.textBn ?? '').replace(/[“”"'`]/g, '').trim();
    if (!spokenText) return false;

    const bnVoice = this.detectedBengaliVoice ?? this.refreshBrowserSpeechVoices();
    if (!bnVoice || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      this.lastPlayedId = entry?.id ?? options.id ?? null;
      this.lastPlaybackMode = 'subtitle_only';
      this.lastFallbackReason = `${reason} (subtitle with atmospheric cue)`;
      // Auto Fallback: play subtle atmospheric cue when pending line has no Bengali system speech voice
      const sp = entry?.speaker ?? options.speakerKey ?? 'arif';
      const isInner = Boolean(options.isInnerThought || entry?.isInnerThought);
      const isWhisper = Boolean(!isInner && (options.isWhisper || sp === 'nishi'));
      this.audioManager.playSubtitleCue(sp, isWhisper, isInner, options.pan ?? entry?.spatial?.pan ?? 0);
      return false;
    }

    // The request already owns the exclusive voice lease.
    const synth = window.speechSynthesis;
    try {
      synth.cancel();
    } catch {
      // Ignore cancel errors
    }

    const utt = new SpeechSynthesisUtterance(spokenText);
    utt.voice = bnVoice;
    utt.lang = bnVoice.lang || 'bn-BD';

    const speakerId = entry?.speaker ?? options.speakerKey ?? 'arif';
    const isInner = Boolean(options.isInnerThought || entry?.isInnerThought);
    const isWhisper = Boolean(!isInner && (options.isWhisper || speakerId === 'nishi'));

    // Subtle vocal differentiation by character without distorting natural Bengali clarity
    if (speakerId === 'nishi') {
      utt.rate = 0.84;
      utt.pitch = 0.92;
    } else if (speakerId === 'dadi') {
      utt.rate = 0.86;
      utt.pitch = 0.96;
    } else if (speakerId === 'boatman' || speakerId === 'zamindar' || speakerId === 'villager') {
      utt.rate = 0.88;
      utt.pitch = 0.82;
    } else if (speakerId === 'maya') {
      utt.rate = 0.92;
      utt.pitch = 1.12;
    } else if (speakerId === 'narrator') {
      utt.rate = 0.89;
      utt.pitch = 0.88;
    } else {
      utt.rate = isInner ? 0.93 : 0.96;
      utt.pitch = 0.98;
    }

    const volBus = isWhisper ? this.audioManager.getWhisperGain() : this.audioManager.getVoiceGain();
    const busGain = volBus ? Math.min(1, Math.max(0, volBus.gain.value)) : 0.9;
    if (busGain <= 0.01) return false;
    utt.volume = busGain;

    const words = spokenText.split(/\s+/).filter(Boolean).length;
    const estDurationSec = Math.max(2.6, Math.min(16, 1.2 + words * 0.44 / utt.rate));
    const entryId = entry?.id ?? options.id ?? `fallback_${Date.now()}`;

    const synthEntry: VoiceManifestEntry =
      entry ??
      ({
        id: entryId,
        chapter: 'global',
        scene: 'runtime_fallback',
        trigger: 'fallback',
        speaker: speakerId as VoiceManifestEntry['speaker'],
        displaySpeakerEn: speakerId,
        displaySpeakerBn: speakerId,
        textBn: spokenText,
        textEn: '',
        emotion: 'fear',
        horrorPreset: isInner ? 'inner_monologue' : 'normal_human',
        isInnerThought: isInner,
        priority: 'story',
        voiceName: bnVoice.name,
        model: 'browser-speech-fallback',
        speakingSpeed: utt.rate,
        speakingStyle: 'fallback',
        spatial: { pan: 0, distance: 1 },
        audioPath: '',
        contentHash: '',
        status: 'pending',
        durationSec: estDurationSec,
        fileSizeBytes: 0,
        updatedAt: new Date().toISOString(),
      } satisfies VoiceManifestEntry);

    const fbSlot: ActiveFallbackSpeech = {
      utterance: utt,
      entryId,
      speaker: speakerId,
      isInnerThought: isInner,
      startedAtMs: performance.now(),
      pausedAtMs: null,
      accumulatedPauseMs: 0,
      estimatedDurationSec: estDurationSec,
      endedCalled: false,
      onEnded: options.onEnded,
    };

    this.activeFallback = fbSlot;
    this.lastPlayedId = entryId;
    this.lastPlaybackMode = 'speech_fallback';
    this.lastFallbackReason = reason;
    this.audioManager.setDucking(true);

    utt.onend = () => {
      if (fbSlot.endedCalled) return;
      fbSlot.endedCalled = true;
      if (this.activeFallback === fbSlot) {
        this.activeFallback = null;
        this.audioManager.setDucking(false);
      }
      this.requestGate.finish(ticket);
      fbSlot.onEnded?.();
    };

    utt.onerror = () => {
      if (fbSlot.endedCalled) return;
      fbSlot.endedCalled = true;
      if (this.activeFallback === fbSlot) {
        this.activeFallback = null;
        this.audioManager.setDucking(false);
      }
      this.requestGate.finish(ticket);
      this.lastPlaybackMode = 'subtitle_only';
      this.lastFallbackReason = `${reason} (speech utterance error)`;
      options.onError?.('fallback_speech_error');
    };

    try {
      synth.speak(utt);
      if (this.isPaused) {
        fbSlot.pausedAtMs = performance.now();
        try { synth.pause(); } catch { /* Browser does not support pause. */ }
      }
      options.onStart?.(synthEntry, estDurationSec, true);
      return true;
    } catch {
      fbSlot.endedCalled = true;
      this.activeFallback = null;
      this.audioManager.setDucking(false);
      this.lastPlaybackMode = 'subtitle_only';
      this.lastFallbackReason = `${reason} (speechSynthesis.speak threw)`;
      return false;
    }
  }

  public async play(options: PlayVoiceOptions): Promise<boolean> {
    if (this.disposed) return false;
    const priority = options.priority ?? this.findEntry(options.id, options.textBn)?.priority ?? 'story';
    // Claim before any await: old decodes can finish out of order and must never start late.
    const key = options.textBn ? normalizeBn(options.textBn) : (options.id ?? '');
    const ticket = this.requestGate.begin(key, priority);
    if (!ticket) return false;
    this.stopPlayback();
    let started = false;
    try {
      started = await this.playReserved({ ...options, priority }, ticket);
      return started;
    } catch {
      if (this.requestGate.isCurrent(ticket)) {
        this.stopPlayback();
        options.onError?.('voice_playback_failed');
      }
      return false;
    } finally {
      if (!started) this.requestGate.finish(ticket);
    }
  }

  private async playReserved(options: PlayVoiceOptions, ticket: VoiceRequestTicket): Promise<boolean> {
    if (!this.requestGate.isCurrent(ticket) || this.disposed) return false;
    if (this.fallbackMode === 'subtitles_only') {
      this.lastPlayedId = options.id ?? null;
      this.lastPlaybackMode = 'subtitle_only';
      this.lastFallbackReason = 'subtitles_only_mode';
      options.onError?.('subtitles_only_mode');
      return false;
    }
    await this.loadManifest();
    if (!this.requestGate.isCurrent(ticket) || this.disposed) return false;
    if (this.getFallbackMode() === 'subtitles_only') return false;

    const entry = this.findEntry(options.id, options.textBn);
    const ctx = this.audioManager.getContext();
    const voiceBus = this.audioManager.getVoiceGain();
    const whisperBus = this.audioManager.getWhisperGain();

    if (!ctx || !voiceBus || !whisperBus) {
      if (this.tryPlayBengaliFallbackSpeech(options, entry, 'audio_context_unavailable', ticket)) {
        return true;
      }
      options.onError?.('audio_context_unavailable');
      return false;
    }

    if (!this.isPaused && ctx.state === 'suspended') {
      await withVoiceDeadline(async () => ctx.resume(), 2500);
    }
    if (!this.requestGate.isCurrent(ticket) || this.disposed) return false;
    // Resume can resolve after a pause click while the context was suspended.
    if (this.isPaused && ctx.state === 'running') await ctx.suspend().catch(() => {});
    if (!this.requestGate.isCurrent(ticket) || this.disposed) return false;

    if (!entry || entry.status !== 'generated') {
      const reason = entry ? `voice_not_generated:${entry.id}` : 'voice_entry_missing';
      if (this.tryPlayBengaliFallbackSpeech(options, entry, reason, ticket)) {
        return true;
      }
      options.onError?.(reason);
      return false;
    }

    const priority = options.priority ?? entry.priority;
    const isAmbient = priority === 'ambient';

    const buffer = await this.loadBuffer(entry);
    if (!this.requestGate.isCurrent(ticket) || this.disposed) return false;
    // The fallback-mode setting may have changed while a file was decoding.
    if (this.getFallbackMode() === 'subtitles_only') return false;
    if (!buffer) {
      const reason = `voice_decode_failed:${entry.id}`;
      if (this.tryPlayBengaliFallbackSpeech(options, entry, reason, ticket)) {
        return true;
      }
      options.onError?.(reason);
      return false;
    }

    const now = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = Math.max(0.85, Math.min(1.12, entry.speakingSpeed || 1.0));

    const cleanupNodes: AudioNode[] = [source];
    const isInnerThought = Boolean(options.isInnerThought || entry.isInnerThought || entry.horrorPreset === 'inner_monologue');
    const isWhisperChannel = Boolean(!isInnerThought && (options.isWhisper || entry.speaker === 'nishi' || isAmbient));
    const destBus = isWhisperChannel ? whisperBus : voiceBus;

    // Spatialization: Inner monologues are ALWAYS centered with zero 3D attenuation!
    let spatialOut: AudioNode = destBus;
    const panVal = isInnerThought ? 0 : (options.pan ?? entry.spatial.pan ?? 0);
    if (!isInnerThought && options.worldPos && typeof ctx.createPanner === 'function') {
      const p3d = ctx.createPanner();
      p3d.panningModel = 'HRTF';
      p3d.distanceModel = 'inverse';
      p3d.refDistance = 3.0;
      p3d.maxDistance = 32.0;
      p3d.rolloffFactor = 1.1;
      p3d.positionX.value = options.worldPos.x;
      p3d.positionY.value = options.worldPos.y;
      p3d.positionZ.value = options.worldPos.z;
      p3d.connect(destBus);
      cleanupNodes.push(p3d);
      spatialOut = p3d;
    } else if (!isInnerThought && Math.abs(panVal) > 0.02 && typeof ctx.createPanner === 'function' && entry.speaker === 'nishi') {
      const p3d = ctx.createPanner();
      p3d.panningModel = 'HRTF';
      p3d.distanceModel = 'inverse';
      p3d.refDistance = 2.5;
      p3d.maxDistance = 25.0;
      const dist = entry.spatial.distance ?? 5.5;
      p3d.positionX.value = this.listenerPos.x + panVal * dist;
      p3d.positionY.value = this.listenerPos.y;
      p3d.positionZ.value = this.listenerPos.z - Math.max(1.0, dist * 0.45);
      p3d.connect(destBus);
      cleanupNodes.push(p3d);
      spatialOut = p3d;
    } else if (!isInnerThought && typeof ctx.createStereoPanner === 'function') {
      const stereo = ctx.createStereoPanner();
      stereo.pan.value = Math.max(-1, Math.min(1, panVal));
      stereo.connect(destBus);
      cleanupNodes.push(stereo);
      spatialOut = stereo;
    }

    const preset: HorrorEffectPreset = isInnerThought
      ? 'inner_monologue'
      : (options.horrorPreset ?? entry.horrorPreset ?? 'normal_human');
    const lfoOscillators: OscillatorNode[] = [];

    // Attach lightweight AnalyserNode tap for external spoken lines (amplitude-driven facial animation)
    let targetOut: AudioNode = spatialOut;
    if (!isAmbient && !isInnerThought) {
      if (!this.voiceAnalyser) {
        this.voiceAnalyser = ctx.createAnalyser();
        this.voiceAnalyser.fftSize = 256;
        this.voiceAnalyser.smoothingTimeConstant = 0.65;
        this.analyserData = new Uint8Array(new ArrayBuffer(this.voiceAnalyser.fftSize));
      }
      const tapGain = ctx.createGain();
      tapGain.gain.value = 1.0;
      tapGain.connect(this.voiceAnalyser);
      tapGain.connect(spatialOut);
      cleanupNodes.push(tapGain);
      targetOut = tapGain;
    }

    // Normalize only exceptionally quiet recorded Nishi speech; human dialogue and
    // inner monologues retain the original level. Preset/distance/volume/limiter still apply.
    if(entry.speaker==='nishi'&&!isInnerThought){
      const correction=nishiVoiceGain(measureVoiceLevels(buffer),this.reducedLoudSounds||this.reducedHorrorIntensity);
      if(correction>1.01){
        const level=ctx.createGain();
        level.gain.value=correction;
        level.connect(targetOut);
        cleanupNodes.push(level);
        targetOut=level;
      }
    }

    this.routeWithHorrorPreset(
      ctx,
      source,
      preset,
      targetOut,
      cleanupNodes,
      (osc) => lfoOscillators.push(osc),
    );

    const durationSec = buffer.duration / source.playbackRate.value;

    const playback: ActiveVoicePlayback = {
      source,
      lfoOscillators,
      entry,
      priority,
      isInnerThought,
      cleanupNodes,
      endedCalled: false,
      startedAtCtxTime: now,
      pausedAtCtxTime: this.isPaused ? now : null,
      accumulatedPauseSec: 0,
      durationSec,
      onEnded: options.onEnded,
    };

    if (isAmbient) {
      this.activeAmbient = playback;
    } else {
      this.activeMain = playback;
      this.audioManager.setDucking(true);
    }

    source.onended = () => {
      if (playback.endedCalled) return;
      playback.endedCalled = true;
      for (const osc of playback.lfoOscillators) {
        try {
          osc.stop();
        } catch {
          // ignore
        }
      }
      this.disconnectNodes(playback.cleanupNodes);
      if (this.activeMain === playback) {
        this.activeMain = null;
        this.audioManager.setDucking(false);
      }
      if (this.activeAmbient === playback) {
        this.activeAmbient = null;
      }
      this.requestGate.finish(ticket);
      playback.onEnded?.();
    };

    source.start(now);
    for (const osc of lfoOscillators) {
      osc.start(now);
    }

    if (!isAmbient) {
      this.lastPlayedId = entry.id;
      this.lastPlaybackMode = 'mp3';
      this.lastFallbackReason = null;
    }

    options.onStart?.(entry, durationSec, false);
    return true;
  }

  private routeWithHorrorPreset(
    ctx: AudioContext,
    source: AudioBufferSourceNode,
    preset: HorrorEffectPreset,
    output: AudioNode,
    cleanupNodes: AudioNode[],
    addLfo: (osc: OscillatorNode) => void,
  ): void {
    const fxScale = this.reducedHorrorIntensity ? 0.48 : 1.0;
    const peakLimit = this.reducedLoudSounds ? 0.85 : 1.0;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 85;
    cleanupNodes.push(hp);

    if (preset === 'inner_monologue') {
      // Intimate centered internal voice: warm gentle presence, zero outdoor reverb, no harsh peaks
      const warmth = ctx.createBiquadFilter();
      warmth.type = 'lowshelf';
      warmth.frequency.value = 240;
      warmth.gain.value = 2.4;
      const airSoften = ctx.createBiquadFilter();
      airSoften.type = 'lowpass';
      airSoften.frequency.value = 5200;
      const gain = ctx.createGain();
      gain.gain.value = 0.94;
      cleanupNodes.push(warmth, airSoften, gain);
      source.connect(hp).connect(warmth).connect(airSoften).connect(gain).connect(output);
      return;
    }

    if (preset === 'normal_human') {
      const gain = ctx.createGain();
      gain.gain.value = 1.04;
      cleanupNodes.push(gain);
      source.connect(hp).connect(gain).connect(output);
      return;
    }

    if (preset === 'nishi_mimic') {
      // Form 1 — The Mimic: Almost normal human female voice, soft breathy presence & eerie subtle close reflection
      const air = ctx.createBiquadFilter();
      air.type = 'peaking';
      air.frequency.value = 3200;
      air.gain.value = 2.6 * fxScale;
      const dryGain = ctx.createGain();
      dryGain.gain.value = 0.98 * peakLimit;
      const slap = ctx.createConvolver();
      slap.buffer = this.getReverbImpulse(ctx);
      const slapLp = ctx.createBiquadFilter();
      slapLp.type = 'lowpass';
      slapLp.frequency.value = 2100;
      const slapGain = ctx.createGain();
      slapGain.gain.value = 0.075 * fxScale * peakLimit;
      cleanupNodes.push(air, dryGain, slap, slapLp, slapGain);
      source.connect(hp).connect(air);
      air.connect(dryGain).connect(output);
      air.connect(slap).connect(slapLp).connect(slapGain).connect(output);
      return;
    }

    if (preset === 'nishi_stalker') {
      // Form 2 — The Stalker: Controlled subtle pitch instability, directional diffuse reverb
      if (source.detune) {
        const lfo = ctx.createOscillator();
        const lfoDepth = ctx.createGain();
        lfo.type = 'sine';
        lfo.frequency.value = 0.85;
        lfoDepth.gain.value = 14 * fxScale;
        lfo.connect(lfoDepth).connect(source.detune);
        cleanupNodes.push(lfo, lfoDepth);
        addLfo(lfo);
      }
      const presence = ctx.createBiquadFilter();
      presence.type = 'peaking';
      presence.frequency.value = 2200;
      presence.gain.value = 3.0;
      const dryGain = ctx.createGain();
      dryGain.gain.value = 0.94 * peakLimit;
      const echo = ctx.createConvolver();
      echo.buffer = this.getReverbImpulse(ctx);
      const echoLp = ctx.createBiquadFilter();
      echoLp.type = 'lowpass';
      echoLp.frequency.value = 1650;
      const echoGain = ctx.createGain();
      echoGain.gain.value = 0.11 * fxScale * peakLimit;
      cleanupNodes.push(presence, dryGain, echo, echoLp, echoGain);
      source.connect(hp).connect(presence);
      presence.connect(dryGain).connect(output);
      presence.connect(echo).connect(echoLp).connect(echoGain).connect(output);

      // Exactly one speech source. Pitch modulation and diffuse reverb retain atmosphere.
      return;
    }

    if (preset === 'nishi_wraith' || preset === 'final_encounter') {
      // Form 3 — The Wraith: Deep supernatural resonance, dark reverb & clear speech core
      const lowRes = ctx.createBiquadFilter();
      lowRes.type = 'lowshelf';
      lowRes.frequency.value = 190;
      lowRes.gain.value = 3.2 * fxScale;
      const clarity = ctx.createBiquadFilter();
      clarity.type = 'peaking';
      clarity.frequency.value = 2500;
      clarity.gain.value = 2.8;
      const dryGain = ctx.createGain();
      dryGain.gain.value = 0.92 * peakLimit;
      const conv = ctx.createConvolver();
      conv.buffer = this.getReverbImpulse(ctx);
      const wetLp = ctx.createBiquadFilter();
      wetLp.type = 'lowpass';
      wetLp.frequency.value = 1900;
      const wetGain = ctx.createGain();
      wetGain.gain.value = 0.19 * fxScale * peakLimit;
      cleanupNodes.push(lowRes, clarity, dryGain, conv, wetLp, wetGain);
      source.connect(hp).connect(lowRes).connect(clarity);
      clarity.connect(dryGain).connect(output);
      clarity.connect(conv).connect(wetLp).connect(wetGain).connect(output);

      // Low shelf resonance and dark reverb, without a second/third voice recording.
      return;
    }

    if (preset === 'behind_wall') {
      // Muffled wooden door / mud wall occlusion
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1150;
      lp.Q.value = 1.2;
      const wetGain = ctx.createGain();
      wetGain.gain.value = 0.12;
      const conv = ctx.createConvolver();
      conv.buffer = this.getReverbImpulse(ctx);
      const dryGain = ctx.createGain();
      dryGain.gain.value = 0.9;
      cleanupNodes.push(lp, wetGain, conv, dryGain);
      source.connect(hp).connect(lp);
      lp.connect(dryGain).connect(output);
      lp.connect(conv).connect(wetGain).connect(output);
      return;
    }

    if (preset === 'distant_voice') {
      // Soft high-frequency roll-off + monsoon air reverb
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2600;
      const dryGain = ctx.createGain();
      dryGain.gain.value = 0.76;
      const conv = ctx.createConvolver();
      conv.buffer = this.getReverbImpulse(ctx);
      const wetGain = ctx.createGain();
      wetGain.gain.value = 0.16;
      cleanupNodes.push(lp, dryGain, conv, wetGain);
      source.connect(hp).connect(lp);
      lp.connect(dryGain).connect(output);
      lp.connect(conv).connect(wetGain).connect(output);
      return;
    }

    if (preset === 'bamboo_whisper') {
      // Airy whisper presence boost + diffuse tail
      const bp = ctx.createBiquadFilter();
      bp.type = 'peaking';
      bp.frequency.value = 2400;
      bp.gain.value = 4.2 * fxScale;
      const delay = ctx.createConvolver();
      delay.buffer = this.getReverbImpulse(ctx);
      const delayGain = ctx.createGain();
      delayGain.gain.value = 0.10 * fxScale;
      const dryGain = ctx.createGain();
      dryGain.gain.value = 0.92 * peakLimit;
      cleanupNodes.push(bp, delay, delayGain, dryGain);
      source.connect(hp).connect(bp);
      bp.connect(dryGain).connect(output);
      bp.connect(delay).connect(delayGain).connect(output);
      return;
    }

    if (preset === 'pond_reflection') {
      // Dark water hollow resonance + reflective wet tail
      const conv = ctx.createConvolver();
      conv.buffer = this.getReverbImpulse(ctx);
      const dryGain = ctx.createGain();
      dryGain.gain.value = 0.84;
      const wetGain = ctx.createGain();
      wetGain.gain.value = 0.16 * fxScale;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2200;
      cleanupNodes.push(conv, dryGain, wetGain, lp);
      source.connect(hp);
      hp.connect(dryGain).connect(output);
      hp.connect(lp).connect(conv).connect(wetGain).connect(output);
      return;
    }

    if (preset === 'supernatural_imitation') {
      // Balanced ghostly resonance + dark reverb
      const dryGain = ctx.createGain();
      dryGain.gain.value = 0.95 * peakLimit;
      const conv = ctx.createConvolver();
      conv.buffer = this.getReverbImpulse(ctx);
      const wetGain = ctx.createGain();
      wetGain.gain.value = 0.14 * fxScale * peakLimit;
      cleanupNodes.push(dryGain, conv, wetGain);

      source.connect(hp);
      hp.connect(dryGain).connect(output);
      hp.connect(conv).connect(wetGain).connect(output);

      return;
    }

    source.connect(hp).connect(output);
  }

  private disconnectNodes(nodes: AudioNode[]): void {
    for (const n of nodes) {
      try {
        n.disconnect();
      } catch {
        // ignore
      }
    }
  }

  private stopSlot(slot: ActiveVoicePlayback, fireOnEnded: boolean): void {
    slot.endedCalled = true;
    try {
      slot.source.onended = null;
      slot.source.stop();
    } catch {
      // already stopped
    }
    for (const osc of slot.lfoOscillators) {
      try {
        osc.stop();
      } catch {
        // already stopped
      }
    }
    this.disconnectNodes(slot.cleanupNodes);
    if (fireOnEnded) {
      slot.onEnded?.();
    }
  }

  private stopFallbackSpeech(fireOnEnded: boolean): void {
    const slot = this.activeFallback;
    if (!slot) return;
    slot.endedCalled = true;
    this.activeFallback = null;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        if (window.speechSynthesis.paused) window.speechSynthesis.resume();
      } catch {
        // ignore
      }
    }
    if (fireOnEnded) {
      slot.onEnded?.();
    }
  }

  private stopPlayback(): void {
    if (this.activeMain) {
      this.stopSlot(this.activeMain, false);
      this.activeMain = null;
    }
    if (this.activeAmbient) {
      this.stopSlot(this.activeAmbient, false);
      this.activeAmbient = null;
    }
    if (this.activeFallback) this.stopFallbackSpeech(false);
    this.audioManager.setDucking(false);
  }

  public stopMain(): void {
    // Also cancel pending fetch/decode and ambient whispers; a scene skip must be silent.
    this.requestGate.cancel();
    this.stopPlayback();
    this.isPaused = false;
  }

  public stopAll(): void {
    this.stopMain();
  }

  public isMainSpeaking(): boolean {
    return this.requestGate.hasMain() || this.activeMain !== null || this.activeFallback !== null;
  }

  public pause(): void {
    this.isPaused = true;
    const ctx = this.audioManager.getContext();
    if (ctx && this.activeMain && this.activeMain.pausedAtCtxTime === null) {
      this.activeMain.pausedAtCtxTime = ctx.currentTime;
    }
    if (ctx && ctx.state === 'running') {
      ctx.suspend().catch(() => {});
    }
    if (this.activeFallback && this.activeFallback.pausedAtMs === null) {
      this.activeFallback.pausedAtMs = performance.now();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.pause();
        } catch {
          // ignore
        }
      }
    }
  }

  public resume(): void {
    this.isPaused = false;
    const ctx = this.audioManager.getContext();
    if (ctx && this.activeMain && this.activeMain.pausedAtCtxTime !== null) {
      this.activeMain.accumulatedPauseSec += Math.max(0, ctx.currentTime - this.activeMain.pausedAtCtxTime);
      this.activeMain.pausedAtCtxTime = null;
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    if (this.activeFallback && this.activeFallback.pausedAtMs !== null) {
      this.activeFallback.accumulatedPauseMs += performance.now() - this.activeFallback.pausedAtMs;
      this.activeFallback.pausedAtMs = null;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.resume();
        } catch {
          // ignore
        }
      }
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.preloadGeneration++;
    this.stopAll();
    this.bufferCache.clear();
    this.loadingPromises.clear();
  }
}
