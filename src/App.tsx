import { useCallback, useEffect, useRef, useState } from 'react';
import { Dialogue } from './components/Dialogue';
import { GameHUD } from './components/GameHUD';
import { Inventory, JournalTabId } from './components/Inventory';
import { MainMenu } from './components/MainMenu';
import { MobileControls } from './components/MobileControls';
import {
  ChapterCompleteOverlay,
  CutsceneOverlay,
  DeathScreen,
  EndingOverlay,
  FlashbackOverlay,
  PhotoModeOverlay,
} from './components/Overlays';
import { PauseMenu } from './components/PauseMenu';
import { PuzzleModal } from './components/PuzzleModal';
import { SettingsMenu } from './components/SettingsMenu';
import { VoiceStudio } from './components/VoiceStudio';
import { GameEngine } from './game/GameEngine';
import { createDefaultFlags, SaveManager } from './game/SaveManager';
import {
  ActivePuzzle,
  ChapterId,
  DifficultyMode,
  GameSettings,
  HUDSnapshot,
  ProfileProgress,
  SaveData,
} from './game/types';

const INITIAL_HUD: HUDSnapshot = {
  gameState: 'MENU',
  chapter: 'prologue',
  difficulty: 'normal',
  nightmareMode: false,
  objective: { bn: '', en: '' },
  fear: 0,
  stamina: 100,
  isExhausted: false,
  lanternFuel: 100,
  lanternOn: false,
  lanternMalfunction: false,
  hasLantern: false,
  isHiding: false,
  isCrouching: false,
  activeHidingSpotLabel: null,
  nearbyHidingSpotLabel: null,
  inSafeZone: false,
  enemyState: 'DORMANT',
  enemyAwareness: 0,
  enemyDistance: 999,
  nearbyInteractable: null,
  dialogue: null,
  dialogueState: {
    active: false,
    blocking: false,
    paused: false,
    progress: 0,
    elapsedSec: 0,
    durationSec: 0,
    isInnerThought: false,
    voiceId: null,
    hasAudio: false,
  },
  subtitleHistory: [],
  voiceEncounter: null,
  activePuzzle: null,
  cutscene: null,
  cinematicActive: false,
  cinematicTitleCard: null,
  screenFade: null,
  umbrellaOpen: false,
  currentOutfit: 'arrival',
  wetness: 0,
  backpackWorn: true,
  isSitting: false,
  activeFlashback: null,
  locationBanner: null,
  currentChapterFailures: 0,
  assistActive: false,
  canSkipLevel: false,
  chapterHint: null,
  photoMode: false,
  autoSaveNotice: false,
  unlockedMemories: [],
  assistedCompletions: [],
  inventory: [],
  clues: [],
  journal: [],
  flags: createDefaultFlags(),
  notification: null,
  horrorFlashText: null,
  chapterSummary: null,
  ending: null,
  perfStats: {
    fps: 60,
    drawCalls: 0,
    triangles: 0,
    geometries: 0,
    activeVoices: 0,
    missingAudioCount: 0,
  },
  voiceDiagnostics: {
    manifestLoaded: false,
    totalLines: 0,
    generatedMp3Count: 0,
    pendingCount: 0,
    fallbackMode: 'auto',
    browserSpeechSupported: false,
    bengaliSpeechVoiceAvailable: false,
    bengaliSpeechVoiceName: null,
    lastPlayedId: null,
    lastPlaybackMode: 'none',
    lastFallbackReason: null,
  },
  fpsLowWarning: false,
  webglError: null,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [settings, setSettings] = useState<GameSettings>(() => SaveManager.loadSettings());
  const [savedGame, setSavedGame] = useState<SaveData | null>(() => SaveManager.loadGame());
  const [profile, setProfile] = useState<ProfileProgress>(() => SaveManager.loadProfile());
  const [hud, setHud] = useState<HUDSnapshot>(INITIAL_HUD);
  const [showSettings, setShowSettings] = useState(false);
  const [showInventory, setShowInventory] = useState(false);
  const [inventoryInitialTab, setInventoryInitialTab] = useState<JournalTabId>('items');
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [showPerfOverlay, setShowPerfOverlay] = useState(false);
  const [showVoiceStudio, setShowVoiceStudio] = useState<boolean>(() => {
    try {
      return new URLSearchParams(window.location.search).get('dev') === 'voice';
    } catch {
      return false;
    }
  });
  const preMuteVolRef = useRef(settings.masterVolume);

  // Detect touch capability once on mount
  useEffect(() => {
    const touch =
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0 ||
      window.matchMedia('(pointer: coarse)').matches;
    setIsTouchDevice(touch);
  }, []);

  // Mount isolated Three.js GameEngine exactly once
  useEffect(() => {
    const el = canvasMountRef.current;
    if (!el) return;

    const initialSettings = SaveManager.loadSettings();
    const engine = new GameEngine(
      el,
      initialSettings,
      (snapshot) => {
        setHud(snapshot);
        if (snapshot.gameState === 'MENU' || snapshot.gameState === 'ENDING' || snapshot.gameState === 'CHAPTER_COMPLETE') {
          setSavedGame(SaveManager.loadGame());
          setProfile(SaveManager.loadProfile());
        }
      },
      () => {
        setInventoryInitialTab('items');
        setShowInventory((prev) => !prev);
      },
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Keyboard shortcuts (Escape, Menu Quick-Start, Hidden Dev Voice Studio Ctrl+Shift+V, Hidden Dev Perf Ctrl+Shift+P)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && (e.key === 'V' || e.key === 'v')) {
        e.preventDefault();
        setShowVoiceStudio((prev) => !prev);
        return;
      }
      if (e.ctrlKey && e.shiftKey && (e.key === 'P' || e.key === 'p')) {
        e.preventDefault();
        setShowPerfOverlay((prev) => !prev);
        return;
      }

      if (showVoiceStudio) return;

      if (e.code === 'Escape') {
        if (showSettings) {
          e.preventDefault();
          setShowSettings(false);
        } else if (showInventory) {
          e.preventDefault();
          setShowInventory(false);
        }
      } else if (
        (e.code === 'Enter' || e.code === 'Space') &&
        hud.gameState === 'MENU' &&
        !showSettings &&
        !hud.webglError &&
        document.activeElement?.tagName !== 'BUTTON'
      ) {
        e.preventDefault();
        engineRef.current?.startNewGame(settings.difficulty === 'nightmare');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hud.gameState, hud.webglError, showSettings, showInventory, showVoiceStudio, settings.difficulty]);

  const handleSettingsChange = useCallback((next: GameSettings) => {
    setSettings(next);
    setIsMuted(next.masterVolume <= 0.001);
    engineRef.current?.updateSettings(next);
  }, []);

  const handleSelectDifficulty = useCallback(
    (difficulty: DifficultyMode) => {
      const next = { ...settings, difficulty };
      setSettings(next);
      engineRef.current?.setDifficulty(difficulty);
    },
    [settings],
  );

  const handleToggleMute = useCallback(() => {
    if (!isMuted) {
      preMuteVolRef.current = settings.masterVolume > 0.05 ? settings.masterVolume : 0.8;
      handleSettingsChange({ ...settings, masterVolume: 0 });
    } else {
      handleSettingsChange({ ...settings, masterVolume: preMuteVolRef.current || 0.8 });
    }
  }, [isMuted, settings, handleSettingsChange]);

  const handleToggleLanguage = useCallback(() => {
    handleSettingsChange({
      ...settings,
      language: settings.language === 'bn' ? 'en' : 'bn',
    });
  }, [settings, handleSettingsChange]);

  const handleNewGame = useCallback((nightmareMode = false) => {
    setShowInventory(false);
    setShowSettings(false);
    engineRef.current?.startNewGame(nightmareMode);
  }, []);

  const handleContinue = useCallback(() => {
    setShowInventory(false);
    setShowSettings(false);
    engineRef.current?.continueGame();
  }, []);

  const handleSelectChapter = useCallback((chapter: ChapterId, nightmareMode = false) => {
    setShowInventory(false);
    setShowSettings(false);
    engineRef.current?.startChapter(chapter, nightmareMode);
  }, []);

  const handleMainMenu = useCallback(() => {
    setShowInventory(false);
    setShowSettings(false);
    setSavedGame(SaveManager.loadGame());
    setProfile(SaveManager.loadProfile());
    engineRef.current?.loadMenuScene();
  }, []);

  const handleCapturePhoto = useCallback(() => {
    const dataUrl = engineRef.current?.capturePhotoDataUrl();
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `nishi-${hud.chapter}-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }, [hud.chapter]);

  const handleSolvePuzzle = useCallback(
    (puzzleId: ActivePuzzle['id'], choice: string) => {
      return (
        engineRef.current?.solvePuzzle(puzzleId, choice) ?? {
          success: false,
          feedback: { bn: 'আবার চেষ্টা করো।', en: 'Try again.' },
        }
      );
    },
    [],
  );

  const showTouchUI =
    hud.gameState === 'PLAYING' &&
    !hud.activePuzzle &&
    !hud.voiceEncounter &&
    !hud.photoMode &&
    !hud.activeFlashback &&
    !hud.cinematicActive &&
    !showInventory &&
    !showSettings &&
    !showVoiceStudio &&
    (isTouchDevice || settings.forceTouchControls);

  const canPhotoMode =
    hud.enemyState !== 'CHASING' &&
    hud.enemyState !== 'AMBUSH_WARNING' &&
    !hud.activePuzzle &&
    !hud.voiceEncounter &&
    !hud.activeFlashback;

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#080A0C]">
      {/* Isolated WebGL Viewport Container */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {/* Subtle atmospheric film grain layer */}
      <div className="film-grain fixed inset-0 z-[5]" />

      {/* WebGL Recovery Overlay */}
      {hud.webglError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-[#080A0C]/95">
          <div className="max-w-md w-full bg-[#0E151D] border border-white/15 p-6 space-y-4 text-center">
            <h2 className="font-display text-xl text-[#FFB65C]">Graphics Recovery</h2>
            <p className="text-sm text-[#C8D3DC]">{hud.webglError}</p>
            <button
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-[#FFB65C] text-[#080A0C] text-sm font-semibold cursor-pointer"
            >
              Reload Game
            </button>
          </div>
        </div>
      )}

      {/* MAIN MENU */}
      {hud.gameState === 'MENU' && !hud.webglError && (
        <MainMenu
          settings={settings}
          savedGame={savedGame}
          profile={profile}
          onNewGame={handleNewGame}
          onContinue={handleContinue}
          onSelectChapter={handleSelectChapter}
          onSelectDifficulty={handleSelectDifficulty}
          onOpenSettings={() => setShowSettings(true)}
          onToggleLanguage={handleToggleLanguage}
        />
      )}

      {/* CUTSCENE OVERLAY */}
      {hud.gameState === 'CUTSCENE' && hud.cutscene && (
        <CutsceneOverlay
          cutscene={hud.cutscene}
          language={settings.language}
          onSkip={() => engineRef.current?.skipCutscene()}
        />
      )}

      {/* IN-GAME HUD, FLASHBACKS, PHOTO MODE & AUDIO-SYNCED DIALOGUE */}
      {hud.gameState === 'PLAYING' && (
        <>
          <GameHUD
            hud={hud}
            settings={settings}
            isMuted={isMuted}
            showPerfOverlay={showPerfOverlay}
            onPause={() => engineRef.current?.pauseGame()}
            onOpenInventory={() => {
              setInventoryInitialTab('items');
              setShowInventory(true);
            }}
            onToggleMute={handleToggleMute}
            onShowHint={() => engineRef.current?.showCurrentHint()}
            onTogglePhotoMode={() => engineRef.current?.togglePhotoMode()}
            onSkipCinematic={() => engineRef.current?.skipDialogue()}
          />

          {/* Smooth V5.1 Fade Transition Curtain (sleep, freshen-up, outfit change) */}
          {hud.screenFade && hud.screenFade.opacity > 0.01 && (
            <div
              className="fixed inset-0 z-30 flex items-center justify-center bg-[#040608] pointer-events-none px-6 text-center transition-opacity duration-150"
              style={{ opacity: hud.screenFade.opacity }}
            >
              {hud.screenFade.caption && (
                <p
                  className={`max-w-lg text-base sm:text-xl text-[#EAE2D4] leading-relaxed ${
                    settings.language === 'bn' ? 'font-bengali-serif' : 'font-display italic'
                  }`}
                >
                  {settings.language === 'bn' ? hud.screenFade.caption.bn : hud.screenFade.caption.en}
                </p>
              )}
            </div>
          )}

          {hud.activeFlashback && (
            <FlashbackOverlay
              flashback={hud.activeFlashback}
              language={settings.language}
              onTogglePause={() => engineRef.current?.toggleDialoguePause()}
              onClose={() => engineRef.current?.closeFlashback()}
            />
          )}

          {hud.photoMode && (
            <PhotoModeOverlay
              language={settings.language}
              onNudge={(dx, dy, dz) => engineRef.current?.nudgePhotoCamera(dx, dy, dz)}
              onCapture={handleCapturePhoto}
              onClose={() => engineRef.current?.togglePhotoMode()}
            />
          )}

          {!hud.activeFlashback && !hud.photoMode && (
            <Dialogue
              dialogue={hud.dialogue}
              dialogueState={hud.dialogueState}
              subtitleHistory={hud.subtitleHistory}
              voiceEncounter={hud.voiceEncounter}
              settings={settings}
              onVoiceChoice={(action) => engineRef.current?.resolveVoiceChoice(action)}
              onSkipDialogue={() => engineRef.current?.skipDialogue()}
              onTogglePause={() => engineRef.current?.toggleDialoguePause()}
              onReplayEntry={(entry) => engineRef.current?.replayDialogueEntry(entry)}
            />
          )}

          {hud.activePuzzle && (
            <PuzzleModal
              puzzle={hud.activePuzzle}
              language={settings.language}
              nightmareMode={hud.nightmareMode}
              onSolve={handleSolvePuzzle}
              onClose={() => engineRef.current?.closePuzzle()}
            />
          )}

          {showInventory && (
            <Inventory
              items={hud.inventory}
              clues={hud.clues}
              journal={hud.journal}
              flags={hud.flags}
              chapter={hud.chapter}
              unlockedMemories={hud.unlockedMemories}
              subtitleHistory={hud.subtitleHistory}
              language={settings.language}
              initialTab={inventoryInitialTab}
              onUseItem={(id) => engineRef.current?.useInventoryItem(id)}
              onReplayDialogue={(entry) => engineRef.current?.replayDialogueEntry(entry)}
              onReplayMemory={(id) => engineRef.current?.replayMemoryFlashback(id)}
              onClose={() => setShowInventory(false)}
            />
          )}

          {showTouchUI && engineRef.current && (
            <MobileControls
              input={engineRef.current.input}
              settings={settings}
              hasLantern={hud.hasLantern}
              lanternOn={hud.lanternOn}
              canInteract={Boolean(hud.nearbyInteractable)}
              canHide={Boolean(hud.nearbyHidingSpotLabel)}
              isHidingActive={Boolean(hud.activeHidingSpotLabel)}
            />
          )}
        </>
      )}

      {/* PAUSE MENU */}
      {hud.gameState === 'PAUSED' && !showSettings && !showInventory && (
        <PauseMenu
          language={settings.language}
          canPhotoMode={canPhotoMode}
          onResume={() => engineRef.current?.resumeGame()}
          onOpenJournal={() => {
            setInventoryInitialTab('journal');
            setShowInventory(true);
          }}
          onOpenDialogueHistory={() => {
            setInventoryInitialTab('history');
            setShowInventory(true);
          }}
          onPhotoMode={() => engineRef.current?.togglePhotoMode()}
          onRetryCheckpoint={() => engineRef.current?.retryCheckpoint()}
          onRestartChapter={() => engineRef.current?.restartChapter()}
          onOpenSettings={() => setShowSettings(true)}
          onMainMenu={handleMainMenu}
        />
      )}

      {/* JOURNAL VIEWABLE FROM PAUSE */}
      {hud.gameState === 'PAUSED' && showInventory && (
        <Inventory
          items={hud.inventory}
          clues={hud.clues}
          journal={hud.journal}
          flags={hud.flags}
          chapter={hud.chapter}
          unlockedMemories={hud.unlockedMemories}
          subtitleHistory={hud.subtitleHistory}
          language={settings.language}
          initialTab={inventoryInitialTab}
          onUseItem={(id) => engineRef.current?.useInventoryItem(id)}
          onReplayDialogue={(entry) => engineRef.current?.replayDialogueEntry(entry)}
          onReplayMemory={(id) => {
            setShowInventory(false);
            engineRef.current?.resumeGame();
            engineRef.current?.replayMemoryFlashback(id);
          }}
          onClose={() => setShowInventory(false)}
        />
      )}

      {/* DEATH SCREEN WITH 3-FAILURE ESCALATION, SETTINGS & OPTIONAL SKIP */}
      {hud.gameState === 'DEAD' && (
        <DeathScreen
          chapter={hud.chapter}
          failures={hud.currentChapterFailures}
          assistActive={hud.assistActive}
          canSkipLevel={hud.canSkipLevel}
          language={settings.language}
          onRetry={() => engineRef.current?.retryCheckpoint()}
          onRestartChapter={() => engineRef.current?.restartChapter()}
          onToggleAssist={() => engineRef.current?.toggleAssistMode()}
          onSkipLevel={() => engineRef.current?.skipCurrentLevel()}
          onOpenSettings={() => setShowSettings(true)}
          onMainMenu={handleMainMenu}
        />
      )}

      {/* CHAPTER COMPLETE */}
      {hud.gameState === 'CHAPTER_COMPLETE' && hud.chapterSummary && (
        <ChapterCompleteOverlay
          summary={hud.chapterSummary}
          language={settings.language}
          onContinueChapter={(next) => handleSelectChapter(next, hud.nightmareMode)}
          onMainMenu={handleMainMenu}
        />
      )}

      {/* ENDING SCREEN */}
      {hud.gameState === 'ENDING' && hud.ending && (
        <EndingOverlay
          ending={hud.ending}
          summary={hud.chapterSummary}
          language={settings.language}
          onReplay={() => handleNewGame(hud.nightmareMode)}
          onMainMenu={handleMainMenu}
        />
      )}

      {/* SETTINGS MODAL */}
      {showSettings && (
        <SettingsMenu
          settings={settings}
          voiceDiagnostics={hud.voiceDiagnostics}
          onChange={handleSettingsChange}
          onClose={() => setShowSettings(false)}
        />
      )}

      {/* HIDDEN DEVELOPER-ONLY VOICE STUDIO (Ctrl+Shift+V or ?dev=voice) */}
      {showVoiceStudio && <VoiceStudio onClose={() => setShowVoiceStudio(false)} />}
    </div>
  );
}
