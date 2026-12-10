import { ChapterId, GameSettings, SaveData, StoryFlags } from './types';

const SAVE_KEY = 'nishi_midnight_call_save_v1';
const SETTINGS_KEY = 'nishi_midnight_call_settings_v1';

export function createDefaultSettings(): GameSettings {
  return {
    graphics: 'medium',
    resolutionScale: 1.0,
    brightness: 1.05,
    masterVolume: 0.8,
    musicVolume: 0.7,
    environmentVolume: 0.85,
    voiceVolume: 0.9,
    sfxVolume: 0.85,
    language: 'bn',
    subtitles: true,
    cameraShake: true,
    reducedFlashing: false,
    touchSensitivity: 1.0,
    forceTouchControls: false,
  };
}

export function createDefaultFlags(): StoryFlags {
  return {
    spokeToBoatman: false,
    spokeToDadi: false,
    gotLantern: false,
    gotMatches: false,
    gotKerosene: false,
    lanternLit: false,
    readDiary: false,
    checkedWindow: false,
    foundBackyardKey: false,
    unlockedBackDoor: false,
    examinedFootprints: false,
    answeredNishiCount: 0,
    ignoredNishiCount: 0,
    forestPathChosen: 'none',
    foundMayaPhoto: false,
    foundGateKey: false,
    unlockedForestGate: false,
    chaseStarted: false,
    escapedForest: false,
  };
}

export function createInitialSave(chapter: ChapterId = 'prologue'): SaveData {
  const flags = createDefaultFlags();
  let inventory: string[] = ['grandmother_letter'];
  let playerX = -32;
  let playerZ = 0;
  let lanternOn = false;

  if (chapter === 'chapter1') {
    flags.spokeToBoatman = true;
    flags.spokeToDadi = true;
    inventory = ['grandmother_letter'];
    playerX = -9.5;
    playerZ = -0.8;
    lanternOn = false;
  } else if (chapter === 'chapter2') {
    flags.spokeToBoatman = true;
    flags.spokeToDadi = true;
    flags.gotLantern = true;
    flags.gotMatches = true;
    flags.gotKerosene = true;
    flags.lanternLit = true;
    flags.readDiary = true;
    flags.checkedWindow = true;
    flags.foundBackyardKey = true;
    flags.unlockedBackDoor = true;
    flags.examinedFootprints = true;
    inventory = ['grandmother_letter', 'lantern', 'matches', 'old_diary', 'kerosene'];
    playerX = -38;
    playerZ = 0;
    lanternOn = true;
  }

  return {
    version: 1,
    timestamp: Date.now(),
    chapter,
    checkpointId: `${chapter}_start`,
    playerX,
    playerZ,
    lanternFuel: 100,
    lanternOn,
    fear: 8,
    inventory,
    clues: chapter === 'chapter2' ? ['diary_rule'] : [],
    unlockedChapters:
      chapter === 'chapter2'
        ? ['prologue', 'chapter1', 'chapter2']
        : chapter === 'chapter1'
          ? ['prologue', 'chapter1']
          : ['prologue'],
    flags,
  };
}

export class SaveManager {
  static loadSettings(): GameSettings {
    const defaults = createDefaultSettings();
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw);
      if (typeof parsed !== 'object' || parsed === null) return defaults;
      return {
        ...defaults,
        ...parsed,
        graphics:
          parsed.graphics === 'low' || parsed.graphics === 'medium' || parsed.graphics === 'high'
            ? parsed.graphics
            : defaults.graphics,
        language: parsed.language === 'en' ? 'en' : 'bn',
        resolutionScale: clampNum(parsed.resolutionScale, 0.5, 1.0, defaults.resolutionScale),
        brightness: clampNum(parsed.brightness, 0.7, 1.6, defaults.brightness),
        masterVolume: clampNum(parsed.masterVolume, 0, 1, defaults.masterVolume),
        musicVolume: clampNum(parsed.musicVolume, 0, 1, defaults.musicVolume),
        environmentVolume: clampNum(parsed.environmentVolume, 0, 1, defaults.environmentVolume),
        voiceVolume: clampNum(parsed.voiceVolume, 0, 1, defaults.voiceVolume),
        sfxVolume: clampNum(parsed.sfxVolume, 0, 1, defaults.sfxVolume),
        touchSensitivity: clampNum(parsed.touchSensitivity, 0.5, 1.5, defaults.touchSensitivity),
      };
    } catch {
      return defaults;
    }
  }

  static saveSettings(settings: GameSettings): void {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore quota errors in restricted sandboxes
    }
  }

  static loadGame(): SaveData | null {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (
        !parsed ||
        typeof parsed !== 'object' ||
        parsed.version !== 1 ||
        !['prologue', 'chapter1', 'chapter2'].includes(parsed.chapter) ||
        typeof parsed.playerX !== 'number' ||
        typeof parsed.playerZ !== 'number'
      ) {
        return null;
      }
      const fallback = createInitialSave(parsed.chapter as ChapterId);
      return {
        ...fallback,
        ...parsed,
        inventory: Array.isArray(parsed.inventory)
          ? parsed.inventory.filter((x: unknown) => typeof x === 'string')
          : fallback.inventory,
        clues: Array.isArray(parsed.clues)
          ? parsed.clues.filter((x: unknown) => typeof x === 'string')
          : fallback.clues,
        unlockedChapters: Array.isArray(parsed.unlockedChapters)
          ? parsed.unlockedChapters.filter((c: unknown) =>
              ['prologue', 'chapter1', 'chapter2'].includes(String(c)),
            )
          : fallback.unlockedChapters,
        flags: {
          ...fallback.flags,
          ...(parsed.flags && typeof parsed.flags === 'object' ? parsed.flags : {}),
        },
      };
    } catch {
      return null;
    }
  }

  static saveGame(data: SaveData): void {
    try {
      localStorage.setItem(
        SAVE_KEY,
        JSON.stringify({
          ...data,
          version: 1,
          timestamp: Date.now(),
        }),
      );
    } catch {
      // Ignore storage failures
    }
  }

  static clearSave(): void {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      // Ignore
    }
  }
}

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  if (typeof v !== 'number' || Number.isNaN(v)) return fallback;
  return Math.min(max, Math.max(min, v));
}
