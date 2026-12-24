import React, { useRef, useState } from 'react';
import { Eye, Lock, Play, RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react';
import {
  CHARACTER_PORTRAIT_BY_ID,
  CHARACTER_PORTRAITS,
  isCharacterPortraitUnlocked,
} from '../data/characterPortraits';
import { ALL_CHAPTERS, CHAPTER_META, EVIDENCE_NODES, t, UI_STRINGS } from '../game/i18n';
import {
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
  ProfileProgress,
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
  profile?: ProfileProgress;
  unlockedMemories: string[];
  subtitleHistory: SubtitleHistoryEntry[];
  language: Language;
  isTouchDevice?: boolean;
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
  profile,
  unlockedMemories,
  subtitleHistory,
  language,
  isTouchDevice = false,
  initialTab = 'items',
  onUseItem,
  onReplayDialogue,
  onReplayMemory,
  onClose,
}) => {
  const [selectedId, setSelectedId] = useState<string>(items[0]?.id ?? '');
  const [tab, setTab] = useState<JournalTabId>(initialTab);
  const [inspectingItem, setInspectingItem] = useState<InventoryItem | null>(null);
  const [rot, setRot] = useState<{ x: number; y: number }>({ x: 4, y: -6 });
  const [zoom, setZoom] = useState<number>(1);
  const dragRef = useRef<{ active: boolean; x: number; y: number }>({ active: false, x: 0, y: 0 });

  const openInspector = (item: InventoryItem) => {
    setRot({ x: 4, y: -6 });
    setZoom(1);
    setInspectingItem(item);
  };

  const selected = items.find((i) => i.id === selectedId) ?? items[0] ?? null;
  const chapterIdx = ALL_CHAPTERS.indexOf(chapter);
  const portraitCtx = { chapter, flags, profile };
  const unlockedPortraitCount = CHARACTER_PORTRAITS.filter((entry) =>
    isCharacterPortraitUnlocked(entry, portraitCtx),
  ).length;
  const unlockedEvidence = EVIDENCE_NODES.filter((n) => Boolean(flags[n.requiredFlag]));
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
    {
      id: 'characters',
      label: { bn: 'পরিচিত চরিত্র', en: 'Characters' },
      count: `${unlockedPortraitCount}/${CHARACTER_PORTRAITS.length}`,
    },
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
    <div className="fixed inset-0 z-30 flex items-center justify-center p-2.5 sm:p-4 bg-[#06090D]/86 pointer-events-auto nishi-safe-top nishi-safe-bottom nishi-safe-x">
      <div className="max-w-4xl w-full rounded-xl bg-[#0A0F15]/98 border border-white/15 p-3.5 sm:p-6 space-y-3 sm:space-y-4 max-h-[92dvh] flex flex-col overflow-hidden">
        {/* Single-Row Horizontally Scrollable Header Tabs */}
        <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5 shrink-0">
          <div className="flex items-center gap-x-3.5 overflow-x-auto whitespace-nowrap pr-2">
            {tabs.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`shrink-0 min-h-[38px] text-xs sm:text-sm pb-1 border-b-2 transition-colors cursor-pointer ${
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
            type="button"
            onClick={onClose}
            className="shrink-0 min-h-[40px] px-3 rounded-lg bg-[#121B24] hover:bg-[#1B2836] border border-white/10 text-xs text-[#9EB4C6] hover:text-[#FFB65C] cursor-pointer flex items-center gap-1"
          >
            <X className="w-3.5 h-3.5" />
            <span>{isTouchDevice ? t(UI_STRINGS.close, language) : `${t(UI_STRINGS.close, language)} [Tab]`}</span>
          </button>
        </div>

        {/* Tab 1: Items & Important Letters */}
        {tab === 'items' && (
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-3.5 sm:gap-5 flex-1 min-h-0 nishi-scroll-surface">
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

            <div className="sm:col-span-3 bg-[#12100C]/92 border border-[#E5B468]/22 p-4 space-y-3">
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
                    <span className="text-[10px] uppercase tracking-wider text-[#B6A78E] border border-[#E5B468]/25 px-2 py-0.5">
                      {selected.category}
                    </span>
                  </div>
                  <p className={`text-sm text-[#D6CEC0] leading-relaxed ${language === 'bn' ? 'font-bengali' : ''}`}>
                    {t(selected.description, language)}
                  </p>
                  {selected.readableText && (
                    <div className="p-3.5 bg-[#1B160F] border border-[#E5B468]/30 text-sm text-[#F2E6D2] leading-relaxed">
                      <p className={language === 'bn' ? 'font-bengali-serif' : 'italic'}>
                        {t(selected.readableText, language)}
                      </p>
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      onClick={() => openInspector(selected)}
                      className={`px-3.5 py-2 bg-[#1B242E] hover:bg-[#263442] border border-[#E5B468]/40 text-[#F2E2C4] text-xs cursor-pointer transition-colors flex items-center gap-1.5 ${
                        language === 'bn' ? 'font-bengali' : ''
                      }`}
                    >
                      <Eye className="w-3.5 h-3.5 text-[#FFB65C]" />
                      <span>{language === 'bn' ? 'ঘুরিয়ে পরীক্ষা করুন' : 'Inspect Closer'}</span>
                    </button>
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
                  </div>
                </>
              ) : null}
            </div>
          </div>
        )}

        {/* Tab 2: Arif's Diary & Field Clues */}
        {tab === 'journal' && (
          <div className="space-y-3 nishi-scroll-surface flex-1 pr-1">
            {journal.map((entry) => (
              <div
                key={entry.id}
                className="p-4 bg-[#14110C] border border-[#E5B468]/25 space-y-1.5"
              >
                <div className="flex items-center justify-between text-xs text-[#FFB65C]">
                  <span className={language === 'bn' ? 'font-bengali-serif font-semibold' : 'font-display'}>
                    {t(entry.title, language)}
                  </span>
                  <span className="font-mono-num text-[#9A8B73]">
                    {CHAPTER_META[entry.chapter].number}
                  </span>
                </div>
                <p className={`text-sm text-[#EAE0CE] leading-relaxed ${language === 'bn' ? 'font-bengali' : ''}`}>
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

        {/* Tab 3: Known Characters & Nishi Entities (V5.6 Realistic Portraits, Spoiler-Gated) */}
        {tab === 'characters' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 nishi-scroll-surface flex-1 pr-1">
            {CHARACTER_PORTRAITS.map((entry) => {
              const unlocked = isCharacterPortraitUnlocked(entry, portraitCtx);
              const showLateReveal = Boolean(
                unlocked && entry.lateRevealDescription && flags.foundMayaFinalDiary,
              );
              if (!unlocked) {
                return (
                  <div
                    key={entry.id}
                    className="p-3.5 bg-[#0B1016] border border-white/8 flex items-center gap-3.5"
                  >
                    <div className="w-20 h-24 sm:w-24 sm:h-28 shrink-0 bg-[#070A0E] border border-white/10 flex flex-col items-center justify-center gap-1.5 text-[#566470]">
                      <Lock className="w-5 h-5 opacity-75" />
                      <span className="text-[10px] font-mono-num tracking-widest uppercase">LOCKED</span>
                    </div>
                    <div className="space-y-1.5 min-w-0">
                      <h4
                        className={`text-sm text-[#7D8C98] ${
                          language === 'bn' ? 'font-bengali-serif font-semibold' : 'font-display'
                        }`}
                      >
                        {entry.isHorrorEntity
                          ? language === 'bn'
                            ? 'অজানা ছায়া'
                            : 'Unknown Apparition'
                          : language === 'bn'
                            ? 'অপরিচিত চরিত্র'
                            : 'Undiscovered Character'}
                      </h4>
                      <p
                        className={`text-xs text-[#697885] leading-relaxed ${
                          language === 'bn' ? 'font-bengali' : ''
                        }`}
                      >
                        {t(entry.spoilerLockedHint, language)}
                      </p>
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={entry.id}
                  className={`p-3.5 border flex items-start gap-3.5 ${
                    entry.isHorrorEntity
                      ? 'bg-[#120D10] border-[#7D2B2B]/45'
                      : 'bg-[#0E151D] border-white/12'
                  }`}
                >
                  <img
                    src={entry.portraitUrl}
                    alt={t(entry.name, language)}
                    loading="lazy"
                    className="w-20 h-24 sm:w-24 sm:h-28 object-cover object-top shrink-0 border border-white/15 bg-[#080C11]"
                  />
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div>
                      <h4
                        className={`text-sm sm:text-base leading-snug ${
                          entry.isHorrorEntity ? 'text-[#E37A7A]' : 'text-[#FFB65C]'
                        } ${language === 'bn' ? 'font-bengali-serif font-semibold' : 'font-display'}`}
                      >
                        {t(entry.name, language)}
                      </h4>
                      <span
                        className={`block text-[11px] text-[#8FA2B2] ${
                          language === 'bn' ? 'font-bengali' : ''
                        }`}
                      >
                        {t(entry.role, language)}
                      </span>
                    </div>
                    <p
                      className={`text-xs text-[#D0D8DF] leading-relaxed ${
                        language === 'bn' ? 'font-bengali' : ''
                      }`}
                    >
                      {t(entry.description, language)}
                    </p>
                    {showLateReveal && entry.lateRevealDescription && (
                      <p
                        className={`text-xs text-[#F2D39C] leading-relaxed pt-1.5 border-t border-[#E5B468]/20 ${
                          language === 'bn' ? 'font-bengali' : ''
                        }`}
                      >
                        {t(entry.lateRevealDescription, language)}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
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

      {/* V5.4 Interactive Clue & Artifact Examination Modal (Drag-Rotate + Zoom, Mobile Scroll-Safe) */}
      {inspectingItem && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-2.5 sm:p-4 bg-[#05070A]/94 pointer-events-auto nishi-safe-top nishi-safe-bottom nishi-safe-x">
          <div className="max-w-2xl w-full max-h-[92dvh] nishi-scroll-surface rounded-xl bg-[#0C1117] border border-[#E5B468]/40 p-4 sm:p-6 space-y-3.5">
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
              <div>
                <p className="text-[10px] uppercase tracking-[0.22em] text-[#FFB65C]">
                  {language === 'bn' ? 'সূত্র ও নিদর্শন পরীক্ষা' : 'Artifact Examination'}
                </p>
                <h3 className={`text-base sm:text-lg text-[#F4EFE6] ${language === 'bn' ? 'font-bengali-serif font-semibold' : 'font-display'}`}>
                  {t(inspectingItem.name, language)}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectingItem(null)}
                className="w-10 h-10 rounded-lg bg-[#141D27] text-[#9EB0BE] hover:text-[#FFB65C] flex items-center justify-center cursor-pointer"
                aria-label="Close inspection"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div
              onPointerDown={(e) => {
                dragRef.current = { active: true, x: e.clientX, y: e.clientY };
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => {
                if (!dragRef.current.active) return;
                const dx = e.clientX - dragRef.current.x;
                const dy = e.clientY - dragRef.current.y;
                dragRef.current.x = e.clientX;
                dragRef.current.y = e.clientY;
                setRot((prev) => ({
                  x: Math.max(-28, Math.min(28, prev.x - dy * 0.28)),
                  y: Math.max(-36, Math.min(36, prev.y + dx * 0.34)),
                }));
              }}
              onPointerUp={() => {
                dragRef.current.active = false;
              }}
              className="relative min-h-[180px] sm:min-h-[250px] flex items-center justify-center overflow-hidden bg-[#070A0E] border border-white/10 p-4 sm:p-6 cursor-grab active:cursor-grabbing select-none nishi-play-surface"
              style={{ perspective: '900px' }}
            >
              <div
                className={`w-full max-w-md p-6 border transition-transform duration-75 ${
                  inspectingItem.category === 'photograph'
                    ? 'bg-[#261F17] border-[#D8C5A2]/50 text-[#F2E6D2]'
                    : inspectingItem.category === 'diary' || inspectingItem.category === 'evidence'
                      ? 'bg-[#1D170F] border-[#E5B468]/45 text-[#F4E9D6]'
                      : inspectingItem.category === 'key'
                        ? 'bg-[#16191D] border-[#C99A52]/55 text-[#EAE2D4]'
                        : 'bg-[#15181C] border-[#82B89A]/40 text-[#E6ECEA]'
                }`}
                style={{
                  transform: `scale(${zoom}) rotateX(${rot.x}deg) rotateY(${rot.y}deg)`,
                }}
              >
                <div className="flex items-center justify-between text-[10px] uppercase tracking-widest opacity-70 pb-2 mb-3 border-b border-current/20">
                  <span>{inspectingItem.category}</span>
                  <span>
                    {inspectingItem.chapterFound ? CHAPTER_META[inspectingItem.chapterFound].number : 'ARCHIVE'}
                  </span>
                </div>
                {inspectingItem.id === 'family_photo' &&
                  isCharacterPortraitUnlocked(CHARACTER_PORTRAIT_BY_ID.maya, portraitCtx) && (
                    <div className="mb-3 flex items-center gap-3 p-2 bg-[#1A140E] border border-[#D8C5A2]/35">
                      <img
                        src={CHARACTER_PORTRAIT_BY_ID.maya.portraitUrl}
                        alt={t(CHARACTER_PORTRAIT_BY_ID.maya.name, language)}
                        className="w-16 h-20 object-cover object-top shrink-0 sepia brightness-75 contrast-110 border border-[#D8C5A2]/40"
                      />
                      <span
                        className={`text-xs text-[#DFCFAF] leading-snug ${
                          language === 'bn' ? 'font-bengali-serif' : 'italic'
                        }`}
                      >
                        {language === 'bn'
                          ? 'বৃষ্টিভেজা ঝাপসা আলোকচিত্র — মায়া, তিন বছর আগে'
                          : 'Rain-stained keepsake photograph — Maya, three years ago'}
                      </span>
                    </div>
                  )}
                <p className={`text-sm leading-relaxed mb-3 ${language === 'bn' ? 'font-bengali' : ''}`}>
                  {t(inspectingItem.description, language)}
                </p>
                {inspectingItem.readableText && (
                  <p
                    className={`text-sm sm:text-base leading-relaxed pt-3 border-t border-current/20 ${
                      language === 'bn' ? 'font-bengali-serif text-[#FFF2D8]' : 'italic text-[#FFF2D8]'
                    }`}
                  >
                    “{t(inspectingItem.readableText, language)}”
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#9EB0BE]">
              <span className={language === 'bn' ? 'font-bengali' : ''}>
                {language === 'bn'
                  ? 'টেনে ঘুরিয়ে দেখুন · কাছ থেকে পড়তে জুম ব্যবহার করুন'
                  : 'Drag to tilt & examine · Use zoom to inspect closer'}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setZoom((z) => Math.max(0.85, +(z - 0.15).toFixed(2)))}
                  className="px-2.5 py-1.5 bg-[#121B24] hover:bg-[#1B2835] border border-white/15 cursor-pointer flex items-center gap-1"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="font-mono-num px-1.5">{Math.round(zoom * 100)}%</span>
                <button
                  onClick={() => setZoom((z) => Math.min(1.6, +(z + 0.15).toFixed(2)))}
                  className="px-2.5 py-1.5 bg-[#121B24] hover:bg-[#1B2835] border border-white/15 cursor-pointer flex items-center gap-1"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => {
                    setRot({ x: 4, y: -6 });
                    setZoom(1);
                  }}
                  className="px-2.5 py-1.5 bg-[#121B24] hover:bg-[#1B2835] border border-white/15 cursor-pointer flex items-center gap-1"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{language === 'bn' ? 'রিসেট' : 'Reset'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
