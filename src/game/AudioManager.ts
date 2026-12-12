import { AmbienceMode } from '../levels/LevelTypes';
import { GameSettings } from './types';

export type MusicState =
  | 'menu'
  | 'returning_home'
  | 'maya_memories'
  | 'dadi_warning'
  | 'nishi_presence'
  | 'bamboo_forest'
  | 'nishi_chase'
  | 'silent_pond'
  | 'forgotten_village'
  | 'zamindar_mansion'
  | 'final_call'
  | 'good_ending'
  | 'bad_ending'
  | 'ending_song'
  | 'nishi_lullaby'
  | 'silence';

const MUSIC_FILE_MAP: Record<Exclude<MusicState, 'silence'>, string> = {
  menu: 'main_theme.mp3',
  returning_home: 'returning_home.mp3',
  maya_memories: 'maya_memories.mp3',
  dadi_warning: 'dadi_warning.mp3',
  nishi_presence: 'nishi_presence.mp3',
  bamboo_forest: 'bamboo_forest.mp3',
  nishi_chase: 'nishi_chase.mp3',
  silent_pond: 'silent_pond.mp3',
  forgotten_village: 'forgotten_village.mp3',
  zamindar_mansion: 'zamindar_mansion.mp3',
  final_call: 'final_call.mp3',
  good_ending: 'good_ending.mp3',
  bad_ending: 'bad_ending.mp3',
  ending_song: 'ending_song.mp3',
  nishi_lullaby: 'nishi_lullaby.mp3',
};

