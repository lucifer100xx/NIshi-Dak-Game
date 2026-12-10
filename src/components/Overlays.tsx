import React from 'react';
import { CHAPTER_META, t, UI_STRINGS } from '../game/i18n';
import { ChapterId, CutsceneData, EndingInfo, HUDSnapshot, Language } from '../game/types';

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
        isDawn ? 'bg-gradient-to-b from-[#2A1F18]/50 via-transparent to-[#1B130E]/65' : 'bg-[#06090D]/55'
      }`}
    >
      <div className="h-14 sm:h-16 bg-[#040608] w-full flex items-center justify-end px-6">
        <button
          onClick={onSkip}
          className="text-xs text-[#8FA2B2] hover:text-[#FFB65C] cursor-pointer px-3 py-1 border border-white/15"
        >
          {t(UI_STRINGS.skipCutscene, language)}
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
            <p className="font-bengali text-xl sm:text-2xl text-[#C8D3DC] pt-2">
              {cutscene.titleCard.bengali}
            </p>
          </div>
        ) : null}

        {currentLine && (
          <p
            className={`max-w-2xl text-lg sm:text-2xl leading-relaxed drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)] ${
              isDawn ? 'text-[#FFF4DE]' : 'text-[#ECE6DC]'
            } ${language === 'bn' ? 'font-bengali' : 'font-display italic'}`}
          >
            {t(currentLine, language)}
          </p>
        )}
      </div>

      <div className="h-14 sm:h-16 bg-[#040608] w-full" />
    </div>
  );
};

export const DeathScreen: React.FC<{
  language: Language;
  onRetry: () => void;
  onRestartChapter: () => void;
  onMainMenu: () => void;
}> = ({ language, onRetry, onRestartChapter, onMainMenu }) => (
  <div className="fixed inset-0 z-40 flex items-center justify-center p-6 bg-[#060709]/95 pointer-events-auto">
    <div className="max-w-md w-full text-center space-y-6">
      <div className="space-y-2">
        <h1
          className={`text-2xl sm:text-3xl text-[#C94F4F] ${
            language === 'bn' ? 'font-bengali font-semibold' : 'font-display tracking-wider'
          }`}
        >
          {t(UI_STRINGS.deathTitle, language)}
        </h1>
        <p className={`text-sm text-[#95A2AD] ${language === 'bn' ? 'font-bengali' : ''}`}>
          {t(UI_STRINGS.deathSub, language)}
        </p>
      </div>

      <div className="flex flex-col space-y-2.5 pt-2">
        <button
          onClick={onRetry}
          className={`py-3 bg-[#FFB65C] hover:bg-[#FFC477] text-[#080A0C] font-semibold text-sm cursor-pointer transition-colors ${
            language === 'bn' ? 'font-bengali' : ''
          }`}
        >
          {t(UI_STRINGS.restartCheckpoint, language)}
        </button>
        <button
          onClick={onRestartChapter}
          className={`py-2.5 bg-[#111923] hover:bg-[#192634] border border-white/12 text-[#E2E8ED] text-sm cursor-pointer transition-colors ${
            language === 'bn' ? 'font-bengali' : ''
          }`}
        >
          {t(UI_STRINGS.restartChapter, language)}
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
    </div>
  </div>
);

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
          <p className="text-xs text-[#FFB65C] tracking-widest uppercase">
            {language === 'bn' ? 'অধ্যায় সমাপ্ত' : 'Chapter Complete'}
          </p>
          <h2 className={`text-2xl text-[#F0EAE0] ${language === 'bn' ? 'font-bengali font-semibold' : 'font-display'}`}>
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
                ? 'গোপন পরিণতি'
                : 'Secret Ending Unlocked'
              : ending.type === 'bad'
                ? language === 'bn'
                  ? 'অন্ধকার পরিণতি'
                  : 'Bad Ending'
                : language === 'bn'
                  ? 'ভালো পরিণতি'
                  : 'Good Ending'}
          </p>
          <h1 className={`text-2xl sm:text-3xl text-[#F4EFE6] ${language === 'bn' ? 'font-bengali font-semibold' : 'font-display'}`}>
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
