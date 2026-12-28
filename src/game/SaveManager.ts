import { ALL_CHAPTERS, ITEM_CATALOG } from './i18n';
import {
  AchievementId,
  AppearanceSaveState,
  ArifOutfitId,
  BackpackVisualState,
  ChapterId,
  EndingType,
  GameSettings,
  ProfileProgress,
  SaveData,
  StoryFlags,
  UmbrellaVisualState,
} from './types';

const SAVE_KEY = 'nishi_midnight_call_save_v1';
const SETTINGS_KEY = 'nishi_midnight_call_settings_v1';
const PROFILE_KEY = 'nishi_midnight_call_profile_v2';

export function createDefaultMobileControlsSettings() {
  return {
    touchSensitivity: 1.0,
    touchControlSize: 'normal' as const,
    joystickSize: 1.0,
    actionButtonSize: 1.0,
    hudScale: 1.0,
    touchOpacity: 0.85,
    cameraSensitivity: 1.0,
    invertCameraY: false,
    leftHandedMode: false,
    floatingJoystick: true,
    touchVibration: true,
    touchDeadZone: 0.12,
    touchSprintToggle: false,
    forceTouchControls: false,
    touchLayoutOffsets: {
      joystickX: 0,
      joystickY: 0,
      actionsX: 0,
      actionsY: 0,
    },
  };
}

export function createDefaultSettings(): GameSettings {
  const isTouch =
    typeof window !== 'undefined' &&
    ('ontouchstart' in window || (navigator.maxTouchPoints ?? 0) > 0);
  return {
    graphics: 'auto',
    difficulty: 'story',
    resolutionScale: 1.0,
    brightness: 1.05,
    masterVolume: 0.8,
    musicVolume: 0.70,
    environmentVolume: 0.85,
    voiceVolume: 0.90,
    whisperVolume: 0.90,
    horrorEffectsVolume: 0.90,
    sfxVolume: 0.85,
    language: 'bn',
    subtitles: true,
    subtitleSize: 'normal',
    subtitleBgOpacity: 0.83,
    cinematicLetterbox: 'auto',
    startInFullscreen: false,
    mobileFpsTarget: isTouch ? 30 : 60,
    directionalCues: true,
    guidanceEnabled: true,
    cameraShake: true,
    reducedFlashing: false,
    reducedLoudSounds: false,
    reducedHorrorIntensity: false,
    ...createDefaultMobileControlsSettings(),
    voiceFallbackMode: 'auto',
  };
}

export function createDefaultFlags(): StoryFlags {
  return {
    boatArrivalCompleted: false,
    spokeToBoatman: false,
    spokeToDadi: false,
    guidedSleepCompleted: false,
    houseLampOn: true,
    houseWindowOpen: false,
    freshenedUp: false,
    drankWater: false,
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
    trustedGenuineVoices: 0,
    forestPathChosen: 'none',
    foundMayaPhoto: false,
    foundGateKey: false,
    unlockedForestGate: false,
    chaseStarted: false,
    escapedForest: false,
    foundPondPhoto: false,
    foundMayaBracelet: false,
    inspectedPondBoat: false,
    solvedReflectionPuzzle: false,
    reflectionHorrorTriggered: false,
    escapedPond: false,
    foundMissingRecords: false,
    foundSchoolDiary: false,
    solvedPhotoSequence: false,
    foundSchoolKey: false,
    foundMansionMap: false,
    escapedVillage: false,
    solvedPortraitPuzzle: false,
    brokeCorridorLoop: false,
    corridorLoopsCount: 0,
    solvedMansionSeal: false,
    foundMayaFinalDiary: false,
    foundZamindarChronicle: false,
    escapedMansion: false,
    passedFinalIllusion: false,
    completedFinalEscape: false,
    finalChoice: 'none',
    usedKeroseneCount: 0,
    timesHiddenFromNishi: 0,
  };
}

export function createDefaultProfile(): ProfileProgress {
  return {
    unlockedEndings: [],
    achievements: [],
    collectedPhotos: [],
    collectedDiaries: [],
    unlockedMemories: [],
    assistedChapters: [],
    nightmareUnlocked: false,
    chaptersCompleted: [],
    totalPlaySessions: 0,
  };
}