/**
 * Adaptive Web Audio horror soundscape, Dynamic Music Director, & spatial SFX engine.
 * - Detects optional imported Google Flow Music tracks via /audio/music/music-manifest.json
 *   and crossfades smoothly between them (never fakes missing MP3s).
 * - Falls back seamlessly to expressive procedural Bengali atmospheric scoring & SFX.
 * - Features indoor tin-roof rain acoustics, dialogue ducking, reducedLoudSounds peak limiting,
 *   directional Nishi whispers, door knocking, window rattling, and multi-surface footsteps.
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
  private reducedLoudSounds = false;
  private indoorAcoustics = false;

  private rainGain: GainNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private umbrellaRainGain: GainNode | null = null;
  private umbrellaRainFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private droneGain: GainNode | null = null;
  private droneFilter: BiquadFilterNode | null = null;
  private musicState: MusicState = 'menu';
  private melodyTimer = 0;
  private availableMusicFiles = new Set<string>();
  private musicManifestChecked = false;
  private musicBuffers = new Map<string, AudioBuffer>();
  private activeTrackSource: AudioBufferSourceNode | null = null;
  private activeTrackGain: GainNode | null = null;
  private activeTrackName: string | null = null;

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
    this.reducedLoudSounds = Boolean(s.reducedLoudSounds);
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
    const musicScale = this.isDucking ? 0.4 : 1.0;
    const envScale = this.isDucking ? 0.55 : 1.0;
    const loudScale = this.reducedLoudSounds ? 0.72 : 1.0;
    this.masterGain.gain.setTargetAtTime(s.masterVolume, now, 0.05);
    this.musicGain.gain.setTargetAtTime(s.musicVolume * musicScale, now, 0.05);
    this.envGain.gain.setTargetAtTime(s.environmentVolume * envScale, now, 0.05);
    this.voiceGain.gain.setTargetAtTime(s.voiceVolume, now, 0.05);
    this.whisperGain.gain.setTargetAtTime(s.whisperVolume ?? s.voiceVolume, now, 0.05);
    this.sfxGain.gain.setTargetAtTime(s.sfxVolume * loudScale, now, 0.05);
  }

  private hidingAcoustics = false;

  public setIndoorAcoustics(indoor: boolean): void {
    if (this.indoorAcoustics === indoor) return;
    this.indoorAcoustics = indoor;
    this.refreshEnvironmentalAcoustics();
  }

  public setHidingTension(hiding: boolean): void {
    if (this.hidingAcoustics === hiding) return;
    this.hidingAcoustics = hiding;
    this.refreshEnvironmentalAcoustics();
  }

  private refreshEnvironmentalAcoustics(): void {
    if (!this.ctx || !this.rainFilter || !this.windGain) return;
    const now = this.ctx.currentTime;
    if (this.hidingAcoustics) {
      // Muffled close-quarters acoustics when tucked inside wardrobe, haystack, or under bed
      this.rainFilter.frequency.setTargetAtTime(520, now, 0.25);
      this.windGain.gain.setTargetAtTime(0.02, now, 0.25);
    } else if (this.indoorAcoustics) {
      // Muffled wind + resonant tin-roof rain patter when sheltered indoors
      this.rainFilter.frequency.setTargetAtTime(820, now, 0.35);
      this.windGain.gain.setTargetAtTime(0.03, now, 0.35);
    } else {
      this.setAmbienceMode(this.ambienceMode);
    }
  }

  /**
   * Modulates close-up fabric patter of monsoon raindrops striking Arif's open umbrella.
   */
  public setUmbrellaRainAudio(openAmount: number, rainIntensity: number): void {
    if (!this.ctx || !this.umbrellaRainGain || !this.umbrellaRainFilter) return;
    const now = this.ctx.currentTime;
    const clampedOpen = Math.max(0, Math.min(1, openAmount));
    const clampedRain = Math.max(0, Math.min(1, rainIntensity));
    const targetGain = clampedOpen * clampedRain * 0.16;
    this.umbrellaRainGain.gain.setTargetAtTime(targetGain, now, 0.12);
    this.umbrellaRainFilter.frequency.setTargetAtTime(1950 + clampedRain * 650, now, 0.15);
  }

  public playUmbrellaToggle(opening: boolean): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const dur = opening ? 0.24 : 0.2;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const t = i / len;
      const env = opening ? Math.sin(t * Math.PI) : Math.pow(1 - t, 1.3);
      ch[i] = (Math.random() * 2 - 1) * env * 0.45;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(opening ? 680 : 1280, now);
    f.frequency.exponentialRampToValueAtTime(opening ? 1450 : 520, now + dur);
    f.Q.value = 1.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(f).connect(g).connect(this.sfxGain);
    src.start(now);

    // Subtle metallic latch snap
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(opening ? 1680 : 1120, now + (opening ? 0.12 : 0.04));
    osc.frequency.exponentialRampToValueAtTime(420, now + (opening ? 0.16 : 0.08));
    og.gain.setValueAtTime(0.06, now + (opening ? 0.12 : 0.04));
    og.gain.exponentialRampToValueAtTime(0.001, now + (opening ? 0.17 : 0.09));
    osc.connect(og).connect(this.sfxGain);
    osc.start(now + (opening ? 0.12 : 0.04));
    osc.stop(now + (opening ? 0.18 : 0.1));
  }

  private async ensureMusicManifest(): Promise<void> {
    if (this.musicManifestChecked) return;
    this.musicManifestChecked = true;
    try {
      const res = await fetch('/audio/music/music-manifest.json', { cache: 'no-cache' });
      if (!res.ok) return;
      const data = (await res.json()) as { files?: string[] };
      if (Array.isArray(data.files)) {
        for (const f of data.files) {
          if (typeof f === 'string') this.availableMusicFiles.add(f);
        }
      }
    } catch {
      // Optional music manifest absent — continue with procedural Bengali score cleanly
    }
  }

  public setMusicState(state: MusicState): void {
    if (this.musicState === state) return;
    this.musicState = state;
    if (!this.ctx || !this.droneGain || !this.droneFilter) return;
    const now = this.ctx.currentTime;

    // Shape procedural atmospheric drone to match current emotional state
    if (state === 'silence') {
      this.droneGain.gain.setTargetAtTime(0.002, now, 0.6);
      this.fadeOutActiveTrack(0.6);
      return;
    }

    const isWarm = state === 'returning_home' || state === 'maya_memories' || state === 'good_ending' || state === 'ending_song';
    const isIntense = state === 'nishi_chase' || state === 'final_call';
    this.droneFilter.frequency.setTargetAtTime(isIntense ? 420 : isWarm ? 190 : 250, now, 0.5);
    this.droneGain.gain.setTargetAtTime(isIntense ? 0.19 : isWarm ? 0.05 : 0.1, now, 0.5);

    const filename = MUSIC_FILE_MAP[state];
    void this.ensureMusicManifest().then(() => {
      if (this.musicState !== state) return;
      if (this.availableMusicFiles.has(filename)) {
        void this.crossfadeToTrack(filename);
      } else {
        this.fadeOutActiveTrack(0.8);
      }
    });
  }

  private fadeOutActiveTrack(fadeSec: number): void {
    if (!this.ctx || !this.activeTrackSource || !this.activeTrackGain) return;
    const now = this.ctx.currentTime;
    const oldSrc = this.activeTrackSource;
    const oldGain = this.activeTrackGain;
    this.activeTrackSource = null;
    this.activeTrackGain = null;
    this.activeTrackName = null;
    try {
      oldGain.gain.cancelScheduledValues(now);
      oldGain.gain.setValueAtTime(oldGain.gain.value, now);
      oldGain.gain.linearRampToValueAtTime(0.0001, now + fadeSec);
      oldSrc.stop(now + fadeSec + 0.05);
    } catch {
      // ignore
    }
  }

  private async crossfadeToTrack(filename: string): Promise<void> {
    if (!this.ctx || !this.musicGain || this.activeTrackName === filename) return;
    let buf = this.musicBuffers.get(filename);
    if (!buf) {
      try {
        const res = await fetch(`/audio/music/${filename}`);
        if (!res.ok) return;
        const ab = await res.arrayBuffer();
        buf = await this.ctx.decodeAudioData(ab.slice(0));
        this.musicBuffers.set(filename, buf);
      } catch {
        return;
      }
    }
    this.fadeOutActiveTrack(1.1);
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.85, now + 1.2);
    src.connect(g).connect(this.musicGain);
    src.start(now);
    this.activeTrackSource = src;
    this.activeTrackGain = g;
    this.activeTrackName = filename;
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
      case 'river':
        // Calm monsoon river flow & soft afternoon breeze (minimal rain until docking)
        this.rainFilter.frequency.setTargetAtTime(760, now, 0.5);
        this.rainGain.gain.setTargetAtTime(0.055, now, 0.5);
        this.windGain.gain.setTargetAtTime(0.09, now, 0.5);
        this.droneGain.gain.setTargetAtTime(0.04, now, 0.6);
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

    // 1b. Umbrella canopy fabric rain patter bed (only audible when Arif holds open umbrella in rain)
    const umbSrc = this.ctx.createBufferSource();
    umbSrc.buffer = noiseBuf;
    umbSrc.loop = true;
    this.umbrellaRainFilter = this.ctx.createBiquadFilter();
    this.umbrellaRainFilter.type = 'bandpass';
    this.umbrellaRainFilter.frequency.value = 2200;
    this.umbrellaRainFilter.Q.value = 2.2;
    this.umbrellaRainGain = this.ctx.createGain();
    this.umbrellaRainGain.gain.value = 0.0001;
    umbSrc.connect(this.umbrellaRainFilter).connect(this.umbrellaRainGain).connect(this.envGain);
    umbSrc.start();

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

    // 3. Dark Bengali horror atmospheric drone / tanpura foundation
    this.droneGain = this.ctx.createGain();
    this.droneGain.gain.value = 0.09;
    this.droneFilter = this.ctx.createBiquadFilter();
    this.droneFilter.type = 'lowpass';
    this.droneFilter.frequency.value = 240;
    this.droneGain.connect(this.droneFilter).connect(this.musicGain);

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

    if (this.ambienceMode === 'dawn' || this.ambienceMode === 'river') {
      this.birdTimer -= dt;
      if (this.birdTimer <= 0) {
        this.birdTimer = this.ambienceMode === 'river' ? 3.2 + Math.random() * 3.8 : 1.8 + Math.random() * 2.5;
        this.playDawnBird();
      }
      if (this.ambienceMode === 'dawn') return;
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

    // Subtle procedural Bengali bansuri/dotara motif when no imported MP3 track is active
    if (!this.activeTrackSource && this.musicState !== 'silence') {
      this.melodyTimer -= dt;
      if (this.melodyTimer <= 0) {
        this.playProceduralMusicMotif();
        this.melodyTimer =
          this.musicState === 'nishi_chase' || this.musicState === 'final_call'
            ? 0.65
            : this.musicState === 'maya_memories' || this.musicState === 'returning_home' || this.musicState === 'good_ending'
              ? 2.8
              : 4.8;
      }
    }
  }

  private playProceduralMusicMotif(): void {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    if (this.musicState === 'nishi_chase' || this.musicState === 'final_call') {
      // Rhythmic chase percussion pulse
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(92, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + 0.22);
      g.gain.setValueAtTime(this.reducedLoudSounds ? 0.14 : 0.22, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      osc.connect(g).connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.28);
      return;
    }

    // Gentle Bengali Bhairavi / Bhatiyali flute-like note for nostalgia & memories
    const warmScale = [293.66, 329.63, 392.0, 440.0, 523.25];
    const eerieScale = [220.0, 233.08, 293.66, 311.13];
    const isWarm =
      this.musicState === 'returning_home' ||
      this.musicState === 'maya_memories' ||
      this.musicState === 'good_ending' ||
      this.musicState === 'ending_song';
    const pool = isWarm ? warmScale : eerieScale;
    const freq = pool[Math.floor(Math.random() * pool.length)];

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = isWarm ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    const dur = isWarm ? 2.1 : 1.7;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(isWarm ? 0.055 : 0.028, now + 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g).connect(this.musicGain);
    osc.start(now);
    osc.stop(now + dur + 0.05);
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

  public playFootstep(
    surface: 'mud' | 'wood' | 'water' | 'grass' | 'concrete' | 'bamboo' | 'stone' = 'mud',
    isRunning = false,
    pan = 0,
  ): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const dest = this.createPanner(pan, this.sfxGain);

    if (surface === 'water') {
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

    if (surface === 'grass') {
      const len = Math.floor(this.ctx.sampleRate * 0.11);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        ch[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI) * 0.65;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 1850;
      f.Q.value = 1.4;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(isRunning ? 0.13 : 0.08, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      src.connect(f).connect(g).connect(dest);
      src.start(now);
      return;
    }

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = surface === 'wood' || surface === 'bamboo' || surface === 'concrete' ? 'triangle' : 'sine';
    const startFreq =
      surface === 'wood'
        ? 165
        : surface === 'concrete'
          ? 245
          : surface === 'bamboo'
            ? 210
            : surface === 'stone'
              ? 185
              : 95;
    const endFreq = surface === 'concrete' ? 92 : surface === 'wood' || surface === 'bamboo' ? 62 : 36;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + (surface === 'concrete' ? 0.055 : 0.08));
    g.gain.setValueAtTime(isRunning ? 0.2 : 0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (surface === 'concrete' ? 0.065 : 0.095));
    osc.connect(g).connect(dest);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playOarSplash(pan = 0.25): void {
    if (!this.ctx || !this.envGain) return;
    const now = this.ctx.currentTime;
    const dest = this.createPanner(pan, this.envGain);
    const dur = 0.42;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const t = i / len;
      ch[i] = (Math.random() * 2 - 1) * Math.sin(t * Math.PI) * 0.55;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(620, now);
    f.frequency.exponentialRampToValueAtTime(290, now + dur);
    f.Q.value = 1.4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(f).connect(g).connect(dest);
    src.start(now);
  }

  public playSwitchClick(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1450, now);
    osc.frequency.exponentialRampToValueAtTime(380, now + 0.032);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc.connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  public playWaterDrink(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 2; i++) {
      const t0 = now + i * 0.24;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(280 + i * 35, t0);
      osc.frequency.exponentialRampToValueAtTime(520, t0 + 0.12);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.075, t0 + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.16);
      osc.connect(g).connect(this.sfxGain);
      osc.start(t0);
      osc.stop(t0 + 0.18);
    }
  }

  public playClothRustle(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const dur = 0.28;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI) * 0.35;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 950;
    f.Q.value = 1.2;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(f).connect(g).connect(this.sfxGain);
    src.start(now);
  }

  public playDoorKnock(pan = 0.5): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const dest = this.createPanner(pan, this.sfxGain);
    for (let i = 0; i < 3; i++) {
      const t0 = now + i * 0.28;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(145, t0);
      osc.frequency.exponentialRampToValueAtTime(52, t0 + 0.08);
      g.gain.setValueAtTime(this.reducedLoudSounds ? 0.14 : 0.24, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.11);
      osc.connect(g).connect(dest);
      osc.start(t0);
      osc.stop(t0 + 0.12);
    }
  }

  public playWindowRattle(pan = -0.4): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const dest = this.createPanner(pan, this.sfxGain);
    for (let i = 0; i < 4; i++) {
      const t0 = now + i * 0.075;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(280 + (i % 2) * 70, t0);
      osc.frequency.exponentialRampToValueAtTime(95, t0 + 0.06);
      g.gain.setValueAtTime(0.09, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.065);
      osc.connect(g).connect(dest);
      osc.start(t0);
      osc.stop(t0 + 0.07);
    }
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
    g.gain.setValueAtTime(this.reducedLoudSounds ? 0.28 : 0.55, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(f).connect(g).connect(this.sfxGain);
    src.start(now);
  }

  public playHeartbeat(intensity: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const vol = (0.08 + intensity * 0.22) * (this.reducedLoudSounds ? 0.65 : 1.0);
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
      g.gain.linearRampToValueAtTime(this.reducedLoudSounds ? 0.05 : 0.095, now + 0.08);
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
