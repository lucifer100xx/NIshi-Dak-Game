import React from 'react';
import { t, UI_STRINGS } from '../game/i18n';
import { ActiveVoiceEncounter, DialogueLine, Language } from '../game/types';

interface DialogueProps {
  dialogue: DialogueLine | null;
  voiceEncounter: ActiveVoiceEncounter | null;
  language: Language;
  subtitlesEnabled: boolean;
  onVoiceChoice: (action: 'answer' | 'ignore' | 'investigate' | 'hide' | 'follow') => void;
}

export const Dialogue: React.FC<DialogueProps> = ({
  dialogue,
  voiceEncounter,
  language,
  subtitlesEnabled,
  onVoiceChoice,
}) => {
  return (
    <>
      {/* Signature Nishi Voice Choice Overlay */}
      {voiceEncounter && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#06090D]/72 pointer-events-auto">
          <div className="max-w-lg w-full bg-[#0A0F15]/96 border border-[#6B2020]/60 p-6 sm:p-7 space-y-5">
            <div className="flex items-center justify-between text-xs text-[#C76C6C]">
              <span className={language === 'bn' ? 'font-bengali' : 'uppercase tracking-widest'}>
                {t(UI_STRINGS.voiceWarning, language)}
              </span>
              <span className="font-mono-num text-[#829CB0]">
                {voiceEncounter.direction === 'left'
                  ? '← LEFT'
                  : voiceEncounter.direction === 'right'
                    ? 'RIGHT →'
                    : '↓ BEHIND'}
              </span>
            </div>

            <div className="space-y-1.5">
              <div className={`text-xs text-[#8FA2B2] ${language === 'bn' ? 'font-bengali' : ''}`}>
                {t(voiceEncounter.caller, language)}
              </div>
              <p
                className={`text-lg sm:text-xl text-[#F2ECE2] italic leading-relaxed ${
                  language === 'bn' ? 'font-bengali not-italic' : 'font-display'
                }`}
              >
                {t(voiceEncounter.line, language)}
              </p>
            </div>

            <div className="space-y-2 pt-2 border-t border-white/10">
              {voiceEncounter.choices.map((ch) => (
                <button
                  key={ch.id}
                  onClick={() => onVoiceChoice(ch.action)}
                  className={`w-full text-left px-4 py-3 text-sm border transition-colors cursor-pointer ${
                    ch.action === 'answer'
                      ? 'bg-[#201012]/90 hover:bg-[#32171A] border-[#6B2020]/50 text-[#F2DFDF]'
                      : 'bg-[#101822]/90 hover:bg-[#192634] border-white/12 hover:border-[#FFB65C]/50 text-[#E6ECEF]'
                  } ${language === 'bn' ? 'font-bengali' : ''}`}
                >
                  {t(ch.label, language)}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Bottom-Center Subtitles */}
      {subtitlesEnabled && dialogue && !voiceEncounter && (
        <div className="fixed bottom-12 sm:bottom-14 left-1/2 -translate-x-1/2 z-20 max-w-2xl w-[92vw] pointer-events-none text-center">
          <div
            className={`inline-block px-5 py-2.5 bg-[#080B0F]/88 border ${
              dialogue.isWhisper ? 'border-[#6B2020]/50' : 'border-white/10'
            }`}
          >
            <div
              className={`text-[11px] mb-0.5 ${
                dialogue.isWhisper ? 'text-[#C86A6A]' : 'text-[#FFB65C]'
              } ${language === 'bn' ? 'font-bengali' : 'tracking-wider'}`}
            >
              {t(dialogue.speaker, language)}
              {dialogue.isWhisper && dialogue.pan !== undefined && (
                <span className="ml-2 text-[#829CB0] font-mono-num">
                  {dialogue.pan < -0.2 ? '←' : dialogue.pan > 0.2 ? '→' : '·'}
                </span>
              )}
            </div>
            <p
              className={`text-sm sm:text-base leading-relaxed ${
                dialogue.isWhisper ? 'text-[#E8D5D5] italic' : 'text-[#F0ECE4]'
              } ${language === 'bn' ? 'font-bengali not-italic' : ''}`}
            >
              {t(dialogue.text, language)}
            </p>
          </div>
        </div>
      )}
    </>
  );
};
