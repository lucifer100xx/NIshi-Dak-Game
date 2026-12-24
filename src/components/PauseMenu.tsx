import React, { useState } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import { t, UI_STRINGS } from '../game/i18n';
import { Language } from '../game/types';
import { FullscreenController } from '../hooks/useFullscreen';
import { ViewportState } from '../hooks/useViewport';

interface PauseMenuProps {
  language: Language;
  viewport: ViewportState;
  fullscreen: FullscreenController;
  canPhotoMode: boolean;
  isReplayMode?: boolean;
  onResume: () => void;
  onOpenJournal: () => void;
  onOpenDialogueHistory: () => void;
  onPhotoMode: () => void;
  onRetryCheckpoint: () => void;
  onRestartChapter: () => void;
  onOpenSettings: () => void;
  onMainMenu: () => void;
}

export const PauseMenu: React.FC<PauseMenuProps> = ({
  language,
  viewport,
  fullscreen,
  canPhotoMode,
  isReplayMode = false,
  onResume,
  onOpenJournal,
  onOpenDialogueHistory,
  onPhotoMode,
  onRetryCheckpoint,
  onRestartChapter,
  onOpenSettings,
  onMainMenu,
}) => {
  const [confirmRestart, setConfirmRestart] = useState(false);
  const isShort = viewport.isShortLandscape;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-4 bg-[#06090D]/84 pointer-events-auto nishi-safe-top nishi-safe-bottom nishi-safe-x">
      <div
        className={`${
          isShort ? 'max-w-lg' : 'max-w-sm'
        } w-full max-h-[92dvh] nishi-scroll-surface rounded-xl bg-[#0A0F15]/98 border border-white/15 p-4 sm:p-6 space-y-4 shadow-2xl`}
      >
        <div className="border-b border-white/10 pb-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2
              className={`text-lg sm:text-xl text-[#F0EAE0] ${
                language === 'bn' ? 'font-bengali-serif font-semibold' : 'font-display tracking-widest'
              }`}
            >
              {t(UI_STRINGS.pause, language)}
            </h2>
            {isReplayMode && (
              <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-[#13221C] border border-[#82B89A]/45 text-[#CBEAD7]">
                {language === 'bn' ? 'রিপ্লে' : 'Replay'}
              </span>
            )}
          </div>

          {fullscreen.isSupported && (
            <button
              type="button"
              onClick={() => void fullscreen.toggleFullscreen(viewport.isMobile)}
              className="min-h-[40px] px-3 rounded-lg bg-[#111923] hover:bg-[#192634] border border-white/15 text-xs text-[#DCE4EC] hover:text-[#FFB65C] flex items-center gap-1.5 cursor-pointer"
            >
              {fullscreen.isFullscreen ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
              <span className={language === 'bn' ? 'font-bengali' : ''}>
                {fullscreen.isFullscreen
                  ? language === 'bn'
                    ? 'বন্ধ'
                    : 'Exit FS'
                  : language === 'bn'
                    ? 'পূর্ণস্ক্রিন'
                    : 'Fullscreen'}
              </span>
            </button>
          )}
        </div>

        {confirmRestart ? (
          <div className="p-4 rounded-lg bg-[#101822] border border-[#FFB65C]/40 space-y-4">
            <p className={`text-xs sm:text-sm text-[#EAE2D4] leading-relaxed ${language === 'bn' ? 'font-bengali' : ''}`}>
              {isReplayMode
                ? language === 'bn'
                  ? 'এই রিপ্লে অধ্যায়টি শুরু থেকে পুনরায় চালু করবেন? আপনার মূল ক্যাম্পেইন সেভ সম্পূর্ণ অক্ষত থাকবে।'
                  : 'Restart this chapter replay from the beginning? Your primary campaign save remains untouched.'
                : language === 'bn'
                  ? 'এই অধ্যায়টি কি শুরু থেকে পুনরায় চালু করবেন? বর্তমান চেকপয়েন্টের অগ্রগতি রিসেট হবে।'
                  : 'Restart the current chapter from the beginning? Unsaved progress since the chapter start will reset.'}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setConfirmRestart(false);
                  onRestartChapter();
                }}
                className={`flex-1 min-h-[44px] rounded-lg bg-[#FFB65C] hover:bg-[#FFC477] text-[#080A0C] font-semibold text-xs cursor-pointer ${
                  language === 'bn' ? 'font-bengali' : ''
                }`}
              >
                {language === 'bn' ? 'হ্যাঁ, শুরু করুন' : 'Confirm Restart'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmRestart(false)}
                className={`flex-1 min-h-[44px] rounded-lg bg-[#16212E] hover:bg-[#1E2E3F] border border-white/15 text-[#D8E0E7] text-xs cursor-pointer ${
                  language === 'bn' ? 'font-bengali' : ''
                }`}
              >
                {language === 'bn' ? 'বাতিল' : 'Cancel'}
              </button>
            </div>
          </div>
        ) : (
          <div className={isShort ? 'grid grid-cols-2 gap-2' : 'flex flex-col space-y-2'}>
            <button
              type="button"
              onClick={onResume}
              className={`${
                isShort ? 'col-span-2' : 'w-full'
              } min-h-[44px] px-4 rounded-lg bg-[#FFB65C] hover:bg-[#FFC477] text-[#080A0C] font-semibold text-sm cursor-pointer transition-colors ${
                language === 'bn' ? 'font-bengali' : ''
              }`}
            >
              {t(UI_STRINGS.resume, language)}
            </button>
            <button
              type="button"
              onClick={onOpenJournal}
              className={`w-full min-h-[44px] px-3.5 rounded-lg bg-[#111923] hover:bg-[#192634] border border-white/10 text-[#E4EAEF] text-xs sm:text-sm cursor-pointer transition-colors ${
                language === 'bn' ? 'font-bengali' : ''
              }`}
            >
              {t(UI_STRINGS.journal, language)}
            </button>
            <button
              type="button"
              onClick={onOpenDialogueHistory}
              className={`w-full min-h-[44px] px-3.5 rounded-lg bg-[#111923] hover:bg-[#192634] border border-white/10 text-[#E4EAEF] text-xs sm:text-sm cursor-pointer transition-colors ${
                language === 'bn' ? 'font-bengali' : ''
              }`}
            >
              {language === 'bn' ? 'কথোপকথনের ইতিহাস' : 'Dialogue History'}
            </button>
            <button
              type="button"
              onClick={onPhotoMode}
              disabled={!canPhotoMode}
              title={
                !canPhotoMode
                  ? language === 'bn'
                    ? 'বিপদের সময় ফটো মোড বন্ধ থাকে'
                    : 'Unavailable during active danger'
                  : undefined
              }
              className={`w-full min-h-[44px] px-3.5 rounded-lg border text-xs sm:text-sm transition-colors ${
                canPhotoMode
                  ? 'bg-[#111923] hover:bg-[#192634] border-white/10 text-[#E4EAEF] cursor-pointer'
                  : 'bg-[#0C1219] border-white/5 text-[#586672] cursor-not-allowed'
              } ${language === 'bn' ? 'font-bengali' : ''}`}
            >
              {language === 'bn' ? 'ফটো মোড' : 'Photo Mode'}
            </button>
            <button
              type="button"
              onClick={onRetryCheckpoint}
              className={`w-full min-h-[44px] px-3.5 rounded-lg bg-[#111923] hover:bg-[#192634] border border-white/10 text-[#E4EAEF] text-xs sm:text-sm cursor-pointer transition-colors ${
                language === 'bn' ? 'font-bengali' : ''
              }`}
            >
              {t(UI_STRINGS.restartCheckpoint, language)}
            </button>
            <button
              type="button"
              onClick={() => setConfirmRestart(true)}
              className={`w-full min-h-[44px] px-3.5 rounded-lg bg-[#111923] hover:bg-[#192634] border border-white/10 text-[#E4EAEF] text-xs sm:text-sm cursor-pointer transition-colors ${
                language === 'bn' ? 'font-bengali' : ''
              }`}
            >
              {t(UI_STRINGS.restartChapter, language)}
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              className={`w-full min-h-[44px] px-3.5 rounded-lg bg-[#111923] hover:bg-[#192634] border border-white/10 text-[#E4EAEF] text-xs sm:text-sm cursor-pointer transition-colors ${
                language === 'bn' ? 'font-bengali' : ''
              }`}
            >
              {t(UI_STRINGS.settings, language)}
            </button>
            <button
              type="button"
              onClick={onMainMenu}
              className={`${
                isShort ? 'col-span-2' : 'w-full'
              } min-h-[44px] px-3.5 rounded-lg bg-transparent hover:bg-[#221214] border border-white/10 text-[#B8C4CE] hover:text-[#F0D4D4] text-xs sm:text-sm cursor-pointer transition-colors ${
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
