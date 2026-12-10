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

export type GraphicsQuality = 'low' | 'medium' | 'high' | 'auto';
export type Language = 'bn' | 'en';
export type EndingType = 'good' | 'bad' | 'secret';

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

export interface GameSettings {
  graphics: GraphicsQuality;
  resolutionScale: number; // 0.6 to 1.0
  brightness: number; // 0.7 to 1.5
  masterVolume: number; // 0 to 1
  musicVolume: number;
  environmentVolume: number;
  voiceVolume: number;
  whisperVolume: number;
  sfxVolume: number;
  language: Language;
  subtitles: boolean;
  subtitleSize: 'small' | 'normal' | 'large';
  subtitleBgOpacity: number; // 0.35 to 0.95
  directionalCues: boolean;
  cameraShake: boolean;
  reducedFlashing: boolean;
  touchSensitivity: number; // 0.5 to 1.5
  touchControlSize: 'compact' | 'normal' | 'large';
  touchSprintToggle: boolean;
  forceTouchControls: boolean;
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
  // Prologue & Ch 1
  spokeToBoatman: boolean;
  spokeToDadi: boolean;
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
  inventory: string[];
  clues: string[];
  unlockedChapters: ChapterId[];
  flags: StoryFlags;
}

export interface ProfileProgress {
  unlockedEndings: EndingType[];
  achievements: AchievementId[];
  collectedPhotos: string[];
  collectedDiaries: string[];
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
  category?: VoiceCategory;
  pan?: number; // -1 left, 0 center, 1 right
  worldPos?: { x: number; y: number; z: number };
  audioSynced?: boolean;
}

export interface SubtitleHistoryEntry {
  id: string;
  speaker: LocalizedText;
  text: LocalizedText;
  timestamp: number;
  isWhisper?: boolean;
}

export interface VoiceChoice {
  id: string;
  label: LocalizedText;
  action: 'answer' | 'ignore' | 'investigate' | 'hide' | 'follow';
}

export interface ActiveVoiceEncounter {
  id: string;
  voiceLineId?: string;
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
  nightmareMode: boolean;
  objective: LocalizedText;
  fear: number;
  stamina: number;
  isExhausted: boolean;
  lanternFuel: number;
  lanternOn: boolean;
  lanternMalfunction: boolean;
  hasLantern: boolean;
  isHiding: boolean;
  isCrouching: boolean;
  inSafeZone: boolean;
  enemyState: EnemyState;
  enemyAwareness: number; // 0 to 100
  enemyDistance: number;
  nearbyInteractable: InteractableHint | null;
  dialogue: DialogueLine | null;
  subtitleHistory: SubtitleHistoryEntry[];
  voiceEncounter: ActiveVoiceEncounter | null;
  activePuzzle: ActivePuzzle | null;
  cutscene: CutsceneData | null;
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
  } | null;
  ending: EndingInfo | null;
  fpsLowWarning: boolean;
  webglError: string | null;
}
