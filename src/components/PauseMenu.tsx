import React from 'react';
import { t, UI_STRINGS } from '../game/i18n';
import { Language } from '../game/types';

interface PauseMenuProps {
  language: Language;
  canPhotoMode: boolean;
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
  canPhotoMode,
  onResume,
  onOpenJournal,
  onOpenDialogueHistory,
  onPhotoMode,
  onRetryCheckpoint,
  onRestartChapter,
  onOpenSettings,
  onMainMenu,
}) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#06090D]/82 pointer-events-auto">
      <div className="max-w-sm w-full bg-[#0A0F15]/98 border border-white/15 p-7 space-y-6">
        <div className="border-b border-white/10 pb-3">
          <h2
            className={`text-xl text-[#F0EAE0] ${
              language === 'bn' ? 'font-bengali-serif font-semibold' : 'font-display tracking-widest'
            }`}
          >
            {t(UI_STRINGS.pause, language)}
          </h2>
        </div>

        <div className="flex flex-col space-y-2">
          <button
            onClick={onResume}
            className={`w-full py-2.5 px-4 bg-[#FFB65C] hover:bg-[#FFC477] text-[#080A0C] font-semibold text-sm cursor-pointer transition-colors ${
              language === 'bn' ? 'font-bengali' : ''
            }`}
          >
            {t(UI_STRINGS.resume, language)}
          </button>
          <button
            onClick={onOpenJournal}
            className={`w-full py-2.5 px-4 bg-[#111923] hover:bg-[#192634] border border-white/10 text-[#E4EAEF] text-sm cursor-pointer transition-colors ${
              language === 'bn' ? 'font-bengali' : ''
            }`}
          >
            {t(UI_STRINGS.journal, language)}
          </button>
          <button
            onClick={onOpenDialogueHistory}
            className={`w-full py-2.5 px-4 bg-[#111923] hover:bg-[#192634] border border-white/10 text-[#E4EAEF] text-sm cursor-pointer transition-colors ${
              language === 'bn' ? 'font-bengali' : ''
            }`}
          >
            {language === 'bn' ? 'কথোপকথনের ইতিহাস' : 'Dialogue History'}
          </button>
          <button
            onClick={onPhotoMode}
            disabled={!canPhotoMode}
            title={
              !canPhotoMode
                ? language === 'bn'
                  ? 'বিপদের সময় ফটো মোড বন্ধ থাকে'
                  : 'Unavailable during active danger'
                : undefined
            }
            className={`w-full py-2.5 px-4 border text-sm transition-colors ${
              canPhotoMode
                ? 'bg-[#111923] hover:bg-[#192634] border-white/10 text-[#E4EAEF] cursor-pointer'
                : 'bg-[#0C1219] border-white/5 text-[#586672] cursor-not-allowed'
            } ${language === 'bn' ? 'font-bengali' : ''}`}
          >
            {language === 'bn' ? 'ফটো মোড' : 'Photo Mode'}
          </button>
          <button
            onClick={onRetryCheckpoint}
            className={`w-full py-2.5 px-4 bg-[#111923] hover:bg-[#192634] border border-white/10 text-[#E4EAEF] text-sm cursor-pointer transition-colors ${
              language === 'bn' ? 'font-bengali' : ''
            }`}
          >
            {t(UI_STRINGS.restartCheckpoint, language)}
          </button>
          <button
            onClick={onRestartChapter}
            className={`w-full py-2.5 px-4 bg-[#111923] hover:bg-[#192634] border border-white/10 text-[#E4EAEF] text-sm cursor-pointer transition-colors ${
              language === 'bn' ? 'font-bengali' : ''
            }`}
          >
            {t(UI_STRINGS.restartChapter, language)}
          </button>
          <button
            onClick={onOpenSettings}
            className={`w-full py-2.5 px-4 bg-[#111923] hover:bg-[#192634] border border-white/10 text-[#E4EAEF] text-sm cursor-pointer transition-colors ${
              language === 'bn' ? 'font-bengali' : ''
            }`}
          >
            {t(UI_STRINGS.settings, language)}
          </button>
          <button
            onClick={onMainMenu}
            className={`w-full py-2.5 px-4 bg-transparent hover:bg-[#221214] border border-white/10 text-[#B8C4CE] hover:text-[#F0D4D4] text-sm cursor-pointer transition-colors ${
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
