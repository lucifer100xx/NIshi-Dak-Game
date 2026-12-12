import React, { useState } from 'react';
import { Play, RotateCcw } from 'lucide-react';
import { ALL_CHAPTERS, CHAPTER_META, EVIDENCE_NODES, t, UI_STRINGS } from '../game/i18n';
import {
  CHARACTER_BIOS,
  FOLKLORE_ENTRIES,
  MEMORY_FLASHBACKS,
  MISSING_VILLAGERS,
  VILLAGE_HISTORY_RECORDS,
} from '../game/StoryContent';
import {
  ChapterId,
  InventoryItem,
  JournalEntry,
  Language,
  LocalizedText,
  StoryFlags,
  SubtitleHistoryEntry,
} from '../game/types';

export type JournalTabId =
  | 'items'
  | 'journal'
  | 'characters'
  | 'records'
  | 'memories'
  | 'folklore'
  | 'history';

interface InventoryProps {
  items: InventoryItem[];
  clues: LocalizedText[];
  journal: JournalEntry[];
  flags: StoryFlags;
  chapter: ChapterId;
  unlockedMemories: string[];
  subtitleHistory: SubtitleHistoryEntry[];
  language: Language;
  initialTab?: JournalTabId;
  onUseItem: (itemId: string) => void;
  onReplayDialogue: (entry: SubtitleHistoryEntry) => void;
  onReplayMemory: (memoryId: string) => void;
  onClose: () => void;
}

