import React, { useState } from 'react';
import { Camera, Pause, Play, SkipForward, X } from 'lucide-react';
import { CHAPTER_META, t, UI_STRINGS } from '../game/i18n';
import { CHAPTER_FAILURE_HINTS } from '../game/StoryContent';
import {
  ActiveFlashbackHUD,
  ChapterId,
  CutsceneData,
  EndingInfo,
  HUDSnapshot,
  Language,
} from '../game/types';

export const CutsceneOverlay: React.FC<{
  cutscene: CutsceneData;
  language: Language;
  onSkip: () => void;
}> = ({ cutscene, language, onSkip }) => {
  const progress = Math.min(1, cutscene.elapsed / Math.max(0.1, cutscene.duration));
  const lineIndex = Math.min(
    cutscene.lines.length - 1,
    Math.floor(progress * cutscene.lines.length),
  );
  const currentLine = cutscene.lines[lineIndex];
  const isDawn = Boolean(cutscene.isDawn);

  return (
    <div
      className={`fixed inset-0 z-30 flex flex-col justify-between pointer-events-auto ${
        isDawn ? 'bg-gradient-to-b from-[#2A1F18]/50 via-transparent to-[#1B130E]/65' : 'bg-[#06090D]/62'
      }`}
    >
      <div className="h-14 sm:h-16 bg-[#040608] w-full flex items-center justify-end px-6">
        <button
          onClick={onSkip}
          className={`text-xs text-[#9EB0BE] hover:text-[#FFB65C] cursor-pointer px-3 py-1.5 border border-white/15 hover:border-[#FFB65C]/50 flex items-center gap-1.5 transition-colors ${
            language === 'bn' ? 'font-bengali' : ''
          }`}
        >
          <SkipForward className="w-3.5 h-3.5" />
          <span>{t(UI_STRINGS.skipCutscene, language)}</span>
        </button>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center px-6 text-center space-y-5">
        {cutscene.titleCard ? (
          <div className="space-y-3">
            <h1 className="font-display text-5xl sm:text-7xl tracking-[0.28em] text-[#F2ECE2]">
              {cutscene.titleCard.main}
            </h1>
            <p className="font-display text-sm sm:text-base tracking-[0.42em] text-[#FFB65C]">
              {cutscene.titleCard.sub}
            </p>
            <p className="font-bengali-serif text-xl sm:text-2xl text-[#C8D3DC] pt-2">
              {cutscene.titleCard.bengali}
            </p>
          </div>
        ) : null}

        {currentLine && (
          <p
            className={`max-w-2xl text-lg sm:text-2xl leading-relaxed drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)] ${
              isDawn ? 'text-[#FFF4DE]' : 'text-[#ECE6DC]'
            } ${language === 'bn' ? 'font-bengali-serif' : 'font-display italic'}`}
          >
            {t(currentLine, language)}
          </p>
        )}
      </div>

      <div className="h-14 sm:h-16 bg-[#040608] w-full flex flex-col justify-start">
        <div className="h-[2px] w-full bg-white/10">
          <div
            className="h-full bg-[#FFB65C]/80 transition-all duration-150"
            style={{ width: `${Math.round(progress * 100)}%` }}
          />
        </div>
      </div>
    </div>
  );
};

