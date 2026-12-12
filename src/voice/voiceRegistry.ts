import {
  HorrorEffectPreset,
  NishiPerformanceStyle,
  PrebuiltGeminiVoice,
  VoiceCharacterId,
  VoiceEmotion,
} from './voiceTypes';

export interface CharacterVoiceProfile {
  id: VoiceCharacterId;
  nameBn: string;
  nameEn: string;
  voiceName: PrebuiltGeminiVoice;
  ageRole: string;
  basePersonaStyle: string;
  folder: string;
  defaultModel: 'gemini-3.8-flash-tts' | 'gemini-3.8-flash-lite-tts';
}

/**
 * Centralized Character Voice Registry for NISHI: The Midnight Call.
 * Every character keeps the same Gemini prebuilt voice identity across all 6 chapters.
 * When Nishi imitates Maya, Dadi, or Arif, Nishi automatically inherits that character's voiceName!
 */
export const CHARACTER_VOICE_REGISTRY: Record<VoiceCharacterId, CharacterVoiceProfile> = {
  arif: {
    id: 'arif',
    nameBn: 'আরিফ',
    nameEn: 'Arif',
    voiceName: 'Puck',
    ageRole: 'Young Bangladeshi male (~24 years old)',
    basePersonaStyle:
      'Natural Bangladeshi Dhaka/rural conversational Bengali young man, ~24 years old, warm grounded tone, slightly tired and emotionally expressive, authentic Bangladeshi pronunciation, subtle realistic breathing, never theatrical or robotic',
    folder: 'arif',
    defaultModel: 'gemini-3.8-flash-tts',
  },
  maya: {
    id: 'maya',
    nameBn: 'মায়া',
    nameEn: 'Maya',
    voiceName: 'Kore',
    ageRole: 'Young Bangladeshi female',
    basePersonaStyle:
      'Natural Bangladeshi young woman speaking authentic conversational Bangla, soft, warm, affectionate, nostalgic and slightly melancholic, deeply human, gentle natural cadence without melodrama',
    folder: 'maya',
    defaultModel: 'gemini-3.8-flash-tts',
  },
  dadi: {
    id: 'dadi',
    nameBn: 'দাদি',
    nameEn: 'Grandmother (Dadi)',
    voiceName: 'Zephyr',
    ageRole: 'Elderly Bangladeshi village woman',
    basePersonaStyle:
      'Elderly Bangladeshi village grandmother speaking authentic rural Bangla, warm, caring, slower measured pace, gentle age-weathered tremor, deeply earnest and quietly frightening when issuing warnings, completely natural',
    folder: 'dadi',
    defaultModel: 'gemini-3.8-flash-tts',
  },
  boatman: {
    id: 'boatman',
    nameBn: 'বুড়ো মাঝি',
    nameEn: 'Old Boatman',
    voiceName: 'Charon',
    ageRole: 'Elderly Bangladeshi rural boatman',
    basePersonaStyle:
      'Elderly Bangladeshi river boatman speaking grounded rural Bangla, deep weathered calm voice, slow deliberate rhythm, quiet mystery and folk wisdom, completely natural without overacting',
    folder: 'boatman',
    defaultModel: 'gemini-3.8-flash-tts',
  },
  narrator: {
    id: 'narrator',
    nameBn: 'কথক',
    nameEn: 'Narrator',
    voiceName: 'Fenrir',
    ageRole: 'Cinematic Bengali horror narrator',
    basePersonaStyle:
      'Deep controlled Bangladeshi Bengali narrator, hushed cinematic storytelling cadence, natural pauses, atmospheric restraint, clear authentic Bangla diction',
    folder: 'narrator',
    defaultModel: 'gemini-3.8-flash-tts',
  },
  nishi: {
    id: 'nishi',
    nameBn: 'নিশি',
    nameEn: 'Nishi',
    voiceName: 'Kore',
    ageRole: 'Supernatural Bengali folklore entity mimicking loved ones',
    basePersonaStyle:
      'Supernatural Bengali folklore voice imitating a familiar human loved one in natural Bangladeshi Bangla, hauntingly intimate and believable with subtle eerie pauses',
    folder: 'nishi',
    defaultModel: 'gemini-3.8-flash-tts',
  },
};

