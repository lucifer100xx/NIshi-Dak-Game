export type GameState =
  | 'MENU'
  | 'LOADING'
  | 'CUTSCENE'
  | 'PLAYING'
  | 'PAUSED'
  | 'DEAD'
  | 'CHAPTER_COMPLETE'
  | 'ENDING';

export type ChapterId = 'prologue' | 'chapter1' | 'chapter2';

export type GraphicsQuality = 'low' | 'medium' | 'high';
export type Language = 'bn' | 'en';

export type EnemyState =
  | 'DORMANT'
  | 'OBSERVING'
  | 'STALKING'
  | 'INVESTIGATING'
  | 'SEARCHING'
  | 'CHASING'
  | 'RETREATING';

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
  sfxVolume: number;
  language: Language;
  subtitles: boolean;
  cameraShake: boolean;
  reducedFlashing: boolean;
  touchSensitivity: number; // 0.5 to 1.5
  forceTouchControls: boolean;
}

export interface InventoryItem {
  id: string;
  name: LocalizedText;
  description: LocalizedText;
  category: 'tool' | 'key' | 'clue' | 'consumable';
  quantity?: number;
  readableText?: LocalizedText;
  usable?: boolean;
}

export interface StoryFlags {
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
  answeredNishiCount: number;
  ignoredNishiCount: number;
  forestPathChosen: 'none' | 'footprints' | 'voice' | 'lantern';
  foundMayaPhoto: boolean;
  foundGateKey: boolean;
  unlockedForestGate: boolean;
  chaseStarted: boolean;
  escapedForest: boolean;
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
  inventory: string[]; // item IDs
  clues: string[];
  unlockedChapters: ChapterId[];
  flags: StoryFlags;
}

export interface DialogueLine {
  speaker: LocalizedText;
  text: LocalizedText;
  duration?: number;
  isWhisper?: boolean;
  pan?: number; // -1 left, 0 center, 1 right
}

export interface VoiceChoice {
  id: string;
  label: LocalizedText;
  action: 'answer' | 'ignore' | 'investigate' | 'hide' | 'follow';
}

export interface ActiveVoiceEncounter {
  id: string;
  caller: LocalizedText;
  line: LocalizedText;
  direction: 'left' | 'right' | 'behind';
  isTrap: boolean;
  choices: VoiceChoice[];
}

export interface ActivePuzzle {
  id: 'clay_pot_key' | 'diary_inspect' | 'forest_crossroads' | 'gate_lock';
  title: LocalizedText;
  subtitle: LocalizedText;
  hint: LocalizedText;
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
}

export interface EndingInfo {
  type: 'good' | 'bad' | 'secret';
  title: LocalizedText;
  description: LocalizedText;
  epilogue: LocalizedText;
}

export interface HUDSnapshot {
  gameState: GameState;
  chapter: ChapterId;
  objective: LocalizedText;
  fear: number;
  lanternFuel: number;
  lanternOn: boolean;
  hasLantern: boolean;
  isHiding: boolean;
  isCrouching: boolean;
  enemyState: EnemyState;
  enemyDistance: number;
  nearbyInteractable: InteractableHint | null;
  dialogue: DialogueLine | null;
  voiceEncounter: ActiveVoiceEncounter | null;
  activePuzzle: ActivePuzzle | null;
  cutscene: CutsceneData | null;
  inventory: InventoryItem[];
  clues: LocalizedText[];
  flags: StoryFlags;
  notification: LocalizedText | null;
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
