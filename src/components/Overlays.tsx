import React, { useState } from 'react';
import { Camera, Maximize2, Minimize2, Pause, Play, SkipForward, X } from 'lucide-react';
import {
  CHARACTER_PORTRAIT_BY_ID,
  getLoadingPortraitForChapter,
} from '../data/characterPortraits';
import { CHAPTER_META, t, UI_STRINGS } from '../game/i18n';
import { CHAPTER_FAILURE_HINTS } from '../game/StoryContent';
import {
  ActiveFlashbackHUD,
  ChapterId,
  CinematicLetterboxMode,
  CutsceneData,
  EndingInfo,
  HUDSnapshot,
  Language,
  LoadingProgressHUD,
} from '../game/types';
import { FullscreenController } from '../hooks/useFullscreen';
import { ViewportState } from '../hooks/useViewport';
import { computeLetterboxHeightPx } from './GameHUD';

export const LoadingScreenOverlay: React.FC<{
  progress: LoadingProgressHUD;
  language: Language;
  viewport: ViewportState;
}> = ({ progress, language, viewport }) => {
  const meta = CHAPTER_META[progress.chapter];
  const pct = Math.max(0, Math.min(100, Math.round(progress.percent)));
  const featuredPortrait = getLoadingPortraitForChapter(progress.chapter);
  const isShort = viewport.isShortLandscape;

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-between bg-[#06090D] px-4 sm:px-14 py-3 sm:py-8 pointer-events-auto nishi-safe-top nishi-safe-bottom nishi-safe-x overflow-hidden">
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse at 50% 35%, rgba(28, 42, 46, 0.45) 0%, rgba(7, 11, 16, 0.94) 72%, rgba(4, 6, 9, 1) 100%)',
        }}
      />

      <div className="relative z-10 flex items-center justify-between text-[11px] sm:text-xs text-[#829CB0] border-b border-white/10 pb-2 sm:pb-4 shrink-0">
        <span className="font-display tracking-[0.22em] sm:tracking-[0.28em] text-[#FFB65C] truncate">
          NISHI: THE MIDNIGHT CALL
        </span>
        <span className="font-mono-num text-[#7D92A4] shrink-0">V5.7</span>
      </div>

      <div
        className={`relative z-10 max-w-3xl mx-auto w-full flex-1 min-h-0 flex ${
          isShort ? 'flex-row items-center gap-4 py-2' : 'flex-col justify-center space-y-5 text-center'
        }`}
      >
        <div className={isShort ? 'w-5/12 text-left space-y-1' : 'space-y-2'}>
          <p className="text-[11px] tracking-[0.22em] text-[#FFB65C]/90 uppercase font-mono-num">
            {language === 'bn' ? `অধ্যায় ${meta.number}` : `Chapter ${meta.number}`}
          </p>
          <h1
            className={`${
              isShort ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-4xl'
            } text-[#F2ECE2] ${
              language === 'bn' ? 'font-bengali-serif font-semibold' : 'font-display tracking-wider'
            }`}
          >
            {t(meta.title, language)}
          </h1>
          <p className={`text-xs sm:text-sm text-[#95A7B6] ${language === 'bn' ? 'font-bengali' : ''}`}>
            {t(meta.subtitle, language)} · {t(meta.weather, language)}
          </p>
        </div>

        <div
          className={`${
            isShort ? 'w-7/12 p-3' : 'p-4 sm:p-5'
          } rounded-lg bg-[#0C1219] border border-[#FFB65C]/25 text-left flex items-center gap-3 sm:gap-4`}
        >
          <img
            src={featuredPortrait.portraitUrl}
            alt={t(featuredPortrait.name, language)}
            className={`${
              isShort ? 'w-12 h-16' : 'w-16 h-20 sm:w-20 sm:h-24'
            } object-cover object-top shrink-0 border border-[#FFB65C]/30 bg-[#080C11]`}
          />
          <div className="space-y-1 min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-1">
              <p className={`text-[10px] sm:text-[11px] uppercase tracking-wider text-[#FFB65C] ${language === 'bn' ? 'font-bengali' : ''}`}>
                {language === 'bn' ? 'রাতের পরামর্শ' : 'Field Note'}
              </p>
              <span className={`text-[10px] sm:text-[11px] text-[#8FA2B2] ${language === 'bn' ? 'font-bengali' : ''}`}>
                {t(featuredPortrait.name, language)}
              </span>
            </div>
            <p className={`text-xs sm:text-sm text-[#E4DCCE] leading-relaxed ${language === 'bn' ? 'font-bengali' : ''}`}>
              {t(progress.tip, language)}
            </p>
          </div>
        </div>
      </div>

      <div className="relative z-10 max-w-3xl mx-auto w-full space-y-1.5 sm:space-y-2 shrink-0">
        <div className="flex items-center justify-between text-[11px] sm:text-xs text-[#9EB0BE]">
          <span className={language === 'bn' ? 'font-bengali truncate pr-2' : 'truncate pr-2'}>
            {t(progress.stage, language)}
          </span>
          <span className="font-mono-num text-[#FFB65C] shrink-0">{pct}%</span>
        </div>
        <div className="h-1.5 w-full bg-white/10 overflow-hidden rounded-full">
          <div
            className="h-full bg-[#FFB65C] transition-all duration-150"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
    </div>
  );
};

