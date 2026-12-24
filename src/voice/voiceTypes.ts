import type { ChapterId } from '../game/types.ts';

export type VoiceCharacterId =
  | 'arif'
  | 'maya'
  | 'dadi'
  | 'boatman'
  | 'nishi'
  | 'narrator'
  | 'villager_male'
  | 'villager_female'
  | 'villager_elder';

export type VoiceEmotion =
  | 'normal'
  | 'happiness'
  | 'affection'
  | 'nostalgia'
  | 'sadness'
  | 'concern'
  | 'warning'
  | 'confusion'
  | 'fear'
  | 'panic'
  | 'crying'
  | 'whispering'
  | 'anger'
  | 'exhaustion'
  | 'suspense'
  | 'supernatural_calm';

export type NishiPerformanceStyle =
  | 'almost_human'
  | 'distant_calling'
  | 'soft_whisper'
  | 'emotional_manipulation'
  | 'unnaturally_calm'
  | 'unsettling_pauses'
  | 'crying_imitation'
  | 'distorted_whisper'
  | 'supernatural_layered'
  | 'final_encounter';

export type HorrorEffectPreset =
  | 'normal_human'
  | 'inner_monologue'
  | 'distant_voice'
  | 'behind_wall'
  | 'bamboo_whisper'
  | 'pond_reflection'
  | 'supernatural_imitation'
  | 'final_encounter'
  | 'nishi_mimic'
  | 'nishi_stalker'
  | 'nishi_wraith';

export type PrebuiltGeminiVoice = 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr';

export type VoiceGenerationStatus = 'pending' | 'generated' | 'failed' | 'missing';

export interface SpatialHint {
  x?: number;
  y?: number;
  z?: number;
  pan: number; // -1 left .. 0 center .. +1 right
  relativeToPlayer?: boolean;
  distance?: number;
}

export interface VoiceManifestEntry {
  id: string;
  speaker: VoiceCharacterId;
  imitating?: Exclude<VoiceCharacterId, 'nishi' | 'narrator'> | 'self';
  isInnerThought?: boolean;
  nishiForm?: 'mimic' | 'stalker' | 'wraith';
  generationTier?: number; // 1 (highest priority) .. 9 (optional ambience)
  displaySpeakerBn: string;
  displaySpeakerEn: string;
  chapter: ChapterId | 'global';
  scene: string;
  trigger: string;
  textBn: string;
  textEn: string;
  emotion: VoiceEmotion;
  speakingStyle: string;
  nishiStyle?: NishiPerformanceStyle;
  speakingSpeed: number; // 0.8 .. 1.15
  voiceName: PrebuiltGeminiVoice | string;
  model: 'gemini-3.8-flash-tts' | 'gemini-3.8-flash-lite-tts' | 'browser-speech-fallback';
  priority: 'cinematic' | 'story' | 'ambient';
  horrorPreset: HorrorEffectPreset;
  spatial: SpatialHint;
  audioPath: string; // e.g. /audio/voices/arif/arif_001.mp3
  durationSec: number; // 0 until measured from actual generated audio
  fileSizeBytes: number;
  contentHash: string;
  status: VoiceGenerationStatus;
  errorMessage?: string;
  updatedAt?: string;
}

export interface VoiceManifest {
  version: number;
  generatedAt: string;
  gameTitle: string;
  language: 'bn-BD';
  stats: {
    totalLines: number;
    generatedCount: number;
    pendingCount: number;
    failedCount: number;
    totalBytes: number;
    totalDurationSec: number;
  };
  entries: VoiceManifestEntry[];
}
