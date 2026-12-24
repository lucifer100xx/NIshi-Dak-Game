import React, { useState } from 'react';
import { Lock, Maximize2, Minimize2 } from 'lucide-react';
import { CHARACTER_PORTRAITS, isCharacterPortraitUnlocked } from '../data/characterPortraits';
import { ACHIEVEMENTS, ALL_CHAPTERS, CHAPTER_META, ITEM_CATALOG, t, UI_STRINGS } from '../game/i18n';
import { ChapterId, DifficultyMode, GameSettings, ProfileProgress, SaveData } from '../game/types';
import { FullscreenController } from '../hooks/useFullscreen';
import { ViewportState } from '../hooks/useViewport';
import { PWAInstallButton } from './PWAInstallButton';

interface MainMenuProps {
  settings: GameSettings;
  viewport: ViewportState;
  fullscreen: FullscreenController;
  savedGame: SaveData | null;
  profile: ProfileProgress;
  onNewGame: (nightmareMode: boolean) => void;
  onContinue: () => void;
  onSelectChapter: (chapter: ChapterId, nightmareMode: boolean) => void;
  onReplayChapter: (chapter: ChapterId, nightmareMode: boolean) => void;
  onSelectDifficulty: (difficulty: DifficultyMode) => void;
  onOpenJournal: () => void;
  onOpenSettings: () => void;
  onToggleLanguage: () => void;
}

type SubPanel = 'none' | 'chapters' | 'extras' | 'howto' | 'credits';