export const FlashbackOverlay: React.FC<{
  flashback: ActiveFlashbackHUD;
  language: Language;
  onTogglePause: () => void;
  onClose: () => void;
}> = ({ flashback, language, onTogglePause, onClose }) => {
  const pct = Math.max(0, Math.min(100, Math.round(flashback.progress * 100)));
  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between pointer-events-auto bg-gradient-to-b from-[#2A1D10]/70 via-[#1E150B]/40 to-[#140E07]/80">
      <div className="h-14 bg-[#0B0805]/95 border-b border-[#E5B468]/25 flex items-center justify-between px-6">
        <div className="space-y-0.5">
          <p className="text-[10px] tracking-[0.22em] text-[#E5B468] uppercase">
            {language === 'bn' ? 'স্মৃতির ফ্ল্যাশব্যাক' : 'Memory Flashback'}
          </p>
          <h3 className={`text-sm text-[#FFF2D9] ${language === 'bn' ? 'font-bengali font-semibold' : 'font-display'}`}>
            {t(flashback.title, language)}
          </h3>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onTogglePause}
            className="px-2.5 py-1.5 border border-[#E5B468]/35 text-[#F4DCAC] hover:text-[#FFF3DA] text-xs cursor-pointer flex items-center gap-1"
          >
            {flashback.paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={onClose}
            className={`px-3 py-1.5 border border-[#E5B468]/35 text-[#F4DCAC] hover:border-[#E5B468] text-xs cursor-pointer flex items-center gap-1 ${
              language === 'bn' ? 'font-bengali' : ''
            }`}
          >
            <SkipForward className="w-3.5 h-3.5" />
            <span>{language === 'bn' ? 'এড়িয়ে যান' : 'Skip'}</span>
          </button>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-6">
        <div className="max-w-xl w-full bg-[#151009]/88 border border-[#E5B468]/40 p-6 sm:p-8 text-center space-y-3">
          <p className={`text-xs text-[#D6AE6E] ${language === 'bn' ? 'font-bengali' : 'tracking-wider'}`}>
            {t(flashback.subtitle, language)} · {t(flashback.speaker, language)}
          </p>
          <p
            className={`text-base sm:text-xl text-[#FFF5E2] leading-relaxed ${
              language === 'bn' ? 'font-bengali-serif' : 'font-display italic'
            }`}
          >
            “{t(flashback.narration, language)}”
          </p>
        </div>
      </div>

      <div className="h-12 bg-[#0B0805]/95 border-t border-[#E5B468]/20">
        <div className="h-[2px] w-full bg-white/10">
          <div className="h-full bg-[#E5B468] transition-all duration-100" style={{ width: `${pct}%` }} />
        </div>
      </div>
    </div>
  );
};