export function createInitialSave(chapter: ChapterId = 'prologue', nightmareMode = false): SaveData {
  const flags = createDefaultFlags();
  let inventory: string[] = ['grandmother_letter'];
  let playerX = -32;
  let playerZ = 0;
  let lanternOn = false;
  const chapterIndex = ALL_CHAPTERS.indexOf(chapter);

  if (chapterIndex >= 1) {
    flags.boatArrivalCompleted = true;
    flags.spokeToBoatman = true;
    flags.spokeToDadi = true;
    playerX = -9.5;
    playerZ = -0.8;
  }
  if (chapterIndex >= 2) {
    flags.guidedSleepCompleted = true;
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
  if (chapterIndex >= 3) {
    flags.forestPathChosen = 'footprints';
    flags.foundMayaPhoto = true;
    flags.foundGateKey = true;
    flags.unlockedForestGate = true;
    flags.escapedForest = true;
    inventory.push('maya_photo');
    playerX = -36;
    playerZ = 0.6;
  }
  if (chapterIndex >= 4) {
    flags.foundPondPhoto = true;
    flags.foundMayaBracelet = true;
    flags.inspectedPondBoat = true;
    flags.solvedReflectionPuzzle = true;
    flags.escapedPond = true;
    inventory.push('pond_photo', 'maya_bracelet');
    playerX = -44;
    playerZ = 0;
  }
  if (chapterIndex >= 5) {
    flags.foundMissingRecords = true;
    flags.foundSchoolDiary = true;
    flags.solvedPhotoSequence = true;
    flags.foundMansionMap = true;
    flags.escapedVillage = true;
    inventory.push('missing_records', 'school_diary', 'mansion_map');
    playerX = -42;
    playerZ = 0;
  }
  if (chapterIndex >= 6) {
    flags.solvedPortraitPuzzle = true;
    flags.brokeCorridorLoop = true;
    flags.solvedMansionSeal = true;
    flags.foundMayaFinalDiary = true;
    flags.foundZamindarChronicle = true;
    flags.escapedMansion = true;
    inventory.push('maya_final_diary', 'zamindar_chronicle');
    playerX = -48;
    playerZ = 0;
  }

  const defaultAppearance: AppearanceSaveState =
    chapter === 'prologue'
      ? {
          outfit: 'arrival',
          wetness: 0.08,
          dirtWear: 0.04,
          umbrellaAvailable: true,
          umbrellaState: 'stowed',
          backpackState: 'worn',
        }
      : chapter === 'chapter1'
        ? {
            outfit: 'indoor',
            wetness: 0.04,
            dirtWear: 0.04,
            umbrellaAvailable: true,
            umbrellaState: 'parked_home',
            backpackState: 'placed_home',
          }
        : {
            outfit: 'exploration',
            wetness: chapterIndex >= 4 ? 0.45 : 0.25,
            dirtWear: Math.min(0.75, (chapterIndex - 1) * 0.14),
            umbrellaAvailable: true,
            umbrellaState: 'stowed',
            backpackState: 'worn',
          };

  return {
    version: 3,
    timestamp: Date.now(),
    chapter,
    checkpointId: `${chapter}_start`,
    playerX,
    playerZ,
    lanternFuel: nightmareMode ? 72 : 100,
    lanternOn,
    fear: 8,
    stamina: 100,
    nightmareMode,
    difficulty: nightmareMode ? 'nightmare' : 'normal',
    inventory: Array.from(new Set(inventory)),
    clues: [],
    unlockedChapters: ALL_CHAPTERS.slice(0, Math.max(1, chapterIndex + 1)),
    failureCounts: {},
    assistedCompletions: [],
    completedDialogueIds: [],
    unlockedMemories: [],
    appearance: defaultAppearance,
    flags,
  };
}

/** Only the exact chapter entry identifier uses the authored spawn. Chase-start checkpoints keep their location. */
export function checkpointSpawn(save: Pick<SaveData,'chapter'|'checkpointId'|'playerX'|'playerZ'>, authored: {x:number;z:number}): {x:number;z:number} {
  return save.checkpointId === `${save.chapter}_start` ? {x:authored.x,z:authored.z} : {x:save.playerX,z:save.playerZ};
}

/** Normal chapter transitions carry real campaign evidence, not the synthetic chapter-select defaults. */
export function continueCampaignSave(previous: SaveData, next: ChapterId): SaveData {
  const fresh = createInitialSave(next, previous.nightmareMode);
  return {
    ...fresh,
    difficulty: previous.difficulty,
    flags: {...previous.flags},
    inventory: [...previous.inventory],
    clues: [...previous.clues],
    unlockedChapters: Array.from(new Set([...previous.unlockedChapters,next])),
    failureCounts: {...previous.failureCounts},
    assistedCompletions: [...(previous.assistedCompletions ?? [])],
    completedDialogueIds: [...(previous.completedDialogueIds ?? [])],
    unlockedMemories: [...(previous.unlockedMemories ?? [])],
    lanternFuel: Math.max(fresh.lanternFuel * .65, previous.lanternFuel),
    lanternOn: previous.lanternOn,
  };
}

/** Restart resets this chapter's challenges without inventing earlier evidence. */
export function restartCampaignSave(current: SaveData): SaveData {
  const fresh=createInitialSave(current.chapter,current.nightmareMode);
  const stageFlags: readonly (readonly (keyof StoryFlags)[])[]=[
    ['boatArrivalCompleted','spokeToBoatman','spokeToDadi'],
    ['guidedSleepCompleted','houseLampOn','houseWindowOpen','freshenedUp','drankWater','gotLantern','gotMatches','gotKerosene','lanternLit','readDiary','checkedWindow','foundBackyardKey','unlockedBackDoor','examinedFootprints'],
    ['forestPathChosen','foundMayaPhoto','foundGateKey','unlockedForestGate','chaseStarted','escapedForest'],
    ['foundPondPhoto','foundMayaBracelet','inspectedPondBoat','solvedReflectionPuzzle','reflectionHorrorTriggered','escapedPond'],
    ['foundMissingRecords','foundSchoolDiary','solvedPhotoSequence','foundSchoolKey','foundMansionMap','escapedVillage'],
    ['solvedPortraitPuzzle','brokeCorridorLoop','corridorLoopsCount','solvedMansionSeal','foundMayaFinalDiary','foundZamindarChronicle','escapedMansion'],
  ];
  const stage=ALL_CHAPTERS.indexOf(current.chapter);
  const previousKeys=stageFlags.slice(0,stage).flat();
  // Retain cumulative counters so a restart cannot erase a prior false call.
  const counters: (keyof StoryFlags)[]=['answeredNishiCount','ignoredNishiCount','trustedGenuineVoices','usedKeroseneCount','timesHiddenFromNishi'];
  const carried=Object.fromEntries([...previousKeys,...counters].map(k=>[k,current.flags[k]]));
  const inventory=current.inventory.filter(id=>{
    const chapter=ITEM_CATALOG[id]?.chapterFound;
    return !chapter || ALL_CHAPTERS.indexOf(chapter)<stage;
  });
  // The first arrival letter and traversal essentials must still be available.
  if(stage===0 && fresh.inventory.includes('grandmother_letter'))inventory.push('grandmother_letter');
  if(stage>=2)inventory.push('lantern','matches');
  return {
    ...fresh,difficulty:current.difficulty,flags:{...fresh.flags,...carried},
    inventory:Array.from(new Set(inventory)),unlockedChapters:[...current.unlockedChapters],
    failureCounts:{...current.failureCounts},assistedCompletions:[...(current.assistedCompletions??[])],
    unlockedMemories:[...(current.unlockedMemories??[])],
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
          parsed.graphics === 'low' ||
          parsed.graphics === 'medium' ||
          parsed.graphics === 'high' ||
          parsed.graphics === 'cinematic' ||
          parsed.graphics === 'auto'
            ? parsed.graphics
            : defaults.graphics,
        difficulty:
          parsed.difficulty === 'story' ||
          parsed.difficulty === 'normal' ||
          parsed.difficulty === 'nightmare'
            ? parsed.difficulty
            : defaults.difficulty,
        language: parsed.language === 'en' ? 'en' : 'bn',
        touchControlSize:
          parsed.touchControlSize === 'compact' ||
          parsed.touchControlSize === 'normal' ||
          parsed.touchControlSize === 'large'
            ? parsed.touchControlSize
            : defaults.touchControlSize,
        resolutionScale: clampNum(parsed.resolutionScale, 0.5, 1.0, defaults.resolutionScale),
        brightness: clampNum(parsed.brightness, 0.7, 1.6, defaults.brightness),
        masterVolume: clampNum(parsed.masterVolume, 0, 1, defaults.masterVolume),
        musicVolume: clampNum(parsed.musicVolume, 0, 1, defaults.musicVolume),
        environmentVolume: clampNum(parsed.environmentVolume, 0, 1, defaults.environmentVolume),
        voiceVolume: clampNum(parsed.voiceVolume, 0, 1, defaults.voiceVolume),
        whisperVolume: clampNum(parsed.whisperVolume, 0, 1, defaults.whisperVolume),
        horrorEffectsVolume: clampNum(
          parsed.horrorEffectsVolume ?? parsed.whisperVolume,
          0,
          1,
          defaults.horrorEffectsVolume,
        ),
        sfxVolume: clampNum(parsed.sfxVolume, 0, 1, defaults.sfxVolume),
        subtitleSize:
          parsed.subtitleSize === 'small' ||
          parsed.subtitleSize === 'normal' ||
          parsed.subtitleSize === 'large' ||
          parsed.subtitleSize === 'xlarge'
            ? parsed.subtitleSize
            : defaults.subtitleSize,
        subtitleBgOpacity: clampNum(parsed.subtitleBgOpacity, 0.35, 0.95, defaults.subtitleBgOpacity),
        cinematicLetterbox:
          parsed.cinematicLetterbox === 'auto' ||
          parsed.cinematicLetterbox === 'on' ||
          parsed.cinematicLetterbox === 'off'
            ? parsed.cinematicLetterbox
            : defaults.cinematicLetterbox,
        startInFullscreen:
          typeof parsed.startInFullscreen === 'boolean'
            ? parsed.startInFullscreen
            : defaults.startInFullscreen,
        mobileFpsTarget:
          parsed.mobileFpsTarget === 30 || parsed.mobileFpsTarget === 60
            ? parsed.mobileFpsTarget
            : defaults.mobileFpsTarget,
        directionalCues:
          typeof parsed.directionalCues === 'boolean' ? parsed.directionalCues : defaults.directionalCues,
        guidanceEnabled:
          typeof parsed.guidanceEnabled === 'boolean' ? parsed.guidanceEnabled : defaults.guidanceEnabled,
        reducedLoudSounds:
          typeof parsed.reducedLoudSounds === 'boolean' ? parsed.reducedLoudSounds : defaults.reducedLoudSounds,
        reducedHorrorIntensity:
          typeof parsed.reducedHorrorIntensity === 'boolean'
            ? parsed.reducedHorrorIntensity
            : defaults.reducedHorrorIntensity,
        touchSensitivity: clampNum(parsed.touchSensitivity, 0.5, 1.5, defaults.touchSensitivity),
        joystickSize: clampNum(parsed.joystickSize, 0.75, 1.35, defaults.joystickSize),
        actionButtonSize: clampNum(parsed.actionButtonSize, 0.8, 1.35, defaults.actionButtonSize),
        hudScale: clampNum(parsed.hudScale, 0.75, 1.25, defaults.hudScale),
        touchOpacity: clampNum(parsed.touchOpacity, 0.35, 1.0, defaults.touchOpacity),
        cameraSensitivity: clampNum(parsed.cameraSensitivity, 0.4, 2.0, defaults.cameraSensitivity),
        invertCameraY:
          typeof parsed.invertCameraY === 'boolean' ? parsed.invertCameraY : defaults.invertCameraY,
        leftHandedMode:
          typeof parsed.leftHandedMode === 'boolean' ? parsed.leftHandedMode : defaults.leftHandedMode,
        floatingJoystick:
          typeof parsed.floatingJoystick === 'boolean' ? parsed.floatingJoystick : defaults.floatingJoystick,
        touchVibration:
          typeof parsed.touchVibration === 'boolean' ? parsed.touchVibration : defaults.touchVibration,
        touchDeadZone: clampNum(parsed.touchDeadZone, 0.06, 0.28, defaults.touchDeadZone),
        touchLayoutOffsets: {
          joystickX: clampNum(parsed.touchLayoutOffsets?.joystickX, -140, 140, 0),
          joystickY: clampNum(parsed.touchLayoutOffsets?.joystickY, -120, 80, 0),
          actionsX: clampNum(parsed.touchLayoutOffsets?.actionsX, -140, 140, 0),
          actionsY: clampNum(parsed.touchLayoutOffsets?.actionsY, -120, 80, 0),
        },
        voiceFallbackMode:
          parsed.voiceFallbackMode === 'auto' ||
          parsed.voiceFallbackMode === 'mp3_only' ||
          parsed.voiceFallbackMode === 'subtitles_only'
            ? parsed.voiceFallbackMode
            : defaults.voiceFallbackMode,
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

  static loadProfile(): ProfileProgress {
    const defaults = createDefaultProfile();
    try {
      const raw = localStorage.getItem(PROFILE_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return defaults;
      return {
        unlockedEndings: Array.isArray(parsed.unlockedEndings)
          ? parsed.unlockedEndings.filter((e: unknown): e is EndingType =>
              ['good', 'bad', 'secret'].includes(String(e)),
            )
          : [],
        achievements: Array.isArray(parsed.achievements)
          ? (parsed.achievements.filter((a: unknown) => typeof a === 'string') as AchievementId[])
          : [],
        collectedPhotos: Array.isArray(parsed.collectedPhotos)
          ? parsed.collectedPhotos.filter((p: unknown) => typeof p === 'string')
          : [],
        collectedDiaries: Array.isArray(parsed.collectedDiaries)
          ? parsed.collectedDiaries.filter((d: unknown) => typeof d === 'string')
          : [],
        unlockedMemories: Array.isArray(parsed.unlockedMemories)
          ? parsed.unlockedMemories.filter((m: unknown) => typeof m === 'string')
          : [],
        assistedChapters: Array.isArray(parsed.assistedChapters)
          ? parsed.assistedChapters.filter((c: unknown): c is ChapterId =>
              ALL_CHAPTERS.includes(c as ChapterId),
            )
          : [],
        nightmareUnlocked: Boolean(parsed.nightmareUnlocked),
        chaptersCompleted: Array.isArray(parsed.chaptersCompleted)
          ? parsed.chaptersCompleted.filter((c: unknown): c is ChapterId =>
              ALL_CHAPTERS.includes(c as ChapterId),
            )
          : [],
        totalPlaySessions: typeof parsed.totalPlaySessions === 'number' ? parsed.totalPlaySessions : 0,
      };
    } catch {
      return defaults;
    }
  }

  static saveProfile(profile: ProfileProgress): void {
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    } catch {
      // ignore
    }
  }

  static unlockAchievement(id: AchievementId): boolean {
    const profile = SaveManager.loadProfile();
    if (profile.achievements.includes(id)) return false;
    profile.achievements.push(id);
    SaveManager.saveProfile(profile);
    return true;
  }

  static recordEnding(ending: EndingType): ProfileProgress {
    const profile = SaveManager.loadProfile();
    if (!profile.unlockedEndings.includes(ending)) {
      profile.unlockedEndings.push(ending);
    }
    profile.nightmareUnlocked = true;
    SaveManager.saveProfile(profile);
    return profile;
  }

  static recordCollectible(itemId: string, kind: 'photo' | 'diary'): void {
    const profile = SaveManager.loadProfile();
    const list = kind === 'photo' ? profile.collectedPhotos : profile.collectedDiaries;
    if (!list.includes(itemId)) {
      list.push(itemId);
      SaveManager.saveProfile(profile);
    }
  }

  static recordChapterComplete(chapter: ChapterId, assisted = false): void {
    const profile = SaveManager.loadProfile();
    if (!profile.chaptersCompleted.includes(chapter)) {
      profile.chaptersCompleted.push(chapter);
    }
    if (assisted) {
      const assistedList = profile.assistedChapters ?? [];
      if (!assistedList.includes(chapter)) {
        assistedList.push(chapter);
      }
      profile.assistedChapters = assistedList;
    }
    SaveManager.saveProfile(profile);
  }

  static recordMemoryUnlocked(memoryId: string): void {
    const profile = SaveManager.loadProfile();
    const list = profile.unlockedMemories ?? [];
    if (!list.includes(memoryId)) {
      list.push(memoryId);
      profile.unlockedMemories = list;
      SaveManager.saveProfile(profile);
    }
  }

  /**
   * Loads v1 or v2 saved game data safely with full validation & anti-softlock item guarantees.
   */
  static loadGame(): SaveData | null {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (
        !parsed ||
        typeof parsed !== 'object' ||
        (parsed.version !== 1 && parsed.version !== 2 && parsed.version !== 3) ||
        !ALL_CHAPTERS.includes(parsed.chapter as ChapterId) ||
        typeof parsed.playerX !== 'number' ||
        typeof parsed.playerZ !== 'number' ||
        Number.isNaN(parsed.playerX) ||
        Number.isNaN(parsed.playerZ)
      ) {
        return null;
      }

      const ch = parsed.chapter as ChapterId;
      const fallback = createInitialSave(ch, Boolean(parsed.nightmareMode));
      const mergedFlags: StoryFlags = {
        ...fallback.flags,
        ...(parsed.flags && typeof parsed.flags === 'object' ? parsed.flags : {}),
      };

      // Backward-compatible V5.0 (v1/v2) save migration: avoid replaying boat intro or guided sleep on existing saves
      if (parsed.version < 3) {
        if (ch !== 'prologue' || mergedFlags.spokeToBoatman || parsed.checkpointId !== 'prologue_start') {
          mergedFlags.boatArrivalCompleted = true;
        }
        if (ALL_CHAPTERS.indexOf(ch) >= 2 || mergedFlags.gotLantern) {
          mergedFlags.guidedSleepCompleted = true;
        }
      }

      const validOutfits: ArifOutfitId[] = ['arrival', 'indoor', 'sleeping', 'morning', 'exploration'];
      const validUmbrella: UmbrellaVisualState[] = ['stowed', 'opening', 'open', 'closing', 'parked_home'];
      const validBag: BackpackVisualState[] = ['worn', 'boat_beside', 'placed_home', 'hidden'];
      const rawApp = parsed.appearance && typeof parsed.appearance === 'object' ? parsed.appearance : null;
      const fallbackApp = fallback.appearance!;
      const mergedAppearance: AppearanceSaveState = {
        outfit: rawApp && validOutfits.includes(rawApp.outfit) ? rawApp.outfit : fallbackApp.outfit,
        wetness: rawApp ? clampNum(rawApp.wetness, 0, 1, fallbackApp.wetness) : fallbackApp.wetness,
        dirtWear: rawApp ? clampNum(rawApp.dirtWear, 0, 1, fallbackApp.dirtWear) : fallbackApp.dirtWear,
        umbrellaAvailable:
          rawApp && typeof rawApp.umbrellaAvailable === 'boolean'
            ? rawApp.umbrellaAvailable
            : fallbackApp.umbrellaAvailable,
        umbrellaState:
          rawApp && validUmbrella.includes(rawApp.umbrellaState) ? rawApp.umbrellaState : fallbackApp.umbrellaState,
        backpackState: rawApp && validBag.includes(rawApp.backpackState) ? rawApp.backpackState : fallbackApp.backpackState,
      };

      const inv = Array.isArray(parsed.inventory)
        ? parsed.inventory.filter((x: unknown): x is string => typeof x === 'string')
        : [...fallback.inventory];

      // Anti-softlock: chapters 2+ must always have lantern & matches
      if (ALL_CHAPTERS.indexOf(ch) >= 2) {
        if (!inv.includes('lantern')) inv.push('lantern');
        if (!inv.includes('matches')) inv.push('matches');
        mergedFlags.gotLantern = true;
        mergedFlags.gotMatches = true;
        mergedFlags.lanternLit = true;
      }

      return {
        ...fallback,
        ...parsed,
        version: 3,
        lanternFuel: clampNum(parsed.lanternFuel, 5, 100, fallback.lanternFuel),
        fear: clampNum(parsed.fear, 0, 100, fallback.fear),
        stamina: clampNum(parsed.stamina, 10, 100, 100),
        nightmareMode: Boolean(parsed.nightmareMode),
        difficulty:
          parsed.difficulty === 'story' || parsed.difficulty === 'normal' || parsed.difficulty === 'nightmare'
            ? parsed.difficulty
            : parsed.nightmareMode
              ? 'nightmare'
              : 'normal',
        inventory: Array.from(new Set(inv)),
        clues: Array.isArray(parsed.clues)
          ? parsed.clues.filter((x: unknown): x is string => typeof x === 'string')
          : [],
        unlockedChapters: Array.isArray(parsed.unlockedChapters)
          ? Array.from(
              new Set([
                ...parsed.unlockedChapters.filter((c: unknown): c is ChapterId =>
                  ALL_CHAPTERS.includes(c as ChapterId),
                ),
                ch,
              ]),
            )
          : fallback.unlockedChapters,
        failureCounts:
          parsed.failureCounts && typeof parsed.failureCounts === 'object'
            ? (parsed.failureCounts as Record<string, number>)
            : {},
        assistedCompletions: Array.isArray(parsed.assistedCompletions)
          ? parsed.assistedCompletions.filter((c: unknown): c is ChapterId =>
              ALL_CHAPTERS.includes(c as ChapterId),
            )
          : [],
        completedDialogueIds: Array.isArray(parsed.completedDialogueIds)
          ? parsed.completedDialogueIds.filter((d: unknown): d is string => typeof d === 'string')
          : [],
        unlockedMemories: Array.isArray(parsed.unlockedMemories)
          ? parsed.unlockedMemories.filter((m: unknown): m is string => typeof m === 'string')
          : [],
        appearance: mergedAppearance,
        flags: mergedFlags,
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
          version: 3,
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
