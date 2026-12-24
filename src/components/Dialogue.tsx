import React, { useState } from 'react';
import { History, Pause, Play, RotateCcw, SkipForward, Volume2, X } from 'lucide-react';
import { t, UI_STRINGS } from '../game/i18n';
import {
  ActiveVoiceEncounter,
  DialogueLine,
  DialoguePlaybackHUD,
  GameSettings,
  SubtitleHistoryEntry,
} from '../game/types';
import { ViewportState } from '../hooks/useViewport';

interface DialogueProps {
  dialogue: DialogueLine | null;
  dialogueState: DialoguePlaybackHUD;
  subtitleHistory: SubtitleHistoryEntry[];
  voiceEncounter: ActiveVoiceEncounter | null;
  settings: GameSettings;
  viewport: ViewportState;
  touchControlsActive: boolean;
  onVoiceChoice: (action: 'answer' | 'ignore' | 'investigate' | 'hide' | 'follow') => void;
  onSkipDialogue: () => void;
  onTogglePause: () => void;
  onReplayEntry: (entry: SubtitleHistoryEntry) => void;
}

export const Dialogue: React.FC<DialogueProps> = ({
  dialogue,
  dialogueState,
  subtitleHistory,
  voiceEncounter,
  settings,
  viewport,
  touchControlsActive,
  onVoiceChoice,
  onSkipDialogue,
  onTogglePause,
  onReplayEntry,
}) => {
  const [showHistory, setShowHistory] = useState(false);
  const language = settings.language;

  const subSizeClass =
    settings.subtitleSize === 'xlarge'
      ? 'nishi-sub-xlarge'
      : settings.subtitleSize === 'large'
        ? 'nishi-sub-large'
        : settings.subtitleSize === 'small'
          ? 'nishi-sub-small'
          : 'nishi-sub-normal';

  const bgAlpha = Math.max(0.55, Math.min(0.94, settings.subtitleBgOpacity ?? 0.84));
  const isInner = Boolean(dialogue?.isInnerThought || dialogueState.isInnerThought);
  const progressPct = Math.max(0, Math.min(100, Math.round((dialogueState.progress || 0) * 100)));
  const isCompact = viewport.isMobile || viewport.isShortLandscape;
  const isUltraShort = viewport.isUltraShort;

  // Clear source label so players immediately distinguish inner thoughts, recorded audio, device speech fallback, or subtitle-only
  const sourceBadge = isInner && !dialogue?.isWhisper
    ? language === 'bn'
      ? 'মনের কথা'
      : 'Inner Thought'
    : dialogueState.usingFallbackSpeech
      ? language === 'bn'
        ? 'ডিভাইস ভয়েস'
        : 'Device Voice'
      : dialogue?.audioSynced || dialogueState.hasAudio
        ? null
        : language === 'bn'
          ? 'সাবটাইটেল'
          : 'Subtitle';

  // Constrain width between touch joystick and action cluster during active mobile landscape play
  const subtitleContainerClass =
    touchControlsActive && viewport.isLandscape
      ? 'w-[min(450px,calc(100vw-250px))]'
      : isCompact
        ? 'w-[min(600px,94vw)]'
        : 'w-[min(680px,90vw)]';

  return (
    <>
      {/* Signature Nishi Voice Choice Overlay (Scroll-safe on short landscape screens) */}
      {voiceEncounter && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-4 bg-[#06090D]/78 pointer-events-auto">
          <div className="max-w-lg w-full max-h-[92dvh] nishi-scroll-surface rounded-xl bg-[#0A0F15]/96 border border-[#6B2020]/60 p-4 sm:p-6 space-y-3.5 sm:space-y-5 shadow-2xl">
            <div className="flex items-center justify-between text-[11px] sm:text-xs text-[#C76C6C]">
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

            <div className="space-y-1">
              <div className={`text-xs text-[#8FA2B2] ${language === 'bn' ? 'font-bengali' : ''}`}>
                {t(voiceEncounter.caller, language)}
              </div>
              <p
                className={`${
                  isCompact ? 'text-base' : 'text-lg sm:text-xl'
                } text-[#F2ECE2] italic leading-relaxed ${
                  language === 'bn' ? 'font-bengali-serif not-italic' : 'font-display'
                }`}
              >
                {t(voiceEncounter.line, language)}
              </p>
              {voiceEncounter.clueNote && (
                <p
                  className={`text-xs text-[#FFB65C]/85 pt-0.5 ${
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
                  type="button"
                  onClick={() => onVoiceChoice(ch.action)}
                  className={`w-full min-h-[44px] rounded-lg text-left px-3.5 py-2.5 text-xs sm:text-sm border transition-colors cursor-pointer ${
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

      {/* Subtitle & Voice History Modal (Safe non-reward Replay, touch scrollable) */}
      {showHistory && !voiceEncounter && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-4 bg-[#06090D]/82 pointer-events-auto"
          onClick={() => setShowHistory(false)}
        >
          <div
            className="max-w-lg w-full max-h-[88dvh] flex flex-col rounded-xl bg-[#0A0F15]/98 border border-white/15 p-4 sm:p-5 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <h3
                className={`text-sm text-[#FFB65C] ${
                  language === 'bn' ? 'font-bengali font-semibold' : 'font-display tracking-wider uppercase'
                }`}
              >
                {language === 'bn' ? 'কথোপকথনের ইতিহাস' : 'Dialogue & Subtitle History'}
              </h3>
              <button
                type="button"
                onClick={() => setShowHistory(false)}
                className="w-10 h-10 rounded-lg bg-[#121B24] hover:bg-[#1C2A38] text-[#9EB0BE] hover:text-[#FFB65C] flex items-center justify-center cursor-pointer"
                aria-label="Close history"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 nishi-scroll-surface space-y-2 pr-1">
              {subtitleHistory.length === 0 ? (
                <p className={`text-xs text-[#778A8E] ${language === 'bn' ? 'font-bengali' : ''}`}>
                  {language === 'bn' ? 'এখনো কোনো সংলাপ শোনা যায়নি।' : 'No spoken dialogue yet.'}
                </p>
              ) : (
                [...subtitleHistory].reverse().map((entry) => (
                  <div
                    key={entry.id}
                    className={`p-2.5 sm:p-3 rounded-lg bg-[#0E151D] border flex items-start justify-between gap-2.5 ${
                      entry.isWhisper ? 'border-[#6B2020]/45' : 'border-white/10'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div
                        className={`text-[11px] mb-0.5 flex items-center gap-2 ${
                          entry.isWhisper ? 'text-[#C86A6A]' : 'text-[#FFB65C]'
                        } ${language === 'bn' ? 'font-bengali' : ''}`}
                      >
                        <span>{t(entry.speaker, language)}</span>
                        {entry.isInnerThought && (
                          <span className="text-[10px] text-[#8FA2B2]">
                            · {language === 'bn' ? 'মনের কথা' : 'Thought'}
                          </span>
                        )}
                      </div>
                      <p
                        className={`text-xs sm:text-sm text-[#E8E2D8] leading-relaxed ${
                          language === 'bn' ? 'font-bengali' : ''
                        }`}
                      >
                        {t(entry.text, language)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onReplayEntry(entry)}
                      title={language === 'bn' ? 'আবার শুনুন' : 'Replay voice'}
                      className="shrink-0 w-10 h-10 rounded-lg bg-[#121D28] hover:bg-[#1C2C3C] border border-white/10 text-[#9FB4C6] hover:text-[#FFB65C] flex items-center justify-center cursor-pointer transition-colors"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Compact Bottom-Anchored Subtitle Dock (Never obscures characters on mobile landscape!) */}
      {settings.subtitles && dialogue && !voiceEncounter && (
        <div
          className={`fixed left-1/2 -translate-x-1/2 z-20 ${subtitleContainerClass} pointer-events-none text-center`}
          style={{
            bottom: touchControlsActive && viewport.isPortrait
              ? 'max(140px, var(--sab))'
              : isCompact
                ? 'max(6px, var(--sab))'
                : 'max(18px, var(--sab))',
          }}
        >
          <div
            className={`w-full rounded-lg border pointer-events-auto shadow-lg overflow-hidden ${
              dialogue.isWhisper
                ? 'border-[#6B2020]/60'
                : dialogueState.blocking
                  ? 'border-[#FFB65C]/40'
                  : 'border-white/12'
            }`}
            style={{ backgroundColor: `rgba(8, 11, 15, ${bgAlpha})` }}
          >
            <div className={isUltraShort ? 'px-3 pt-1.5 pb-1.5' : isCompact ? 'px-3.5 pt-2 pb-2' : 'px-5 pt-2.5 pb-3'}>
              <div className="flex items-center justify-between gap-2 mb-1">
                <div
                  className={`flex items-center gap-1.5 min-w-0 text-[11px] leading-tight ${
                    dialogue.isWhisper ? 'text-[#D67A7A]' : 'text-[#FFB65C]'
                  } ${language === 'bn' ? 'font-bengali' : 'tracking-wide'}`}
                >
                  {(dialogue.audioSynced || dialogueState.hasAudio) && (
                    <Volume2 className="w-3 h-3 opacity-85 shrink-0" />
                  )}
                  <span className="truncate font-medium">{t(dialogue.speaker, language)}</span>
                  {sourceBadge && (
                    <span className="text-[10px] text-[#8FA2B2] font-normal shrink-0">
                      · {sourceBadge}
                    </span>
                  )}
                  {settings.directionalCues && dialogue.isWhisper && dialogue.pan !== undefined && (
                    <span className="text-[#829CB0] font-mono-num shrink-0">
                      {dialogue.pan < -0.2 ? '←' : dialogue.pan > 0.2 ? '→' : '·'}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0 text-[11px] text-[#B0C2D0]">
                  <button
                    type="button"
                    onClick={onTogglePause}
                    title={
                      dialogueState.paused
                        ? language === 'bn'
                          ? 'চালু করুন'
                          : 'Resume'
                        : language === 'bn'
                          ? 'বিরতি'
                          : 'Pause'
                    }
                    aria-label={dialogueState.paused ? 'Resume dialogue' : 'Pause dialogue'}
                    className={`${
                      isCompact ? 'w-8 h-8' : 'w-7 h-7'
                    } rounded bg-white/5 hover:bg-white/10 hover:text-[#FFB65C] flex items-center justify-center cursor-pointer`}
                  >
                    {dialogueState.paused ? (
                      <Play className="w-3.5 h-3.5" />
                    ) : (
                      <Pause className="w-3.5 h-3.5" />
                    )}
                  </button>

                  {subtitleHistory.length > 0 && !isUltraShort && (
                    <button
                      type="button"
                      onClick={() => setShowHistory(true)}
                      title={language === 'bn' ? 'কথোপকথনের ইতিহাস' : 'Dialogue History'}
                      aria-label="Dialogue history"
                      className={`${
                        isCompact ? 'w-8 h-8' : 'w-7 h-7'
                      } rounded bg-white/5 hover:bg-white/10 hover:text-[#FFB65C] flex items-center justify-center cursor-pointer`}
                    >
                      <History className="w-3.5 h-3.5" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={onSkipDialogue}
                    title={language === 'bn' ? 'সংলাপ এড়িয়ে যান' : 'Skip Dialogue'}
                    className={`${
                      isCompact ? 'min-h-[34px] px-2.5 text-[11px]' : 'min-h-[28px] px-2.5 text-[11px]'
                    } rounded border border-white/18 bg-white/5 hover:border-[#FFB65C]/65 hover:text-[#FFB65C] cursor-pointer flex items-center gap-1 transition-colors`}
                  >
                    <SkipForward className="w-3 h-3 shrink-0" />
                    <span className={language === 'bn' ? 'font-bengali' : ''}>
                      {language === 'bn' ? 'সংলাপ এড়িয়ে যান' : 'Skip Line'}
                    </span>
                  </button>
                </div>
              </div>

              <p
                className={`${subSizeClass} text-left sm:text-center ${
                  dialogue.isWhisper
                    ? 'text-[#EBD8D8] italic'
                    : isInner
                      ? 'text-[#DDE5EC]'
                      : 'text-[#F4EFE6]'
                } ${language === 'bn' ? 'font-bengali not-italic' : ''}`}
              >
                {t(dialogue.text, language)}
              </p>
            </div>

            {/* Audio-driven Dialogue Progress Bar */}
            <div className="h-[2px] w-full bg-white/8 overflow-hidden">
              <div
                className={`h-full transition-all duration-100 ${
                  dialogue.isWhisper ? 'bg-[#B94A4A]' : 'bg-[#FFB65C]'
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
};