export const EMOTION_STYLE_MAP: Record<VoiceEmotion, string> = {
  normal: 'calm, natural conversational delivery, steady breath',
  happiness: 'gentle warmth and faint relief',
  affection: 'tender, heartfelt, emotionally close',
  nostalgia: 'soft, wistful, remembering childhood warmth',
  sadness: 'quiet grief, heavy heart, lowered energy',
  concern: 'worried, protective, sincere unease',
  warning: 'hushed urgency, grave sincerity, low steady caution',
  confusion: 'hesitant, puzzled, uneven natural pause',
  fear: 'tight breath, trembling quiet apprehension, nervous pacing',
  panic: 'breathless urgency, frightened adrenaline, fast tense delivery',
  crying: 'fragile voice on the verge of tears, restrained sobbing breath',
  whispering: 'intimate hushed whisper, close to ear, airy quiet articulation',
  anger: 'sharp desperate intensity, tense breath',
  exhaustion: 'weary, winded, slightly strained quiet speech',
  suspense: 'guarded hushed tension, listening carefully in the dark',
  supernatural_calm: 'unnaturally serene, slow eerily smooth cadence with subtle stillness',
};

export const NISHI_STYLE_DESCRIPTIONS: Record<NishiPerformanceStyle, string> = {
  almost_human: 'almost indistinguishable from a real worried human loved one calling through rain',
  distant_calling: 'calling gently from across mist and dark trees, pleading softly',
  soft_whisper: 'intimate eerie whisper right behind the listener’s shoulder, breathy and hushed',
  emotional_manipulation: 'tender, guilt-inducing, pleading affection masking cold emptiness',
  unnaturally_calm: 'unnervingly calm, flat serenity with slightly too-long pauses between words',
  unsettling_pauses: 'familiar cadence broken by subtle unnatural silences',
  crying_imitation: 'fragile trembling fake crying meant to lure compassion in the dark',
  distorted_whisper: 'cold raspy low whisper with menacing quiet precision',
  supernatural_layered: 'chilling resonant authority, ancient sorrow mixed with eerie hunger',
  final_encounter: 'intense haunting final confrontation, ancient Bengali grief and supernatural dread, crisp Bangla pronunciation',
};

/**
 * Resolves the exact Gemini voice ID for any speaker, ensuring Nishi always
 * uses the imitated character's authentic voice!
 */
export function resolveGeminiVoice(
  speaker: VoiceCharacterId,
  imitating?: 'arif' | 'maya' | 'dadi' | 'boatman' | 'self',
): PrebuiltGeminiVoice {
  if (speaker === 'nishi' && imitating && imitating !== 'self') {
    return CHARACTER_VOICE_REGISTRY[imitating].voiceName;
  }
  return CHARACTER_VOICE_REGISTRY[speaker].voiceName;
}

/**
 * Automatic contextual emotion detection from Bengali text, speaker, chapter, and scene.
 */