export const Inventory: React.FC<InventoryProps> = ({
  items,
  clues,
  journal,
  flags,
  chapter,
  unlockedMemories,
  subtitleHistory,
  language,
  initialTab = 'items',
  onUseItem,
  onReplayDialogue,
  onReplayMemory,
  onClose,
}) => {
  const [selectedId, setSelectedId] = useState<string>(items[0]?.id ?? '');
  const [tab, setTab] = useState<JournalTabId>(initialTab);

  const selected = items.find((i) => i.id === selectedId) ?? items[0] ?? null;
  const chapterIdx = ALL_CHAPTERS.indexOf(chapter);
  const unlockedEvidence = EVIDENCE_NODES.filter((n) => Boolean(flags[n.requiredFlag]));
  const unlockedCharacters = CHARACTER_BIOS.filter((c) => !c.unlockedByFlag || Boolean(flags[c.unlockedByFlag]));
  const unlockedMissing = MISSING_VILLAGERS.filter((m) => Boolean(flags[m.requiredFlag]));
  const unlockedHistory = VILLAGE_HISTORY_RECORDS.filter((h) => Boolean(flags[h.requiredFlag]));
  const unlockedFolklore = FOLKLORE_ENTRIES.filter(
    (f) => ALL_CHAPTERS.indexOf(f.unlockedByChapter) <= chapterIdx,
  );
  const visibleMemories = MEMORY_FLASHBACKS.filter(
    (m) => unlockedMemories.includes(m.id) || Boolean(flags[m.requiredFlag]),
  );

  const tabs: { id: JournalTabId; label: LocalizedText; count?: string }[] = [
    { id: 'items', label: { bn: 'জিনিসপত্র ও চিঠি', en: 'Items & Letters' }, count: `${items.length}` },
    { id: 'journal', label: { bn: 'আরিফের ডায়েরি', en: "Arif's Diary" }, count: `${journal.length}` },
    { id: 'characters', label: { bn: 'পরিচিত চরিত্র', en: 'Characters' }, count: `${unlockedCharacters.length}` },
    {
      id: 'records',
      label: { bn: 'নিখোঁজ ও ইতিহাস', en: 'Missing & History' },
      count: `${unlockedMissing.length + unlockedHistory.length}`,
    },
    { id: 'memories', label: { bn: 'মায়ার স্মৃতি', en: "Maya's Memories" }, count: `${visibleMemories.length}/6` },
    {
      id: 'folklore',
      label: { bn: 'লোককথা ও প্রমাণ', en: 'Folklore & Board' },
      count: `${unlockedEvidence.length}/${EVIDENCE_NODES.length}`,
    },
    { id: 'history', label: { bn: 'কথোপকথনের ইতিহাস', en: 'Dialogue Log' }, count: `${subtitleHistory.length}` },
  ];

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-4 bg-[#06090D]/86 pointer-events-auto">
      <div className="max-w-4xl w-full bg-[#0A0F15]/98 border border-white/15 p-5 sm:p-7 space-y-5 max-h-[88vh] flex flex-col">
        {/* Header Tabs */}
        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {tabs.map((item) => (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`text-xs sm:text-sm pb-1 border-b-2 transition-colors cursor-pointer ${
                  tab === item.id
                    ? 'border-[#FFB65C] text-[#F0EAE0]'
                    : 'border-transparent text-[#7D8D9A] hover:text-[#C8D3DC]'
                } ${language === 'bn' ? 'font-bengali' : 'font-display'}`}
              >
                {t(item.label, language)}
                {item.count ? <span className="ml-1 text-[11px] font-mono-num opacity-75">({item.count})</span> : null}
              </button>
            ))}
          </div>
          <button
            onClick={onClose}
            className="shrink-0 text-xs text-[#829CB0] hover:text-[#FFB65C] cursor-pointer px-2 py-1"
          >
            {t(UI_STRINGS.close, language)} [Tab]
          </button>
        </div>

        {/* Tab 1: Items & Important Letters */}
        {tab === 'items' && (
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
                        language === 'bn' ? 'font-bengali-serif font-semibold' : 'font-display'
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
                      <p className={language === 'bn' ? 'font-bengali-serif' : 'italic'}>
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
        )}

        {/* Tab 2: Arif's Diary & Field Clues */}
        {tab === 'journal' && (
          <div className="space-y-3 overflow-y-auto flex-1 pr-1">
            {journal.map((entry) => (
              <div
                key={entry.id}
                className="p-4 bg-[#0E151D] border border-white/10 space-y-1.5"
              >
                <div className="flex items-center justify-between text-xs text-[#FFB65C]">
                  <span className={language === 'bn' ? 'font-bengali-serif font-semibold' : 'font-display'}>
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
        )}

        {/* Tab 3: Known Characters (revealed only after discovery) */}
        {tab === 'characters' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 overflow-y-auto flex-1 pr-1">
            {unlockedCharacters.map((c) => (
              <div key={c.id} className="p-4 bg-[#0E151D] border border-white/10 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <h4 className={`text-base text-[#FFB65C] ${language === 'bn' ? 'font-bengali-serif font-semibold' : 'font-display'}`}>
                    {t(c.name, language)}
                  </h4>
                  <span className={`text-[11px] text-[#8FA2B2] ${language === 'bn' ? 'font-bengali' : ''}`}>
                    {t(c.role, language)}
                  </span>
                </div>
                <p className={`text-xs sm:text-sm text-[#D0D8DF] leading-relaxed ${language === 'bn' ? 'font-bengali' : ''}`}>
                  {t(c.bio, language)}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* Tab 4: Missing Villagers & Village History (revealed only after discovery) */}
        {tab === 'records' && (
          <div className="space-y-5 overflow-y-auto flex-1 pr-1">
            <div className="space-y-2.5">
              <h3 className={`text-xs text-[#FFB65C] tracking-wider ${language === 'bn' ? 'font-bengali font-semibold' : 'uppercase'}`}>
                {language === 'bn' ? 'হারিয়ে যাওয়া মানুষ' : 'Missing Villagers'}
              </h3>
              {unlockedMissing.length === 0 ? (
                <p className={`text-xs text-[#778A8E] ${language === 'bn' ? 'font-bengali' : ''}`}>
                  {language === 'bn'
                    ? 'গ্রামের নথি ও ডায়েরি খুঁজে পেলে নিখোঁজ মানুষদের তথ্য এখানে যুক্ত হবে।'
                    : 'Missing villager records will appear here once discovered during exploration.'}
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {unlockedMissing.map((m) => (
                    <div key={m.id} className="p-3.5 bg-[#0E151D] border border-white/10 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-sm text-[#F0EAE0] font-semibold ${language === 'bn' ? 'font-bengali' : ''}`}>
                          {t(m.name, language)}
                        </span>
                        <span className={`text-[11px] text-[#FFB65C] ${language === 'bn' ? 'font-bengali' : ''}`}>
                          {t(m.year, language)}
                        </span>
                      </div>
                      <p className={`text-xs text-[#BFC9D2] leading-relaxed ${language === 'bn' ? 'font-bengali' : ''}`}>
                        {t(m.note, language)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2.5 border-t border-white/10 pt-4">
              <h3 className={`text-xs text-[#FFB65C] tracking-wider ${language === 'bn' ? 'font-bengali font-semibold' : 'uppercase'}`}>
                {language === 'bn' ? 'গ্রামের ইতিহাস' : 'Village History'}
              </h3>
              {unlockedHistory.length === 0 ? (
                <p className={`text-xs text-[#778A8E] ${language === 'bn' ? 'font-bengali' : ''}`}>
                  {language === 'bn'
                    ? 'গ্রামবাসীদের সাথে কথা বলুন ও পুরোনো দলিল সংগ্রহ করুন।'
                    : 'Speak with villagers and uncover old records to reveal village history.'}
                </p>
              ) : (
                <div className="space-y-2.5">
                  {unlockedHistory.map((h) => (
                    <div key={h.id} className="p-4 bg-[#0E151D] border border-white/10 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-sm text-[#F0EAE0] font-semibold ${language === 'bn' ? 'font-bengali-serif' : 'font-display'}`}>
                          {t(h.title, language)}
                        </span>
                        <span className={`text-[11px] text-[#8FA2B2] ${language === 'bn' ? 'font-bengali' : ''}`}>
                          {t(h.era, language)}
                        </span>
                      </div>
                      <p className={`text-xs sm:text-sm text-[#CFD7DE] leading-relaxed ${language === 'bn' ? 'font-bengali' : ''}`}>
                        {t(h.body, language)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 5: Maya's Memories (6 Emotional Flashbacks with Replay) */}
        {tab === 'memories' && (
          <div className="space-y-3 overflow-y-auto flex-1 pr-1">
            {visibleMemories.length === 0 ? (
              <p className={`text-xs text-[#778A8E] ${language === 'bn' ? 'font-bengali' : ''}`}>
                {language === 'bn'
                  ? 'অভিযানের পথে পুরোনো ডায়েরি, ছবি ও চুড়ি খুঁজে পেলে মায়ার স্মৃতিগুলো এখানে উন্মোচিত হবে।'
                  : 'Recover personal keepsakes, photographs, and diaries to unlock Maya’s memories.'}
              </p>
            ) : (
              visibleMemories.map((mem) => (
                <div
                  key={mem.id}
                  className="p-4 bg-[#14110C] border border-[#E5B468]/30 flex items-start justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-xs text-[#E5B468]">
                      <span className={language === 'bn' ? 'font-bengali-serif font-semibold' : 'font-display'}>
                        {t(mem.title, language)}
                      </span>
                      <span className="text-[#9E8B6C]">· {t(mem.subtitle, language)}</span>
                    </div>
                    <p className={`text-sm text-[#F4E9D6] leading-relaxed ${language === 'bn' ? 'font-bengali-serif' : 'italic'}`}>
                      “{t(mem.narration, language)}”
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      onClose();
                      onReplayMemory(mem.id);
                    }}
                    className={`shrink-0 px-3 py-1.5 bg-[#241B10] hover:bg-[#362816] border border-[#E5B468]/45 text-[#F4DCAC] text-xs cursor-pointer flex items-center gap-1.5 ${
                      language === 'bn' ? 'font-bengali' : ''
                    }`}
                  >
                    <Play className="w-3 h-3" />
                    <span>{language === 'bn' ? 'পুনরায় দেখুন' : 'Replay'}</span>
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {/* Tab 6: Folklore Encyclopedia & Evidence Board */}
        {tab === 'folklore' && (
          <div className="space-y-5 overflow-y-auto flex-1 pr-1">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className={`text-xs text-[#FFB65C] tracking-wider ${language === 'bn' ? 'font-bengali font-semibold' : 'uppercase'}`}>
                  {language === 'bn' ? 'প্রমাণ বোর্ড (প্রকৃত পরিণতির শর্ত)' : 'Evidence Board (Canonical True Ending)'}
                </h3>
                <span className="text-xs font-mono-num text-[#8FA2B2]">
                  {unlockedEvidence.length}/{EVIDENCE_NODES.length}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {EVIDENCE_NODES.map((node, i) => {
                  const found = Boolean(flags[node.requiredFlag]);
                  return (
                    <div
                      key={node.id}
                      className={`p-3.5 border space-y-1 ${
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

            <div className="space-y-2.5 border-t border-white/10 pt-4">
              <h3 className={`text-xs text-[#FFB65C] tracking-wider ${language === 'bn' ? 'font-bengali font-semibold' : 'uppercase'}`}>
                {language === 'bn' ? 'অতিপ্রাকৃত ঘটনা ও বাংলার লোককথা' : 'Supernatural Events & Bengali Folklore'}
              </h3>
              <div className="space-y-2.5">
                {unlockedFolklore.map((lore) => (
                  <div key={lore.id} className="p-4 bg-[#0E151D] border border-white/10 space-y-2">
                    <h4 className={`text-sm text-[#F0EAE0] font-semibold ${language === 'bn' ? 'font-bengali-serif' : 'font-display'}`}>
                      {t(lore.name, language)}
                    </h4>
                    <p className={`text-xs text-[#C4CFD9] leading-relaxed ${language === 'bn' ? 'font-bengali' : ''}`}>
                      <strong className="text-[#8FA2B2]">
                        {language === 'bn' ? 'লোকবিশ্বাস: ' : 'Traditional Folklore: '}
                      </strong>
                      {t(lore.traditionalNote, language)}
                    </p>
                    <p className={`text-xs text-[#E4CFA8] leading-relaxed ${language === 'bn' ? 'font-bengali' : ''}`}>
                      <strong className="text-[#FFB65C]">
                        {language === 'bn' ? 'কাহিনীর সূত্র: ' : 'Story Mythology: '}
                      </strong>
                      {t(lore.gameMythNote, language)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Tab 7: Dialogue History with Safe Non-Reward Replay */}
        {tab === 'history' && (
          <div className="space-y-2.5 overflow-y-auto flex-1 pr-1">
            {subtitleHistory.length === 0 ? (
              <p className={`text-xs text-[#778A8E] ${language === 'bn' ? 'font-bengali' : ''}`}>
                {language === 'bn' ? 'এখনো কোনো কথোপকথন সংরক্ষিত হয়নি।' : 'No dialogue recorded yet.'}
              </p>
            ) : (
              [...subtitleHistory].reverse().map((entry) => (
                <div
                  key={entry.id}
                  className={`p-3.5 bg-[#0E151D] border flex items-start justify-between gap-3 ${
                    entry.isWhisper ? 'border-[#6B2020]/45' : 'border-white/10'
                  }`}
                >
                  <div className="space-y-0.5 min-w-0 flex-1">
                    <div
                      className={`text-xs flex items-center gap-2 ${
                        entry.isWhisper ? 'text-[#C86A6A]' : 'text-[#FFB65C]'
                      } ${language === 'bn' ? 'font-bengali' : ''}`}
                    >
                      <span>{t(entry.speaker, language)}</span>
                      {entry.isInnerThought && (
                        <span className="text-[10px] text-[#8FA2B2]">
                          · {language === 'bn' ? 'মনের কথা' : 'Inner Thought'}
                        </span>
                      )}
                    </div>
                    <p className={`text-sm text-[#E8E2D8] leading-relaxed ${language === 'bn' ? 'font-bengali' : ''}`}>
                      {t(entry.text, language)}
                    </p>
                  </div>
                  <button
                    onClick={() => onReplayDialogue(entry)}
                    title={language === 'bn' ? 'আবার শুনুন' : 'Replay line'}
                    className="shrink-0 px-2.5 py-1.5 bg-[#121D28] hover:bg-[#1C2C3C] border border-white/10 text-[#9FB4C6] hover:text-[#FFB65C] text-xs cursor-pointer flex items-center gap-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span className={language === 'bn' ? 'font-bengali' : ''}>
                      {language === 'bn' ? 'শুনুন' : 'Replay'}
                    </span>
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};
