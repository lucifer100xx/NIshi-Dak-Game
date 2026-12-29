import { useCallback, useEffect, useRef, useState } from 'react';
import { Dialogue } from './components/Dialogue';
import { GameHUD } from './components/GameHUD';
import { Inventory, JournalTabId } from './components/Inventory';
import { MainMenu } from './components/MainMenu';
import { MobileControls } from './components/MobileControls';
import { OrientationPrompt } from './components/OrientationPrompt';
import {
  ChapterCompleteOverlay,
  CutsceneOverlay,
  DeathScreen,
  EndingOverlay,
  FlashbackOverlay,
  LoadingScreenOverlay,
  PhotoModeOverlay,
} from './components/Overlays';
import { PauseMenu } from './components/PauseMenu';
import { PuzzleModal } from './components/PuzzleModal';
import { MissionGuideModal } from './components/MissionGuideModal';
import { SettingsMenu } from './components/SettingsMenu';
import { VoiceStudio } from './components/VoiceStudio';
import { GameEngine } from './game/GameEngine';
import { ITEM_CATALOG } from './game/i18n';
import { createDefaultFlags, SaveManager } from './game/SaveManager';
import {
  ActivePuzzle,
  ChapterId,
  DifficultyMode,
  GameSettings,
  HUDSnapshot,
  ProfileProgress,
  SaveData,
  TouchLayoutOffsets,
} from './game/types';
import { useFullscreen } from './hooks/useFullscreen';
import { useViewport } from './hooks/useViewport';

