import React, { useState } from 'react';
import { CHAPTER_META, t, UI_STRINGS, UPCOMING_CHAPTERS } from '../game/i18n';
import { ChapterId, GameSettings, SaveData } from '../game/types';

interface MainMenuProps {
  settings: GameSettings;
  savedGame: SaveData | null;
  onNewGame: () => void;
  onContinue: () => void;
  onSelectChapter: (chapter: ChapterId) => void;
  onOpenSettings: () => void;
  onToggleLanguage: () => void;
}

type SubPanel = 'none' | 'chapters' | 'howto' | 'credits';

export const MainMenu: React.FC<MainMenuProps> = ({
  settings,
  savedGame,
  onNewGame,
  onContinue,
  onSelectChapter,
  onOpenSettings,
  onToggleLanguage,
}) => {
  const [subPanel, setSubPanel] = useState<SubPanel>('none');
  const lang = settings.language;
  const unlocked = savedGame?.unlockedChapters ?? ['prologue'];

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-auto">
      {/* Subtle left-side contrast gradient scrim so typography pops without hiding the 3D scene */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(8,10,12,0.88) 0%, rgba(8,10,12,0.58) 38%, rgba(8,10,12,0.12) 72%, rgba(8,10,12,0.45) 100%)',
        }}
      />

      {/* Main Content Area */}
      <div className="relative z-10 flex-1 flex items-center px-6 sm:px-14 md:px-20">
        {subPanel === 'none' ? (
          <div className="max-w-md w-full space-y-8">
            {/* Bespoke SVG Title Lockup */}
            <div className="space-y-3">
              <svg
                viewBox="0 0 360 96"
                className="w-64 sm:w-80 h-auto overflow-visible"
                aria-label="NISHI: The Midnight Call"
              >
                {/* Minimal hurricane lantern silhouette mark */}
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

              <div className="pl-1 space-y-1.5">
                <p className="font-bengali text-xl sm:text-2xl text-[#D8D3C8] tracking-wide">
                  নিশি — নিশির ডাক
                </p>
                <p className="text-sm text-[#8FA2B2] italic">
                  {lang === 'bn'
                    ? '“রাতের অন্ধকারে কেউ নাম ধরে ডাকলে উত্তর দিয়ো না।”'
                    : '“Whatever you hear, do not answer.”'}
                </p>
              </div>
            </div>

            {/* Primary Video-Game Menu Navigation */}
            <nav className="flex flex-col items-start space-y-1.5 pt-2" aria-label="Main Menu">
              <button
                onClick={onNewGame}
                className="group flex items-center gap-3 py-2 pr-6 text-left text-base sm:text-lg font-medium text-[#F4EFE6] hover:text-[#FFB65C] transition-colors cursor-pointer"
              >
                <span className="w-5 h-px bg-[#FFB65C] transition-transform duration-150 group-hover:scale-x-125 origin-left" />
                <span className={lang === 'bn' ? 'font-bengali' : 'font-display tracking-wider'}>
                  {t(UI_STRINGS.newGame, lang)}
                </span>
              </button>

              <button
                onClick={onContinue}
                disabled={!savedGame}
                className={`group flex items-center gap-3 py-2 pr-6 text-left text-base sm:text-lg transition-colors ${
                  savedGame
                    ? 'text-[#D6DCE2] hover:text-[#FFB65C] cursor-pointer'
                    : 'text-[#55616B] cursor-not-allowed'
                }`}
              >
                <span
                  className={`w-5 h-px transition-colors ${
                    savedGame ? 'bg-white/25 group-hover:bg-[#FFB65C]' : 'bg-white/10'
                  }`}
                />
                <span className={lang === 'bn' ? 'font-bengali' : 'font-display tracking-wider'}>
                  {t(UI_STRINGS.continueGame, lang)}
                </span>
                {savedGame && (
                  <span className="text-xs text-[#829CB0] ml-1">
                    · {CHAPTER_META[savedGame.chapter].number}
                  </span>
                )}
              </button>

              <button
                onClick={() => setSubPanel('chapters')}
                className="group flex items-center gap-3 py-2 pr-6 text-left text-base sm:text-lg text-[#C7D0D8] hover:text-[#FFB65C] transition-colors cursor-pointer"
              >
                <span className="w-5 h-px bg-white/20 group-hover:bg-[#FFB65C] transition-colors" />
                <span className={lang === 'bn' ? 'font-bengali' : 'font-display tracking-wider'}>
                  {t(UI_STRINGS.chapters, lang)}
                </span>
              </button>

              <button
                onClick={onOpenSettings}
                className="group flex items-center gap-3 py-2 pr-6 text-left text-base sm:text-lg text-[#C7D0D8] hover:text-[#FFB65C] transition-colors cursor-pointer"
              >
                <span className="w-5 h-px bg-white/20 group-hover:bg-[#FFB65C] transition-colors" />
                <span className={lang === 'bn' ? 'font-bengali' : 'font-display tracking-wider'}>
                  {t(UI_STRINGS.settings, lang)}
                </span>
              </button>

              <button
                onClick={() => setSubPanel('howto')}
                className="group flex items-center gap-3 py-2 pr-6 text-left text-base sm:text-lg text-[#A8B4BE] hover:text-[#FFB65C] transition-colors cursor-pointer"
              >
                <span className="w-5 h-px bg-white/15 group-hover:bg-[#FFB65C] transition-colors" />
                <span className={lang === 'bn' ? 'font-bengali' : 'font-display tracking-wider'}>
                  {t(UI_STRINGS.howToPlay, lang)}
                </span>
              </button>

              <button
                onClick={() => setSubPanel('credits')}
                className="group flex items-center gap-3 py-2 pr-6 text-left text-base sm:text-lg text-[#8D99A4] hover:text-[#FFB65C] transition-colors cursor-pointer"
              >
                <span className="w-5 h-px bg-white/15 group-hover:bg-[#FFB65C] transition-colors" />
                <span className={lang === 'bn' ? 'font-bengali' : 'font-display tracking-wider'}>
                  {t(UI_STRINGS.credits, lang)}
                </span>
              </button>
            </nav>
          </div>
        ) : subPanel === 'chapters' ? (
          <div className="max-w-xl w-full bg-[#0A0F15]/95 border border-white/10 p-6 sm:p-8 space-y-5 max-h-[82vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className={`text-xl text-[#F0EAE0] ${lang === 'bn' ? 'font-bengali font-semibold' : 'font-display tracking-wider'}`}>
                {t(UI_STRINGS.chapters, lang)}
              </h2>
              <button
                onClick={() => setSubPanel('none')}
                className="text-sm text-[#829CB0] hover:text-[#FFB65C] cursor-pointer px-2 py-1"
              >
                {t(UI_STRINGS.back, lang)}
              </button>
            </div>

            <div className="space-y-3">
              {(['prologue', 'chapter1', 'chapter2'] as ChapterId[]).map((cid) => {
                const meta = CHAPTER_META[cid];
                const isUnlocked = unlocked.includes(cid) || cid === 'prologue';
                return (
                  <button
                    key={cid}
                    onClick={() => onSelectChapter(cid)}
                    className="w-full text-left p-4 bg-[#101822]/90 hover:bg-[#172330] border border-white/10 hover:border-[#FFB65C]/40 transition-colors cursor-pointer space-y-1"
                  >
                    <div className="flex items-center justify-between gap-4">
                      <span className={`text-base text-[#F0EAE0] ${lang === 'bn' ? 'font-bengali font-medium' : 'font-display'}`}>
                        {meta.number}. {t(meta.title, lang)}
                      </span>
                      <span className="text-xs text-[#FFB65C] shrink-0">
                        {isUnlocked
                          ? lang === 'bn'
                            ? 'খেলুন'
                            : 'Playable'
                          : lang === 'bn'
                            ? 'সরাসরি খেলুন'
                            : 'Jump In'}
                      </span>
                    </div>
                    <p className={`text-xs text-[#8FA2B2] ${lang === 'bn' ? 'font-bengali' : ''}`}>
                      {t(meta.subtitle, lang)} · {t(meta.weather, lang)}
                    </p>
                  </button>
                );
              })}

              <div className="pt-2 border-t border-white/10 space-y-2">
                <p className={`text-xs text-[#778A8E] ${lang === 'bn' ? 'font-bengali' : ''}`}>
                  {lang === 'bn' ? 'পরবর্তী অধ্যায়সমূহ (উন্নয়নাধীন)' : 'Upcoming Chapters (In Development)'}
                </p>
                {UPCOMING_CHAPTERS.map((uc) => (
                  <div
                    key={uc.number}
                    className="p-3 bg-[#0C1219]/70 border border-white/5 opacity-60 space-y-0.5"
                  >
                    <div className={`text-sm text-[#A5B2BC] ${lang === 'bn' ? 'font-bengali' : 'font-display'}`}>
                      {uc.number}. {t(uc.title, lang)}
                    </div>
                    <div className={`text-xs text-[#6E7F8C] ${lang === 'bn' ? 'font-bengali' : ''}`}>
                      {t(uc.subtitle, lang)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : subPanel === 'howto' ? (
          <div className="max-w-lg w-full bg-[#0A0F15]/95 border border-white/10 p-6 sm:p-8 space-y-5">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className={`text-xl text-[#F0EAE0] ${lang === 'bn' ? 'font-bengali font-semibold' : 'font-display tracking-wider'}`}>
                {t(UI_STRINGS.howToPlay, lang)}
              </h2>
              <button
                onClick={() => setSubPanel('none')}
                className="text-sm text-[#829CB0] hover:text-[#FFB65C] cursor-pointer px-2 py-1"
              >
                {t(UI_STRINGS.back, lang)}
              </button>
            </div>
            <div className={`space-y-3 text-sm text-[#C7D0D8] ${lang === 'bn' ? 'font-bengali leading-relaxed' : ''}`}>
              <p>
                {lang === 'bn'
                  ? 'আরিফকে নিয়ে রাতের অন্ধকারে গ্রামের পথ ও বাঁশবন অন্বেষণ করো। প্রতিটি প্রমাণ ও ডায়েরি মনোযোগ দিয়ে পড়ো।'
                  : 'Guide Arif through the monsoon night, examine clues carefully, and survive the folklore entity known as Nishi.'}
              </p>
              <div className="grid grid-cols-2 gap-y-2 gap-x-4 text-xs pt-2 border-t border-white/10">
                <span className="text-[#FFB65C] font-mono-num">A / D / ← →</span>
                <span>{lang === 'bn' ? 'সামনে-পেছনে হাঁটা' : 'Walk left / right'}</span>
                <span className="text-[#FFB65C] font-mono-num">W / S / ↑ ↓</span>
                <span>{lang === 'bn' ? 'রাস্তার গভীরতায় সরানো' : 'Step deeper / closer'}</span>
                <span className="text-[#FFB65C] font-mono-num">Shift</span>
                <span>{lang === 'bn' ? 'দৌড়ানো (পালানোর সময়)' : 'Sprint (during chase)'}</span>
                <span className="text-[#FFB65C] font-mono-num">Space</span>
                <span>{lang === 'bn' ? 'লাফ দেওয়া (বাঁশ টপকানো)' : 'Jump over fallen logs'}</span>
                <span className="text-[#FFB65C] font-mono-num">C / Ctrl</span>
                <span>{lang === 'bn' ? 'নুয়ে হাঁটা / খড়ের গাদায় লুকানো' : 'Crouch & hide in cover'}</span>
                <span className="text-[#FFB65C] font-mono-num">E</span>
                <span>{lang === 'bn' ? 'কথা বলা ও বস্তু পরীক্ষা' : 'Interact / Inspect'}</span>
                <span className="text-[#FFB65C] font-mono-num">F</span>
                <span>{lang === 'bn' ? 'হারিকেন জ্বালানো / নেভানো' : 'Toggle Hurricane Lantern'}</span>
                <span className="text-[#FFB65C] font-mono-num">Tab</span>
                <span>{lang === 'bn' ? 'জিনিসপত্র ও সূত্র দেখা' : 'Open Inventory & Clues'}</span>
              </div>
              <p className="text-xs text-[#FFB65C]/90 pt-2 border-t border-white/10">
                {lang === 'bn'
                  ? 'সতর্কতা: নিশি পরিচিত কণ্ঠ নকল করে ডাকে। উত্তর দিলে আতঙ্ক বাড়ে এবং সে তোমার অবস্থান টের পায়। লুকানোর সময় হারিকেন [F] নেভালে নিরাপদ থাকবে।'
                  : 'Warning: Nishi imitates familiar voices. Answering raises fear and draws it closer. Toggle off your lantern [F] while crouching in cover to stay unseen.'}
              </p>
            </div>
          </div>
        ) : (
          <div className="max-w-lg w-full bg-[#0A0F15]/95 border border-white/10 p-6 sm:p-8 space-y-5">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className={`text-xl text-[#F0EAE0] ${lang === 'bn' ? 'font-bengali font-semibold' : 'font-display tracking-wider'}`}>
                {t(UI_STRINGS.credits, lang)}
              </h2>
              <button
                onClick={() => setSubPanel('none')}
                className="text-sm text-[#829CB0] hover:text-[#FFB65C] cursor-pointer px-2 py-1"
              >
                {t(UI_STRINGS.back, lang)}
              </button>
            </div>
            <div className={`space-y-3 text-sm text-[#C7D0D8] ${lang === 'bn' ? 'font-bengali' : ''}`}>
              <p className="font-display text-base text-[#FFB65C] tracking-wider">
                NISHI: THE MIDNIGHT CALL
              </p>
              <p>
                {lang === 'bn'
                  ? 'বাংলার লোককথা ও গ্রামীণ বর্ষার রাতের আবহে নির্মিত একটি থ্রিডি মনস্তাত্ত্বিক ভৌতিক অ্যাডভেঞ্চার।'
                  : 'An original 3D Bengali folklore psychological horror adventure inspired by rural Bangladesh monsoon nights.'}
              </p>
              <p className="text-xs text-[#829CB0]">
                {lang === 'bn'
                  ? 'সম্পূর্ণ প্রসিডিউরাল থ্রিডি পরিবেশ, লাইটিং এবং ওয়েব অডিও সাউন্ডস্কেপ।'
                  : 'Crafted with procedural 3D rural Bangladeshi architecture, real-time lantern lighting, and Web Audio atmospheric sound synthesis.'}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Bar: Single flat control hint + Language switch */}
      <div className="relative z-10 flex items-center justify-between gap-4 px-6 sm:px-14 md:px-20 pb-6 text-xs text-[#829CB0]">
        <p className="truncate">
          {lang === 'bn'
            ? 'A/D হাঁটা · Shift দৌড় · Space লাফ · C লুকানো · E পরীক্ষা · F হারিকেন · Tab জিনিসপত্র'
            : 'WASD Move · Shift Run · Space Jump · C Crouch/Hide · E Interact · F Lantern · Tab Inventory'}
        </p>
        <button
          onClick={onToggleLanguage}
          className="shrink-0 text-[#D8D3C8] hover:text-[#FFB65C] transition-colors cursor-pointer px-2 py-1 border border-white/10 bg-[#0A0F15]/85"
        >
          {lang === 'bn' ? 'English' : 'বাংলা'}
        </button>
      </div>
    </div>
  );
};
