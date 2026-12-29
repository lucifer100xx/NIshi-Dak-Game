import type { MissionGuide } from './MissionGuide';
export type GameState =
  | 'MENU'
  | 'LOADING'
  | 'CUTSCENE'
  | 'PLAYING'
  | 'PAUSED'
  | 'DEAD'
  | 'CHAPTER_COMPLETE'
  | 'ENDING';

export type ChapterId =
  | 'prologue'
  | 'chapter1'
  | 'chapter2'
  | 'chapter3'
  | 'chapter4'
  | 'chapter5'
  | 'chapter6';

export type EffectiveGraphicsQuality = 'low' | 'medium' | 'high' | 'cinematic';
export type GraphicsQuality = EffectiveGraphicsQuality | 'auto';
export type DifficultyMode = 'story' | 'normal' | 'nightmare';
export type Language = 'bn' | 'en';
export type EndingType = 'good' | 'bad' | 'secret';

// V5.1 Immersion & Realism Types
export type ArifOutfitId = 'arrival' | 'indoor' | 'sleeping' | 'morning' | 'exploration';
export type UmbrellaVisualState = 'stowed' | 'opening' | 'open' | 'closing' | 'parked_home';
export type BackpackVisualState = 'worn' | 'boat_beside' | 'placed_home' | 'hidden';
export type CharacterPostureState =
  | 'standing'
  | 'walking'
  | 'running'
  | 'crouching'
  | 'hiding'
  | 'sitting'
  | 'sleeping'
  | 'waking'
  | 'boat_seated'
  | 'pickup_backpack';
export type CharacterEmotionState = 'calm' | 'fear' | 'sadness' | 'confusion' | 'exhaustion';
export type FootstepSurface = 'mud' | 'grass' | 'wood' | 'concrete' | 'water' | 'bamboo' | 'stone';
export type VoiceFallbackMode = 'auto' | 'mp3_only' | 'subtitles_only';
export type HidingSpotType = 'enclosed' | 'cover';

// V5.4 Ultimate Horror, Character & Cinematic Types
export type NishiForm = 'mimic' | 'stalker' | 'wraith';
export type FearTier = 'low' | 'moderate' | 'high' | 'extreme';

export interface LoadingProgressHUD {
  chapter: ChapterId;
  percent: number;
  stage: LocalizedText;
  tip: LocalizedText;
}

export interface VoiceDiagnosticsSnapshot {
  manifestLoaded: boolean;
  totalLines: number;
  generatedMp3Count: number;
  pendingCount: number;
  fallbackMode: VoiceFallbackMode;
  browserSpeechSupported: boolean;
  bengaliSpeechVoiceAvailable: boolean;
  bengaliSpeechVoiceName: string | null;
  lastPlayedId: string | null;
  lastPlaybackMode: 'mp3' | 'speech_fallback' | 'subtitle_only' | 'none';
  lastFallbackReason: string | null;
}

export interface AppearanceSaveState {
  outfit: ArifOutfitId;
  wetness: number; // 0..1 rain-soaked intensity
  dirtWear: number; // 0..1 post-encounter wear & mud
  umbrellaAvailable: boolean;
  umbrellaState: UmbrellaVisualState;
  backpackState: BackpackVisualState;
}

export type EnemyState =
  | 'DORMANT'
  | 'OBSERVING'
  | 'STALKING'
  | 'LISTENING'
  | 'INVESTIGATING'
  | 'SEARCHING'
  | 'LURING'
  | 'AMBUSH_WARNING'
  | 'CHASING'
  | 'RETREATING';

export type VoiceCategory = 'genuine' | 'memory_echo' | 'nishi_imitation';

export interface LocalizedText {
  bn: string;
  en: string;
}

export type CinematicLetterboxMode = 'auto' | 'on' | 'off';

export interface TouchLayoutOffsets {
  joystickX: number;
  joystickY: number;
  actionsX: number;
  actionsY: number;
}

