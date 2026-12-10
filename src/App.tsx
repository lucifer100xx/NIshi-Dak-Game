import { useCallback, useEffect, useRef, useState } from 'react';
import { Dialogue } from './components/Dialogue';
import { GameHUD } from './components/GameHUD';
import { Inventory } from './components/Inventory';
import { MainMenu } from './components/MainMenu';
import { MobileControls } from './components/MobileControls';
import {
  ChapterCompleteOverlay,
  CutsceneOverlay,
  DeathScreen,
  EndingOverlay,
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
  GameSettings,
  HUDSnapshot,
  ProfileProgress,
  SaveData,
} from './game/types';

const INITIAL_HUD: HUDSnapshot = {
  gameState: 'MENU',
  chapter: 'prologue',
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
  inSafeZone: false,
  enemyState: 'DORMANT',
  enemyAwareness: 0,
  enemyDistance: 999,
  nearbyInteractable: null,
  dialogue: null,
  subtitleHistory: [],
  voiceEncounter: null,
  activePuzzle: null,
  cutscene: null,
  inventory: [],
  clues: [],
  journal: [],
  flags: createDefaultFlags(),
  notification: null,
  horrorFlashText: null,
  chapterSummary: null,
  ending: null,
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
  const [inventoryInitialTab, setInventoryInitialTab] = useState<'items' | 'journal' | 'evidence'>('items');
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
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

  // Keyboard shortcuts (Escape, Menu Quick-Start, and Hidden Developer Voice Studio Ctrl+Shift+V)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && (e.key === 'V' || e.key === 'v')) {
        e.preventDefault();
        setShowVoiceStudio((prev) => !prev);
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
        engineRef.current?.startNewGame(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hud.gameState, hud.webglError, showSettings, showInventory, showVoiceStudio]);

  const handleSettingsChange = useCallback((next: GameSettings) => {
    setSettings(next);
    setIsMuted(next.masterVolume <= 0.001);
    engineRef.current?.updateSettings(next);
  }, []);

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
    !showInventory &&
    !showSettings &&
    !showVoiceStudio &&
    (isTouchDevice || settings.forceTouchControls);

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

      {/* IN-GAME HUD & AUDIO-SYNCED DIALOGUE */}
      {hud.gameState === 'PLAYING' && (
        <>
          <GameHUD
            hud={hud}
            settings={settings}
            isMuted={isMuted}
            onPause={() => engineRef.current?.pauseGame()}
            onOpenInventory={() => {
              setInventoryInitialTab('items');
              setShowInventory(true);
            }}
            onToggleMute={handleToggleMute}
          />
          <Dialogue
            dialogue={hud.dialogue}
            subtitleHistory={hud.subtitleHistory}
            voiceEncounter={hud.voiceEncounter}
            settings={settings}
            onVoiceChoice={(action) => engineRef.current?.resolveVoiceChoice(action)}
            onSkipDialogue={() => engineRef.current?.skipDialogue()}
          />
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
              language={settings.language}
              initialTab={inventoryInitialTab}
              onUseItem={(id) => engineRef.current?.useInventoryItem(id)}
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
            />
          )}
        </>
      )}

      {/* PAUSE MENU */}
      {hud.gameState === 'PAUSED' && !showSettings && !showInventory && (
        <PauseMenu
          language={settings.language}
          onResume={() => engineRef.current?.resumeGame()}
          onOpenJournal={() => {
            setInventoryInitialTab('journal');
            setShowInventory(true);
          }}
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
          language={settings.language}
          initialTab={inventoryInitialTab}
          onUseItem={(id) => engineRef.current?.useInventoryItem(id)}
          onClose={() => setShowInventory(false)}
        />
      )}

      {/* DEATH SCREEN */}
      {hud.gameState === 'DEAD' && (
        <DeathScreen
          language={settings.language}
          onRetry={() => engineRef.current?.retryCheckpoint()}
          onRestartChapter={() => engineRef.current?.restartChapter()}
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
          onChange={handleSettingsChange}
          onClose={() => setShowSettings(false)}
        />
      )}

      {/* HIDDEN DEVELOPER-ONLY VOICE STUDIO (Ctrl+Shift+V or ?dev=voice) */}
      {showVoiceStudio && <VoiceStudio onClose={() => setShowVoiceStudio(false)} />}
    </div>
  );
}