export const CutsceneOverlay: React.FC<{
  cutscene: CutsceneData;
  language: Language;
  viewport: ViewportState;
  fullscreen: FullscreenController;
  letterboxMode: CinematicLetterboxMode;
  onSkip: () => void;
}> = ({ cutscene, language, viewport, fullscreen, letterboxMode, onSkip }) => {
  const progress = Math.min(1, cutscene.elapsed / Math.max(0.1, cutscene.duration));
  const lineIndex = Math.min(
    cutscene.lines.length - 1,
    Math.floor(progress * cutscene.lines.length),
  );
  const currentLine = cutscene.lines[lineIndex];
  const isDawn = Boolean(cutscene.isDawn);
  const barPx = computeLetterboxHeightPx(letterboxMode, viewport);

  return (
    <div
      className={`fixed inset-0 z-30 flex flex-col justify-between pointer-events-auto ${
        isDawn ? 'bg-gradient-to-b from-[#2A1F18]/50 via-transparent to-[#1B130E]/65' : 'bg-[#06090D]/62'
      }`}
    >
      {barPx > 0 && <div className="bg-[#040608] w-full shrink-0" style={{ height: `${barPx}px` }} />}

      {/* Floating Top-Right Safe-Area Controls */}
      <div
        className="fixed top-2 right-2 sm:top-3.5 sm:right-5 z-40 flex items-center gap-2 nishi-safe-top"
        style={{ paddingRight: 'max(0px, var(--sar))' }}
      >
        {fullscreen.isSupported && (
          <button
            type="button"
            onClick={() => void fullscreen.toggleFullscreen(viewport.isMobile)}
            className="w-11 h-11 rounded-lg bg-[#080C12]/82 hover:bg-[#131C26] border border-white/15 text-[#DCE4EC] hover:text-[#FFB65C] flex items-center justify-center cursor-pointer"
            aria-label={fullscreen.isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
          >
            {fullscreen.isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        )}
        <button
          type="button"
          onClick={onSkip}
          className={`min-h-[44px] px-3.5 rounded-lg bg-[#080C12]/85 hover:bg-[#131C26] border border-white/20 hover:border-[#FFB65C]/60 text-xs sm:text-sm text-[#E5ECF2] hover:text-[#FFB65C] flex items-center gap-1.5 transition-colors cursor-pointer ${
            language === 'bn' ? 'font-bengali' : ''
          }`}
        >
          <SkipForward className="w-3.5 h-3.5 shrink-0" />
          <span>{language === 'bn' ? 'দৃশ্য এড়িয়ে যান' : 'Skip Scene'}</span>
        </button>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center px-5 text-center space-y-3 sm:space-y-5">
        {cutscene.titleCard ? (
          <div className="space-y-1.5 sm:space-y-3">
            <h1
              className="font-display tracking-[0.26em] text-[#F2ECE2] leading-none"
              style={{ fontSize: 'clamp(1.75rem, 6vw, 4.2rem)' }}
            >
              {cutscene.titleCard.main}
            </h1>
            <p
              className="font-display tracking-[0.36em] text-[#FFB65C]"
              style={{ fontSize: 'clamp(0.7rem, 1.6vw, 1rem)' }}
            >
              {cutscene.titleCard.sub}
            </p>
            <p
              className="font-bengali-serif text-[#C8D3DC] pt-1"
              style={{ fontSize: 'clamp(1rem, 2.6vw, 1.5rem)' }}
            >
              {cutscene.titleCard.bengali}
            </p>
          </div>
        ) : null}

        {currentLine && (
          <p
            className={`max-w-2xl leading-relaxed drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)] ${
              isDawn ? 'text-[#FFF4DE]' : 'text-[#ECE6DC]'
            } ${language === 'bn' ? 'font-bengali-serif' : 'font-display italic'}`}
            style={{ fontSize: 'clamp(0.95rem, 2.3vw, 1.45rem)' }}
          >
            {t(currentLine, language)}
          </p>
        )}
      </div>

      <div className="w-full shrink-0" style={{ height: barPx > 0 ? `${barPx}px` : '4px' }}>
        <div className="h-[3px] w-full bg-white/10">
          <div
            className="h-full bg-[#FFB65C]/85 transition-all duration-150"
            style={{ width: `${Math.round(progress * 100)}%` }}
          />
        </div>
        {barPx > 4 && <div className="bg-[#040608] w-full flex-1 h-full" />}
      </div>
    </div>
  );
};

export const FlashbackOverlay: React.FC<{
  flashback: ActiveFlashbackHUD;
  language: Language;
  viewport: ViewportState;
  onTogglePause: () => void;
  onClose: () => void;
}> = ({ flashback, language, viewport, onTogglePause, onClose }) => {
  const pct = Math.max(0, Math.min(100, Math.round(flashback.progress * 100)));
  const isCompact = viewport.isMobile || viewport.isShortLandscape;

  return (
    <div
      className="fixed inset-0 z-30 flex flex-col justify-between pointer-events-auto nishi-safe-top nishi-safe-bottom"
      style={{
        background:
          'radial-gradient(ellipse at center, rgba(64, 44, 22, 0.34) 0%, rgba(28, 19, 10, 0.72) 68%, rgba(12, 8, 4, 0.9) 100%)',
      }}
    >
      <div className="min-h-[48px] py-1.5 bg-[#0D0905]/92 border-b border-[#E5B468]/30 flex items-center justify-between gap-2 px-3 sm:px-6 shrink-0">
        <div className="min-w-0">
          <p className="text-[10px] tracking-[0.18em] text-[#E5B468] uppercase truncate">
            {language === 'bn' ? 'মায়ার স্মৃতির ফ্ল্যাশব্যাক' : 'Maya’s Memory'}
          </p>
          <h3 className={`text-xs sm:text-sm text-[#FFF2D9] truncate ${language === 'bn' ? 'font-bengali font-semibold' : 'font-display'}`}>
            {t(flashback.title, language)}
          </h3>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onTogglePause}
            className="min-h-[40px] min-w-[40px] rounded-lg border border-[#E5B468]/35 text-[#F4DCAC] hover:text-[#FFF3DA] text-xs cursor-pointer flex items-center justify-center"
            aria-label={flashback.paused ? 'Resume' : 'Pause'}
          >
            {flashback.paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            className={`min-h-[40px] px-3 rounded-lg border border-[#E5B468]/35 text-[#F4DCAC] hover:border-[#E5B468] text-xs cursor-pointer flex items-center gap-1 ${
              language === 'bn' ? 'font-bengali' : ''
            }`}
          >
            <SkipForward className="w-3.5 h-3.5" />
            <span>{language === 'bn' ? 'এড়িয়ে যান' : 'Skip'}</span>
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 flex items-center justify-center p-3 sm:p-6">
        <div
          className={`max-w-xl w-full max-h-full nishi-scroll-surface rounded-xl bg-[#171109]/92 border border-[#E5B468]/50 ${
            isCompact ? 'p-4 space-y-2' : 'p-6 sm:p-8 space-y-3'
          } text-center shadow-[0_0_45px_rgba(229,180,104,0.14)]`}
        >
          <p className={`text-xs text-[#DFB572] ${language === 'bn' ? 'font-bengali' : 'tracking-wider'}`}>
            {t(flashback.subtitle, language)} · {t(flashback.speaker, language)}
          </p>
          <p
            className={`${isCompact ? 'text-sm sm:text-base' : 'text-base sm:text-xl'} text-[#FFF5E2] leading-relaxed ${
              language === 'bn' ? 'font-bengali-serif' : 'font-display italic'
            }`}
          >
            “{t(flashback.narration, language)}”
          </p>
        </div>
      </div>

      <div className="h-[4px] bg-[#0B0805]/95 shrink-0">
        <div className="h-full bg-[#E5B468] transition-all duration-100" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
};

export const PhotoModeOverlay: React.FC<{
  language: Language;
  viewport: ViewportState;
  onNudge: (dx: number, dy: number, dz: number) => void;
  onCapture: () => void;
  onClose: () => void;
}> = ({ language, viewport, onNudge, onCapture, onClose }) => {
  const [savedMsg, setSavedMsg] = useState(false);

  const handleShot = () => {
    onCapture();
    setSavedMsg(true);
    window.setTimeout(() => setSavedMsg(false), 2200);
  };

  return (
    <div className="fixed inset-0 z-30 pointer-events-none flex flex-col justify-between p-3 sm:p-5 nishi-safe-top nishi-safe-bottom nishi-safe-x">
      <div className="flex items-center justify-between gap-2 pointer-events-auto">
        <div className="px-3 py-2 rounded-lg bg-[#080C11]/85 border border-white/15 text-xs text-[#FFB65C] flex items-center gap-2">
          <Camera className="w-3.5 h-3.5 shrink-0" />
          <span className={language === 'bn' ? 'font-bengali' : 'uppercase tracking-widest'}>
            {language === 'bn' ? 'ফটো মোড' : 'Photo Mode'}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] px-3.5 rounded-lg bg-[#080C11]/85 border border-white/15 text-xs text-[#DCE4EC] hover:text-[#FFB65C] cursor-pointer flex items-center gap-1.5"
        >
          <X className="w-4 h-4" />
          <span className={language === 'bn' ? 'font-bengali' : ''}>
            {viewport.isTouchDevice
              ? language === 'bn'
                ? 'বন্ধ করুন'
                : 'Exit'
              : language === 'bn'
                ? 'বন্ধ করুন [Esc]'
                : 'Exit [Esc]'}
          </span>
        </button>
      </div>

      {savedMsg && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 px-4 py-2 rounded-lg bg-[#0A0F15]/92 border border-[#82B89A]/50 text-xs text-[#C8E8D4]">
          <span className={language === 'bn' ? 'font-bengali' : ''}>
            {language === 'bn' ? 'ছবি সংরক্ষিত হয়েছে (PNG ডাউনলোড)।' : 'Screenshot captured (PNG downloaded).'}
          </span>
        </div>
      )}

      <div className="self-center flex flex-wrap items-center justify-center gap-1.5 rounded-xl bg-[#080C11]/88 border border-white/15 px-2.5 py-2 pointer-events-auto text-xs text-[#C8D3DC]">
        {[
          { label: '←', fn: () => onNudge(-0.7, 0, 0) },
          { label: '→', fn: () => onNudge(0.7, 0, 0) },
          { label: '↑', fn: () => onNudge(0, 0.35, 0) },
          { label: '↓', fn: () => onNudge(0, -0.35, 0) },
          { label: 'Zoom +', fn: () => onNudge(0, 0, -0.8) },
          { label: 'Zoom -', fn: () => onNudge(0, 0, 0.8) },
        ].map((ctrl) => (
          <button
            key={ctrl.label}
            type="button"
            onClick={ctrl.fn}
            className="min-h-[40px] min-w-[40px] px-2.5 rounded-lg border border-white/12 hover:border-[#FFB65C]/50 cursor-pointer"
          >
            {ctrl.label}
          </button>
        ))}
        <button
          type="button"
          onClick={handleShot}
          className={`min-h-[40px] px-4 rounded-lg bg-[#FFB65C] hover:bg-[#FFC477] text-[#080A0C] font-semibold cursor-pointer flex items-center gap-1.5 ${
            language === 'bn' ? 'font-bengali' : ''
          }`}
        >
          <Camera className="w-3.5 h-3.5" />
          <span>{language === 'bn' ? 'ছবি তুলুন' : 'Capture PNG'}</span>
        </button>
      </div>
    </div>
  );
};

export const DeathScreen: React.FC<{
  chapter: ChapterId;
  failures: number;
  assistActive: boolean;
  canSkipLevel: boolean;
  language: Language;
  viewport: ViewportState;
  onRetry: () => void;
  onRestartChapter: () => void;
  onToggleAssist: () => void;
  onSkipLevel: () => void;
  onOpenSettings: () => void;
  onMainMenu: () => void;
}> = ({
  chapter,
  failures,
  assistActive,
  canSkipLevel,
  language,
  viewport,
  onRetry,
  onRestartChapter,
  onToggleAssist,
  onSkipLevel,
  onOpenSettings,
  onMainMenu,
}) => {
  const [confirmSkip, setConfirmSkip] = useState(false);
  const hint = CHAPTER_FAILURE_HINTS[chapter];
  const isShort = viewport.isShortLandscape;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 bg-[#060709]/95 pointer-events-auto nishi-safe-top nishi-safe-bottom nishi-safe-x">
      <div
        className={`${
          isShort ? 'max-w-xl' : 'max-w-md'
        } w-full max-h-[92dvh] nishi-scroll-surface text-center space-y-4 p-2`}
      >
        <div className="space-y-1.5">
          <h1
            className={`text-xl sm:text-3xl text-[#C94F4F] ${
              language === 'bn' ? 'font-bengali-serif font-semibold' : 'font-display tracking-wider'
            }`}
          >
            {t(UI_STRINGS.deathTitle, language)}
          </h1>
          <p className={`text-xs sm:text-sm text-[#95A2AD] ${language === 'bn' ? 'font-bengali' : ''}`}>
            {t(UI_STRINGS.deathSub, language)}
          </p>
        </div>

        {failures >= 2 && hint && (
          <div className="p-3 rounded-lg bg-[#101822]/95 border border-[#FFB65C]/30 text-left space-y-1">
            <p className={`text-xs text-[#FFB65C] font-semibold ${language === 'bn' ? 'font-bengali' : 'uppercase tracking-wider'}`}>
              {language === 'bn' ? 'সহায়ক ইঙ্গিত' : 'Survival Hint'}
            </p>
            <p className={`text-xs sm:text-sm text-[#DCE3E8] leading-relaxed ${language === 'bn' ? 'font-bengali' : ''}`}>
              {t(hint, language)}
            </p>
          </div>
        )}

        {canSkipLevel && !confirmSkip && (
          <div className="p-3 rounded-lg bg-[#141A22] border border-white/15 text-xs text-[#D6DFE6]">
            <p className={language === 'bn' ? 'font-bengali leading-relaxed' : ''}>
              {language === 'bn'
                ? 'এই অংশটি কঠিন মনে হচ্ছে? চাইলে আবার চেষ্টা করতে পারেন অথবা পরবর্তী অংশে যেতে পারেন।'
                : 'Finding this section difficult? You can try again, turn on Assist Mode, or skip to the next section with a voice recap.'}
            </p>
          </div>
        )}

        {confirmSkip ? (
          <div className="p-4 rounded-lg bg-[#0D141C] border border-[#FFB65C]/45 space-y-3 text-left">
            <p className={`text-xs sm:text-sm text-[#F0EAE0] ${language === 'bn' ? 'font-bengali leading-relaxed' : ''}`}>
              {language === 'bn'
                ? 'আপনি কি নিশ্চিতভাবে এই অধ্যায়টি এড়িয়ে যেতে চান? সংগৃহীত সূত্র ও জিনিসপত্র অক্ষুণ্ণ থাকবে এবং বাংলা ভয়েস সারসংক্ষেপের পর পরবর্তী অংশে নিয়ে যাওয়া হবে।'
                : 'Skip this chapter? Your collected clues and items stay intact, a Bengali voice recap will play, and only mandatory story progression will advance.'}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setConfirmSkip(false);
                  onSkipLevel();
                }}
                className={`flex-1 min-h-[44px] rounded-lg bg-[#FFB65C] hover:bg-[#FFC477] text-[#080A0C] font-semibold text-xs cursor-pointer ${
                  language === 'bn' ? 'font-bengali' : ''
                }`}
              >
                {language === 'bn' ? 'হ্যাঁ, এড়িয়ে যান' : 'Confirm Skip'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmSkip(false)}
                className={`flex-1 min-h-[44px] rounded-lg bg-[#15202C] hover:bg-[#1E2E3F] border border-white/15 text-[#D8E0E7] text-xs cursor-pointer ${
                  language === 'bn' ? 'font-bengali' : ''
                }`}
              >
                {language === 'bn' ? 'বাতিল করুন' : 'Cancel'}
              </button>
            </div>
          </div>
        ) : (
          <div className={isShort ? 'grid grid-cols-2 gap-2' : 'flex flex-col space-y-2'}>
            <button
              type="button"
              onClick={onRetry}
              className={`${
                isShort ? 'col-span-2' : ''
              } min-h-[44px] rounded-lg bg-[#FFB65C] hover:bg-[#FFC477] text-[#080A0C] font-semibold text-sm cursor-pointer transition-colors ${
                language === 'bn' ? 'font-bengali' : ''
              }`}
            >
              {language === 'bn' ? 'আবার চেষ্টা করুন' : t(UI_STRINGS.restartCheckpoint, language)}
            </button>

            {failures >= 2 && (
              <button
                type="button"
                onClick={onToggleAssist}
                className={`min-h-[44px] px-3 rounded-lg border text-xs sm:text-sm cursor-pointer transition-colors ${
                  assistActive
                    ? 'bg-[#172B22] border-[#82B89A]/60 text-[#CBEAD7]'
                    : 'bg-[#111923] hover:bg-[#192634] border-white/15 text-[#E2E8ED]'
                } ${language === 'bn' ? 'font-bengali' : ''}`}
              >
                {language === 'bn'
                  ? assistActive
                    ? 'সাহায্য নিন: চালু ✓'
                    : 'সাহায্য নিন (সহজ মোড)'
                  : assistActive
                    ? 'Assist Mode: ON ✓'
                    : 'Assist Mode'}
              </button>
            )}

            {canSkipLevel && (
              <button
                type="button"
                onClick={() => setConfirmSkip(true)}
                className={`min-h-[44px] px-3 rounded-lg bg-[#1C1712] hover:bg-[#2A2118] border border-[#FFB65C]/45 text-[#F4D9B0] text-xs sm:text-sm cursor-pointer transition-colors ${
                  language === 'bn' ? 'font-bengali' : ''
                }`}
              >
                {language === 'bn' ? 'লেভেল এড়িয়ে যান' : 'Skip Level'}
              </button>
            )}

            <button
              type="button"
              onClick={onRestartChapter}
              className={`min-h-[44px] px-3 rounded-lg bg-[#111923] hover:bg-[#192634] border border-white/12 text-[#E2E8ED] text-xs sm:text-sm cursor-pointer transition-colors ${
                language === 'bn' ? 'font-bengali' : ''
              }`}
            >
              {t(UI_STRINGS.restartChapter, language)}
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              className={`min-h-[44px] px-3 rounded-lg bg-[#0E151E] hover:bg-[#16212E] border border-white/12 text-[#C8D3DC] text-xs sm:text-sm cursor-pointer transition-colors ${
                language === 'bn' ? 'font-bengali' : ''
              }`}
            >
              {t(UI_STRINGS.settings, language)}
            </button>
            <button
              type="button"
              onClick={onMainMenu}
              className={`${
                isShort ? 'col-span-2' : ''
              } min-h-[44px] px-3 rounded-lg bg-transparent hover:bg-white/5 border border-white/10 text-[#98A6B2] text-xs sm:text-sm cursor-pointer transition-colors ${
                language === 'bn' ? 'font-bengali' : ''
              }`}
            >
              {t(UI_STRINGS.mainMenu, language)}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export const ChapterCompleteOverlay: React.FC<{
  summary: NonNullable<HUDSnapshot['chapterSummary']>;
  language: Language;
  onContinueChapter: (next: ChapterId) => void;
  onMainMenu: () => void;
}> = ({ summary, language, onContinueChapter, onMainMenu }) => {
  const meta = CHAPTER_META[summary.chapter];
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 bg-[#06090D]/92 pointer-events-auto nishi-safe-top nishi-safe-bottom nishi-safe-x">
      <div className="max-w-lg w-full max-h-[92dvh] nishi-scroll-surface rounded-xl bg-[#0A0F15] border border-white/15 p-5 sm:p-7 space-y-5">
        <div className="space-y-1 border-b border-white/10 pb-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-[#FFB65C] tracking-widest uppercase">
              {language === 'bn' ? 'অধ্যায় সমাপ্ত' : 'Chapter Complete'}
            </p>
            {summary.assisted && (
              <span className={`text-[11px] px-2 py-0.5 rounded bg-[#1A242D] border border-[#FFB65C]/40 text-[#E8CFA5] ${language === 'bn' ? 'font-bengali' : ''}`}>
                {language === 'bn' ? 'সহায়তায় সম্পন্ন' : 'Assisted'}
              </span>
            )}
          </div>
          <h2 className={`text-xl sm:text-2xl text-[#F0EAE0] ${language === 'bn' ? 'font-bengali-serif font-semibold' : 'font-display'}`}>
            {t(meta.title, language)}
          </h2>
        </div>

        <div className="grid grid-cols-3 gap-3 text-center py-1">
          <div>
            <div className="text-lg sm:text-xl font-mono-num text-[#FFB65C]">{summary.cluesFound}</div>
            <div className={`text-[11px] sm:text-xs text-[#8FA2B2] ${language === 'bn' ? 'font-bengali' : ''}`}>
              {language === 'bn' ? 'সংগৃহীত সূত্র' : 'Clues Found'}
            </div>
          </div>
          <div>
            <div className="text-lg sm:text-xl font-mono-num text-[#82B89A]">{summary.ignoredCalls}</div>
            <div className={`text-[11px] sm:text-xs text-[#8FA2B2] ${language === 'bn' ? 'font-bengali' : ''}`}>
              {language === 'bn' ? 'উপেক্ষিত ডাক' : 'Calls Ignored'}
            </div>
          </div>
          <div>
            <div className="text-lg sm:text-xl font-mono-num text-[#C95C5C]">{summary.answeredCalls}</div>
            <div className={`text-[11px] sm:text-xs text-[#8FA2B2] ${language === 'bn' ? 'font-bengali' : ''}`}>
              {language === 'bn' ? 'উত্তর দেওয়া ডাক' : 'Calls Answered'}
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          {summary.nextChapter && (
            <button
              type="button"
              onClick={() => onContinueChapter(summary.nextChapter!)}
              className={`flex-1 min-h-[46px] rounded-lg bg-[#FFB65C] hover:bg-[#FFC477] text-[#080A0C] font-semibold text-sm cursor-pointer transition-colors ${
                language === 'bn' ? 'font-bengali' : ''
              }`}
            >
              {t(UI_STRINGS.nextChapter, language)}
            </button>
          )}
          <button
            type="button"
            onClick={onMainMenu}
            className={`min-h-[46px] px-5 rounded-lg bg-[#101822] hover:bg-[#192634] border border-white/10 text-[#C8D3DC] text-sm cursor-pointer ${
              language === 'bn' ? 'font-bengali' : ''
            }`}
          >
            {t(UI_STRINGS.mainMenu, language)}
          </button>
        </div>
      </div>
    </div>
  );
};

export const EndingOverlay: React.FC<{
  ending: EndingInfo;
  summary: HUDSnapshot['chapterSummary'];
  language: Language;
  onReplay: () => void;
  onMainMenu: () => void;
}> = ({ ending, summary, language, onReplay, onMainMenu }) => {
  const [showCredits, setShowCredits] = useState(false);
  const isDawn = Boolean(ending.dawnScene);
  return (
    <div
      className={`fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 pointer-events-auto nishi-safe-top nishi-safe-bottom nishi-safe-x ${
        isDawn
          ? 'bg-gradient-to-b from-[#241B14]/86 via-[#121012]/90 to-[#090B0E]/96'
          : 'bg-[#05080C]/94'
      }`}
    >
      <div
        className={`max-w-xl w-full p-5 sm:p-8 space-y-5 rounded-xl border max-h-[92dvh] nishi-scroll-surface ${
          isDawn
            ? 'bg-[#12100E]/96 border-[#FFB65C]/50'
            : 'bg-[#0A0F15] border-[#6B2020]/50'
        }`}
      >
        <div className="space-y-1 border-b border-white/10 pb-3">
          <p className="text-xs tracking-[0.22em] text-[#FFB65C] uppercase">
            {ending.type === 'secret'
              ? language === 'bn'
                ? 'গোপন ও প্রকৃত পরিণতি'
                : 'Canonical True Ending'
              : ending.type === 'bad'
                ? language === 'bn'
                  ? 'অন্ধকার পরিণতি'
                  : 'Bad Ending'
                : language === 'bn'
                  ? 'ভালো পরিণতি'
                  : 'Good Ending'}
          </p>
          <h1 className={`text-xl sm:text-3xl text-[#F4EFE6] ${language === 'bn' ? 'font-bengali-serif font-semibold' : 'font-display'}`}>
            {t(ending.title, language)}
          </h1>
        </div>

        {showCredits ? (
          <div className={`space-y-3.5 text-xs sm:text-sm text-[#D4DCE2] leading-relaxed ${language === 'bn' ? 'font-bengali' : ''}`}>
            <div className="space-y-1">
              <p className="font-display text-base text-[#FFB65C] tracking-wider">
                NISHI: THE MIDNIGHT CALL — V5.7
              </p>
              <p className="text-xs text-[#9EB0BE] uppercase tracking-wider">
                {language === 'bn'
                  ? 'মোবাইল রেসপনসিভ, পূর্ণস্ক্রিন ও টাচ আপডেট'
                  : 'Mobile Responsive, Fullscreen & Touch Optimization Update'}
              </p>
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5 pt-1">
              {(
                ['arif', 'maya', 'dadi', 'boatman', 'nishi_mimic', 'nishi_stalker', 'nishi_wraith'] as const
              ).map((pid) => {
                const entry = CHARACTER_PORTRAIT_BY_ID[pid];
                return (
                  <div key={pid} className="space-y-1 text-center">
                    <img
                      src={entry.portraitUrl}
                      alt={t(entry.name, language)}
                      className="w-full aspect-[3/4] object-cover object-top border border-white/15 bg-[#080C11]"
                    />
                    <span className="block text-[9px] text-[#9EB0BE] truncate">
                      {t(entry.name, language).split('—')[0].trim()}
                    </span>
                  </div>
                );
              })}
            </div>
            <p>
              {language === 'bn'
                ? 'বাংলার গ্রামীণ বর্ষা, নদী ও লোককথার আবহে নির্মিত ৭ অধ্যায়ের মনস্তাত্ত্বিক ভৌতিক অভিজ্ঞতা—আরিফ ও মায়ার স্মৃতি, নিশির তিন রূপ, এবং বাংলার ঐতিহ্যবাহী লোককথার ছায়া।'
                : 'A 7-chapter Bangladeshi psychological horror journey shaped by monsoon rivers, village folklore, Arif and Maya’s memories, and Nishi’s three escalating forms.'}
            </p>
          </div>
        ) : (
          <div className={`space-y-3.5 text-xs sm:text-base text-[#D4DCE2] leading-relaxed ${language === 'bn' ? 'font-bengali' : ''}`}>
            <p>{t(ending.description, language)}</p>
            <p className="text-[#FFB65C]/90 italic">{t(ending.epilogue, language)}</p>
          </div>
        )}

        {summary && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#8FA2B2] border-t border-white/10 pt-3">
            <span>
              {language === 'bn' ? 'সূত্র' : 'Clues'}:{' '}
              <strong className="font-mono-num text-[#F0EAE0]">{summary.cluesFound}</strong>
            </span>
            <span>
              {language === 'bn' ? 'উপেক্ষিত ডাক' : 'Calls Resisted'}:{' '}
              <strong className="font-mono-num text-[#82B89A]">{summary.ignoredCalls}</strong>
            </span>
            <span>
              {language === 'bn' ? 'উত্তর দেওয়া ডাক' : 'Calls Answered'}:{' '}
              <strong className="font-mono-num text-[#C95C5C]">{summary.answeredCalls}</strong>
            </span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2 pt-1">
          <button
            type="button"
            onClick={onReplay}
            className={`flex-1 min-h-[44px] rounded-lg bg-[#FFB65C] hover:bg-[#FFC477] text-[#080A0C] font-semibold text-sm cursor-pointer ${
              language === 'bn' ? 'font-bengali' : ''
            }`}
          >
            {language === 'bn' ? 'পুনরায় শুরু করুন' : 'Play Again'}
          </button>
          <button
            type="button"
            onClick={() => setShowCredits((prev) => !prev)}
            className={`min-h-[44px] px-4 rounded-lg bg-[#101822] hover:bg-[#192634] border border-white/15 text-[#E0D6C6] text-sm cursor-pointer ${
              language === 'bn' ? 'font-bengali' : ''
            }`}
          >
            {showCredits
              ? language === 'bn'
                ? 'সমাপ্তি দেখুন'
                : 'Ending Note'
              : t(UI_STRINGS.credits, language)}
          </button>
          <button
            type="button"
            onClick={onMainMenu}
            className={`min-h-[44px] px-5 rounded-lg bg-[#101822] hover:bg-[#192634] border border-white/10 text-[#C8D3DC] text-sm cursor-pointer ${
              language === 'bn' ? 'font-bengali' : ''
            }`}
          >
            {t(UI_STRINGS.mainMenu, language)}
          </button>
        </div>
      </div>
    </div>
  );
};
