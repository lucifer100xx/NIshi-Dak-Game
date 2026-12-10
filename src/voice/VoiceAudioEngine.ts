import { AudioManager } from '../game/AudioManager';
import { ChapterId } from '../game/types';
import { HorrorEffectPreset, VoiceManifest, VoiceManifestEntry } from './voiceTypes';

export interface PlayVoiceOptions {
  id?: string;
  textBn?: string;
  pan?: number;
  worldPos?: { x: number; y: number; z: number };
  horrorPreset?: HorrorEffectPreset;
  isWhisper?: boolean;
  priority?: 'cinematic' | 'story' | 'ambient';
  onStart?: (entry: VoiceManifestEntry, durationSec: number) => void;
  onEnded?: () => void;
}

interface ActiveVoicePlayback {
  source: AudioBufferSourceNode;
  secondarySource?: AudioBufferSourceNode;
  entry: VoiceManifestEntry;
  priority: 'cinematic' | 'story' | 'ambient';
  cleanupNodes: AudioNode[];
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
 * - Applies 7 real-time Web Audio Horror FX presets (dry human, distant mist, behind door,
 *   bamboo whisper, pond reflection, supernatural imitation, final encounter).
 * - Positions voices in 3D space via Web Audio PannerNode synced to player/camera listener.
 * - Drives exact subtitle completion via AudioBufferSourceNode.onended and ducks music/ambience.
 */
export class VoiceAudioEngine {
  private audioManager: AudioManager;
  private manifest: VoiceManifest | null = null;
  private byId = new Map<string, VoiceManifestEntry>();
  private byTextBn = new Map<string, VoiceManifestEntry>();
  private bufferCache = new Map<string, AudioBuffer>();
  private loadingPromises = new Map<string, Promise<AudioBuffer | null>>();

  private activeMain: ActiveVoicePlayback | null = null;
  private activeAmbient: ActiveVoicePlayback | null = null;
  private reverbImpulse: AudioBuffer | null = null;
  private manifestLoaded = false;
  private manifestPromise: Promise<void> | null = null;
  private listenerPos = { x: 0, y: 1.4, z: 0 };

  constructor(audioManager: AudioManager) {
    this.audioManager = audioManager;
  }

  public async loadManifest(): Promise<void> {
    if (this.manifestLoaded) return;
    if (this.manifestPromise) return this.manifestPromise;

    this.manifestPromise = (async () => {
      try {
        const res = await fetch('/audio/voice-manifest.json', { cache: 'no-cache' });
        if (!res.ok) return;
        const data = (await res.json()) as VoiceManifest;
        this.manifest = data;
        this.byId.clear();
        this.byTextBn.clear();
        for (const entry of data.entries) {
          this.byId.set(entry.id, entry);
          const norm = normalizeBn(entry.textBn);
          if (!this.byTextBn.has(norm)) {
            this.byTextBn.set(norm, entry);
          }
        }
        this.manifestLoaded = true;
      } catch {
        // Offline / missing manifest degrades gracefully to subtitle-only mode
      }
    })();

    return this.manifestPromise;
  }

  public findEntry(id?: string, textBn?: string): VoiceManifestEntry | null {
    if (id && this.byId.has(id)) return this.byId.get(id)!;
    if (textBn) {
      const norm = normalizeBn(textBn);
      if (this.byTextBn.has(norm)) return this.byTextBn.get(norm)!;
      // Partial fallback for stripped parenthetical epilogues or quotes
      for (const [key, entry] of this.byTextBn.entries()) {
        if (norm.startsWith(key) || key.startsWith(norm)) {
          return entry;
        }
      }
    }
    return null;
  }