export interface GameSettings {
  graphics: GraphicsQuality;
  difficulty: DifficultyMode;
  resolutionScale: number; // 0.6 to 1.0
  brightness: number; // 0.7 to 1.5
  masterVolume: number; // 0 to 1
  musicVolume: number;
  environmentVolume: number;
  voiceVolume: number;
  whisperVolume: number;
  horrorEffectsVolume: number;
  sfxVolume: number;
  language: Language;
  subtitles: boolean;
  subtitleSize: 'small' | 'normal' | 'large' | 'xlarge';
  subtitleBgOpacity: number; // 0.35 to 0.95
  cinematicLetterbox: CinematicLetterboxMode;
  startInFullscreen: boolean;
  mobileFpsTarget: 30 | 60;
  directionalCues: boolean;
  guidanceEnabled: boolean;
  cameraShake: boolean;
  reducedFlashing: boolean;
  reducedLoudSounds: boolean;
  reducedHorrorIntensity: boolean;
  touchSensitivity: number; // 0.5 to 1.5
  touchControlSize: 'compact' | 'normal' | 'large';
  joystickSize: number; // 0.75 to 1.35
  actionButtonSize: number; // 0.8 to 1.35
  hudScale: number; // 0.75 to 1.25
  touchOpacity: number; // 0.35 to 1.0
  cameraSensitivity: number; // 0.4 to 2.0
  invertCameraY: boolean;
  leftHandedMode: boolean;
  floatingJoystick: boolean;
  touchVibration: boolean;
  touchDeadZone: number; // 0.06 to 0.28
  touchSprintToggle: boolean;
  forceTouchControls: boolean;
  touchLayoutOffsets: TouchLayoutOffsets;
  voiceFallbackMode: VoiceFallbackMode;
}

export type ItemCategory =
  | 'survival'
  | 'key'
  | 'photograph'
  | 'diary'
  | 'evidence'
  | 'personal';

export interface InventoryItem {
  id: string;
  name: LocalizedText;
  description: LocalizedText;
  category: ItemCategory;
  quantity?: number;
  readableText?: LocalizedText;
  usable?: boolean;
  chapterFound?: ChapterId;
}

export interface JournalEntry {
  id: string;
  chapter: ChapterId;
  title: LocalizedText;
  body: LocalizedText;
}

export interface EvidenceNode {
  id: string;
  title: LocalizedText;
  summary: LocalizedText;
  linksTo: string[];
  requiredFlag: keyof StoryFlags;
}

export type AchievementId =
  | 'first_call'
  | 'into_darkness'
  | 'silent_survivor'
  | 'never_answer'
  | 'keeper_of_flame'
  | 'forgotten_memories'
  | 'new_dawn'
  | 'complete_truth';

export interface AchievementDef {
  id: AchievementId;
  title: LocalizedText;
  description: LocalizedText;
}

export interface StoryFlags {
  // Prologue & Ch 1 (including V5.1 opening boat arrival & residence daily life)
  boatArrivalCompleted: boolean;
  spokeToBoatman: boolean;
  spokeToDadi: boolean;
  guidedSleepCompleted: boolean;
  houseLampOn: boolean;
  houseWindowOpen: boolean;
  freshenedUp: boolean;
  drankWater: boolean;
  gotLantern: boolean;
  gotMatches: boolean;
  gotKerosene: boolean;
  lanternLit: boolean;
  readDiary: boolean;
  checkedWindow: boolean;
  foundBackyardKey: boolean;
  unlockedBackDoor: boolean;
  examinedFootprints: boolean;
  // Voice tracking
  answeredNishiCount: number;
  ignoredNishiCount: number;
  trustedGenuineVoices: number;
  // Ch 2
  forestPathChosen: 'none' | 'footprints' | 'voice' | 'lantern';
  foundMayaPhoto: boolean;
  foundGateKey: boolean;
  unlockedForestGate: boolean;
  chaseStarted: boolean;
  escapedForest: boolean;
  // Ch 3 — The Silent Pond
  foundPondPhoto: boolean;
  foundMayaBracelet: boolean;
  inspectedPondBoat: boolean;
  solvedReflectionPuzzle: boolean;
  reflectionHorrorTriggered: boolean;
  escapedPond: boolean;
  // Ch 4 — The Forgotten Village
  foundMissingRecords: boolean;
  foundSchoolDiary: boolean;
  solvedPhotoSequence: boolean;
  foundSchoolKey: boolean;
  foundMansionMap: boolean;
  escapedVillage: boolean;
  // Ch 5 — The Cursed Zamindar Mansion
  solvedPortraitPuzzle: boolean;
  brokeCorridorLoop: boolean;
  corridorLoopsCount: number;
  solvedMansionSeal: boolean;
  foundMayaFinalDiary: boolean;
  foundZamindarChronicle: boolean;
  escapedMansion: boolean;
  // Ch 6 — The Final Call
  passedFinalIllusion: boolean;
  completedFinalEscape: boolean;
  finalChoice: 'none' | 'reject' | 'follow' | 'truth';
  // Gameplay stats for achievements
  usedKeroseneCount: number;
  timesHiddenFromNishi: number;
}