export const PhotoModeOverlay: React.FC<{
  language: Language;
  onNudge: (dx: number, dy: number, dz: number) => void;
  onCapture: () => void;
  onClose: () => void;
}> = ({ language, onNudge, onCapture, onClose }) => {
  const [savedMsg, setSavedMsg] = useState(false);

  const handleShot = () => {
    onCapture();
    setSavedMsg(true);
    window.setTimeout(() => setSavedMsg(false), 2200);
  };

  return (
    <div className="fixed inset-0 z-30 pointer-events-none flex flex-col justify-between p-5">
      {/* Subtle viewfinder frame corners */}
      <div className="flex items-center justify-between pointer-events-auto">
        <div className="px-3 py-1.5 bg-[#080C11]/85 border border-white/15 text-xs text-[#FFB65C] flex items-center gap-2">
          <Camera className="w-3.5 h-3.5" />
          <span className={language === 'bn' ? 'font-bengali' : 'uppercase tracking-widest'}>
            {language === 'bn' ? 'ফটো মোড (নিরাপদ অঞ্চল)' : 'Photo Mode (Safe Zone)'}
          </span>
        </div>
        <button
          onClick={onClose}
          className="px-3 py-1.5 bg-[#080C11]/85 border border-white/15 text-xs text-[#C8D3DC] hover:text-[#FFB65C] cursor-pointer flex items-center gap-1"
        >
          <X className="w-3.5 h-3.5" />
          <span className={language === 'bn' ? 'font-bengali' : ''}>
            {language === 'bn' ? 'বন্ধ করুন [Esc]' : 'Exit [Esc]'}
          </span>
        </button>
      </div>

      {savedMsg && (
        <div className="self-center px-4 py-2 bg-[#0A0F15]/92 border border-[#82B89A]/50 text-xs text-[#C8E8D4]">
          <span className={language === 'bn' ? 'font-bengali' : ''}>
            {language === 'bn' ? 'ছবি সংরক্ষিত হয়েছে (PNG ডাউনলোড)।' : 'Screenshot captured (PNG downloaded).'}
          </span>
        </div>
      )}

      <div className="self-center flex flex-wrap items-center gap-2 bg-[#080C11]/88 border border-white/15 px-3 py-2 pointer-events-auto text-xs text-[#C8D3DC]">
        <button onClick={() => onNudge(-0.7, 0, 0)} className="px-2 py-1 border border-white/10 hover:border-[#FFB65C]/50 cursor-pointer">
          ←
        </button>
        <button onClick={() => onNudge(0.7, 0, 0)} className="px-2 py-1 border border-white/10 hover:border-[#FFB65C]/50 cursor-pointer">
          →
        </button>
        <button onClick={() => onNudge(0, 0.35, 0)} className="px-2 py-1 border border-white/10 hover:border-[#FFB65C]/50 cursor-pointer">
          ↑
        </button>
        <button onClick={() => onNudge(0, -0.35, 0)} className="px-2 py-1 border border-white/10 hover:border-[#FFB65C]/50 cursor-pointer">
          ↓
        </button>
        <button onClick={() => onNudge(0, 0, -0.8)} className="px-2 py-1 border border-white/10 hover:border-[#FFB65C]/50 cursor-pointer">
          Zoom +
        </button>
        <button onClick={() => onNudge(0, 0, 0.8)} className="px-2 py-1 border border-white/10 hover:border-[#FFB65C]/50 cursor-pointer">
          Zoom -
        </button>
        <button
          onClick={handleShot}
          className={`ml-2 px-4 py-1.5 bg-[#FFB65C] hover:bg-[#FFC477] text-[#080A0C] font-semibold cursor-pointer flex items-center gap-1.5 ${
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
  onRetry,
  onRestartChapter,
  onToggleAssist,
  onSkipLevel,
  onOpenSettings,
  onMainMenu,
}) => {
  const [confirmSkip, setConfirmSkip] = useState(false);
  const hint = CHAPTER_FAILURE_HINTS[chapter];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-6 bg-[#060709]/95 pointer-events-auto">
      <div className="max-w-md w-full text-center space-y-5">
        <div className="space-y-2">
          <h1
            className={`text-2xl sm:text-3xl text-[#C94F4F] ${
              language === 'bn' ? 'font-bengali-serif font-semibold' : 'font-display tracking-wider'
            }`}
          >
            {t(UI_STRINGS.deathTitle, language)}
          </h1>
          <p className={`text-sm text-[#95A2AD] ${language === 'bn' ? 'font-bengali' : ''}`}>
            {t(UI_STRINGS.deathSub, language)}
          </p>
        </div>

        {/* Failure 2+: Contextual Hint */}
        {failures >= 2 && hint && (
          <div className="p-3.5 bg-[#101822]/95 border border-[#FFB65C]/30 text-left space-y-1">
            <p className={`text-xs text-[#FFB65C] font-semibold ${language === 'bn' ? 'font-bengali' : 'uppercase tracking-wider'}`}>
              {language === 'bn' ? 'সহায়ক ইঙ্গিত' : 'Survival Hint'}
            </p>
            <p className={`text-xs sm:text-sm text-[#DCE3E8] leading-relaxed ${language === 'bn' ? 'font-bengali' : ''}`}>
              {t(hint, language)}
            </p>
          </div>
        )}

        {/* Failure 3+: Respectful Optional Skip Prompt */}
        {canSkipLevel && !confirmSkip && (
          <div className="p-3.5 bg-[#141A22] border border-white/15 text-xs sm:text-sm text-[#D6DFE6]">
            <p className={language === 'bn' ? 'font-bengali leading-relaxed' : ''}>
              {language === 'bn'
                ? 'এই অংশটি কঠিন মনে হচ্ছে? চাইলে আবার চেষ্টা করতে পারেন অথবা পরবর্তী অংশে যেতে পারেন।'
                : 'Finding this section difficult? You can try again, turn on Assist Mode, or skip to the next section with a voice recap.'}
            </p>
          </div>
        )}

        {confirmSkip ? (
          <div className="p-5 bg-[#0D141C] border border-[#FFB65C]/45 space-y-4 text-left">
            <p className={`text-sm text-[#F0EAE0] ${language === 'bn' ? 'font-bengali leading-relaxed' : ''}`}>
              {language === 'bn'
                ? 'আপনি কি নিশ্চিতভাবে এই অধ্যায়টি এড়িয়ে যেতে চান? সংগৃহীত সূত্র ও জিনিসপত্র অক্ষুণ্ণ থাকবে এবং বাংলা ভয়েস সারসংক্ষেপের পর পরবর্তী অংশে নিয়ে যাওয়া হবে।'
                : 'Skip this chapter? Your collected clues and items stay intact, a Bengali voice recap will play, and only mandatory story progression will advance.'}
            </p>
            <div className="flex gap-2.5">
              <button
                onClick={() => {
                  setConfirmSkip(false);
                  onSkipLevel();
                }}
                className={`flex-1 py-2.5 bg-[#FFB65C] hover:bg-[#FFC477] text-[#080A0C] font-semibold text-xs cursor-pointer ${
                  language === 'bn' ? 'font-bengali' : ''
                }`}
              >
                {language === 'bn' ? 'হ্যাঁ, এড়িয়ে যান' : 'Confirm Skip'}
              </button>
              <button
                onClick={() => setConfirmSkip(false)}
                className={`flex-1 py-2.5 bg-[#15202C] hover:bg-[#1E2E3F] border border-white/15 text-[#D8E0E7] text-xs cursor-pointer ${
                  language === 'bn' ? 'font-bengali' : ''
                }`}
              >
                {language === 'bn' ? 'বাতিল করুন' : 'Cancel'}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col space-y-2.5 pt-1">
            <button
              onClick={onRetry}
              className={`py-3 bg-[#FFB65C] hover:bg-[#FFC477] text-[#080A0C] font-semibold text-sm cursor-pointer transition-colors ${
                language === 'bn' ? 'font-bengali' : ''
              }`}
            >
              {language === 'bn' ? 'আবার চেষ্টা করুন' : t(UI_STRINGS.restartCheckpoint, language)}
            </button>

            {failures >= 2 && (
              <button
                onClick={onToggleAssist}
                className={`py-2.5 border text-sm cursor-pointer transition-colors ${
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
                    : 'Get Help (Assist Mode)'}
              </button>
            )}

            {canSkipLevel && (
              <button
                onClick={() => setConfirmSkip(true)}
                className={`py-2.5 bg-[#1C1712] hover:bg-[#2A2118] border border-[#FFB65C]/45 text-[#F4D9B0] text-sm cursor-pointer transition-colors ${
                  language === 'bn' ? 'font-bengali' : ''
                }`}
              >
                {language === 'bn' ? 'লেভেল এড়িয়ে যান' : 'Skip Level'}
              </button>
            )}

            <button
              onClick={onRestartChapter}
              className={`py-2.5 bg-[#111923] hover:bg-[#192634] border border-white/12 text-[#E2E8ED] text-sm cursor-pointer transition-colors ${
                language === 'bn' ? 'font-bengali' : ''
              }`}
            >
              {t(UI_STRINGS.restartChapter, language)}
            </button>
            <button
              onClick={onOpenSettings}
              className={`py-2.5 bg-[#0E151E] hover:bg-[#16212E] border border-white/12 text-[#C8D3DC] text-sm cursor-pointer transition-colors ${
                language === 'bn' ? 'font-bengali' : ''
              }`}
            >
              {t(UI_STRINGS.settings, language)}
            </button>
            <button
              onClick={onMainMenu}
              className={`py-2.5 bg-transparent hover:bg-white/5 border border-white/10 text-[#98A6B2] text-sm cursor-pointer transition-colors ${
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
    <div className="fixed inset-0 z-40 flex items-center justify-center p-6 bg-[#06090D]/92 pointer-events-auto">
      <div className="max-w-lg w-full bg-[#0A0F15] border border-white/15 p-7 sm:p-8 space-y-6">
        <div className="space-y-1 border-b border-white/10 pb-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-[#FFB65C] tracking-widest uppercase">
              {language === 'bn' ? 'অধ্যায় সমাপ্ত' : 'Chapter Complete'}
            </p>
            {summary.assisted && (
              <span className={`text-[11px] px-2 py-0.5 bg-[#1A242D] border border-[#FFB65C]/40 text-[#E8CFA5] ${language === 'bn' ? 'font-bengali' : ''}`}>
                {language === 'bn' ? 'সহায়তা নিয়ে অধ্যায় সম্পন্ন' : 'Assisted Completion'}
              </span>
            )}
          </div>
          <h2 className={`text-2xl text-[#F0EAE0] ${language === 'bn' ? 'font-bengali-serif font-semibold' : 'font-display'}`}>
            {t(meta.title, language)}
          </h2>
        </div>

        <div className="grid grid-cols-3 gap-4 text-center py-2">
          <div>
            <div className="text-xl font-mono-num text-[#FFB65C]">{summary.cluesFound}</div>
            <div className={`text-xs text-[#8FA2B2] ${language === 'bn' ? 'font-bengali' : ''}`}>
              {language === 'bn' ? 'সংগৃহীত সূত্র' : 'Clues Found'}
            </div>
          </div>
          <div>
            <div className="text-xl font-mono-num text-[#82B89A]">{summary.ignoredCalls}</div>
            <div className={`text-xs text-[#8FA2B2] ${language === 'bn' ? 'font-bengali' : ''}`}>
              {language === 'bn' ? 'উপেক্ষিত ডাক' : 'Calls Ignored'}
            </div>
          </div>
          <div>
            <div className="text-xl font-mono-num text-[#C95C5C]">{summary.answeredCalls}</div>
            <div className={`text-xs text-[#8FA2B2] ${language === 'bn' ? 'font-bengali' : ''}`}>
              {language === 'bn' ? 'উত্তর দেওয়া ডাক' : 'Calls Answered'}
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          {summary.nextChapter && (
            <button
              onClick={() => onContinueChapter(summary.nextChapter!)}
              className={`flex-1 py-3 bg-[#FFB65C] hover:bg-[#FFC477] text-[#080A0C] font-semibold text-sm cursor-pointer transition-colors ${
                language === 'bn' ? 'font-bengali' : ''
              }`}
            >
              {t(UI_STRINGS.nextChapter, language)}
            </button>
          )}
          <button
            onClick={onMainMenu}
            className={`py-3 px-5 bg-[#101822] hover:bg-[#192634] border border-white/10 text-[#C8D3DC] text-sm cursor-pointer ${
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
  const isDawn = Boolean(ending.dawnScene);
  return (
    <div
      className={`fixed inset-0 z-40 flex items-center justify-center p-6 pointer-events-auto ${
        isDawn
          ? 'bg-gradient-to-b from-[#241B14]/88 via-[#121012]/92 to-[#090B0E]/96'
          : 'bg-[#05080C]/95'
      }`}
    >
      <div
        className={`max-w-xl w-full p-7 sm:p-9 space-y-6 border ${
          isDawn
            ? 'bg-[#12100E]/96 border-[#FFB65C]/50'
            : 'bg-[#0A0F15] border-[#6B2020]/50'
        }`}
      >
        <div className="space-y-1.5 border-b border-white/10 pb-4">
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
          <h1 className={`text-2xl sm:text-3xl text-[#F4EFE6] ${language === 'bn' ? 'font-bengali-serif font-semibold' : 'font-display'}`}>
            {t(ending.title, language)}
          </h1>
        </div>

        <div className={`space-y-4 text-sm sm:text-base text-[#D4DCE2] leading-relaxed ${language === 'bn' ? 'font-bengali' : ''}`}>
          <p>{t(ending.description, language)}</p>
          <p className="text-[#FFB65C]/90 italic">{t(ending.epilogue, language)}</p>
        </div>

        {summary && (
          <div className="flex items-center justify-between text-xs text-[#8FA2B2] border-t border-white/10 pt-4">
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

        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          <button
            onClick={onReplay}
            className={`flex-1 py-3 bg-[#FFB65C] hover:bg-[#FFC477] text-[#080A0C] font-semibold text-sm cursor-pointer ${
              language === 'bn' ? 'font-bengali' : ''
            }`}
          >
            {language === 'bn' ? 'পুনরায় শুরু করুন' : 'Play Again'}
          </button>
          <button
            onClick={onMainMenu}
            className={`py-3 px-6 bg-[#101822] hover:bg-[#192634] border border-white/10 text-[#C8D3DC] text-sm cursor-pointer ${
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
