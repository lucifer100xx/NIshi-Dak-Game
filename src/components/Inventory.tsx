import React, { useState } from 'react';
import { CHAPTER_META, EVIDENCE_NODES, t, UI_STRINGS } from '../game/i18n';
import { InventoryItem, JournalEntry, Language, LocalizedText, StoryFlags } from '../game/types';

interface InventoryProps {
  items: InventoryItem[];
  clues: LocalizedText[];
  journal: JournalEntry[];
  flags: StoryFlags;
  language: Language;
  initialTab?: 'items' | 'journal' | 'evidence';
  onUseItem: (itemId: string) => void;
  onClose: () => void;
}

export const Inventory: React.FC<InventoryProps> = ({
  items,
  clues,
  journal,
  flags,
  language,
  initialTab = 'items',
  onUseItem,
  onClose,
}) => {
  const [selectedId, setSelectedId] = useState<string>(items[0]?.id ?? '');
  const [tab, setTab] = useState<'items' | 'journal' | 'evidence'>(initialTab);

  const selected = items.find((i) => i.id === selectedId) ?? items[0] ?? null;
  const unlockedEvidence = EVIDENCE_NODES.filter((n) => Boolean(flags[n.requiredFlag]));

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#06090D]/84 pointer-events-auto">
      <div className="max-w-3xl w-full bg-[#0A0F15]/98 border border-white/15 p-6 sm:p-7 space-y-5 max-h-[86vh] flex flex-col">
        {/* Header Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
          <div className="flex items-center gap-5">
            <button
              onClick={() => setTab('items')}
              className={`text-sm sm:text-base pb-1 border-b-2 transition-colors cursor-pointer ${
                tab === 'items'
                  ? 'border-[#FFB65C] text-[#F0EAE0]'
                  : 'border-transparent text-[#7D8D9A] hover:text-[#C8D3DC]'
              } ${language === 'bn' ? 'font-bengali' : 'font-display'}`}
            >
              {language === 'bn' ? 'জিনিসপত্র' : 'Items'} ({items.length})
            </button>
            <button
              onClick={() => setTab('journal')}
              className={`text-sm sm:text-base pb-1 border-b-2 transition-colors cursor-pointer ${
                tab === 'journal'
                  ? 'border-[#FFB65C] text-[#F0EAE0]'
                  : 'border-transparent text-[#7D8D9A] hover:text-[#C8D3DC]'
              } ${language === 'bn' ? 'font-bengali' : 'font-display'}`}
            >
              {language === 'bn' ? 'আরিফের ডায়েরি' : "Arif's Journal"} ({journal.length})
            </button>
            <button
              onClick={() => setTab('evidence')}
              className={`text-sm sm:text-base pb-1 border-b-2 transition-colors cursor-pointer ${
                tab === 'evidence'
                  ? 'border-[#FFB65C] text-[#F0EAE0]'
                  : 'border-transparent text-[#7D8D9A] hover:text-[#C8D3DC]'
              } ${language === 'bn' ? 'font-bengali' : 'font-display'}`}
            >
              {language === 'bn' ? 'প্রমাণ বোর্ড' : 'Evidence Board'} ({unlockedEvidence.length}/{EVIDENCE_NODES.length})
            </button>
          </div>
          <button
            onClick={onClose}
            className="text-xs text-[#829CB0] hover:text-[#FFB65C] cursor-pointer px-2 py-1"
          >
            {t(UI_STRINGS.close, language)} [Tab]
          </button>
        </div>

        {/* Body */}
        {tab === 'items' ? (
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-5 flex-1 min-h-0 overflow-y-auto">
            <div className="sm:col-span-2 space-y-1.5">
              {items.length === 0 ? (
                <p className="text-sm text-[#778A8E]">
                  {language === 'bn' ? 'কোনো জিনিসপত্র নেই।' : 'No items carried.'}
                </p>
              ) : (
                items.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setSelectedId(item.id)}
                    className={`w-full text-left px-3.5 py-2.5 text-sm border transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                      selected?.id === item.id
                        ? 'bg-[#172330] border-[#FFB65C]/60 text-[#F4EFE6]'
                        : 'bg-[#0E151D] border-white/10 text-[#B4C0CA] hover:bg-[#141F2B]'
                    } ${language === 'bn' ? 'font-bengali' : ''}`}
                  >
                    <span className="truncate">{t(item.name, language)}</span>
                    <span className="text-[10px] uppercase text-[#778A8E] shrink-0">
                      {item.category}
                    </span>
                  </button>
                ))
              )}
            </div>

            <div className="sm:col-span-3 bg-[#0E151D]/80 border border-white/10 p-4 space-y-3">
              {selected ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <h3
                      className={`text-base text-[#FFB65C] ${
                        language === 'bn' ? 'font-bengali font-semibold' : 'font-display'
                      }`}
                    >
                      {t(selected.name, language)}
                    </h3>
                    <span className="text-[10px] uppercase tracking-wider text-[#829CB0] border border-white/10 px-2 py-0.5">
                      {selected.category}
                    </span>
                  </div>
                  <p className={`text-sm text-[#C8D3DC] leading-relaxed ${language === 'bn' ? 'font-bengali' : ''}`}>
                    {t(selected.description, language)}
                  </p>
                  {selected.readableText && (
                    <div className="p-3.5 bg-[#121B24] border border-[#FFB65C]/25 text-sm text-[#EAE0CE] leading-relaxed">
                      <p className={language === 'bn' ? 'font-bengali' : 'italic'}>
                        {t(selected.readableText, language)}
                      </p>
                    </div>
                  )}
                  {selected.usable && (
                    <button
                      onClick={() => onUseItem(selected.id)}
                      className={`px-4 py-2 bg-[#FFB65C] hover:bg-[#FFC477] text-[#080A0C] text-xs font-semibold cursor-pointer transition-colors ${
                        language === 'bn' ? 'font-bengali' : ''
                      }`}
                    >
                      {t(UI_STRINGS.useItem, language)}
                    </button>
                  )}
                </>
              ) : null}
            </div>
          </div>
        ) : tab === 'journal' ? (
          <div className="space-y-3 overflow-y-auto flex-1 pr-1">
            {journal.map((entry) => (
              <div
                key={entry.id}
                className="p-4 bg-[#0E151D] border border-white/10 space-y-1.5"
              >
                <div className="flex items-center justify-between text-xs text-[#FFB65C]">
                  <span className={language === 'bn' ? 'font-bengali font-semibold' : 'font-display'}>
                    {t(entry.title, language)}
                  </span>
                  <span className="font-mono-num text-[#778A8E]">
                    {CHAPTER_META[entry.chapter].number}
                  </span>
                </div>
                <p className={`text-sm text-[#D6DCE2] leading-relaxed ${language === 'bn' ? 'font-bengali' : ''}`}>
                  {t(entry.body, language)}
                </p>
              </div>
            ))}

            {clues.length > 0 && (
              <div className="pt-3 border-t border-white/10 space-y-2">
                <div className={`text-xs text-[#829CB0] uppercase tracking-wider ${language === 'bn' ? 'font-bengali' : ''}`}>
                  {language === 'bn' ? 'সংক্ষিপ্ত সূত্রসমূহ' : 'Collected Field Clues'}
                </div>
                {clues.map((c, idx) => (
                  <div key={idx} className="p-3 bg-[#101822] border border-white/10 text-xs sm:text-sm text-[#E4DCCE]">
                    <span className="font-mono-num text-[#FFB65C] mr-2">0{idx + 1}.</span>
                    <span className={language === 'bn' ? 'font-bengali' : ''}>{t(c, language)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3 overflow-y-auto flex-1 pr-1">
            <p className={`text-xs text-[#8FA2B2] ${language === 'bn' ? 'font-bengali' : ''}`}>
              {language === 'bn'
                ? 'সমস্ত ৫টি প্রমাণ উন্মোচন করলে অধ্যায় ৬-এ গোপন পরিণতি (“ভুলে যাওয়া সত্য”) আনলক হবে।'
                : 'Uncover all 5 connected pieces of evidence across the village to unlock the Secret Ending in Chapter 6.'}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {EVIDENCE_NODES.map((node, i) => {
                const found = Boolean(flags[node.requiredFlag]);
                return (
                  <div
                    key={node.id}
                    className={`p-4 border space-y-1.5 ${
                      found
                        ? 'bg-[#121B26] border-[#FFB65C]/40 text-[#EFE9DF]'
                        : 'bg-[#0B1017] border-white/8 text-[#5E6D79]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className={found ? 'text-[#FFB65C]' : 'text-[#5E6D79]'}>
                        {found ? t(node.title, language) : language === 'bn' ? 'অজানা প্রমাণ' : 'Undiscovered Clue'}
                      </span>
                      <span className="font-mono-num">0{i + 1}</span>
                    </div>
                    <p className={`text-xs leading-relaxed ${language === 'bn' ? 'font-bengali' : ''}`}>
                      {found
                        ? t(node.summary, language)
                        : language === 'bn'
                          ? 'অভিযানে আরও অনুসন্ধান করো...'
                          : 'Continue investigating the village and ruins...'}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
