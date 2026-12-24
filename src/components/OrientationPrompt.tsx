import React from 'react';
import { Maximize2, Smartphone } from 'lucide-react';
import { Language } from '../game/types';
import { FullscreenController } from '../hooks/useFullscreen';

interface OrientationPromptProps {
  language: Language;
  fullscreen: FullscreenController;
  onContinuePortrait: () => void;
}

export const OrientationPrompt: React.FC<OrientationPromptProps> = ({
  language,
  fullscreen,
  onContinuePortrait,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/95 flex items-center justify-center p-5 nishi-safe-top nishi-safe-bottom nishi-safe-x"
      role="dialog"
      aria-modal="true"
      aria-label="Rotate device"
    >
      <div className="w-full max-w-sm rounded-2xl bg-slate-900/95 border border-amber-500/25 shadow-2xl p-6 text-center space-y-5">
        <div className="mx-auto w-16 h-16 rounded-2xl bg-amber-950/50 border border-amber-400/30 flex items-center justify-center">
          <Smartphone className="w-8 h-8 text-amber-300 nishi-rotate-phone-anim" />
        </div>

        <div className="space-y-2">
          <div className="text-[11px] uppercase tracking-[0.26em] text-amber-400/90 font-semibold">
            {language === 'en' ? 'Landscape Recommended' : 'আড়াআড়ি মোড সুপারিশকৃত'}
          </div>
          <p className="text-base sm:text-lg font-medium text-amber-50 leading-relaxed">
            সেরা গেমিং অভিজ্ঞতার জন্য ফোনটি আড়াআড়ি করুন।
          </p>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Rotate your device for the best gaming experience.
          </p>
        </div>

        <div className="flex flex-col gap-2.5 pt-1">
          {fullscreen.isSupported && (
            <button
              type="button"
              onClick={() => void fullscreen.enterFullscreen(true)}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.99] text-slate-950 font-semibold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <Maximize2 className="w-4 h-4" />
              <span>
                {language === 'en'
                  ? 'Enter Fullscreen (Landscape)'
                  : 'পূর্ণস্ক্রিন চালু করুন (আড়াআড়ি)'}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={onContinuePortrait}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-800/95 hover:bg-slate-700 border border-slate-600/70 text-slate-200 text-sm font-medium transition cursor-pointer"
          >
            {language === 'en' ? 'Continue in Portrait' : 'খাড়াভাবে চালিয়ে যান'}
          </button>
        </div>
      </div>
    </div>
  );
};
