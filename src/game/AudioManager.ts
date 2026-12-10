import { AmbienceMode } from '../levels/LevelTypes';
import { GameSettings } from './types';

/**
 * 100% Procedural Web Audio API horror soundscape & spatial voice synthesizer.
 * Features indoor tin-roof acoustic filtering, outdoor spacious ambience, pond stillness,
 * mansion resonance, violent thunderstorms, dawn birdsong, distant village dogs,
 * school bell tolls, water splashes, wood creaks, exhausted breathing, and stereo Nishi whispers.
 */
export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private envGain: GainNode | null = null;
  private voiceGain: GainNode | null = null;
  private whisperGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;

  private targetMusicVol = 0.55;
  private targetEnvVol = 0.75;
  private isDucking = false;

  private rainGain: GainNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private droneGain: GainNode | null = null;

  private initialized = false;
  private cricketTimer = 0;
  private frogTimer = 0;
  private bambooCreakTimer = 0;
  private birdTimer = 0;
  private ambienceMode: AmbienceMode = 'menu';

  public init(settings: GameSettings): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      this.applySettings(settings);
      return;
    }

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.envGain = this.ctx.createGain();
      this.voiceGain = this.ctx.createGain();
      this.whisperGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();

      this.musicGain.connect(this.masterGain);
      this.envGain.connect(this.masterGain);
      this.voiceGain.connect(this.masterGain);
      this.whisperGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.startAmbientBeds();
      this.initialized = true;
      this.applySettings(settings);
    } catch {
      // Gracefully degrade if Web Audio is blocked
    }
  }

  public getContext(): AudioContext | null {
    return this.ctx;
  }

  public getVoiceGain(): GainNode | null {
    return this.voiceGain;
  }

  public getWhisperGain(): GainNode | null {
    return this.whisperGain;
  }

  /**
   * Smoothly ducks background music and rain/ambience while Bengali dialogue is playing,
   * then restores full atmospheric mix cleanly after speech ends.
   */
  public setDucking(active: boolean): void {
    this.isDucking = active;
    if (!this.ctx || !this.musicGain || !this.envGain) return;
    const now = this.ctx.currentTime;
    const musicScale = active ? 0.42 : 1.0;
    const envScale = active ? 0.58 : 1.0;
    this.musicGain.gain.setTargetAtTime(this.targetMusicVol * musicScale, now, active ? 0.14 : 0.35);
    this.envGain.gain.setTargetAtTime(this.targetEnvVol * envScale, now, active ? 0.14 : 0.35);
  }

  public applySettings(s: GameSettings): void {
    this.targetMusicVol = s.musicVolume;
    this.targetEnvVol = s.environmentVolume;
    if (
      !this.ctx ||
      !this.masterGain ||
      !this.musicGain ||
      !this.envGain ||
      !this.voiceGain ||
      !this.whisperGain ||
      !this.sfxGain
    ) {
      return;
    }
    const now = this.ctx.currentTime;
    const musicScale = this.isDucking ? 0.42 : 1.0;
    const envScale = this.isDucking ? 0.58 : 1.0;
    this.masterGain.gain.setTargetAtTime(s.masterVolume, now, 0.05);
    this.musicGain.gain.setTargetAtTime(s.musicVolume * musicScale, now, 0.05);
    this.envGain.gain.setTargetAtTime(s.environmentVolume * envScale, now, 0.05);
    this.voiceGain.gain.setTargetAtTime(s.voiceVolume, now, 0.05);
    this.whisperGain.gain.setTargetAtTime(s.whisperVolume ?? s.voiceVolume, now, 0.05);
    this.sfxGain.gain.setTargetAtTime(s.sfxVolume, now, 0.05);
  }

  public setAmbienceMode(mode: AmbienceMode): void {
    this.ambienceMode = mode;
    if (!this.ctx || !this.rainGain || !this.windGain || !this.droneGain || !this.rainFilter) return;
    const now = this.ctx.currentTime;

    switch (mode) {
      case 'silence':
        this.rainGain.gain.setTargetAtTime(0.01, now, 0.5);
        this.windGain.gain.setTargetAtTime(0.008, now, 0.5);
        this.droneGain.gain.setTargetAtTime(0.04, now, 0.5);
        break;
      case 'house':
        // Enclosed metallic tin-roof rain patter
        this.rainFilter.frequency.setTargetAtTime(860, now, 0.4);
        this.rainGain.gain.setTargetAtTime(0.13, now, 0.5);
        this.windGain.gain.setTargetAtTime(0.035, now, 0.5);
        this.droneGain.gain.setTargetAtTime(0.09, now, 0.5);
        break;
      case 'mansion':
        // Hollow echoing interior with dripping rain
        this.rainFilter.frequency.setTargetAtTime(680, now, 0.4);
        this.rainGain.gain.setTargetAtTime(0.09, now, 0.5);
        this.windGain.gain.setTargetAtTime(0.12, now, 0.5);
        this.droneGain.gain.setTargetAtTime(0.15, now, 0.5);
        break;
      case 'pond':
        // Unnatural stillness over dark water
        this.rainFilter.frequency.setTargetAtTime(1100, now, 0.4);
        this.rainGain.gain.setTargetAtTime(0.045, now, 0.5);
        this.windGain.gain.setTargetAtTime(0.06, now, 0.5);
        this.droneGain.gain.setTargetAtTime(0.12, now, 0.5);
        break;
      case 'forest':
        this.rainFilter.frequency.setTargetAtTime(1450, now, 0.4);
        this.rainGain.gain.setTargetAtTime(0.22, now, 0.5);
        this.windGain.gain.setTargetAtTime(0.19, now, 0.5);
        this.droneGain.gain.setTargetAtTime(0.14, now, 0.5);
        break;
      case 'storm':
        this.rainFilter.frequency.setTargetAtTime(1650, now, 0.4);
        this.rainGain.gain.setTargetAtTime(0.32, now, 0.4);
        this.windGain.gain.setTargetAtTime(0.28, now, 0.4);
        this.droneGain.gain.setTargetAtTime(0.18, now, 0.4);
        break;
      case 'dawn':
        // Rain stops, peaceful sunrise silence + birdsong
        this.rainGain.gain.setTargetAtTime(0.005, now, 1.2);
        this.windGain.gain.setTargetAtTime(0.03, now, 1.2);
        this.droneGain.gain.setTargetAtTime(0.005, now, 1.2);
        break;
      default:
        this.rainFilter.frequency.setTargetAtTime(1350, now, 0.4);
        this.rainGain.gain.setTargetAtTime(0.14, now, 0.5);
        this.windGain.gain.setTargetAtTime(0.08, now, 0.5);
        this.droneGain.gain.setTargetAtTime(0.09, now, 0.5);
        break;
    }
  }

  private startAmbientBeds(): void {
    if (!this.ctx || !this.envGain || !this.musicGain) return;

    const sr = this.ctx.sampleRate;
    const bufLen = sr * 3;
    const noiseBuf = this.ctx.createBuffer(1, bufLen, sr);
    const data = noiseBuf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < bufLen; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.05 * white) / 1.05;
      data[i] = last * 3.2 + white * 0.25;
    }

    // 1. Rain bed
    const rainSrc = this.ctx.createBufferSource();
    rainSrc.buffer = noiseBuf;
    rainSrc.loop = true;
    this.rainFilter = this.ctx.createBiquadFilter();
    this.rainFilter.type = 'bandpass';
    this.rainFilter.frequency.value = 1350;
    this.rainFilter.Q.value = 0.7;
    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0.14;
    rainSrc.connect(this.rainFilter).connect(this.rainGain).connect(this.envGain);
    rainSrc.start();

    // 2. Wind howl bed
    const windSrc = this.ctx.createBufferSource();
    windSrc.buffer = noiseBuf;
    windSrc.loop = true;
    const windFilter = this.ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 340;
    windFilter.Q.value = 2.6;
    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0.08;
    windSrc.connect(windFilter).connect(this.windGain).connect(this.envGain);
    windSrc.start();

    // 3. Dark Bengali horror atmospheric drone
    this.droneGain = this.ctx.createGain();
    this.droneGain.gain.value = 0.09;
    const droneFilter = this.ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 240;
    this.droneGain.connect(droneFilter).connect(this.musicGain);

    for (const freq of [55, 82.4, 116.5]) {
      const osc = this.ctx.createOscillator();
      osc.type = freq === 116.5 ? 'triangle' : 'sawtooth';
      osc.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.value = freq === 55 ? 0.55 : 0.22;
      osc.connect(g).connect(this.droneGain);
      osc.start();
    }
  }

  public update(dt: number, fear: number): void {
    if (!this.initialized || !this.ctx || this.ctx.state !== 'running') return;
    if (this.ambienceMode === 'silence') return;

    if (this.ambienceMode === 'dawn') {
      this.birdTimer -= dt;
      if (this.birdTimer <= 0) {
        this.birdTimer = 1.8 + Math.random() * 2.5;
        this.playDawnBird();
      }
      return;
    }

    if (this.ambienceMode === 'village' || this.ambienceMode === 'menu' || this.ambienceMode === 'forest') {
      this.cricketTimer -= dt;
      if (this.cricketTimer <= 0) {
        this.cricketTimer = 2.6 + Math.random() * 4.5;
        this.playCricket();
      }
    }

    if (this.ambienceMode === 'village' || this.ambienceMode === 'menu' || this.ambienceMode === 'pond') {
      this.frogTimer -= dt;
      if (this.frogTimer <= 0) {
        this.frogTimer = 5.5 + Math.random() * 7.5;
        this.playFrog();
      }
    }

    if (this.ambienceMode === 'forest' || this.ambienceMode === 'mansion' || fear > 50) {
      this.bambooCreakTimer -= dt;
      if (this.bambooCreakTimer <= 0) {
        this.bambooCreakTimer = 4.0 + Math.random() * 6.0;
        this.playBambooCreak();
      }
    }
  }

  private playDawnBird(): void {
    if (!this.ctx || !this.envGain) return;
    const now = this.ctx.currentTime;
    const base = 2100 + Math.random() * 900;
    for (let i = 0; i < 3; i++) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base, now + i * 0.14);
      osc.frequency.exponentialRampToValueAtTime(base * 1.28, now + i * 0.14 + 0.08);
      g.gain.setValueAtTime(0.0001, now + i * 0.14);
      g.gain.linearRampToValueAtTime(0.032, now + i * 0.14 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.14 + 0.11);
      osc.connect(g).connect(this.envGain);
      osc.start(now + i * 0.14);
      osc.stop(now + i * 0.14 + 0.12);
    }
  }

  private playCricket(): void {
    if (!this.ctx || !this.envGain) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(4200 + (i % 2) * 180, now + i * 0.08);
      g.gain.setValueAtTime(0.0001, now + i * 0.08);
      g.gain.linearRampToValueAtTime(0.018, now + i * 0.08 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.08 + 0.065);
      osc.connect(g).connect(this.envGain);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.07);
    }
  }

  private playFrog(): void {
    if (!this.ctx || !this.envGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(92, now + 0.22);
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 380;
    f.Q.value = 4;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.045, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
    osc.connect(f).connect(g).connect(this.envGain);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  private playBambooCreak(): void {
    if (!this.ctx || !this.envGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.45);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.04, now + 0.12);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
    osc.connect(g).connect(this.envGain);
    osc.start(now);
    osc.stop(now + 0.5);
  }

  public playFootstep(surface: 'mud' | 'wood' | 'water' = 'mud', isRunning = false, pan = 0): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const dest = this.createPanner(pan, this.sfxGain);

    if (surface === 'water') {
      // Filtered noise splash
      const len = Math.floor(this.ctx.sampleRate * 0.14);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 1150;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(isRunning ? 0.2 : 0.12, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      src.connect(f).connect(g).connect(dest);
      src.start(now);
      return;
    }

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = surface === 'wood' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(surface === 'wood' ? 165 : 95, now);
    osc.frequency.exponentialRampToValueAtTime(surface === 'wood' ? 62 : 36, now + 0.08);
    g.gain.setValueAtTime(isRunning ? 0.2 : 0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    osc.connect(g).connect(dest);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playBreathing(exhausted = false): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const dur = exhausted ? 0.55 : 0.42;
    const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.sin((i / ch.length) * Math.PI);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 680;
    f.Q.value = 2.4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(exhausted ? 0.12 : 0.07, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(f).connect(g).connect(this.sfxGain);
    src.start(now);
  }

  public playSchoolBell(pan = 0.5): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const dest = this.createPanner(pan, this.sfxGain);
    for (const freq of [528, 792, 1320]) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(freq === 528 ? 0.12 : 0.05, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);
      osc.connect(g).connect(dest);
      osc.start(now);
      osc.stop(now + 2.5);
    }
  }

  public playDistantDog(pan = -0.6): void {
    if (!this.ctx || !this.envGain) return;
    const now = this.ctx.currentTime;
    const dest = this.createPanner(pan, this.envGain);
    for (let i = 0; i < 2; i++) {
      const t0 = now + i * 0.34;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(280, t0);
      osc.frequency.exponentialRampToValueAtTime(165, t0 + 0.18);
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 520;
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.05, t0 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.2);
      osc.connect(f).connect(g).connect(dest);
      osc.start(t0);
      osc.stop(t0 + 0.22);
    }
  }

  public playLanternToggle(lit: boolean): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = lit ? 'sawtooth' : 'sine';
    osc.frequency.setValueAtTime(lit ? 520 : 280, now);
    osc.frequency.exponentialRampToValueAtTime(lit ? 180 : 90, now + 0.16);
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = lit ? 900 : 420;
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(f).connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playPickup(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    for (const [i, freq] of [392, 523.25].entries()) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.001, now + i * 0.08);
      g.gain.linearRampToValueAtTime(0.11, now + i * 0.08 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.24);
      osc.connect(g).connect(this.sfxGain);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.26);
    }
  }

  public playDoorCreak(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(195, now);
    osc.frequency.linearRampToValueAtTime(265, now + 0.35);
    osc.frequency.exponentialRampToValueAtTime(115, now + 0.72);
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 520;
    f.Q.value = 5;
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.14);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.76);
    osc.connect(f).connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.78);
  }

  public playThunder(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const dur = 2.6;
    const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / ch.length, 1.8);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(340, now);
    f.frequency.exponentialRampToValueAtTime(65, now + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.55, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(f).connect(g).connect(this.sfxGain);
    src.start(now);
  }

  public playHeartbeat(intensity: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const vol = 0.08 + intensity * 0.22;
    for (const [offset, freq] of [
      [0, 62],
      [0.18, 48],
    ] as [number, number][]) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + offset);
      osc.frequency.exponentialRampToValueAtTime(28, now + offset + 0.14);
      g.gain.setValueAtTime(vol, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.16);
      osc.connect(g).connect(this.sfxGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.17);
    }
  }

  public playStinger(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    for (const freq of [110, 155.56, 311.13]) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.88, now + 1.1);
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 780;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.095, now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
      osc.connect(f).connect(g).connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 1.2);
    }
  }

  public playNishiVoice(_textBn: string, pan = 0, _voiceVolume = 0.85): void {
    if (this.ctx && this.whisperGain) {
      const now = this.ctx.currentTime;
      const dest = this.createPanner(pan, this.whisperGain);

      const dur = 1.45;
      const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < ch.length; i++) {
        const env = Math.sin((i / ch.length) * Math.PI);
        ch[i] = (Math.random() * 2 - 1) * env * 0.22;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(920, now);
      f.frequency.linearRampToValueAtTime(540, now + dur);
      f.Q.value = 6.5;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.11, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      src.connect(f).connect(g).connect(dest);
      src.start(now);
    }
  }

  private createPanner(pan: number, fallback: AudioNode): AudioNode {
    if (this.ctx && this.ctx.createStereoPanner) {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      panner.connect(fallback);
      return panner;
    }
    return fallback;
  }

  public dispose(): void {
    try {
      if (this.ctx) {
        this.ctx.close().catch(() => {});
      }
    } catch {
      // ignore
    }
  }
}