export interface SaveData {
  version: number;
  timestamp: number;
  chapter: ChapterId;
  checkpointId: string;
  playerX: number;
  playerZ: number;
  lanternFuel: number;
  lanternOn: boolean;
  fear: number;
  stamina: number;
  nightmareMode: boolean;
  difficulty?: DifficultyMode;
  inventory: string[];
  clues: string[];
  unlockedChapters: ChapterId[];
  failureCounts?: Record<string, number>;
  assistedCompletions?: ChapterId[];
  completedDialogueIds?: string[];
  unlockedMemories?: string[];
  appearance?: AppearanceSaveState;
  flags: StoryFlags;
}

export interface ProfileProgress {
  unlockedEndings: EndingType[];
  achievements: AchievementId[];
  collectedPhotos: string[];
  collectedDiaries: string[];
  unlockedMemories?: string[];
  assistedChapters?: ChapterId[];
  nightmareUnlocked: boolean;
  chaptersCompleted: ChapterId[];
  totalPlaySessions: number;
}

export interface DialogueLine {
  id?: string;
  speaker: LocalizedText;
  text: LocalizedText;
  duration?: number;
  isWhisper?: boolean;
  isInnerThought?: boolean;
  blocking?: boolean;
  category?: VoiceCategory;
  pan?: number; // -1 left, 0 center, 1 right
  worldPos?: { x: number; y: number; z: number };
  audioSynced?: boolean;
}

export interface DialoguePlaybackHUD {
  active: boolean;
  blocking: boolean;
  paused: boolean;
  progress: number;
  elapsedSec: number;
  durationSec: number;
  isInnerThought: boolean;
  voiceId: string | null;
  hasAudio: boolean;
  usingFallbackSpeech?: boolean;
}

export interface ActiveFlashbackHUD {
  id: string;
  title: LocalizedText;
  subtitle: LocalizedText;
  speaker: LocalizedText;
  narration: LocalizedText;
  progress: number;
  paused: boolean;
  isReplay: boolean;
}

export interface SubtitleHistoryEntry {
  id: string;
  voiceId?: string;
  chapter?: ChapterId;
  speaker: LocalizedText;
  text: LocalizedText;
  timestamp: number;
  isWhisper?: boolean;
  isInnerThought?: boolean;
}

export interface VoiceChoice {
  id: string;
  label: LocalizedText;
  action: 'answer' | 'ignore' | 'investigate' | 'hide' | 'follow';
}

export interface ActiveVoiceEncounter {
  id: string;
  voiceLineId?: string;
  callStage?: 1 | 2 | 3;
  caller: LocalizedText;
  line: LocalizedText;
  clueNote?: LocalizedText;
  direction: 'left' | 'right' | 'behind';
  category: VoiceCategory;
  isTrap: boolean;
  choices: VoiceChoice[];
}

export type PuzzleId =
  | 'clay_pot_key'
  | 'diary_inspect'
  | 'forest_crossroads'
  | 'gate_lock'
  | 'pond_reflection'
  | 'photo_sequence'
  | 'mansion_portraits'
  | 'mansion_seal'
  | 'final_illusion'
  | 'final_decision';