const INITIAL_HUD: HUDSnapshot = {
  gameState: 'MENU',
  chapter: 'prologue',
  difficulty: 'normal',
  nightmareMode: false,
  objective: { bn: '', en: '' },
  missionGuide: null,
  survivalPrompt:null,
  distractionReady:false,
  distractionCooldown:0,
  fear: 0,
  fearTier: 'low',
  stamina: 100,
  isExhausted: false,
  lanternFuel: 100,
  lanternOn: false,
  lanternMalfunction: false,
  hasLantern: false,
  isHiding: false,
  isPeeking: false,
  peekDir: 0,
  isCrouching: false,
  activeHidingSpotLabel: null,
  nearbyHidingSpotLabel: null,
  inSafeZone: false,
  isReplayMode: false,
  loadingProgress: null,
  enemyState: 'DORMANT',
  nishiForm: 'stalker',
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
  locationSubtitle: null,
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
  const gameRootRef = useRef<HTMLDivElement | null>(null);
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const viewport = useViewport();
  const fullscreen = useFullscreen(gameRootRef);

  const [settings, setSettings] = useState<GameSettings>(() => SaveManager.loadSettings());
  const [savedGame, setSavedGame] = useState<SaveData | null>(() => SaveManager.loadGame());
  const [profile, setProfile] = useState<ProfileProgress>(() => SaveManager.loadProfile());
  const [hud, setHud] = useState<HUDSnapshot>(INITIAL_HUD);
  const [showSettings, setShowSettings] = useState(false);
  const [showMissionGuide,setShowMissionGuide]=useState(false);
  const survivalTutorialSeen = useRef(false);
  const [showInventory, setShowInventory] = useState(false);
  const [inventoryInitialTab, setInventoryInitialTab] = useState<JournalTabId>('items');
  const [customizeTouchLayout, setCustomizeTouchLayout] = useState(false);
  const [portraitDismissed, setPortraitDismissed] = useState(false);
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

  // Reset portrait dismissal cleanly once player rotates to landscape
  useEffect(() => {
    if (viewport.isLandscape && portraitDismissed) {
      setPortraitDismissed(false);
    }
  }, [viewport.isLandscape, portraitDismissed]);

  // Auto-clear non-blocking fullscreen warning toast after 4s
  useEffect(() => {
    if (!fullscreen.error) return;
    const id = window.setTimeout(() => fullscreen.clearError(), 4000);
    return () => window.clearTimeout(id);
  }, [fullscreen.error, fullscreen.clearError]);

  // Unlock Web Audio cleanly on first mobile touch / pointer gesture
  useEffect(() => {
    const unlockOnce = () => {
      engineRef.current?.unlockAudio();
    };
    window.addEventListener('pointerdown', unlockOnce, { passive: true });
    window.addEventListener('keydown', unlockOnce, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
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
        if (
          snapshot.gameState === 'MENU' ||
          snapshot.gameState === 'ENDING' ||
          snapshot.gameState === 'CHAPTER_COMPLETE'
        ) {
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

  // Portrait Orientation Prompt during active gameplay/cutscenes (safely pauses engine without restarting)
  const showOrientationPrompt =
    viewport.isMobile &&
    viewport.isPortrait &&
    !portraitDismissed &&
    !hud.webglError &&
    (hud.gameState === 'PLAYING' || hud.gameState === 'CUTSCENE');

  useEffect(() => {
    engineRef.current?.setOrientationPaused(showOrientationPrompt);
  }, [showOrientationPrompt]);

  // Introduce survival rules before the first forest exploration, without
  // interrupting the recorded chapter intro or a puzzle/voice encounter.
  useEffect(() => {
    if (hud.gameState === 'MENU') { survivalTutorialSeen.current = false; return; }
    if (survivalTutorialSeen.current || hud.chapter !== 'chapter2' ||
        hud.gameState !== 'PLAYING' || hud.flags.unlockedForestGate ||
        hud.dialogueState.active || hud.dialogueState.blocking ||
        hud.activePuzzle || hud.voiceEncounter || showOrientationPrompt ||
        showSettings || showInventory || showMissionGuide) return;
    survivalTutorialSeen.current = true;
    engineRef.current?.pauseGame();
    setShowMissionGuide(true);
  }, [hud.chapter, hud.gameState, hud.flags.unlockedForestGate, hud.dialogueState.active,
      hud.dialogueState.blocking, hud.activePuzzle, hud.voiceEncounter,
      showOrientationPrompt, showSettings, showInventory, showMissionGuide]);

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
        if (customizeTouchLayout) {
          e.preventDefault();
          setCustomizeTouchLayout(false);
        } else if (showSettings) {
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
  }, [
    hud.gameState,
    hud.webglError,
    showSettings,
    showInventory,
    showVoiceStudio,
    customizeTouchLayout,
    settings.difficulty,
  ]);

  const handleSettingsChange = useCallback((next: GameSettings) => {
    setSettings(next);
    setIsMuted(next.masterVolume <= 0.001);
    engineRef.current?.updateSettings(next);
  }, []);

  const handleUpdateTouchOffsets = useCallback(
    (offsets: TouchLayoutOffsets) => {
      handleSettingsChange({ ...settings, touchLayoutOffsets: offsets });
    },
    [settings, handleSettingsChange],
  );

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

  const maybeStartFullscreen = useCallback(() => {
    if (settings.startInFullscreen && fullscreen.isSupported && !fullscreen.isFullscreen) {
      void fullscreen.enterFullscreen(viewport.isMobile);
    }
  }, [settings.startInFullscreen, fullscreen, viewport.isMobile]);

  const handleNewGame = useCallback(
    (nightmareMode = false) => {
      maybeStartFullscreen();
      setShowInventory(false);
      setShowSettings(false);
      setCustomizeTouchLayout(false);
      engineRef.current?.startNewGame(nightmareMode);
    },
    [maybeStartFullscreen],
  );

  const handleContinue = useCallback(() => {
    maybeStartFullscreen();
    setShowInventory(false);
    setShowSettings(false);
    setCustomizeTouchLayout(false);
    engineRef.current?.continueGame();
  }, [maybeStartFullscreen]);

  const handleSelectChapter = useCallback(
    (chapter: ChapterId, nightmareMode = false) => {
      maybeStartFullscreen();
      setShowInventory(false);
      setShowSettings(false);
      setCustomizeTouchLayout(false);
      engineRef.current?.startChapter(chapter, nightmareMode);
    },
    [maybeStartFullscreen],
  );

  const handleReplayChapter = useCallback(
    (chapter: ChapterId, nightmareMode = false) => {
      maybeStartFullscreen();
      setShowInventory(false);
      setShowSettings(false);
      setCustomizeTouchLayout(false);
      engineRef.current?.replayChapter(chapter, nightmareMode);
    },
    [maybeStartFullscreen],
  );

  const handleMainMenu = useCallback(() => {
    setShowInventory(false);
    setShowSettings(false);
    setCustomizeTouchLayout(false);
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

  const handleSolvePuzzle = useCallback((puzzleId: ActivePuzzle['id'], choice: string) => {
    const result = (
      engineRef.current?.solvePuzzle(puzzleId, choice) ?? {
        success: false,
        feedback: { bn: 'আবার চেষ্টা করো।', en: 'Try again.' },
      }
    );
    if(!result.success)engineRef.current?.recordFailedPuzzle(puzzleId);
    return result;
  }, []);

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
    !showOrientationPrompt &&
    (viewport.isTouchDevice || settings.forceTouchControls || customizeTouchLayout);

  const canPhotoMode =
    hud.enemyState !== 'CHASING' &&
    hud.enemyState !== 'AMBUSH_WARNING' &&
    !hud.activePuzzle &&
    !hud.voiceEncounter &&
    !hud.activeFlashback;

  const canCustomizeTouch = hud.gameState === 'PLAYING' || hud.gameState === 'PAUSED';

  return (
    <div
      ref={gameRootRef}
      className="relative w-full h-[100dvh] overflow-hidden bg-[#080A0C]"
    >
      {/* Isolated WebGL Viewport Container */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 w-full h-full nishi-play-surface"
        onPointerDown={(e) => {
          if (e.pointerType !== 'mouse' || e.button !== 0) return;
          const el = e.currentTarget;
          el.setPointerCapture(e.pointerId);
          let lx = e.clientX; let ly = e.clientY;
          const move = (ev: PointerEvent) => {
            engineRef.current?.addLookDelta(ev.clientX - lx, ev.clientY - ly);
            lx = ev.clientX; ly = ev.clientY;
          };
          const up = () => {
            el.removeEventListener('pointermove', move);
            el.removeEventListener('pointerup', up);
            el.removeEventListener('pointercancel', up);
          };
          el.addEventListener('pointermove', move);
          el.addEventListener('pointerup', up);
          el.addEventListener('pointercancel', up);
        }}
      />

      {/* Subtle atmospheric film grain layer */}
      <div className="film-grain fixed inset-0 z-[5]" />

      {/* Non-blocking Fullscreen Status Toast (when browser blocks or restricts fullscreen) */}
      {fullscreen.error && (
        <div className="fixed top-3 left-1/2 -translate-x-1/2 z-[60] px-4 py-2 rounded-xl bg-[#0D151E]/95 border border-[#FFB65C]/45 text-xs text-[#F2E2C4] max-w-[88vw] text-center shadow-lg nishi-safe-top">
          {fullscreen.error}
        </div>
      )}

      {/* WebGL Recovery Overlay */}
      {hud.webglError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-[#080A0C]/95">
          <div className="max-w-md w-full rounded-xl bg-[#0E151D] border border-white/15 p-6 space-y-4 text-center">
            <h2 className="font-display text-xl text-[#FFB65C]">Graphics Recovery</h2>
            <p className="text-sm text-[#C8D3DC]">{hud.webglError}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#FFB65C] text-[#080A0C] text-sm font-semibold cursor-pointer"
            >
              Reload Game
            </button>
          </div>
        </div>
      )}

      {/* MAIN MENU */}
      {hud.gameState === 'MENU' && !hud.webglError && (
        <>
          <MainMenu
            settings={settings}
            viewport={viewport}
            fullscreen={fullscreen}
            savedGame={savedGame}
            profile={profile}
            onNewGame={handleNewGame}
            onContinue={handleContinue}
            onSelectChapter={handleSelectChapter}
            onReplayChapter={handleReplayChapter}
            onSelectDifficulty={handleSelectDifficulty}
            onOpenJournal={() => {
              setInventoryInitialTab(savedGame ? 'items' : 'memories');
              setShowInventory(true);
            }}
            onOpenSettings={() => setShowSettings(true)}
            onToggleLanguage={handleToggleLanguage}
          />
          {showInventory && (
            <Inventory
              items={(savedGame?.inventory ?? [])
                .map((id) => ITEM_CATALOG[id])
                .filter((x): x is NonNullable<typeof x> => Boolean(x))}
              clues={[]}
              journal={[]}
              flags={savedGame?.flags ?? createDefaultFlags()}
              chapter={savedGame?.chapter ?? 'prologue'}
              profile={profile}
              unlockedMemories={savedGame?.unlockedMemories ?? profile.unlockedMemories ?? []}
              subtitleHistory={[]}
              language={settings.language}
              isTouchDevice={viewport.isTouchDevice}
              initialTab={inventoryInitialTab}
              onUseItem={() => {}}
              onReplayDialogue={() => {}}
              onReplayMemory={() => {}}
              onClose={() => setShowInventory(false)}
            />
          )}
        </>
      )}

      {/* REAL-PROGRESS CHAPTER LOADING SCREEN */}
      {hud.gameState === 'LOADING' && hud.loadingProgress && (
        <LoadingScreenOverlay
          progress={hud.loadingProgress}
          language={settings.language}
          viewport={viewport}
        />
      )}

      {/* CUTSCENE OVERLAY */}
      {hud.gameState === 'CUTSCENE' && hud.cutscene && (
        <CutsceneOverlay
          cutscene={hud.cutscene}
          language={settings.language}
          viewport={viewport}
          fullscreen={fullscreen}
          letterboxMode={settings.cinematicLetterbox}
          onSkip={() => engineRef.current?.skipCinematic()}
        />
      )}

      {/* IN-GAME HUD, FLASHBACKS, PHOTO MODE & AUDIO-SYNCED DIALOGUE */}
      {hud.gameState === 'PLAYING' && (
        <>
          <GameHUD
            hud={hud}
            settings={settings}
            viewport={viewport}
            fullscreen={fullscreen}
            isMuted={isMuted}
            showPerfOverlay={showPerfOverlay}
            onPause={() => engineRef.current?.pauseGame()}
            onOpenInventory={() => {
              setInventoryInitialTab('items');
              setShowInventory(true);
            }}
            onOpenSettings={() => {
              engineRef.current?.pauseGame();
              setShowSettings(true);
            }}
            onToggleMute={handleToggleMute}
            onShowHint={() => {if(hud.gameState==='PLAYING'){engineRef.current?.pauseGame();setShowMissionGuide(true);}}}
            onTogglePhotoMode={() => engineRef.current?.togglePhotoMode()}
            onSkipCinematic={() => engineRef.current?.skipCinematic()}
            onTriggerInteract={() => engineRef.current?.input.triggerTouchAction('interact')}
            onTriggerHide={() => engineRef.current?.input.triggerTouchAction('hide')}
          />

          {/* Smooth Fade Transition Curtain (sleep, freshen-up, outfit change) */}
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
              viewport={viewport}
              onTogglePause={() => engineRef.current?.toggleDialoguePause()}
              onClose={() => engineRef.current?.closeFlashback()}
            />
          )}

          {hud.photoMode && (
            <PhotoModeOverlay
              language={settings.language}
              viewport={viewport}
              onNudge={(dx, dy, dz) => engineRef.current?.nudgePhotoCamera(dx, dy, dz)}
              onCapture={handleCapturePhoto}
              onClose={() => engineRef.current?.togglePhotoMode()}
            />
          )}

          {!hud.activeFlashback && !hud.photoMode && !customizeTouchLayout && (
            <Dialogue
              dialogue={hud.dialogue}
              dialogueState={hud.dialogueState}
              subtitleHistory={hud.subtitleHistory}
              voiceEncounter={hud.voiceEncounter}
              settings={settings}
              viewport={viewport}
              touchControlsActive={showTouchUI}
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
              canSkipLevel={hud.canSkipLevel}
              failedAttempts={hud.currentChapterFailures}
              onSkipMission={()=>engineRef.current?.skipCurrentLevel()}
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
              profile={profile}
              unlockedMemories={hud.unlockedMemories}
              subtitleHistory={hud.subtitleHistory}
              language={settings.language}
              isTouchDevice={viewport.isTouchDevice}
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
              viewport={viewport}
              hasLantern={hud.hasLantern}
              lanternOn={hud.lanternOn}
              distractionReady={hud.distractionReady}
              distractionCooldown={hud.distractionCooldown}
              canInteract={Boolean(hud.nearbyInteractable)}
              interactId={hud.nearbyInteractable?.id}
              dangerChase={hud.enemyState==='CHASING'||hud.enemyState==='AMBUSH_WARNING'}
              canHide={Boolean(hud.nearbyHidingSpotLabel)}
              isHidingActive={Boolean(hud.activeHidingSpotLabel)}
              isSitting={hud.isSitting}
              isCrouching={hud.isCrouching}
              customizationMode={customizeTouchLayout}
              onUpdateOffsets={handleUpdateTouchOffsets}
              onExitCustomization={() => setCustomizeTouchLayout(false)}
            />
          )}
        </>
      )}

      {showMissionGuide && hud.gameState==='PAUSED' && <MissionGuideModal hud={hud} lang={settings.language} onClose={()=>{setShowMissionGuide(false);engineRef.current?.resumeGame();}} onSkip={()=>{setShowMissionGuide(false);engineRef.current?.resumeGame();engineRef.current?.skipCurrentLevel();}}/>}
      {/* PAUSE MENU */}
      {hud.gameState === 'PAUSED' && !showSettings && !showInventory && !showMissionGuide && (
        <PauseMenu
          language={settings.language}
          viewport={viewport}
          fullscreen={fullscreen}
          canPhotoMode={canPhotoMode}
          isReplayMode={hud.isReplayMode}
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
          profile={profile}
          unlockedMemories={hud.unlockedMemories}
          subtitleHistory={hud.subtitleHistory}
          language={settings.language}
          isTouchDevice={viewport.isTouchDevice}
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
          viewport={viewport}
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
          onContinueChapter={(next) => engineRef.current?.continueChapter(next)}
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
          viewport={viewport}
          fullscreen={fullscreen}
          canCustomizeTouchLayout={canCustomizeTouch}
          voiceDiagnostics={hud.voiceDiagnostics}
          onChange={handleSettingsChange}
          onStartCustomizeTouchLayout={() => {
            setShowSettings(false);
            if (hud.gameState === 'PAUSED') {
              engineRef.current?.resumeGame();
            }
            setCustomizeTouchLayout(true);
          }}
          onClose={() => setShowSettings(false)}
        />
      )}

      {/* PORTRAIT-TO-LANDSCAPE ORIENTATION PROMPT (Mobile Gameplay Only) */}
      {showOrientationPrompt && (
        <OrientationPrompt
          language={settings.language}
          fullscreen={fullscreen}
          onContinuePortrait={() => setPortraitDismissed(true)}
        />
      )}

      {/* HIDDEN DEVELOPER-ONLY VOICE STUDIO (Ctrl+Shift+V or ?dev=voice) */}
      {showVoiceStudio && <VoiceStudio onClose={() => setShowVoiceStudio(false)} />}
    </div>
  );
}
