import React, { useState } from 'react';
import { t, UI_STRINGS } from '../game/i18n';
import { InventoryItem, Language, LocalizedText } from '../game/types';

interface InventoryProps {
  items: InventoryItem[];
  clues: LocalizedText[];
  language: Language;
  onUseItem: (itemId: string) => void;
  onClose: () => void;
}

export const Inventory: React.FC<InventoryProps> = ({
  items,
  clues,
  language,
  onUseItem,
  onClose,
}) => {
  const [selectedId, setSelectedId] = useState<string>(items[0]?.id ?? '');
  const [tab, setTab] = useState<'items' | 'clues'>('items');

  const selected = items.find((i) => i.id === selectedId) ?? items[0] ?? null;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#06090D]/82 pointer-events-auto">
      <div className="max-w-2xl w-full bg-[#0A0F15]/98 border border-white/15 p-6 sm:p-7 space-y-5 max-h-[86vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-5">
            <button
              onClick={() => setTab('items')}
              className={`text-base pb-1 border-b-2 transition-colors cursor-pointer ${
                tab === 'items'
                  ? 'border-[#FFB65C] text-[#F0EAE0]'
                  : 'border-transparent text-[#7D8D9A] hover:text-[#C8D3DC]'
              } ${language === 'bn' ? 'font-bengali' : 'font-display'}`}
            >
              {language === 'bn' ? 'জিনিসপত্র' : 'Items'} ({items.length})
            </button>
            <button
              onClick={() => setTab('clues')}
              className={`text-base pb-1 border-b-2 transition-colors cursor-pointer ${
                tab === 'clues'
                  ? 'border-[#FFB65C] text-[#F0EAE0]'
                  : 'border-transparent text-[#7D8D9A] hover:text-[#C8D3DC]'
              } ${language === 'bn' ? 'font-bengali' : 'font-display'}`}
            >
              {language === 'bn' ? 'সংগৃহীত সূত্র' : 'Clues'} ({clues.length})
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
                    className={`w-full text-left px-3.5 py-2.5 text-sm border transition-colors cursor-pointer ${
                      selected?.id === item.id
                        ? 'bg-[#172330] border-[#FFB65C]/60 text-[#F4EFE6]'
                        : 'bg-[#0E151D] border-white/10 text-[#B4C0CA] hover:bg-[#141F2B]'
                    } ${language === 'bn' ? 'font-bengali' : ''}`}
                  >
                    {t(item.name, language)}
                  </button>
                ))
              )}
            </div>

            <div className="sm:col-span-3 bg-[#0E151D]/80 border border-white/10 p-4 space-y-3">
              {selected ? (
                <>
                  <h3
                    className={`text-base text-[#FFB65C] ${
                      language === 'bn' ? 'font-bengali font-semibold' : 'font-display'
                    }`}
                  >
                    {t(selected.name, language)}
                  </h3>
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
        ) : (
          <div className="space-y-2.5 overflow-y-auto flex-1">
            {clues.map((c, idx) => (
              <div
                key={idx}
                className="p-3.5 bg-[#0E151D] border border-white/10 text-sm text-[#E4DCCE] leading-relaxed"
              >
                <span className="text-xs font-mono-num text-[#FFB65C] mr-2">0{idx + 1}.</span>
                <span className={language === 'bn' ? 'font-bengali' : ''}>{t(c, language)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