export interface ActivePuzzle {
  id: PuzzleId;
  title: LocalizedText;
  subtitle: LocalizedText;
  hints: [LocalizedText, LocalizedText, LocalizedText]; // Progressive: small -> stronger -> direct
  data?: Record<string, unknown>;
}

export interface InteractableHint {
  id: string;
  label: LocalizedText;
  screenX?: number;
  screenY?: number;
  canInteract: boolean;
}

export interface CutsceneData {
  id: string;
  lines: LocalizedText[];
  titleCard?: {
    main: string;
    sub: string;
    bengali: string;
  };
  duration: number;
  elapsed: number;
  isDawn?: boolean;
}

export interface EndingInfo {
  type: EndingType;
  title: LocalizedText;
  description: LocalizedText;
  epilogue: LocalizedText;
  dawnScene?: boolean;
}

export interface HUDSnapshot {
  gameState: GameState;
  chapter: ChapterId;
  difficulty: DifficultyMode;
  nightmareMode: boolean;
  objective: LocalizedText;
  missionGuide: MissionGuide | null;
  survivalPrompt: LocalizedText | null;
  distractionReady: boolean;
  distractionCooldown: number;
  fear: number;
  fearTier: FearTier;
  stamina: number;
  isExhausted: boolean;
  lanternFuel: number;
  lanternOn: boolean;
  lanternMalfunction: boolean;
  hasLantern: boolean;
  isHiding: boolean;
  isPeeking: boolean;
  peekDir: -1 | 0 | 1;
  isCrouching: boolean;
  inSafeZone: boolean;
  isReplayMode: boolean;
  loadingProgress: LoadingProgressHUD | null;
  enemyState: EnemyState;
  nishiForm: NishiForm;
  enemyAwareness: number; // 0 to 100
  enemyDistance: number;
  nearbyInteractable: InteractableHint | null;
  dialogue: DialogueLine | null;
  dialogueState: DialoguePlaybackHUD;
  subtitleHistory: SubtitleHistoryEntry[];
  voiceEncounter: ActiveVoiceEncounter | null;
  activePuzzle: ActivePuzzle | null;
  cutscene: CutsceneData | null;
  cinematicActive: boolean;
  cinematicTitleCard: {
    main: string;
    sub: string;
    bengali: string;
    opacity: number;
  } | null;
  screenFade: {
    opacity: number;
    caption?: LocalizedText;
  } | null;
  umbrellaOpen: boolean;
  currentOutfit: ArifOutfitId;
  wetness: number;
  backpackWorn: boolean;
  isSitting: boolean;
  activeHidingSpotLabel: LocalizedText | null;
  nearbyHidingSpotLabel: LocalizedText | null;
  voiceDiagnostics: VoiceDiagnosticsSnapshot;
  activeFlashback: ActiveFlashbackHUD | null;
  locationBanner: LocalizedText | null;
  locationSubtitle: LocalizedText | null;
  currentChapterFailures: number;
  assistActive: boolean;
  canSkipLevel: boolean;
  chapterHint: LocalizedText | null;
  photoMode: boolean;
  autoSaveNotice: boolean;
  unlockedMemories: string[];
  assistedCompletions: ChapterId[];
  inventory: InventoryItem[];
  clues: LocalizedText[];
  journal: JournalEntry[];
  flags: StoryFlags;
  notification: LocalizedText | null;
  horrorFlashText: LocalizedText | null;
  chapterSummary: {
    chapter: ChapterId;
    answeredCalls: number;
    ignoredCalls: number;
    cluesFound: number;
    nextChapter: ChapterId | null;
    assisted?: boolean;
  } | null;
  ending: EndingInfo | null;
  perfStats: {
    fps: number;
    drawCalls: number;
    triangles: number;
    geometries: number;
    activeVoices: number;
    missingAudioCount: number;
    renderScale?: number;
  };
  fpsLowWarning: boolean;
  webglError: string | null;
}
