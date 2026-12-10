import { GameSettings } from './types';

/**
 * 100% Procedural Web Audio API horror soundscape & voice synthesizer.
 * Generates monsoon rain, wind, rural crickets, frogs, footsteps, wooden creaks,
 * thunder, heartbeats, lantern ignition, ambient horror drone, and eerie stereo Nishi whispers.
 */
export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private envGain: GainNode | null = null;
  private voiceGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;

  private rainGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private droneGain: GainNode | null = null;

  private initialized = false;
  private cricketTimer = 0;
  private frogTimer = 0;
  private bambooCreakTimer = 0;
  private ambienceMode: 'menu' | 'village' | 'house' | 'forest' | 'silence' = 'menu';

  public init(settings: GameSettings): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      this.applySettings(settings);
      return;
    }

    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.envGain = this.ctx.createGain();
      this.voiceGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();

      this.musicGain.connect(this.masterGain);
      this.envGain.connect(this.masterGain);
      this.voiceGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.startAmbientBeds();
      this.initialized = true;
      this.applySettings(settings);
    } catch {
      // Gracefully degrade if Web Audio is blocked
    }
  }

  public applySettings(s: GameSettings): void {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.envGain || !this.voiceGain || !this.sfxGain) {
      return;
    }
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(s.masterVolume, now, 0.05);
    this.musicGain.gain.setTargetAtTime(s.musicVolume, now, 0.05);
    this.envGain.gain.setTargetAtTime(s.environmentVolume, now, 0.05);
    this.voiceGain.gain.setTargetAtTime(s.voiceVolume, now, 0.05);
    this.sfxGain.gain.setTargetAtTime(s.sfxVolume, now, 0.05);
  }

  public setAmbienceMode(mode: 'menu' | 'village' | 'house' | 'forest' | 'silence'): void {
    this.ambienceMode = mode;
    if (!this.ctx || !this.rainGain || !this.windGain || !this.droneGain) return;
    const now = this.ctx.currentTime;

    if (mode === 'silence') {
      this.rainGain.gain.setTargetAtTime(0.015, now, 0.6);
      this.windGain.gain.setTargetAtTime(0.01, now, 0.6);
      this.droneGain.gain.setTargetAtTime(0.06, now, 0.6);
    } else if (mode === 'house') {
      // Rain muted slightly as if pattering on a tin roof overhead
      this.rainGain.gain.setTargetAtTime(0.11, now, 0.5);
      this.windGain.gain.setTargetAtTime(0.04, now, 0.5);
      this.droneGain.gain.setTargetAtTime(0.09, now, 0.5);
    } else if (mode === 'forest') {
      this.rainGain.gain.setTargetAtTime(0.22, now, 0.5);
      this.windGain.gain.setTargetAtTime(0.18, now, 0.5);
      this.droneGain.gain.setTargetAtTime(0.14, now, 0.5);
    } else {
      this.rainGain.gain.setTargetAtTime(0.14, now, 0.5);
      this.windGain.gain.setTargetAtTime(0.08, now, 0.5);
      this.droneGain.gain.setTargetAtTime(0.09, now, 0.5);
    }
  }

  private startAmbientBeds(): void {
    if (!this.ctx || !this.envGain || !this.musicGain) return;

    // Create 3-second brown/pink noise buffer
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

    // 1. Rain on foliage / tin roof bed
    const rainSrc = this.ctx.createBufferSource();
    rainSrc.buffer = noiseBuf;
    rainSrc.loop = true;
    const rainFilter = this.ctx.createBiquadFilter();
    rainFilter.type = 'bandpass';
    rainFilter.frequency.value = 1350;
    rainFilter.Q.value = 0.7;
    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0.14;
    rainSrc.connect(rainFilter).connect(this.rainGain).connect(this.envGain);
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

    // 3. Dark Bengali horror atmospheric drone (minor second / fifth)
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

    // Rural Bangladesh night crickets & frogs
    if (this.ambienceMode === 'village' || this.ambienceMode === 'menu' || this.ambienceMode === 'forest') {
      this.cricketTimer -= dt;
      if (this.cricketTimer <= 0) {
        this.cricketTimer = 2.6 + Math.random() * 4.5;
        this.playCricket();
      }
    }

    if (this.ambienceMode === 'village' || this.ambienceMode === 'menu') {
      this.frogTimer -= dt;
      if (this.frogTimer <= 0) {
        this.frogTimer = 5.5 + Math.random() * 7.5;
        this.playFrog();
      }
    }

    if (this.ambienceMode === 'forest' || fear > 50) {
      this.bambooCreakTimer -= dt;
      if (this.bambooCreakTimer <= 0) {
        this.bambooCreakTimer = 4.0 + Math.random() * 6.0;
        this.playBambooCreak();
      }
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

  public playFootstep(isWood = false, isRunning = false): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = isWood ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(isWood ? 155 : 95, now);
    osc.frequency.exponentialRampToValueAtTime(isWood ? 62 : 38, now + 0.08);
    g.gain.setValueAtTime(isRunning ? 0.2 : 0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    osc.connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.1);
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
    // Unsettling dissonant horror sting
    for (const freq of [110, 155.56, 311.13]) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.88, now + 1.1);
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 820;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.11, now + 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
      osc.connect(f).connect(g).connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 1.2);
    }
  }

  /**
   * Plays an eerie stereo-panned supernatural whisper + optional browser Bengali SpeechSynthesis.
   */
  public playNishiVoice(textBn: string, pan = 0, voiceVolume = 0.85): void {
    // 1. Always synthesize eerie breathy whisper chord via Web Audio API
    if (this.ctx && this.voiceGain) {
      const now = this.ctx.currentTime;
      const panner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
      if (panner) {
        panner.pan.value = Math.max(-1, Math.min(1, pan));
        panner.connect(this.voiceGain);
      }
      const dest = panner ?? this.voiceGain;

      // Breathy formant whisper
      const dur = 1.65;
      const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < ch.length; i++) {
        const env = Math.sin((i / ch.length) * Math.PI);
        ch[i] = (Math.random() * 2 - 1) * env * 0.4;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(980, now);
      f.frequency.linearRampToValueAtTime(620, now + dur);
      f.Q.value = 6.5;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.24, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      src.connect(f).connect(g).connect(dest);
      src.start(now);

      // Haunting vocal sine echo
      const vOsc = this.ctx.createOscillator();
      const vGain = this.ctx.createGain();
      vOsc.type = 'sine';
      vOsc.frequency.setValueAtTime(370, now);
      vOsc.frequency.exponentialRampToValueAtTime(295, now + 1.4);
      vGain.gain.setValueAtTime(0.001, now);
      vGain.gain.linearRampToValueAtTime(0.065, now + 0.25);
      vGain.gain.exponentialRampToValueAtTime(0.001, now + 1.5);
      vOsc.connect(vGain).connect(dest);
      vOsc.start(now);
      vOsc.stop(now + 1.55);
    }

    // 2. Gracefully attempt Bengali Web Speech synthesis if a Bengali voice exists on the device
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window && voiceVolume > 0.05) {
        const voices = window.speechSynthesis.getVoices();
        const bnVoice = voices.find((v) => v.lang.toLowerCase().startsWith('bn'));
        if (bnVoice) {
          window.speechSynthesis.cancel();
          const utt = new SpeechSynthesisUtterance(textBn);
          utt.voice = bnVoice;
          utt.lang = 'bn-BD';
          utt.rate = 0.72;
          utt.pitch = 0.85;
          utt.volume = Math.min(1, voiceVolume * 0.75);
          window.speechSynthesis.speak(utt);
        }
      }
    } catch {
      // Safe fallback: synthesized whisper + subtitles already handle everything
    }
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
