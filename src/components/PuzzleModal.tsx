import React, { useState } from 'react';
import { t, UI_STRINGS } from '../game/i18n';
import { ActivePuzzle, Language, LocalizedText } from '../game/types';

interface PuzzleModalProps {
  puzzle: ActivePuzzle;
  language: Language;
  nightmareMode?: boolean;
  canSkipLevel?: boolean;
  failedAttempts?: number;
  onSkipMission?: () => void;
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

const SEAL_OATHS = [
  { id: 'fire', label: { bn: 'আগুন', en: 'Fire' } },
  { id: 'silence', label: { bn: 'নীরবতা', en: 'Silence' } },
  { id: 'river', label: { bn: 'নদী', en: 'River' } },
  { id: 'shadow', label: { bn: 'ছায়া', en: 'Shadow' } },
  { id: 'storm', label: { bn: 'ঝড়', en: 'Storm' } },
];

const TIMELINE_PHOTOS = [
  { id: 'dock', label: { bn: 'ভাঙা ঘাট', en: 'Silent Dock' } },
  { id: 'mansion', label: { bn: 'জমিদারবাড়ি', en: 'Zamindar Mansion' } },
  { id: 'flood', label: { bn: 'বন্যার রাত', en: 'Flood Night' } },
  { id: 'banyan', label: { bn: 'প্রাচীন বটতলা', en: 'Banyan Tree' } },
];

export const PuzzleModal: React.FC<PuzzleModalProps> = ({
  puzzle,
  language,
  nightmareMode = false,
  canSkipLevel=false,
  failedAttempts=0,
  onSkipMission,
  onSolve,
  onClose,
}) => {
  const [dials, setDials] = useState<[number, number, number]>([0, 2, 5]);
  const [oathDials, setOathDials] = useState<[number, number, number]>([0, 2, 0]);
  const [photoOrder, setPhotoOrder] = useState<string[]>([]);
  const [hintTier, setHintTier] = useState<number>(0); // 0 hidden, 1..3 progressive
  const [confirmSkip,setConfirmSkip]=useState(false);
  const [feedback, setFeedback] = useState<LocalizedText | null>(null);

  const maxHintTier = nightmareMode ? 1 : 3;

  const cycleDial = (idx: 0 | 1 | 2) => {
    setDials((prev) => {
      const next: [number, number, number] = [...prev];
      next[idx] = (next[idx] + 1) % SYMBOLS.length;
      return next;
    });
    setFeedback(null);
  };

  const cycleOath = (idx: 0 | 1 | 2) => {
    setOathDials((prev) => {
      const next: [number, number, number] = [...prev];
      next[idx] = (next[idx] + 1) % SEAL_OATHS.length;
      return next;
    });
    setFeedback(null);
  };

  const togglePhoto = (id: string) => {
    setFeedback(null);
    setPhotoOrder((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSubmit = (choice: string) => {
    const res = onSolve(puzzle.id, choice);
    if (!res.success) {
      setFeedback(res.feedback);
    }
  };

  const canUnlockSecret = Boolean(puzzle.data?.canUnlockSecret);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-2.5 sm:p-4 bg-[#06090D]/84 pointer-events-auto nishi-safe-top nishi-safe-bottom nishi-safe-x">
      <div role="dialog" aria-modal="true" aria-label={t(puzzle.title, language)} className="max-w-lg w-full rounded-xl bg-[#0A0F15]/98 border border-white/15 p-4 sm:p-6 space-y-4 max-h-[92dvh] nishi-scroll-surface">
        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-2.5">
          <div className="space-y-0.5 min-w-0">
            <h2
              className={`text-base sm:text-xl text-[#FFB65C] ${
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
            type="button"
            onClick={onClose}
            className="shrink-0 min-h-[40px] px-3 rounded-lg bg-[#121B24] hover:bg-[#1C2A38] border border-white/10 text-xs text-[#9EB4C6] hover:text-[#F0EAE0] cursor-pointer"
          >
            {t(UI_STRINGS.close, language)}
          </button>
        </div>

        {/* 1. Ch 1 Clay Pot 3-Symbol Seal */}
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
              className={`w-full py-3 bg-[#FFB65C] hover:bg-[#FFC477] text-[#080A0C] font-semibold text-sm cursor-pointer ${
                language === 'bn' ? 'font-bengali' : ''
              }`}
            >
              {language === 'bn' ? 'কলসের ঢাকনা খোলো' : 'Open Clay Pot Seal'}
            </button>
          </div>
        )}

        {/* 2. Ch 2 Forest Crossroads */}
        {puzzle.id === 'forest_crossroads' && (
          <div className="space-y-2.5">
            <ChoiceCard
              language={language}
              danger
              title={language === 'bn' ? '১. বাম পথ — চেনা কণ্ঠের ডাক' : '1. Left Trail — Familiar Voice Calling'}
              desc={
                language === 'bn'
                  ? 'ঘন বাঁশঝাড়ের ভেতর থেকে মায়ার গলায় কেউ ডাকছে: “আরিফ, এদিকে আয়...”'
                  : 'From deep in the fog, Maya’s voice beckons urgently: "Arif, come this way..."'
              }
              onClick={() => handleSubmit('voice')}
            />
            <ChoiceCard
              language={language}
              title={language === 'bn' ? '২. মাঝের পথ — কাদায় ভেজা পায়ের ছাপ' : '2. Center Trail — Wet Footprints in the Mud'}
              desc={
                language === 'bn'
                  ? 'নীরব, অন্ধকার রাস্তা—তবে হারিকেনের আলোয় কাদায় টাটকা খালি পায়ের ছাপ স্পষ্ট।'
                  : 'Dead silent and dark, yet fresh bare footprints pressed into the wet mud continue onward.'
              }
              onClick={() => handleSubmit('footprints')}
            />
            <ChoiceCard
              language={language}
              title={language === 'bn' ? '৩. ডান পথ — ভাঙা হারিকেনের আলো' : '3. Right Trail — Shattered Flickering Lantern'}
              desc={
                language === 'bn'
                  ? 'একটি ভাঙা হারিকেন ঝোপের ধারে পড়ে আছে। কাছেই কিছু একটা চকচক করছে।'
                  : 'A broken hurricane lantern flickers beside the weeds. Something small lies next to it.'
              }
              onClick={() => handleSubmit('lantern')}
            />
          </div>
        )}

        {/* 3. Ch 2 Gate Lock */}
        {puzzle.id === 'gate_lock' && (
          <div className="space-y-4">
            <p className={`text-sm text-[#D6DCE2] ${language === 'bn' ? 'font-bengali' : ''}`}>
              {language === 'bn'
                ? 'জংধরা চাবিটি তালায় ঢোকানো হয়েছে। তালা ভাঙার শব্দে নিশি ছুটে আসবে!'
                : 'The rusted key fits the heavy padlock. Snapping it open will echo across the bamboo forest!'}
            </p>
            <button
              onClick={() => handleSubmit('unlock')}
              className={`w-full py-3 bg-[#FFB65C] hover:bg-[#FFC477] text-[#080A0C] font-semibold text-sm cursor-pointer ${
                language === 'bn' ? 'font-bengali' : ''
              }`}
            >
              {language === 'bn' ? 'তালা খোলো এবং দৌড়াও!' : 'Unlock Gate & Run!'}
            </button>
          </div>
        )}

        {/* 4. Ch 3 Pond Reflection Symbol Puzzle */}
        {puzzle.id === 'pond_reflection' && (
          <div className="space-y-2.5">
            <ChoiceCard
              language={language}
              title={language === 'bn' ? 'তীরের প্রাচীন বটগাছ' : 'Shoreline Banyan Tree'}
              desc={language === 'bn' ? 'বাস্তব তীরেও আছে, পানিতেও ছায়া পড়েছে।' : 'Stands visibly on the real bank and casts a normal reflection.'}
              onClick={() => handleSubmit('banyan')}
            />
            <ChoiceCard
              language={language}
              title={language === 'bn' ? 'ভাঙা কাঠের নৌকা' : 'Rotting Wooden Boat'}
              desc={language === 'bn' ? 'ঘাটের কিনারে অর্ধেক ডুবে আছে।' : 'Half-sunken right beside the real muddy shore.'}
              onClick={() => handleSubmit('boat')}
            />
            <ChoiceCard
              language={language}
              title={language === 'bn' ? 'ভাসমান হারিকেন (শুধু প্রতিবিম্ব)' : 'Floating Lantern (Reflection Only)'}
              desc={
                language === 'bn'
                  ? 'তীরের স্তম্ভটি খালি—অথচ নিচে কালো পানিতে জ্বলন্ত হারিকেনের প্রতিবিম্ব ভাসছে!'
                  : 'The stone plinth on the bank is completely empty—yet a glowing lantern floats in the dark water!'
              }
              onClick={() => handleSubmit('lantern_reflection')}
            />
          </div>
        )}

        {/* 5. Ch 4 Photograph Chronology Board */}
        {puzzle.id === 'photo_sequence' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2.5">
              {TIMELINE_PHOTOS.map((ph) => {
                const orderIdx = photoOrder.indexOf(ph.id);
                return (
                  <button
                    key={ph.id}
                    onClick={() => togglePhoto(ph.id)}
                    className={`p-3.5 text-left border transition-colors cursor-pointer flex items-center justify-between ${
                      orderIdx >= 0
                        ? 'bg-[#172432] border-[#FFB65C] text-[#F4EFE6]'
                        : 'bg-[#101822] border-white/12 text-[#B8C4CE] hover:border-white/30'
                    }`}
                  >
                    <span className={`text-sm ${language === 'bn' ? 'font-bengali' : ''}`}>
                      {t(ph.label, language)}
                    </span>
                    <span className="font-mono-num text-xs text-[#FFB65C]">
                      {orderIdx >= 0 ? `#${orderIdx + 1}` : '—'}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setPhotoOrder([])}
                className="px-4 py-2.5 bg-[#101822] border border-white/12 text-xs text-[#9EB0BE] hover:text-[#F0EAE0] cursor-pointer"
              >
                {language === 'bn' ? 'রিসেট' : 'Reset'}
              </button>
              <button
                disabled={photoOrder.length !== 4}
                onClick={() => handleSubmit(photoOrder.join('-'))}
                className={`flex-1 py-2.5 bg-[#FFB65C] hover:bg-[#FFC477] disabled:opacity-45 text-[#080A0C] font-semibold text-sm cursor-pointer ${
                  language === 'bn' ? 'font-bengali' : ''
                }`}
              >
                {language === 'bn' ? 'ছবির ক্রম যাচাই করো' : 'Verify Chronology'}
              </button>
            </div>
          </div>
        )}

        {/* 6. Ch 5 Zamindar Portraits Puzzle */}
        {puzzle.id === 'mansion_portraits' && (
          <div className="space-y-2.5">
            <ChoiceCard
              language={language}
              title={language === 'bn' ? '১৩১৮ বঙ্গাব্দ · নীরবতা · বটতলা' : '1911 (1318 BS) · Silence · Banyan Tree'}
              desc={language === 'bn' ? 'তিনটি তৈলচিত্রের নিচে খোদাই করা গোপন ফলক।' : 'Matches the three tarnished bronze plaques beneath the oil portraits.'}
              onClick={() => handleSubmit('1911-silence-banyan')}
            />
            <ChoiceCard
              language={language}
              title={language === 'bn' ? '১৯৮৪ · বন্যা · নদীঘাট' : '1984 · Monsoon Flood · River Dock'}
              desc={language === 'bn' ? 'পরবর্তী গ্রামবাসীদের নিখোঁজের বছর।' : 'Year of the later village disappearances.'}
              onClick={() => handleSubmit('1984-flood-dock')}
            />
            <ChoiceCard
              language={language}
              title={language === 'bn' ? '২০১৯ · কুয়াশা · বিদ্যালয়' : '2019 · Fog · Primary School'}
              desc={language === 'bn' ? 'মায়ার শেষ চিঠির সময়কাল।' : 'Period of Maya’s final investigation.'}
              onClick={() => handleSubmit('2019-fog-school')}
            />
          </div>
        )}

        {/* 7. Ch 5 Century Oath Seal */}
        {puzzle.id === 'mansion_seal' && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              {([0, 1, 2] as const).map((idx) => {
                const oath = SEAL_OATHS[oathDials[idx]];
                return (
                  <button
                    key={idx}
                    onClick={() => cycleOath(idx)}
                    className="py-5 px-3 bg-[#111923] hover:bg-[#182433] border border-white/15 hover:border-[#FFB65C]/60 transition-colors cursor-pointer flex flex-col items-center gap-2"
                  >
                    <span className="text-[11px] font-mono-num text-[#778A8E]">0{idx + 1}</span>
                    <span className={`text-base text-[#F0EAE0] ${language === 'bn' ? 'font-bengali' : 'font-display'}`}>
                      {t(oath.label, language)}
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
                handleSubmit(`${SEAL_OATHS[oathDials[0]].id}-${SEAL_OATHS[oathDials[1]].id}-${SEAL_OATHS[oathDials[2]].id}`)
              }
              className={`w-full py-3 bg-[#FFB65C] hover:bg-[#FFC477] text-[#080A0C] font-semibold text-sm cursor-pointer ${
                language === 'bn' ? 'font-bengali' : ''
              }`}
            >
              {language === 'bn' ? 'শতবর্ষী সিন্দুক খোলো' : 'Unseal Underground Vault'}
            </button>
          </div>
        )}

        {/* 8. Ch 6 Final Voice Illusion Gauntlet */}
        {puzzle.id === 'final_illusion' && (
          <div className="space-y-2.5">
            <ChoiceCard
              language={language}
              danger
              title={language === 'bn' ? 'দাদির কণ্ঠে সাড়া দাও' : "Answer Dadi's Pleading Voice"}
              desc={language === 'bn' ? '“বাড়ি ফিরে আয় বাবা, ঝড় উঠেছে...”' : '"Come back home my child, the storm is here..."'}
              onClick={() => handleSubmit('answer_dadi')}
            />
            <ChoiceCard
              language={language}
              danger
              title={language === 'bn' ? 'মায়ার কান্নার দিকে এগোও' : "Step Toward Maya's Crying Voice"}
              desc={language === 'bn' ? '“আরিফ, আমি এখানে আটকে গেছি...”' : '"Arif, I am trapped here in the dark..."'}
              onClick={() => handleSubmit('answer_maya')}
            />
            <ChoiceCard
              language={language}
              title={language === 'bn' ? 'সব নকল ডাক প্রত্যাখ্যান করে ঝড়ের ভেতর এগোও' : 'Reject All Imitations & Push Into the Storm'}
              desc={language === 'bn' ? 'দাদি নিরাপদে আছেন, আর মায়ার শেষ ডায়েরিই আসল সত্য।' : 'Dadi is safe indoors, and Maya’s final diary revealed Nishi’s illusion.'}
              onClick={() => handleSubmit('reject_imitations')}
            />
          </div>
        )}

        {/* 9. Ch 6 Final Decision — 3 Complete Endings */}
        {puzzle.id === 'final_decision' && (
          <div className="space-y-3">
            {canUnlockSecret && (
              <ChoiceCard
                language={language}
                highlight
                title={language === 'bn' ? 'শতবর্ষী সত্য প্রকাশ করো (গোপন পরিণতি)' : 'Speak the Buried 1911 Truth (Secret Ending)'}
                desc={
                  language === 'bn'
                    ? 'সমস্ত প্রমাণ সংগ্রহ করা হয়েছে—বটতলার নিচে চাপা পড়া নাম ও মায়ার ত্যাগ উচ্চারণ করে নিশিকে চিরমুক্তি দাও।'
                    : 'All evidence collected—speak the forgotten 1911 truth and Maya’s sacrifice to break the curse forever.'
                }
                onClick={() => handleSubmit('truth')}
              />
            )}
            <ChoiceCard
              language={language}
              title={language === 'bn' ? 'শেষ ডাক প্রত্যাখ্যান করো ও হারিকেন উঁচু করো (ভালো পরিণতি)' : 'Reject the Call & Raise Your Lantern (Good Ending)'}
              desc={
                language === 'bn'
                  ? 'নীরব থেকে ভোরের প্রথম সূর্যের আলোয় নিশির অভিশাপ ভেঙে দাও।'
                  : 'Stand silent beneath the banyan until golden Bengali sunrise breaks the storm.'
              }
              onClick={() => handleSubmit('reject')}
            />
            <ChoiceCard
              language={language}
              danger
              title={language === 'bn' ? 'মায়ার কণ্ঠ অনুসরণ করো (অন্ধকার পরিণতি)' : 'Follow the Calling Voice Into the Mist (Bad Ending)'}
              desc={
                language === 'bn'
                  ? 'হারিকেন নামিয়ে অন্ধকারের ডাকে সাড়া দাও...'
                  : 'Lower your flame and answer the voice waiting in the dark...'
              }
              onClick={() => handleSubmit('follow')}
            />
          </div>
        )}

        {/* Feedback */}
        {feedback && (
          <div className={`p-3 bg-[#241214] border border-[#6B2020]/60 text-xs sm:text-sm text-[#F0D4D4] ${language === 'bn' ? 'font-bengali' : ''}`}>
            {t(feedback, language)}
          </div>
        )}

        {failedAttempts>0&&<p className="text-xs text-[#E6BD8B]">{language==='bn'?'ব্যর্থ চেষ্টা: ':'Failed attempts: '}{failedAttempts}/3</p>}
        {canSkipLevel&&onSkipMission&&<div className="border border-[#FFB65C]/40 rounded p-2 text-xs text-[#FFD6A3]">
          {confirmSkip?<><p>{language==='bn'?'এই অধ্যায়টি বাংলা সারাংশসহ এড়িয়ে যাবেন?':'Skip this chapter with a recap?'}</p><button className="min-h-[44px] mr-2 px-3 bg-[#FFB65C] text-black rounded" onClick={onSkipMission}>{language==='bn'?'হ্যাঁ, এড়িয়ে যান':'Confirm skip'}</button><button className="min-h-[44px] px-3" onClick={()=>setConfirmSkip(false)}>{language==='bn'?'বাতিল':'Cancel'}</button></>:<button className="min-h-[44px] w-full" onClick={()=>setConfirmSkip(true)}>{language==='bn'?'৩ বার চেষ্টা হয়েছে — মিশন এড়িয়ে যাও':'3 attempts — Skip mission'}</button>}
        </div>}
        {/* Progressive 3-Tier Hint System */}
        <div className="flex items-center justify-between pt-2 border-t border-white/10">
          <button
            onClick={() => setHintTier((prev) => (prev >= maxHintTier ? 0 : prev + 1))}
            className={`text-xs text-[#829CB0] hover:text-[#FFB65C] cursor-pointer ${language === 'bn' ? 'font-bengali' : ''}`}
          >
            {hintTier === 0
              ? language === 'bn'
                ? 'সাহায্য / সূত্র দেখুন (স্তর ১)'
                : 'Show Subtle Hint (Tier 1)'
              : hintTier < maxHintTier
                ? language === 'bn'
                  ? `আরও স্পষ্ট সূত্র দেখুন (স্তর ${hintTier + 1}/${maxHintTier})`
                  : `Show Stronger Hint (Tier ${hintTier + 1}/${maxHintTier})`
                : language === 'bn'
                  ? 'সূত্র লুকান'
                  : 'Hide Hints'}
          </button>
          {nightmareMode && (
            <span className="text-[10px] text-[#C86A6A]">
              {language === 'bn' ? 'নাইটমেয়ার: সীমিত সূত্র' : 'Nightmare: Tier 1 Only'}
            </span>
          )}
        </div>

        {hintTier > 0 && (
          <div className="space-y-1.5">
            {puzzle.hints.slice(0, hintTier).map((h, i) => (
              <p key={i} className={`text-xs text-[#FFB65C]/90 ${language === 'bn' ? 'font-bengali' : ''}`}>
                <span className="font-mono-num text-[#829CB0] mr-1.5">#{i + 1}</span>
                {t(h, language)}
              </p>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

const ChoiceCard: React.FC<{
  title: string;
  desc: string;
  language: Language;
  danger?: boolean;
  highlight?: boolean;
  onClick: () => void;
}> = ({ title, desc, language, danger, highlight, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className={`w-full min-h-[52px] rounded-lg text-left p-3 sm:p-4 border transition-colors cursor-pointer space-y-1 ${
      highlight
        ? 'bg-[#1D1A12] hover:bg-[#2A2315] border-[#FFB65C]/70'
        : danger
          ? 'bg-[#141218] hover:bg-[#22171A] border-[#6B2020]/50'
          : 'bg-[#101922] hover:bg-[#172635] border-white/15 hover:border-[#FFB65C]/60'
    }`}
  >
    <div
      className={`text-xs sm:text-sm font-medium ${
        highlight ? 'text-[#FFD08A]' : danger ? 'text-[#E8C8C8]' : 'text-[#F0EAE0]'
      } ${language === 'bn' ? 'font-bengali' : ''}`}
    >
      {title}
    </div>
    <p className={`text-xs text-[#9AA5AE] ${language === 'bn' ? 'font-bengali' : ''}`}>{desc}</p>
  </button>
);
