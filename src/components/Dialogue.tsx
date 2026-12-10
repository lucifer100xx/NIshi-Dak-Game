import React, { useState } from 'react';
import { History, SkipForward, Volume2, X } from 'lucide-react';
import { t, UI_STRINGS } from '../game/i18n';
import {
  ActiveVoiceEncounter,
  DialogueLine,
  GameSettings,
  SubtitleHistoryEntry,
} from '../game/types';

interface DialogueProps {
  dialogue: DialogueLine | null;
  subtitleHistory: SubtitleHistoryEntry[];
  voiceEncounter: ActiveVoiceEncounter | null;
  settings: GameSettings;
  onVoiceChoice: (action: 'answer' | 'ignore' | 'investigate' | 'hide' | 'follow') => void;
  onSkipDialogue: () => void;
}

export const Dialogue: React.FC<DialogueProps> = ({
  dialogue,
  subtitleHistory,
  voiceEncounter,
  settings,
  onVoiceChoice,
  onSkipDialogue,
}) => {
  const [showHistory, setShowHistory] = useState(false);
  const language = settings.language;

  const textSizeClass =
    settings.subtitleSize === 'large'
      ? 'text-base sm:text-lg'
      : settings.subtitleSize === 'small'
        ? 'text-xs sm:text-sm'
        : 'text-sm sm:text-base';

  const bgAlpha = Math.max(0.45, Math.min(0.96, settings.subtitleBgOpacity ?? 0.88));

  return (
    <>
      {/* Signature Nishi Voice Choice Overlay */}
      {voiceEncounter && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#06090D]/74 pointer-events-auto">
          <div className="max-w-lg w-full bg-[#0A0F15]/96 border border-[#6B2020]/60 p-6 sm:p-7 space-y-5">
            <div className="flex items-center justify-between text-xs text-[#C76C6C]">
              <span className={language === 'bn' ? 'font-bengali' : 'uppercase tracking-widest'}>
                {t(UI_STRINGS.voiceWarning, language)}
              </span>
              {settings.directionalCues && (
                <span className="font-mono-num text-[#829CB0]">
                  {voiceEncounter.direction === 'left'
                    ? '← LEFT'
                    : voiceEncounter.direction === 'right'
                      ? 'RIGHT →'
                      : '↓ BEHIND'}
                </span>
              )}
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
              {voiceEncounter.clueNote && (
                <p
                  className={`text-xs text-[#FFB65C]/85 pt-1 ${
                    language === 'bn' ? 'font-bengali' : ''
                  }`}
                >
                  {t(voiceEncounter.clueNote, language)}
                </p>
              )}
            </div>

            <div className="space-y-2 pt-2 border-t border-white/10">
              {voiceEncounter.choices.map((ch) => (
                <button
                  key={ch.id}
                  onClick={() => onVoiceChoice(ch.action)}
                  className={`w-full text-left px-4 py-3 text-sm border transition-colors cursor-pointer ${
                    ch.action === 'answer' || ch.action === 'follow'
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

      {/* Subtitle History Modal */}
      {showHistory && !voiceEncounter && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#06090D]/80 pointer-events-auto">
          <div className="max-w-lg w-full max-h-[75vh] flex flex-col bg-[#0A0F15]/98 border border-white/15 p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
              <h3
                className={`text-sm text-[#FFB65C] ${
                  language === 'bn' ? 'font-bengali font-semibold' : 'font-display tracking-wider uppercase'
                }`}
              >
                {language === 'bn' ? 'সংলাপের ইতিহাস' : 'Dialogue & Subtitle History'}
              </h3>
              <button
                onClick={() => setShowHistory(false)}
                className="text-[#829CB0] hover:text-[#FFB65C] cursor-pointer p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
              {subtitleHistory.length === 0 ? (
                <p className={`text-xs text-[#778A8E] ${language === 'bn' ? 'font-bengali' : ''}`}>
                  {language === 'bn' ? 'এখনো কোনো সংলাপ শোনা যায়নি।' : 'No spoken dialogue yet.'}
                </p>
              ) : (
                [...subtitleHistory].reverse().map((entry) => (
                  <div
                    key={entry.id}
                    className={`p-3 bg-[#0E151D] border ${
                      entry.isWhisper ? 'border-[#6B2020]/45' : 'border-white/10'
                    }`}
                  >
                    <div
                      className={`text-[11px] mb-0.5 ${
                        entry.isWhisper ? 'text-[#C86A6A]' : 'text-[#FFB65C]'
                      } ${language === 'bn' ? 'font-bengali' : ''}`}
                    >
                      {t(entry.speaker, language)}
                    </div>
                    <p
                      className={`text-xs sm:text-sm text-[#E8E2D8] leading-relaxed ${
                        language === 'bn' ? 'font-bengali' : ''
                      }`}
                    >
                      {t(entry.text, language)}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Bottom-Center Audio-Synced Subtitles */}
      {settings.subtitles && dialogue && !voiceEncounter && (
        <div className="fixed bottom-12 sm:bottom-14 left-1/2 -translate-x-1/2 z-20 max-w-2xl w-[92vw] pointer-events-none text-center">
          <div
            className={`inline-block px-5 py-2.5 border pointer-events-auto ${
              dialogue.isWhisper ? 'border-[#6B2020]/55' : 'border-white/12'
            }`}
            style={{ backgroundColor: `rgba(8, 11, 15, ${bgAlpha})` }}
          >
            <div className="flex items-center justify-between gap-4 mb-1">
              <div
                className={`flex items-center gap-1.5 text-[11px] ${
                  dialogue.isWhisper ? 'text-[#C86A6A]' : 'text-[#FFB65C]'
                } ${language === 'bn' ? 'font-bengali' : 'tracking-wider'}`}
              >
                {dialogue.audioSynced && <Volume2 className="w-3 h-3 opacity-80" />}
                <span>{t(dialogue.speaker, language)}</span>
                {settings.directionalCues && dialogue.isWhisper && dialogue.pan !== undefined && (
                  <span className="ml-1 text-[#829CB0] font-mono-num">
                    {dialogue.pan < -0.2 ? '← LEFT' : dialogue.pan > 0.2 ? 'RIGHT →' : '·'}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 text-[10px] text-[#829CB0]">
                {subtitleHistory.length > 0 && (
                  <button
                    onClick={() => setShowHistory(true)}
                    title={language === 'bn' ? 'সংলাপের ইতিহাস' : 'Subtitle History'}
                    className="hover:text-[#FFB65C] cursor-pointer flex items-center gap-1"
                  >
                    <History className="w-3 h-3" />
                  </button>
                )}
                <button
                  onClick={onSkipDialogue}
                  title={language === 'bn' ? 'এড়িয়ে যান' : 'Skip line'}
                  className="hover:text-[#FFB65C] cursor-pointer flex items-center gap-0.5"
                >
                  <SkipForward className="w-3 h-3" />
                  <span>{language === 'bn' ? 'পরবর্তী' : 'Skip'}</span>
                </button>
              </div>
            </div>

            <p
              className={`${textSizeClass} leading-relaxed text-left sm:text-center ${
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