function formatCheckpointName(checkpointId: string, lang: 'bn' | 'en'): string {
  const clean = checkpointId.replace(/_/g, ' ').trim();
  if (!clean || clean === 'start') return lang === 'bn' ? 'অধ্যায়ের শুরু' : 'Chapter Start';
  return clean.replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function formatSaveTimestamp(ts: number, lang: 'bn' | 'en'): string {
  try {
    return new Date(ts).toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export const MainMenu: React.FC<MainMenuProps> = ({
  settings,
  viewport,
  fullscreen,
  savedGame,
  profile,
  onNewGame,
  onContinue,
  onSelectChapter,
  onReplayChapter,
  onSelectDifficulty,
  onOpenJournal,
  onOpenSettings,
  onToggleLanguage,
}) => {
  const [subPanel, setSubPanel] = useState<SubPanel>('none');
  const lang = settings.language;
  const nightmareSelected = settings.difficulty === 'nightmare';
  const savedDifficulty: DifficultyMode | null = savedGame
    ? savedGame.difficulty ?? (savedGame.nightmareMode ? 'nightmare' : 'normal')
    : null;
  const isShort = viewport.isShortLandscape;
  const isTouch = viewport.isTouchDevice;

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-auto nishi-safe-top nishi-safe-bottom nishi-safe-x overflow-hidden">
      {/* Contrast gradient scrim */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(8,10,12,0.9) 0%, rgba(8,10,12,0.62) 45%, rgba(8,10,12,0.16) 76%, rgba(8,10,12,0.48) 100%)',
        }}
      />

      {/* Top Utility Row: Fullscreen + Install App + Language */}
      <div className="relative z-10 flex items-center justify-end gap-2 px-3 sm:px-8 pt-2.5 sm:pt-4 shrink-0">
        {fullscreen.isSupported && (
          <button
            type="button"
            onClick={() => void fullscreen.toggleFullscreen(viewport.isMobile)}
            className="min-h-[42px] px-3 rounded-xl bg-[#0A0F15]/88 hover:bg-[#14202C] border border-white/15 hover:border-[#FFB65C]/60 text-xs text-[#E4ECF2] hover:text-[#FFB65C] flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            {fullscreen.isFullscreen ? (
              <Minimize2 className="w-4 h-4 shrink-0" />
            ) : (
              <Maximize2 className="w-4 h-4 shrink-0" />
            )}
            <span className={lang === 'bn' ? 'font-bengali' : ''}>
              {fullscreen.isFullscreen
                ? lang === 'bn'
                  ? 'পূর্ণস্ক্রিন বন্ধ'
                  : 'Exit Fullscreen'
                : lang === 'bn'
                  ? 'পূর্ণস্ক্রিন'
                  : 'Fullscreen'}
            </span>
          </button>
        )}

        <PWAInstallButton language={lang} compact />

        <button
          type="button"
          onClick={onToggleLanguage}
          className="min-h-[42px] px-3 rounded-xl text-xs text-[#E0DCD2] hover:text-[#FFB65C] transition-colors cursor-pointer border border-white/15 bg-[#0A0F15]/88"
        >
          {lang === 'bn' ? 'English' : 'বাংলা'}
        </button>
      </div>

      {/* Main Content Area (Adaptive 2-column on short landscape, scroll-safe on portrait) */}
      <div className="relative z-10 flex-1 min-h-0 flex items-center px-4 sm:px-12 md:px-20 py-2 overflow-hidden">
        {subPanel === 'none' ? (
          <div
            className={`w-full max-h-full nishi-scroll-surface ${
              isShort
                ? 'grid grid-cols-12 gap-4 items-center max-w-4xl'
                : 'max-w-md space-y-5 py-2'
            }`}
          >
            {/* Brand Title + Difficulty Column */}
            <div className={isShort ? 'col-span-5 space-y-3' : 'space-y-4'}>
              <div className="space-y-2">
                <svg
                  viewBox="0 0 360 96"
                  className={`${isShort ? 'w-48 sm:w-56' : 'w-60 sm:w-80'} h-auto overflow-visible`}
                  aria-label="NISHI: The Midnight Call"
                >
                  <g transform="translate(2, 10)" stroke="#FFB65C" strokeWidth="1.4" fill="none" opacity="0.9">
                    <path d="M14 4 C14 -2, 26 -2, 26 4" />
                    <path d="M10 10 L30 10 L27 16 L13 16 Z" />
                    <path d="M13 16 C8 25, 8 36, 13 44 L27 44 C32 36, 32 25, 27 16" />
                    <ellipse cx="20" cy="30" rx="3.2" ry="6.2" fill="#FFB65C" opacity="0.85" stroke="none" />
                    <path d="M10 44 L30 44 L32 52 L8 52 Z" />
                    <line x1="12" y1="52" x2="28" y2="52" />
                  </g>
                  <text
                    x="48"
                    y="52"
                    fill="#F0EAE0"
                    fontFamily="Cinzel, Georgia, serif"
                    fontSize="48"
                    fontWeight="600"
                    letterSpacing="11"
                  >
                    NISHI
                  </text>
                  <line x1="48" y1="64" x2="320" y2="64" stroke="rgba(255,182,92,0.38)" strokeWidth="1" />
                  <text
                    x="50"
                    y="83"
                    fill="#FFB65C"
                    fontFamily="Cinzel, Georgia, serif"
                    fontSize="12.5"
                    letterSpacing="5.5"
                  >
                    THE MIDNIGHT CALL
                  </text>
                </svg>

                <div className="pl-1 space-y-1">
                  <p
                    className={`font-bengali-serif ${
                      isShort ? 'text-base sm:text-lg' : 'text-xl sm:text-2xl'
                    } text-[#D8D3C8] tracking-wide`}
                  >
                    নিশি — নিশির ডাক
                  </p>
                  <p className={`text-xs sm:text-sm text-[#8FA2B2] ${lang === 'bn' ? 'font-bengali' : 'italic'}`}>
                    {lang === 'bn'
                      ? '“সব ডাকের উত্তর দিতে নেই।”'
                      : '“Not every call should be answered.”'}
                  </p>
                </div>
              </div>

              {/* 3-Tier Difficulty Selector */}
              <div className="flex flex-wrap items-center gap-1.5 pl-1">
                {(['story', 'normal', 'nightmare'] as DifficultyMode[]).map((d) => {
                  const active = settings.difficulty === d;
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => onSelectDifficulty(d)}
                      className={`min-h-[38px] px-3 rounded-lg text-xs border transition-colors cursor-pointer ${
                        active
                          ? d === 'nightmare'
                            ? 'bg-[#3A1416] border-[#B64444] text-[#F4D0D0]'
                            : 'bg-[#1D2834] border-[#FFB65C]/70 text-[#FFB65C]'
                          : 'bg-[#0A0F15]/80 border-white/12 text-[#8FA2B2] hover:border-white/30'
                      } ${lang === 'bn' ? 'font-bengali' : ''}`}
                    >
                      {d === 'story'
                        ? lang === 'bn'
                          ? 'গল্প মোড'
                          : 'Story'
                        : d === 'normal'
                          ? lang === 'bn'
                            ? 'স্বাভাবিক'
                            : 'Normal'
                          : lang === 'bn'
                            ? 'নাইটমেয়ার'
                            : 'Nightmare'}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Primary Navigation Column */}
            <nav
              aria-label="Main Menu"
              className={
                isShort
                  ? 'col-span-7 grid grid-cols-2 gap-1.5 bg-[#080D13]/72 border border-white/10 rounded-xl p-2.5'
                  : 'flex flex-col items-start space-y-1 pt-1'
              }
            >
              <button
                type="button"
                onClick={() => onNewGame(nightmareSelected)}
                className={
                  isShort
                    ? 'col-span-2 min-h-[44px] px-4 rounded-lg bg-[#FFB65C] hover:bg-[#FFC77D] text-[#080B0F] font-semibold text-sm flex items-center justify-center cursor-pointer'
                    : 'group flex items-center gap-3 min-h-[44px] py-1.5 pr-6 text-left text-base sm:text-lg font-medium text-[#F4EFE6] hover:text-[#FFB65C] transition-colors cursor-pointer'
                }
              >
                {!isShort && (
                  <span className="w-5 h-px bg-[#FFB65C] transition-transform duration-150 group-hover:scale-x-125 origin-left" />
                )}
                <span className={lang === 'bn' ? 'font-bengali' : 'font-display tracking-wider'}>
                  {t(UI_STRINGS.newGame, lang)}
                </span>
              </button>

              <button
                type="button"
                onClick={onContinue}
                disabled={!savedGame}
                className={
                  isShort
                    ? `col-span-2 min-h-[44px] px-3.5 py-1.5 rounded-lg border text-left flex flex-col justify-center ${
                        savedGame
                          ? 'bg-[#121D29] hover:bg-[#192838] border-[#FFB65C]/40 text-[#EFE9DF] cursor-pointer'
                          : 'bg-[#0C1219]/70 border-white/8 text-[#596874] cursor-not-allowed'
                      }`
                    : `group flex flex-col items-start min-h-[44px] py-1.5 pr-6 text-left transition-colors ${
                        savedGame
                          ? 'text-[#D6DCE2] hover:text-[#FFB65C] cursor-pointer'
                          : 'text-[#55616B] cursor-not-allowed'
                      }`
                }
              >
                <span className={`flex items-center gap-3 ${isShort ? 'text-xs font-semibold' : 'text-base sm:text-lg'}`}>
                  {!isShort && (
                    <span
                      className={`w-5 h-px transition-colors ${
                        savedGame ? 'bg-white/25 group-hover:bg-[#FFB65C]' : 'bg-white/10'
                      }`}
                    />
                  )}
                  <span className={lang === 'bn' ? 'font-bengali' : 'font-display tracking-wider'}>
                    {t(UI_STRINGS.continueGame, lang)}
                  </span>
                </span>
                {!savedGame && (
                  <span className={`${isShort ? 'text-[10px]' : 'pl-8 pt-0.5 text-[11px]'} text-[#8FA5B8] ${lang === 'bn' ? 'font-bengali' : ''}`}>
                    {lang === 'bn' ? 'কোনো সেভ নেই — নতুন খেলা শুরু করুন' : 'No save yet — start a New Game'}
                  </span>
                )}
                {savedGame && (
                  <span
                    className={`${isShort ? 'text-[10px]' : 'pl-8 pt-0.5 text-[11px]'} text-[#8FA5B8] truncate max-w-full ${
                      lang === 'bn' ? 'font-bengali' : ''
                    }`}
                  >
                    {CHAPTER_META[savedGame.chapter].number}. {t(CHAPTER_META[savedGame.chapter].title, lang)} ·{' '}
                    {formatCheckpointName(savedGame.checkpointId, lang)}
                    {savedDifficulty ? ` · ${savedDifficulty.toUpperCase()}` : ''}
                    {savedGame.timestamp ? ` · ${formatSaveTimestamp(savedGame.timestamp, lang)}` : ''}
                  </span>
                )}
              </button>

              {[
                { key: 'chapters', label: t(UI_STRINGS.chapters, lang), onClick: () => setSubPanel('chapters') },
                {
                  key: 'journal',
                  label: lang === 'bn' ? 'ডায়েরি ও স্মৃতি' : 'Journal',
                  onClick: onOpenJournal,
                },
                {
                  key: 'extras',
                  label: `${t(UI_STRINGS.extras, lang)} (${profile.achievements.length}/${ACHIEVEMENTS.length})`,
                  onClick: () => setSubPanel('extras'),
                },
                { key: 'settings', label: t(UI_STRINGS.settings, lang), onClick: onOpenSettings },
                { key: 'howto', label: t(UI_STRINGS.howToPlay, lang), onClick: () => setSubPanel('howto') },
                { key: 'credits', label: t(UI_STRINGS.credits, lang), onClick: () => setSubPanel('credits') },
              ].map((btn) => (
                <button
                  key={btn.key}
                  type="button"
                  onClick={btn.onClick}
                  className={
                    isShort
                      ? `min-h-[42px] px-3 rounded-lg bg-[#101822]/90 hover:bg-[#192634] border border-white/12 text-xs text-[#DCE4EC] hover:text-[#FFB65C] text-center truncate cursor-pointer ${
                          lang === 'bn' ? 'font-bengali' : ''
                        }`
                      : 'group flex items-center gap-3 min-h-[40px] py-1 pr-6 text-left text-base sm:text-lg text-[#C7D0D8] hover:text-[#FFB65C] transition-colors cursor-pointer'
                  }
                >
                  {!isShort && (
                    <span className="w-5 h-px bg-white/20 group-hover:bg-[#FFB65C] transition-colors" />
                  )}
                  <span className={lang === 'bn' ? 'font-bengali' : 'font-display tracking-wider'}>
                    {btn.label}
                  </span>
                </button>
              ))}
            </nav>
          </div>
        ) : subPanel === 'chapters' ? (
          <div className="max-w-xl w-full rounded-xl bg-[#0A0F15]/96 border border-white/12 p-4 sm:p-7 space-y-4 max-h-[86dvh] flex flex-col">
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5 shrink-0">
              <h2 className={`text-lg sm:text-xl text-[#F0EAE0] ${lang === 'bn' ? 'font-bengali font-semibold' : 'font-display tracking-wider'}`}>
                {t(UI_STRINGS.chapters, lang)} (00–06)
              </h2>
              <button
                type="button"
                onClick={() => setSubPanel('none')}
                className="min-h-[40px] px-3 rounded-lg bg-[#121B24] text-xs sm:text-sm text-[#9EB4C6] hover:text-[#FFB65C] cursor-pointer"
              >
                {t(UI_STRINGS.back, lang)}
              </button>
            </div>

            <div className="flex-1 nishi-scroll-surface space-y-2.5 pr-1">
              <p className={`text-xs text-[#8FA2B2] ${lang === 'bn' ? 'font-bengali' : ''}`}>
                {lang === 'bn'
                  ? 'সমাপ্ত অধ্যায়ে "পুনরায় খেলুন" ব্যবহার করলে আপনার মূল ক্যাম্পেইন সেভ অক্ষত থাকবে।'
                  : 'Using “Replay” on completed chapters keeps your primary campaign save untouched.'}
              </p>

              {ALL_CHAPTERS.map((cid, idx) => {
                const meta = CHAPTER_META[cid];
                const completed = profile.chaptersCompleted.includes(cid);
                const prev = idx > 0 ? ALL_CHAPTERS[idx - 1] : null;
                const unlocked = idx === 0 || completed || (prev ? profile.chaptersCompleted.includes(prev) : false) || (savedGame?.unlockedChapters?.includes(cid) ?? false);
                return (
                  <div
                    key={cid}
                    className="w-full p-3.5 rounded-lg bg-[#101822]/90 border border-white/10 hover:border-[#FFB65C]/40 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => unlocked && onSelectChapter(cid, nightmareSelected)}
                      disabled={!unlocked}
                      className={`flex-1 text-left space-y-0.5 ${unlocked ? 'cursor-pointer' : 'cursor-not-allowed opacity-55'}`}
                    >
                      <div className="flex items-center gap-2">
                        <span className={`text-sm sm:text-base text-[#F0EAE0] hover:text-[#FFB65C] ${lang === 'bn' ? 'font-bengali font-medium' : 'font-display'}`}>
                          {meta.number}. {t(meta.title, lang)}
                        </span>
                        {!unlocked && (
                          <span className="text-[11px] text-[#8FA2B2]">{lang === 'bn' ? '🔒 আগের অধ্যায় শেষ করুন' : '🔒 Finish previous chapter'}</span>
                        )}
                        {completed && (
                          <span className="text-[11px] text-[#82B89A]">
                            {lang === 'bn' ? 'সমাপ্ত ✓' : 'Completed ✓'}
                          </span>
                        )}
                      </div>
                      <p className={`text-xs text-[#8FA2B2] ${lang === 'bn' ? 'font-bengali' : ''}`}>
                        {t(meta.subtitle, lang)} · {t(meta.weather, lang)}
                      </p>
                    </button>
                    <div className="flex items-center gap-2 shrink-0">
                      {completed && (
                        <button
                          type="button"
                          onClick={() => onReplayChapter(cid, nightmareSelected)}
                          className={`min-h-[40px] px-3 rounded-lg text-xs bg-[#13221C] hover:bg-[#1B3128] border border-[#82B89A]/45 text-[#CBEAD7] cursor-pointer ${
                            lang === 'bn' ? 'font-bengali' : ''
                          }`}
                        >
                          {lang === 'bn' ? 'পুনরায় খেলুন' : 'Replay'}
                        </button>
                      )}
                      {unlocked && !completed && (
                      <button
                        type="button"
                        onClick={() => onSelectChapter(cid, nightmareSelected)}
                        className={`min-h-[40px] px-3.5 rounded-lg text-xs bg-[#182330] hover:bg-[#243447] border border-[#FFB65C]/40 text-[#FFB65C] cursor-pointer ${
                          lang === 'bn' ? 'font-bengali' : ''
                        }`}
                      >
                        {lang === 'bn' ? 'খেলুন' : 'Play'}
                      </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : subPanel === 'extras' ? (
          <div className="max-w-2xl w-full rounded-xl bg-[#0A0F15]/96 border border-white/12 p-4 sm:p-7 space-y-4 max-h-[86dvh] flex flex-col">
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5 shrink-0">
              <h2 className={`text-lg sm:text-xl text-[#F0EAE0] ${lang === 'bn' ? 'font-bengali font-semibold' : 'font-display tracking-wider'}`}>
                {t(UI_STRINGS.extras, lang)}
              </h2>
              <button
                type="button"
                onClick={() => setSubPanel('none')}
                className="min-h-[40px] px-3 rounded-lg bg-[#121B24] text-xs sm:text-sm text-[#9EB4C6] hover:text-[#FFB65C] cursor-pointer"
              >
                {t(UI_STRINGS.back, lang)}
              </button>
            </div>

            <div className="flex-1 nishi-scroll-surface space-y-5 pr-1">
              <div className="space-y-2">
                <h3 className="text-xs uppercase tracking-wider text-[#FFB65C]">
                  {lang === 'bn' ? 'পরিণতি সংগ্রহ' : 'Endings Gallery'} ({profile.unlockedEndings.length}/3)
                </h3>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  {(['good', 'bad', 'secret'] as const).map((et) => {
                    const unlocked = profile.unlockedEndings.includes(et);
                    return (
                      <div
                        key={et}
                        className={`p-2.5 sm:p-3 rounded-lg border ${
                          unlocked ? 'bg-[#121D29] border-[#FFB65C]/45 text-[#F0EAE0]' : 'bg-[#0C1219] border-white/8 text-[#5F6F7B]'
                        }`}
                      >
                        <div className="font-semibold">
                          {et === 'good'
                            ? lang === 'bn'
                              ? 'নতুন ভোর'
                              : 'A New Dawn'
                            : et === 'bad'
                              ? lang === 'bn'
                                ? 'অন্ধকার পরিণতি'
                                : 'Lost Soul'
                              : lang === 'bn'
                                ? 'ভুলে যাওয়া সত্য'
                                : 'Forgotten Truth'}
                        </div>
                        <div className="text-[11px] opacity-80 mt-0.5">
                          {unlocked ? (lang === 'bn' ? 'আনলক' : 'Unlocked') : lang === 'bn' ? 'অজানা' : 'Locked'}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-[#0E151D] border border-white/10 space-y-1">
                  <div className="text-[#FFB65C]">
                    {lang === 'bn' ? 'সংগৃহীত ছবি' : 'Collected Photos'} ({profile.collectedPhotos.length})
                  </div>
                  <div className="text-[#9EB0BE]">
                    {profile.collectedPhotos.length === 0
                      ? lang === 'bn'
                        ? 'এখনো কোনো ছবি পাওয়া যায়নি'
                        : 'None recovered yet'
                      : profile.collectedPhotos
                          .map((id) => (ITEM_CATALOG[id] ? t(ITEM_CATALOG[id].name, lang) : id))
                          .join(' · ')}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-[#0E151D] border border-white/10 space-y-1">
                  <div className="text-[#FFB65C]">
                    {lang === 'bn' ? 'ডায়েরি ও নথি' : 'Diaries & Ledgers'} ({profile.collectedDiaries.length})
                  </div>
                  <div className="text-[#9EB0BE]">
                    {profile.collectedDiaries.length === 0
                      ? lang === 'bn'
                        ? 'এখনো কোনো নথি পাওয়া যায়নি'
                        : 'None recovered yet'
                      : profile.collectedDiaries
                          .map((id) => (ITEM_CATALOG[id] ? t(ITEM_CATALOG[id].name, lang) : id))
                          .join(' · ')}
                  </div>
                </div>
              </div>

              {/* Character Gallery */}
              <div className="space-y-2.5">
                {(() => {
                  const galleryCtx = {
                    chapter: savedGame?.chapter ?? ('prologue' as ChapterId),
                    flags: savedGame?.flags,
                    profile,
                  };
                  const unlockedCount = CHARACTER_PORTRAITS.filter((c) =>
                    isCharacterPortraitUnlocked(c, galleryCtx),
                  ).length;
                  return (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-xs uppercase tracking-wider text-[#FFB65C]">
                          {lang === 'bn' ? 'চরিত্র গ্যালারি' : 'Character Gallery'} ({unlockedCount}/{CHARACTER_PORTRAITS.length})
                        </h3>
                        <span className={`text-[11px] text-[#7E92A2] ${lang === 'bn' ? 'font-bengali' : ''}`}>
                          {lang === 'bn' ? 'গল্পের অগ্রগতিতে আনলক হয়' : 'Spoiler-protected'}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                        {CHARACTER_PORTRAITS.map((entry) => {
                          const unlocked = isCharacterPortraitUnlocked(entry, galleryCtx);
                          if (!unlocked) {
                            return (
                              <div
                                key={entry.id}
                                title={t(entry.spoilerLockedHint, lang)}
                                className="p-2 rounded bg-[#0B1016] border border-white/8 flex flex-col items-center justify-between text-center gap-1"
                              >
                                <div className="w-full aspect-[3/4] bg-[#06090D] border border-white/8 flex flex-col items-center justify-center gap-1 text-[#505E69]">
                                  <Lock className="w-4 h-4" />
                                  <span className="text-[9px] font-mono-num uppercase tracking-widest">LOCKED</span>
                                </div>
                                <div className={`text-[10px] text-[#6B7A86] leading-tight ${lang === 'bn' ? 'font-bengali' : ''}`}>
                                  {entry.isHorrorEntity
                                    ? lang === 'bn'
                                      ? 'অজানা ছায়া'
                                      : 'Hidden Form'
                                    : lang === 'bn'
                                      ? 'অপরিচিত'
                                      : 'Locked'}
                                </div>
                              </div>
                            );
                          }

                          return (
                            <div
                              key={entry.id}
                              className={`p-1.5 rounded border flex flex-col gap-1 ${
                                entry.isHorrorEntity
                                  ? 'bg-[#140D10] border-[#7D2B2B]/45'
                                  : 'bg-[#0E151D] border-white/12'
                              }`}
                            >
                              <img
                                src={entry.portraitUrl}
                                alt={t(entry.name, lang)}
                                loading="lazy"
                                className="w-full aspect-[3/4] object-cover object-top bg-[#080C11] border border-white/10"
                              />
                              <div className="px-0.5 space-y-0.5">
                                <div
                                  className={`text-[10px] font-semibold truncate ${
                                    entry.isHorrorEntity ? 'text-[#E37A7A]' : 'text-[#F0EAE0]'
                                  } ${lang === 'bn' ? 'font-bengali' : ''}`}
                                >
                                  {t(entry.name, lang)}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  );
                })()}
              </div>

              <div className="space-y-2">
                <h3 className="text-xs uppercase tracking-wider text-[#FFB65C]">
                  {lang === 'bn' ? 'অর্জনসমূহ' : 'Achievements'} ({profile.achievements.length}/{ACHIEVEMENTS.length})
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {ACHIEVEMENTS.map((ach) => {
                    const done = profile.achievements.includes(ach.id);
                    return (
                      <div
                        key={ach.id}
                        className={`p-3 rounded-lg border space-y-0.5 ${
                          done
                            ? 'bg-[#121C26] border-[#82B89A]/45 text-[#E8EEF2]'
                            : 'bg-[#0C1118] border-white/8 text-[#63727E]'
                        }`}
                      >
                        <div className={`text-xs font-semibold ${lang === 'bn' ? 'font-bengali' : ''}`}>
                          {t(ach.title, lang)} {done ? '✓' : ''}
                        </div>
                        <div className={`text-[11px] opacity-85 ${lang === 'bn' ? 'font-bengali' : ''}`}>
                          {t(ach.description, lang)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        ) : subPanel === 'howto' ? (
          <div className="max-w-lg w-full rounded-xl bg-[#0A0F15]/96 border border-white/12 p-4 sm:p-7 space-y-4 max-h-[86dvh] flex flex-col">
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5 shrink-0">
              <h2 className={`text-lg sm:text-xl text-[#F0EAE0] ${lang === 'bn' ? 'font-bengali font-semibold' : 'font-display tracking-wider'}`}>
                {t(UI_STRINGS.howToPlay, lang)}
              </h2>
              <button
                type="button"
                onClick={() => setSubPanel('none')}
                className="min-h-[40px] px-3 rounded-lg bg-[#121B24] text-xs sm:text-sm text-[#9EB4C6] hover:text-[#FFB65C] cursor-pointer"
              >
                {t(UI_STRINGS.back, lang)}
              </button>
            </div>
            <div className={`flex-1 nishi-scroll-surface space-y-3 text-xs sm:text-sm text-[#C7D0D8] pr-1 ${lang === 'bn' ? 'font-bengali leading-relaxed' : ''}`}>
              <p>
                {lang === 'bn'
                  ? 'আরিফকে নিয়ে বাংলার বর্ষার রাতে ৬টি অধ্যায় অন্বেষণ করো। প্রতিটি ডায়েরি ও প্রমাণ মনোযোগ দিয়ে পড়ো।'
                  : 'Guide Arif across all 6 chapters through rural Bangladesh at night, uncover Maya’s clues, and survive Nishi.'}
              </p>

              {true ? (
                <div className="grid grid-cols-2 gap-y-2 gap-x-4 text-xs pt-2 border-t border-white/10">
                  <span className="text-[#FFB65C] font-semibold">
                    {lang === 'bn' ? 'বাম পাশ স্পর্শ' : 'Left Side Touch'}
                  </span>
                  <span>{lang === 'bn' ? 'ভাসমান জয়স্টিক দিয়ে হাঁটা' : 'Walk with floating analog joystick'}</span>
                  <span className="text-[#FFB65C] font-semibold">
                    {lang === 'bn' ? 'ডান পাশ টানুন' : 'Drag Right Side'}
                  </span>
                  <span>{lang === 'bn' ? 'চারপাশে ক্যামেরা ঘোরানো' : 'Look around & pan camera'}</span>
                  <span className="text-[#FFB65C] font-semibold">
                    {lang === 'bn' ? 'দেখো / লুকাও' : 'Use / Hide'}
                  </span>
                  <span>{lang === 'bn' ? 'কথা বলা, পরীক্ষা ও লুকানো' : 'Interact, inspect & hide'}</span>
                  <span className="text-[#FFB65C] font-semibold">
                    {lang === 'bn' ? 'আলো বাটন' : 'Light Button'}
                  </span>
                  <span>{lang === 'bn' ? 'হারিকেন জ্বালানো / নেভানো' : 'Toggle Hurricane Lantern'}</span>
                  <span className="text-[#FFB65C] font-semibold">
                    {lang === 'bn' ? 'উঁকি বাটন' : 'Peek Buttons'}
                  </span>
                  <span>{lang === 'bn' ? 'লুকিয়ে থাকা অবস্থায় বাম/ডানে দেখা' : 'Peek safely while hiding'}</span>
                  <span className="text-[#FFB65C] font-semibold">
                    {lang === 'bn' ? 'সেটিংস → কন্ট্রোল' : 'Settings → Controls'}
                  </span>
                  <span>{lang === 'bn' ? 'বাটন সাইজ ও অবস্থান বদলান' : 'Customize size, opacity & layout'}</span>
                </div>
              ) : null}
              {(
                <div className="grid grid-cols-2 gap-y-2 gap-x-4 text-xs pt-2 border-t border-white/10">
                  <span className="text-[#FFB65C] font-mono-num">A / D / ← →</span>
                  <span>{lang === 'bn' ? 'সামনে-পেছনে হাঁটা' : 'Walk left / right'}</span>
                  <span className="text-[#FFB65C] font-mono-num">W / S / ↑ ↓</span>
                  <span>{lang === 'bn' ? 'রাস্তার গভীরতায় সরানো' : 'Step deeper / closer'}</span>
                  <span className="text-[#FFB65C] font-mono-num">Shift</span>
                  <span>{lang === 'bn' ? 'দৌড়ানো (দম খেয়াল রেখো)' : 'Sprint (watch stamina)'}</span>
                  <span className="text-[#FFB65C] font-mono-num">Space</span>
                  <span>{lang === 'bn' ? 'লাফ দেওয়া (বাধা টপকানো)' : 'Jump over obstacles'}</span>
                  <span className="text-[#FFB65C] font-mono-num">C / Ctrl</span>
                  <span>{lang === 'bn' ? 'নুয়ে হাঁটা (সাবধানে চলা)' : 'Crouch & move quietly'}</span>
                  <span className="text-[#FFB65C] font-mono-num">E</span>
                  <span>{lang === 'bn' ? 'কথা বলা, পরীক্ষা ও লুকানো' : 'Interact, inspect & enter hiding'}</span>
                  <span className="text-[#FFB65C] font-mono-num">Q / R</span>
                  <span>{lang === 'bn' ? 'লুকিয়ে থাকা অবস্থায় বামে-ডানে উঁকি' : 'Peek left / right while hidden'}</span>
                  <span className="text-[#FFB65C] font-mono-num">F</span>
                  <span>{lang === 'bn' ? 'হারিকেন জ্বালানো / নেভানো' : 'Toggle Hurricane Lantern'}</span>
                  <span className="text-[#FFB65C] font-mono-num">Tab</span>
                  <span>{lang === 'bn' ? 'জিনিসপত্র, ডায়েরি ও প্রমাণ বোর্ড' : 'Inventory, Journal & Board'}</span>
                  <span className="text-[#FFB65C] font-mono-num">Mouse Drag</span>
                  <span>{lang === 'bn' ? 'ক্যামেরা ঘোরানো' : 'Look around & pan camera'}</span>
                </div>
              )}

              <p className="text-xs text-[#FFB65C]/90 pt-2 border-t border-white/10">
                {lang === 'bn'
                  ? 'সতর্কতা: নিশি পরিচিত কণ্ঠ নকল করে ডাকে। উত্তর দিলে আতঙ্ক বাড়ে এবং সে তোমার অবস্থান টের পায়। খড়ের গাদা, আলমারি, খাটের নিচ বা ঝোপে লুকাও এবং হারিকেন নেভালে নিরাপদ থাকবে।'
                  : 'Warning: Nishi mimics loved voices. Answering raises fear and alerts it. Hide inside haystacks, wardrobes, under beds, or thickets, and extinguish your lantern to stay unseen.'}
              </p>
            </div>
          </div>
        ) : (
          <div className="max-w-lg w-full rounded-xl bg-[#0A0F15]/96 border border-white/12 p-4 sm:p-7 space-y-4 max-h-[86dvh] flex flex-col">
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5 shrink-0">
              <h2 className={`text-lg sm:text-xl text-[#F0EAE0] ${lang === 'bn' ? 'font-bengali font-semibold' : 'font-display tracking-wider'}`}>
                {t(UI_STRINGS.credits, lang)}
              </h2>
              <button
                type="button"
                onClick={() => setSubPanel('none')}
                className="min-h-[40px] px-3 rounded-lg bg-[#121B24] text-xs sm:text-sm text-[#9EB4C6] hover:text-[#FFB65C] cursor-pointer"
              >
                {t(UI_STRINGS.back, lang)}
              </button>
            </div>
            <div className={`flex-1 nishi-scroll-surface space-y-3 text-xs sm:text-sm text-[#C7D0D8] pr-1 ${lang === 'bn' ? 'font-bengali' : ''}`}>
              <p className="font-display text-base text-[#FFB65C] tracking-wider">
                NISHI: THE MIDNIGHT CALL — V5.7
              </p>
              <p className="text-xs text-[#9EB0BE] tracking-wide uppercase">
                {lang === 'bn'
                  ? 'মোবাইল রেসপনসিভ, পূর্ণস্ক্রিন ও টাচ অপ্টিমাইজেশন আপডেট'
                  : 'Mobile Responsive, Fullscreen & Touch Gameplay Optimization Update'}
              </p>
              <p>
                {lang === 'bn'
                  ? 'বাংলার লোককথা ও গ্রামীণ বর্ষার রাতের আবহে নির্মিত সম্পূর্ণ ৭ অধ্যায়ের থ্রিডি মনস্তাত্ত্বিক ভৌতিক অ্যাডভেঞ্চার—১০টি বাস্তবসম্মত চরিত্র, নিশির তিন ভয়ংকর রূপ, ১৯টি মনস্তাত্ত্বিক ভৌতিক ঘটনা, মায়ার স্মৃতি ও নদী-নৌকাযাত্রা সহ।'
                  : 'A complete 7-chapter 3D Bengali folklore psychological horror adventure inspired by rural Bangladesh monsoon nights, featuring 10 realistic characters, Nishi’s three escalating forms, 19 psychological horror events, Maya’s memories, and the river boat arrival.'}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Desktop Keyboard Hints Footer (Hidden on touch devices!) */}
      {!isTouch && (
        <div className="relative z-10 flex items-center justify-between gap-4 px-6 sm:px-14 md:px-20 pb-4 text-xs text-[#829CB0] shrink-0">
          <p className="truncate">
            {lang === 'bn'
              ? 'A/D হাঁটা · Shift দৌড় · Space লাফ · C লুকানো · E পরীক্ষা · F হারিকেন · Tab ডায়েরি ও ব্যাগ'
              : 'WASD Move · Shift Run · Space Jump · C Crouch/Hide · E Interact · F Lantern · Tab Bag & Journal'}
          </p>
        </div>
      )}
    </div>
  );
};