export function inferEmotionFromContext(params: {
  speaker: VoiceCharacterId;
  textBn: string;
  scene: string;
  isWhisper?: boolean;
  isChase?: boolean;
}): VoiceEmotion {
  const { speaker, textBn, scene, isWhisper, isChase } = params;
  const s = scene.toLowerCase();

  if (isChase || textBn.includes('দৌড়াও') || textBn.includes('পালাবি')) {
    return speaker === 'nishi' ? 'anger' : 'panic';
  }
  if (speaker === 'nishi') {
    if (textBn.includes('ভয় পাচ্ছি') || textBn.includes('ফেলে চলে গেলি')) return 'crying';
    if (textBn.includes('উত্তর দিয়েছ') || textBn.includes('আসছি')) return 'supernatural_calm';
    return isWhisper ? 'whispering' : 'supernatural_calm';
  }
  if (speaker === 'dadi') {
    if (textBn.includes('উত্তর দিবি না') || textBn.includes('সতর্কতা')) return 'warning';
    return 'affection';
  }
  if (speaker === 'boatman') {
    return 'warning';
  }
  if (speaker === 'maya') {
    if (textBn.includes('বাঁচাতে') || textBn.includes('সত্য')) return 'sadness';
    if (textBn.includes('ভয় পাস না')) return 'affection';
    return 'nostalgia';
  }
  if (speaker === 'narrator') {
    if (s.includes('dawn') || s.includes('good') || s.includes('secret')) return 'nostalgia';
    return 'suspense';
  }
  // Arif context inference
  if (textBn.includes('?!') || textBn.includes('কী করে') || textBn.includes('কী ছিল')) return 'fear';
  if (textBn.includes('!!')) return 'panic';
  if (textBn.includes('ছোটবেলায়') || textBn.includes('দোকান')) return 'nostalgia';
  if (textBn.includes('পেয়ে গেছি') || textBn.includes('খুলেছে')) return 'concern';
  if (textBn.includes('সাবধানে') || textBn.includes('অদ্ভুত') || textBn.includes('নিস্তব্ধ')) return 'suspense';
  if (s.includes('prologue')) return 'normal';
  return 'confusion';
}

/**
 * Builds clean studio acting direction string for Gemini `speechMetadata.style`.
 * Directions are passed separately from `text` so the model speaks ONLY the Bengali transcript.
 */
export function buildGeminiStylePrompt(params: {
  speaker: VoiceCharacterId;
  imitating?: 'arif' | 'maya' | 'dadi' | 'boatman' | 'self';
  emotion: VoiceEmotion;
  nishiStyle?: NishiPerformanceStyle;
  isInnerThought?: boolean;
}): string {
  const baseProfile =
    params.speaker === 'nishi' && params.imitating && params.imitating !== 'self'
      ? CHARACTER_VOICE_REGISTRY[params.imitating]
      : CHARACTER_VOICE_REGISTRY[params.speaker];

  const emotionDesc = EMOTION_STYLE_MAP[params.emotion];
  const nishiDesc = params.nishiStyle ? `; supernatural imitation nuance: ${NISHI_STYLE_DESCRIPTIONS[params.nishiStyle]}` : '';
  const innerThoughtDesc = params.isInnerThought
    ? '; delivery: quiet, intimate, reflective inner monologue spoken close to the mind in hushed natural Bangladeshi Bengali, subdued breath, deeply personal, never loud or theatrical'
    : '';

  return `${baseProfile.basePersonaStyle}; emotion: ${emotionDesc}${innerThoughtDesc}${nishiDesc}. Clean studio voice recording, speak exact Bangladeshi Bengali naturally with no background sound.`;
}

/**
 * Maps chapter & context to the appropriate real-time Web Audio Horror FX preset.
 */
export function inferHorrorPreset(params: {
  speaker: VoiceCharacterId;
  chapter: string;
  scene: string;
  isWhisper?: boolean;
  isInnerThought?: boolean;
}): HorrorEffectPreset {
  const { speaker, chapter, scene, isWhisper, isInnerThought } = params;
  if (speaker === 'arif' && isInnerThought) {
    return 'inner_monologue';
  }
  if (speaker === 'nishi') {
    if (chapter === 'chapter6' || scene.includes('final')) return 'final_encounter';
    if (chapter === 'chapter1' && scene.includes('door')) return 'behind_wall';
    if (chapter === 'chapter2') return 'bamboo_whisper';
    if (chapter === 'chapter3') return 'pond_reflection';
    return 'supernatural_imitation';
  }
  if (speaker === 'maya' && (chapter === 'chapter3' || scene.includes('echo') || scene.includes('diary'))) {
    return chapter === 'chapter3' ? 'pond_reflection' : 'distant_voice';
  }
  if (isWhisper) return 'bamboo_whisper';
  if (chapter === 'chapter5') return 'pond_reflection';
  return 'normal_human';
}
