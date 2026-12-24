import React, { useState } from 'react';
import { Download, Share, X, Smartphone } from 'lucide-react';
import { Language } from '../game/types';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  language: Language;
  compact?: boolean;
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  language,
  compact = false,
  className = '',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) {
        setShowGuide(false);
      }
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className={`min-h-[44px] rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-amber-500/35 text-amber-100 hover:border-amber-400/60 transition flex items-center justify-center gap-2 cursor-pointer ${
          compact ? 'px-3 py-2 text-xs' : 'px-4 py-2.5 text-sm'
        } ${className}`}
      >
        <Download className="w-4 h-4 text-amber-300 shrink-0" />
        <span className="font-medium truncate">
          {language === 'en' ? 'Install App' : 'অ্যাপ ইনস্টল'}
        </span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-[70] bg-slate-950/90 flex items-center justify-center p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-sm max-h-[88dvh] nishi-scroll-surface rounded-2xl bg-slate-900 border border-amber-500/30 shadow-2xl p-5 space-y-4 text-left"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2 text-amber-200 font-semibold text-sm">
                <Smartphone className="w-4 h-4 text-amber-400" />
                <span>{language === 'en' ? 'Add NISHI to Home Screen' : 'হোম স্ক্রিনে নিশি যোগ করুন'}</span>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <div className="space-y-2.5 text-xs sm:text-sm text-slate-200 leading-relaxed">
                <p>
                  {language === 'en'
                    ? 'On iPhone / iPad Safari, install for a cleaner fullscreen experience without browser bars:'
                    : 'আইফোন / আইপ্যাড সাফারিতে ব্রাউজার বার ছাড়া পূর্ণস্ক্রিনে খেলতে:'}
                </p>
                <ol className="list-decimal list-inside space-y-1.5 text-slate-300">
                  <li className="flex items-center gap-1.5">
                    <Share className="w-3.5 h-3.5 text-amber-300 inline shrink-0" />
                    <span>
                      {language === 'en'
                        ? 'Tap the Share button in Safari.'
                        : 'সাফারির Share বাটনে ট্যাপ করুন।'}
                    </span>
                  </li>
                  <li>
                    {language === 'en'
                      ? 'Choose "Add to Home Screen", then tap Add.'
                      : '"Add to Home Screen" বেছে নিয়ে Add চাপুন।'}
                  </li>
                </ol>
              </div>
            ) : (
              <div className="space-y-2 text-xs sm:text-sm text-slate-200 leading-relaxed">
                <p>
                  {language === 'en'
                    ? 'Open your browser menu (⋮) and choose "Install app" or "Add to Home screen" to launch NISHI fullscreen without address bars.'
                    : 'আপনার ব্রাউজারের মেনু (⋮) খুলে "Install app" বা "Add to Home screen" নির্বাচন করলে ব্রাউজার বার ছাড়াই পূর্ণস্ক্রিনে খেলতে পারবেন।'}
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[44px] rounded-xl bg-amber-500/90 hover:bg-amber-400 text-slate-950 font-semibold text-sm cursor-pointer"
            >
              {language === 'en' ? 'Got it' : 'বুঝেছি'}
            </button>
          </div>
        </div>
      )}
    </>
  );
};
