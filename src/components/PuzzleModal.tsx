import React, { useState } from 'react';
import { t, UI_STRINGS } from '../game/i18n';
import { ActivePuzzle, Language, LocalizedText } from '../game/types';

interface PuzzleModalProps {
  puzzle: ActivePuzzle;
  language: Language;
  onSolve: (puzzleId: ActivePuzzle['id'], choice: string) => { success: boolean; feedback: LocalizedText };
  onClose: () => void;
}

const SYMBOLS = [
  { id: 'sun', label: { bn: 'সূর্য', en: 'Sun' } },
  { id: 'moon', label: { bn: 'চাঁদ', en: 'Moon' } },
  { id: 'boat', label: { bn: 'নৌকা', en: 'Boat' } },
  { id: 'bamboo', label: { bn: 'বাঁশপাতা', en: 'Bamboo' } },
  { id: 'rain', label: { bn: 'বৃষ্টি', en: 'Rain' } },
  { id: 'flame', label: { bn: 'আগুন', en: 'Flame' } },
];

export const PuzzleModal: React.FC<PuzzleModalProps> = ({
  puzzle,
  language,
  onSolve,
  onClose,
}) => {
  const [dials, setDials] = useState<[number, number, number]>([0, 2, 5]);
  const [showHint, setShowHint] = useState(false);
  const [feedback, setFeedback] = useState<LocalizedText | null>(null);

  const cycleDial = (idx: 0 | 1 | 2) => {
    setDials((prev) => {
      const next: [number, number, number] = [...prev];
      next[idx] = (next[idx] + 1) % SYMBOLS.length;
      return next;
    });
    setFeedback(null);
  };

  const handleSubmit = (choice: string) => {
    const res = onSolve(puzzle.id, choice);
    if (!res.success) {
      setFeedback(res.feedback);
    }
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#06090D]/80 pointer-events-auto">
      <div className="max-w-lg w-full bg-[#0A0F15]/98 border border-white/15 p-6 sm:p-7 space-y-5">
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-3">
          <div className="space-y-1">
            <h2
              className={`text-lg sm:text-xl text-[#FFB65C] ${
                language === 'bn' ? 'font-bengali font-semibold' : 'font-display'
              }`}
            >
              {t(puzzle.title, language)}
            </h2>
            <p className={`text-xs sm:text-sm text-[#9EB0BE] ${language === 'bn' ? 'font-bengali' : ''}`}>
              {t(puzzle.subtitle, language)}
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-xs text-[#829CB0] hover:text-[#F0EAE0] cursor-pointer px-2 py-1"
          >
            {t(UI_STRINGS.close, language)}
          </button>
        </div>

        {/* PUZZLE 1: Clay Pot 3-Symbol Seal */}
        {puzzle.id === 'clay_pot_key' && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              {([0, 1, 2] as const).map((idx) => {
                const sym = SYMBOLS[dials[idx]];
                return (
                  <button
                    key={idx}
                    onClick={() => cycleDial(idx)}
                    className="py-5 px-3 bg-[#111923] hover:bg-[#182433] border border-white/15 hover:border-[#FFB65C]/60 transition-colors cursor-pointer flex flex-col items-center gap-2"
                  >
                    <span className="text-[11px] font-mono-num text-[#778A8E]">0{idx + 1}</span>
                    <span className={`text-base sm:text-lg text-[#F0EAE0] ${language === 'bn' ? 'font-bengali' : 'font-display'}`}>
                      {t(sym.label, language)}
                    </span>
                    <span className="text-[10px] text-[#FFB65C]/80">
                      {language === 'bn' ? 'বদলান' : 'Cycle'}
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              onClick={() =>
                handleSubmit(`${SYMBOLS[dials[0]].id}-${SYMBOLS[dials[1]].id}-${SYMBOLS[dials[2]].id}`)
              }
              className={`w-full py-3 bg-[#FFB65C] hover:bg-[#FFC477] text-[#080A0C] font-semibold text-sm transition-colors cursor-pointer ${
                language === 'bn' ? 'font-bengali' : ''
              }`}
            >
              {language === 'bn' ? 'কলসের ঢাকনা খোলো' : 'Open Clay Pot Seal'}
            </button>
          </div>
        )}

        {/* PUZZLE 2: Three-Path Crossroads in Bamboo Forest */}
        {puzzle.id === 'forest_crossroads' && (
          <div className="space-y-2.5">
            <button
              onClick={() => handleSubmit('voice')}
              className="w-full text-left p-4 bg-[#141218] hover:bg-[#22171A] border border-[#6B2020]/45 transition-colors cursor-pointer space-y-1"
            >
              <div className={`text-sm font-medium text-[#E8C8C8] ${language === 'bn' ? 'font-bengali' : ''}`}>
                {language === 'bn' ? '১. বাম পথ — চেনা কণ্ঠের ডাক' : '1. Left Trail — Familiar Voice Calling'}
              </div>
              <p className={`text-xs text-[#9AA5AE] ${language === 'bn' ? 'font-bengali' : ''}`}>
                {language === 'bn'
                  ? 'ঘন বাঁশঝাড়ের ভেতর থেকে মায়ার গলায় কেউ ডাকছে: “আরিফ, এদিকে আয়...”'
                  : 'From deep in the fog, Maya’s voice beckons urgently: "Arif, come this way..."'}
              </p>
            </button>

            <button
              onClick={() => handleSubmit('footprints')}
              className="w-full text-left p-4 bg-[#101922] hover:bg-[#172635] border border-white/15 hover:border-[#FFB65C]/60 transition-colors cursor-pointer space-y-1"
            >
              <div className={`text-sm font-medium text-[#F0EAE0] ${language === 'bn' ? 'font-bengali' : ''}`}>
                {language === 'bn' ? '২. মাঝের পথ — কাদায় ভেজা পায়ের ছাপ' : '2. Center Trail — Wet Footprints in the Mud'}
              </div>
              <p className={`text-xs text-[#9AA5AE] ${language === 'bn' ? 'font-bengali' : ''}`}>
                {language === 'bn'
                  ? 'নীরব, অন্ধকার রাস্তা—তবে হারিকেনের আলোয় কাদায় টাটকা খালি পায়ের ছাপ স্পষ্ট।'
                  : 'Dead silent and dark, yet fresh bare footprints pressed into the wet mud continue onward.'}
              </p>
            </button>

            <button
              onClick={() => handleSubmit('lantern')}
              className="w-full text-left p-4 bg-[#101820] hover:bg-[#18242F] border border-white/15 hover:border-[#FFB65C]/40 transition-colors cursor-pointer space-y-1"
            >
              <div className={`text-sm font-medium text-[#E2D6C0] ${language === 'bn' ? 'font-bengali' : ''}`}>
                {language === 'bn' ? '৩. ডান পথ — ভাঙা হারিকেনের আলো' : '3. Right Trail — Shattered Flickering Lantern'}
              </div>
              <p className={`text-xs text-[#9AA5AE] ${language === 'bn' ? 'font-bengali' : ''}`}>
                {language === 'bn'
                  ? 'একটি ভাঙা হারিকেন ঝোপের ধারে পড়ে আছে। কাছেই কিছু একটা চকচক করছে।'
                  : 'A broken hurricane lantern flickers beside the weeds. Something small lies next to it.'}
              </p>
            </button>
          </div>
        )}

        {/* PUZZLE 3: Forest Gate Lock */}
        {puzzle.id === 'gate_lock' && (
          <div className="space-y-4">
            <p className={`text-sm text-[#D6DCE2] ${language === 'bn' ? 'font-bengali' : ''}`}>
              {language === 'bn'
                ? 'জংধরা চাবিটি তালায় ঢোকানো হয়েছে। তালা ভাঙার শব্দে নিশি ছুটে আসবে!'
                : 'The rusted key fits the heavy padlock. Snapping it open will echo across the bamboo forest!'}
            </p>
            <button
              onClick={() => handleSubmit('unlock')}
              className={`w-full py-3 bg-[#FFB65C] hover:bg-[#FFC477] text-[#080A0C] font-semibold text-sm transition-colors cursor-pointer ${
                language === 'bn' ? 'font-bengali' : ''
              }`}
            >
              {language === 'bn' ? 'তালা খোলো এবং দৌড়াও!' : 'Unlock Gate & Run!'}
            </button>
          </div>
        )}

        {/* Feedback & Optional Hint */}
        {feedback && (
          <div className={`p-3 bg-[#241214] border border-[#6B2020]/60 text-xs sm:text-sm text-[#F0D4D4] ${language === 'bn' ? 'font-bengali' : ''}`}>
            {t(feedback, language)}
          </div>
        )}

        <div className="flex items-center justify-between pt-2 border-t border-white/10">
          <button
            onClick={() => setShowHint((h) => !h)}
            className={`text-xs text-[#829CB0] hover:text-[#FFB65C] cursor-pointer ${language === 'bn' ? 'font-bengali' : ''}`}
          >
            {showHint
              ? language === 'bn'
                ? 'সূত্র লুকান'
                : 'Hide Hint'
              : language === 'bn'
                ? 'সাহায্য / সূত্র দেখুন'
                : 'Need a Hint?'}
          </button>
        </div>
        {showHint && (
          <p className={`text-xs text-[#FFB65C]/90 ${language === 'bn' ? 'font-bengali' : ''}`}>
            {t(puzzle.hint, language)}
          </p>
        )}
      </div>
    </div>
  );
};