  /**
   * Preloads all generated voice clips for the active chapter plus global ambient whispers.
   */
  public preloadChapter(chapter: ChapterId): void {
    void this.loadManifest().then(() => {
      if (!this.manifest) return;
      const targets = this.manifest.entries.filter(
        (e) => e.status === 'generated' && (e.chapter === chapter || e.chapter === 'global'),
      );
      // Warm cache gently in background
      for (const entry of targets) {
        void this.loadBuffer(entry);
      }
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
    if (entry.status !== 'generated') return null;
    if (this.bufferCache.has(entry.id)) {
      return this.bufferCache.get(entry.id)!;
    }
    if (this.loadingPromises.has(entry.id)) {
      return this.loadingPromises.get(entry.id)!;
    }

    const ctx = this.audioManager.getContext();
    if (!ctx) return null;

    const promise = (async () => {
      try {
        const res = await fetch(entry.audioPath);
        if (!res.ok) return null;
        const arrBuf = await res.arrayBuffer();
        if (arrBuf.byteLength < 256) return null;
        const decoded = await ctx.decodeAudioData(arrBuf.slice(0));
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

  /**
   * Plays a discovered Bengali voice clip with real-time Horror FX and 3D spatialization.
   * Returns `true` if real audio playback started (subtitle should sync to `onEnded`),
   * or `false` if the clip is not yet generated/unavailable (caller falls back to reading timer).
   */
  public async play(options: PlayVoiceOptions): Promise<boolean> {
    await this.loadManifest();
    const ctx = this.audioManager.getContext();
    const voiceBus = this.audioManager.getVoiceGain();
    const whisperBus = this.audioManager.getWhisperGain();
    if (!ctx || !voiceBus || !whisperBus) return false;

    if (ctx.state === 'suspended') {
      await ctx.resume().catch(() => {});
    }

    const entry = this.findEntry(options.id, options.textBn);
    if (!entry || entry.status !== 'generated') {
      return false;
    }

    const priority = options.priority ?? entry.priority;
    const isAmbient = priority === 'ambient';

    // Priority rule: never interrupt cinematic/story speech with an ambient whisper
    if (isAmbient && this.activeMain) {
      return false;
    }
    // Interrupt lower or equal priority main speech cleanly
    if (!isAmbient && this.activeMain) {
      this.stopSlot(this.activeMain, false);
      this.activeMain = null;
    }
    if (isAmbient && this.activeAmbient) {
      this.stopSlot(this.activeAmbient, false);
      this.activeAmbient = null;
    }

    const buffer = await this.loadBuffer(entry);
    if (!buffer) return false;

    const now = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = Math.max(0.85, Math.min(1.12, entry.speakingSpeed || 1.0));

    const cleanupNodes: AudioNode[] = [source];
    const isWhisperChannel = Boolean(options.isWhisper || entry.speaker === 'nishi' || isAmbient);
    const destBus = isWhisperChannel ? whisperBus : voiceBus;

    // 3D Spatial Panner or Stereo Pan
    let spatialOut: AudioNode = destBus;
    const panVal = options.pan ?? entry.spatial.pan ?? 0;
    if (options.worldPos && typeof ctx.createPanner === 'function') {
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
    } else if (Math.abs(panVal) > 0.02 && typeof ctx.createPanner === 'function' && entry.speaker === 'nishi') {
      // Virtual 3D placement relative to player listener for eerie directional whispers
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
    } else if (typeof ctx.createStereoPanner === 'function') {
      const stereo = ctx.createStereoPanner();
      stereo.pan.value = Math.max(-1, Math.min(1, panVal));
      stereo.connect(destBus);
      cleanupNodes.push(stereo);
      spatialOut = stereo;
    }

    // Apply real-time Horror FX preset while preserving crisp Bengali intelligibility!
    const preset: HorrorEffectPreset = options.horrorPreset ?? entry.horrorPreset ?? 'normal_human';
    let secondarySource: AudioBufferSourceNode | undefined;
    this.routeWithHorrorPreset(ctx, source, buffer, preset, spatialOut, cleanupNodes, (sec) => {
      secondarySource = sec;
    });

    const playback: ActiveVoicePlayback = {
      source,
      secondarySource,
      entry,
      priority,
      cleanupNodes,
      endedCalled: false,
      onEnded: options.onEnded,
    };

    if (isAmbient) {
      this.activeAmbient = playback;
    } else {
      this.activeMain = playback;
      this.audioManager.setDucking(true);
    }

    const durationSec = buffer.duration / source.playbackRate.value;

    source.onended = () => {
      if (playback.endedCalled) return;
      playback.endedCalled = true;
      this.disconnectNodes(playback.cleanupNodes);
      if (this.activeMain === playback) {
        this.activeMain = null;
        this.audioManager.setDucking(false);
      }
      if (this.activeAmbient === playback) {
        this.activeAmbient = null;
      }
      playback.onEnded?.();
    };

    source.start(now);
    if (secondarySource) {
      secondarySource.start(now + 0.045);
    }

    options.onStart?.(entry, durationSec);
    return true;
  }

  private routeWithHorrorPreset(
    ctx: AudioContext,
    source: AudioBufferSourceNode,
    buffer: AudioBuffer,
    preset: HorrorEffectPreset,
    output: AudioNode,
    cleanupNodes: AudioNode[],
    setSecondary: (src: AudioBufferSourceNode) => void,
  ): void {
    // High-pass cleanup to avoid low-end mud on all voices
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 85;
    cleanupNodes.push(hp);

    if (preset === 'normal_human') {
      const gain = ctx.createGain();
      gain.gain.value = 1.05;
      cleanupNodes.push(gain);
      source.connect(hp).connect(gain).connect(output);
      return;
    }

    if (preset === 'behind_wall') {
      // Muffled wooden door / mud wall occlusion
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1150;
      lp.Q.value = 1.2;
      const wetGain = ctx.createGain();
      wetGain.gain.value = 0.22;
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
      dryGain.gain.value = 0.72;
      const conv = ctx.createConvolver();
      conv.buffer = this.getReverbImpulse(ctx);
      const wetGain = ctx.createGain();
      wetGain.gain.value = 0.35;
      cleanupNodes.push(lp, dryGain, conv, wetGain);
      source.connect(hp).connect(lp);
      lp.connect(dryGain).connect(output);
      lp.connect(conv).connect(wetGain).connect(output);
      return;
    }

    if (preset === 'bamboo_whisper') {
      // Airy whisper presence boost + subtle slap echo
      const bp = ctx.createBiquadFilter();
      bp.type = 'peaking';
      bp.frequency.value = 2400;
      bp.gain.value = 4.5;
      const delay = ctx.createDelay(0.5);
      delay.delayTime.value = 0.17;
      const delayGain = ctx.createGain();
      delayGain.gain.value = 0.2;
      const dryGain = ctx.createGain();
      dryGain.gain.value = 0.92;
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
      dryGain.gain.value = 0.8;
      const wetGain = ctx.createGain();
      wetGain.gain.value = 0.42;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2200;
      cleanupNodes.push(conv, dryGain, wetGain, lp);
      source.connect(hp);
      hp.connect(dryGain).connect(output);
      hp.connect(lp).connect(conv).connect(wetGain).connect(output);
      return;
    }

    if (preset === 'supernatural_imitation' || preset === 'final_encounter') {
      // Subtle eerie ghostly undertone layer (slightly detuned quiet shadow voice + dark reverb)
      const dryGain = ctx.createGain();
      dryGain.gain.value = 0.95;
      const conv = ctx.createConvolver();
      conv.buffer = this.getReverbImpulse(ctx);
      const wetGain = ctx.createGain();
      wetGain.gain.value = preset === 'final_encounter' ? 0.46 : 0.3;
      cleanupNodes.push(dryGain, conv, wetGain);

      source.connect(hp);
      hp.connect(dryGain).connect(output);
      hp.connect(conv).connect(wetGain).connect(output);

      // Subtle second ghostly whisper layer pitched slightly lower (-160 cents) at very low volume
      const ghost = ctx.createBufferSource();
      ghost.buffer = buffer;
      ghost.playbackRate.value = source.playbackRate.value * (preset === 'final_encounter' ? 0.92 : 0.95);
      const ghostLp = ctx.createBiquadFilter();
      ghostLp.type = 'lowpass';
      ghostLp.frequency.value = 1100;
      const ghostGain = ctx.createGain();
      ghostGain.gain.value = preset === 'final_encounter' ? 0.24 : 0.14;
      cleanupNodes.push(ghost, ghostLp, ghostGain);
      ghost.connect(ghostLp).connect(ghostGain).connect(output);
      setSecondary(ghost);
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
    if (slot.secondarySource) {
      try {
        slot.secondarySource.stop();
      } catch {
        // already stopped
      }
    }
    this.disconnectNodes(slot.cleanupNodes);
    if (fireOnEnded) {
      slot.onEnded?.();
    }
  }

  public stopMain(): void {
    if (this.activeMain) {
      this.stopSlot(this.activeMain, false);
      this.activeMain = null;
      this.audioManager.setDucking(false);
    }
  }

  public stopAll(): void {
    if (this.activeMain) {
      this.stopSlot(this.activeMain, false);
      this.activeMain = null;
    }
    if (this.activeAmbient) {
      this.stopSlot(this.activeAmbient, false);
      this.activeAmbient = null;
    }
    this.audioManager.setDucking(false);
  }

  public isMainSpeaking(): boolean {
    return this.activeMain !== null;
  }

  public pause(): void {
    const ctx = this.audioManager.getContext();
    if (ctx && ctx.state === 'running') {
      ctx.suspend().catch(() => {});
    }
  }

  public resume(): void {
    const ctx = this.audioManager.getContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  public dispose(): void {
    this.stopAll();
    this.bufferCache.clear();
    this.loadingPromises.clear();
  }
}
