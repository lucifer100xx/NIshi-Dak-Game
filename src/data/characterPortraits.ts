import { ALL_CHAPTERS } from '../game/i18n';
import type { ChapterId, LocalizedText, ProfileProgress, StoryFlags } from '../game/types';

export type CharacterPortraitId =
  | 'arif'
  | 'maya'
  | 'dadi'
  | 'boatman'
  | 'villager_male'
  | 'villager_female'
  | 'villager_elder'
  | 'nishi_mimic'
  | 'nishi_stalker'
  | 'nishi_wraith';

export type CharacterPortraitCategory = 'protagonist' | 'story' | 'villager' | 'nishi';

export interface CharacterPortraitEntry {
  id: CharacterPortraitId;
  bioId?: string;
  name: LocalizedText;
  role: LocalizedText;
  description: LocalizedText;
  /** Optional post-Chapter-5 lore update (strictly gated until foundMayaFinalDiary). */
  lateRevealDescription?: LocalizedText;
  portraitUrl: string;
  category: CharacterPortraitCategory;
  minChapter: ChapterId;
  unlockFlag?: keyof StoryFlags;
  spoilerLockedHint: LocalizedText;
  isHorrorEntity?: boolean;
}

/**
 * Canonical 1-to-1 mapping of the 10 realistic character reference portraits
 * integrated into NISHI V5.6 Journal, Character Gallery, Loading Screens, and Credits.
 */
export const CHARACTER_PORTRAITS: CharacterPortraitEntry[] = [
  {
    id: 'arif',
    bioId: 'char_arif',
    name: { bn: 'আরিফ', en: 'Arif' },
    role: { bn: 'প্রধান চরিত্র · ঢাকা বিশ্ববিদ্যালয়ের ছাত্র', en: 'Protagonist · University Student' },
    description: {
      bn: 'তিন বছর পর দাদির জরুরি চিঠি পেয়ে বর্ষার শিমুলতলী গ্রামে ফিরে আসা আরিফ। শৈশবের বন্ধু মায়ার নিখোঁজ হওয়ার অপরাধবোধ আজও তাকে তাড়া করে ফেরে।',
      en: 'Returning to rain-soaked Shimultoli after three years upon receiving Dadi’s urgent letter, haunted by unresolved guilt over his childhood friend Maya’s disappearance.',
    },
    portraitUrl: '/assets/portraits/0d458199-117c-40ee-aea7-761e38d489a0_92359711.webp',
    category: 'protagonist',
    minChapter: 'prologue',
    spoilerLockedHint: { bn: 'প্রলোগ থেকে উন্মুক্ত', en: 'Unlocked from Prologue' },
  },
  {
    id: 'boatman',
    bioId: 'char_boatman',
    name: { bn: 'বৃদ্ধ মাঝি', en: 'Old Boatman' },
    role: { bn: 'শিমুলতলী খেয়াঘাটের মাঝি', en: 'Shimultoli River Ferryman' },
    description: {
      bn: 'বহু দশক ধরে বর্ষার নদীতে নৌকা চালান। গ্রামের রহস্যময় নিখোঁজ হওয়ার ঘটনা নিজ চোখে দেখেছেন এবং সন্ধ্যার আগেই আরিফকে নিরাপদে বাড়ি ফিরতে সতর্ক করেন।',
      en: 'An elderly river ferryman who has steered boats across Shimultoli’s monsoon waters for decades and solemnly warns Arif never to answer midnight calls.',
    },
    portraitUrl: '/assets/portraits/113e2cad-1f78-4646-8961-8e19a0dfde83_38004e2a.webp',
    category: 'story',
    minChapter: 'prologue',
    spoilerLockedHint: { bn: 'নদীযাত্রায় দেখা মিলবে', en: 'Met during the river arrival' },
  },
  {
    id: 'dadi',
    bioId: 'char_dadi',
    name: { bn: 'দাদি', en: 'Grandmother (Dadi)' },
    role: { bn: 'আরিফের দাদি', en: "Arif's Grandmother" },
    description: {
      bn: 'পুরোনো টিনের বাড়িতে একা থাকেন। গ্রামের চাপা পড়া ইতিহাস ও মায়ার অনুসন্ধানের সূত্র পেয়ে আরিফকে জরুরি চিঠি পাঠিয়েছিলেন এবং তাকে হারিকেন দিয়ে সতর্ক করেন।',
      en: 'Lives in the ancestral tin-roof homestead. After uncovering a trace linked to Maya’s investigation, she summoned Arif home and entrusted him with her hurricane lantern.',
    },
    portraitUrl: '/assets/portraits/4501531d-826f-4d60-9366-b8bc594e9ca7_c4e918cd.webp',
    category: 'story',
    minChapter: 'prologue',
    unlockFlag: 'spokeToDadi',
    spoilerLockedHint: { bn: 'গ্রামে দাদির বাড়িতে পৌঁছালে উন্মুক্ত হবে', en: 'Reach Dadi’s house in the Prologue to unlock' },
  },
  {
    id: 'maya',
    bioId: 'char_maya',
    name: { bn: 'মায়া রহমান', en: 'Maya Rahman' },
    role: { bn: 'আরিফের শৈশবের বন্ধু (তিন বছর ধরে নিখোঁজ)', en: "Arif's Childhood Friend (Missing 3 Years)" },
    description: {
      bn: 'বুদ্ধিমতী, সাহসী ও কৌতূহলী। আরিফ ঢাকায় চলে যাওয়ার পর মায়া গ্রামের নিখোঁজ মানুষ ও জমিদারবাড়ির গোপন ইতিহাস অনুসন্ধান শুরু করেছিল এবং তিন বছর আগে হঠাৎ নিখোঁজ হয়ে যায়।',
      en: 'Thoughtful, courageous, and deeply curious. After Arif left for Dhaka, Maya began documenting the village’s disappearances and the old Zamindar Mansion before vanishing three years ago.',
    },
    lateRevealDescription: {
      bn: 'জমিদারবাড়ির গোপন কুঠুরিতে পাওয়া মায়ার শেষ ডায়েরি প্রমাণ করে—সে নিশির অভিশাপের শিকড় খুঁজে পেয়েছিল এবং আরিফকে সতর্ক করতে গিয়ে নিজের জীবন উৎসর্গ করে সত্য লিখে রেখে গিয়েছিল।',
      en: 'Maya’s Final Diary uncovered in the Zamindar ruins confirms she traced Nishi’s curse to its origin and left behind her final testimony to protect Arif and expose the erased flood tragedy.',
    },
    portraitUrl: '/assets/portraits/aac83c51-a34a-4189-8e92-348a994085e7_6dd71524.webp',
    category: 'story',
    minChapter: 'chapter1',
    unlockFlag: 'readDiary',
    spoilerLockedHint: { bn: 'অধ্যায় ১-এ মায়ার ডায়েরি পড়লে উন্মুক্ত হবে', en: 'Read Maya’s diary in Chapter 1 to unlock' },
  },
  {
    id: 'villager_male',
    name: { bn: 'গ্রামের বাসিন্দা (পুরুষ)', en: 'Male Villager' },
    role: { bn: 'শিমুলতলী গ্রামের কৃষক ও চায়ের দোকানের নিয়মিত মানুষ', en: 'Shimultoli Farmer & Village Resident' },
    description: {
      bn: 'বর্ষার বিকেলে ঘাট ও মাটির রাস্তার ধারে কাজ সেরে দ্রুত ঘরে ফেরেন। সন্ধ্যা নামলেই গ্রামের কেউ আর বাঁশবনের দিকে তাকাতে চান না।',
      en: 'Returns home along the muddy village road before monsoon dusk settles. Like everyone in Shimultoli, he avoids looking toward the bamboo grove after nightfall.',
    },
    portraitUrl: '/assets/portraits/66163e2f-2ca2-4429-b2ad-5b5d757543ce_6f4e53ff.webp',
    category: 'villager',
    minChapter: 'prologue',
    spoilerLockedHint: { bn: 'প্রলোগে গ্রামের পথে দেখা মিলবে', en: 'Encountered along the village road in the Prologue' },
  },
  {
    id: 'villager_female',
    name: { bn: 'গ্রামের বাসিন্দা (নারী)', en: 'Female Villager' },
    role: { bn: 'শিমুলতলী গ্রামের গৃহিণী', en: 'Shimultoli Village Woman' },
    description: {
      bn: 'সন্ধ্যার আজান পড়ার আগেই উঠানের কাজ গুছিয়ে ঘরের দরজায় খিল দেন। রাতের বেলা অচেনা ডাকে সাড়া না দেওয়ার প্রজন্মের সতর্কতা মেনে চলেন।',
      en: 'Finishes courtyard chores and bolts the wooden doors before evening deepens, adhering to generations of village warnings against midnight voices.',
    },
    portraitUrl: '/assets/portraits/fb230725-746f-4965-90e8-f994b041fd30_4c4d0ab0.webp',
    category: 'villager',
    minChapter: 'prologue',
    spoilerLockedHint: { bn: 'প্রলোগে গ্রামের পথে দেখা মিলবে', en: 'Encountered along the village road in the Prologue' },
  },
  {
    id: 'villager_elder',
    name: { bn: 'প্রবীণ গ্রামবাসী', en: 'Elderly Villager' },
    role: { bn: 'শিমুলতলীর বয়োজ্যেষ্ঠ সাক্ষী', en: 'Shimultoli Village Elder' },
    description: {
      bn: 'গ্রামের বহু বর্ষা আর বন্যা দেখেছেন। আশি বছর আগের ঝড়ের রাতের কথা উঠলেই নীরবে মাথা নিচু করেন—যে রাতের ইতিহাস জমিদারবাড়ির খাতা থেকে মুছে ফেলা হয়েছিল।',
      en: 'Has lived through countless monsoons in Shimultoli and falls silent whenever anyone mentions the storm eighty years ago whose victims were erased from the Zamindar ledgers.',
    },
    portraitUrl: '/assets/portraits/2442a347-1422-49b5-a1da-7609402eabb0_f83f3a7f.webp',
    category: 'villager',
    minChapter: 'prologue',
    spoilerLockedHint: { bn: 'প্রলোগে গ্রামের পথে দেখা মিলবে', en: 'Encountered along the village road in the Prologue' },
  },
  {
    id: 'nishi_mimic',
    name: { bn: 'নিশি — প্রথম রূপ (ছদ্মবেশী)', en: 'Nishi — Form I: The Mimic' },
    role: { bn: 'প্রতারণামূলক ছায়া · পরিচিত কণ্ঠের অনুকরণ', en: 'Deceptive Silhouette · Voice Mimic' },
    description: {
      bn: 'দূর থেকে দেখলে সাধারণ গ্রামীণ নারীর মতোই মনে হয়—স্থির দাঁড়িয়ে থাকে, অপলক ফ্যাকাশে চোখে তাকিয়ে থাকে এবং প্রিয়জনের কণ্ঠ নকল করে ঘর থেকে বাইরে ডাকে।',
      en: 'From afar she appears unsettlingly human—standing motionless in a dark soiled saree, staring with pale unblinking eyes while imitating the voices of loved ones.',
    },
    portraitUrl: '/assets/portraits/08049c65-b578-4417-8895-2153e5f76bb8_da8de9f6.webp',
    category: 'nishi',
    minChapter: 'chapter2',
    spoilerLockedHint: { bn: 'অধ্যায় ২-এ নিশির প্রথম আবির্ভাবে উন্মুক্ত হবে', en: 'Encounter Nishi’s first manifestation in Chapter 2 to unlock' },
    isHorrorEntity: true,
  },
  {
    id: 'nishi_stalker',
    name: { bn: 'নিশি — দ্বিতীয় রূপ (শিকারী)', en: 'Nishi — Form II: The Stalker' },
    role: { bn: 'অস্বাভাবিক ধাওয়াকারী রূপ', en: 'Uncanny Predatory Form' },
    description: {
      bn: 'কুয়াশার আড়াল সরলে তার শরীর অস্বাভাবিকভাবে লম্বা হয়ে ওঠে—ফ্যাকাশে ধূসর ত্বক, কালচে কোটরাগত চোখ, ভয়ংকর নিঃশব্দ হাসি, ভেজা চুল আর লম্বা তীক্ষ্ণ নখর।',
      en: 'When the mist parts, her frame elongates unnaturally—cadaverous pale skin, bruised hollow eye sockets, a chilling silent smile, wet clinging hair, and elongated dark-nailed claws.',
    },
    portraitUrl: '/assets/portraits/2e0c1e4e-fa9e-4b33-8073-903c33f7e744_7e52d6ba.webp',
    category: 'nishi',
    minChapter: 'chapter3',
    spoilerLockedHint: { bn: 'অধ্যায় ২–৩-এ নিশির ধাওয়ার মুখোমুখি হলে উন্মুক্ত হবে', en: 'Survive Nishi’s stalker form in Chapters 2–3 to unlock' },
    isHorrorEntity: true,
  },
  {
    id: 'nishi_wraith',
    name: { bn: 'নিশি — তৃতীয় রূপ (মহাচ্ছায়া)', en: 'Nishi — Form III: The Wraith' },
    role: { bn: 'চূড়ান্ত অভিশপ্ত রূপ', en: 'Final Nightmare Manifestation' },
    description: {
      bn: 'জমিদারবাড়ি ও বাঁশবনের চূড়ান্ত সংঘাতে প্রকাশিত ভয়ংকর অতিপ্রাকৃত রূপ—উদ্ভাসিত সাদা চোখ, ছিন্ন-রক্তাক্ত শাড়ি, বাতাসে ভাসা উন্মত্ত কালো চুল ও দানবীয় নখর।',
      en: 'Revealed only during the final confrontation at the Zamindar ruins—glowing white eyes, torn mud-and-blood-stained saree, violently billowing black hair, and towering hooked claws.',
    },
    portraitUrl: '/assets/portraits/d73efa41-8869-4a3c-a8d9-7a9d90e0dc6b_b1d5f868.webp',
    category: 'nishi',
    minChapter: 'chapter6',
    unlockFlag: 'foundMayaFinalDiary',
    spoilerLockedHint: { bn: 'গোপন সত্য উদ্‌ঘাটন (অধ্যায় ৫–৬) পর্যন্ত লক করা আছে', en: 'Locked until Chapter 5–6 revelation (spoiler protected)' },
    isHorrorEntity: true,
  },
];

export const CHARACTER_PORTRAIT_BY_ID: Record<CharacterPortraitId, CharacterPortraitEntry> =
  CHARACTER_PORTRAITS.reduce(
    (acc, entry) => {
      acc[entry.id] = entry;
      return acc;
    },
    {} as Record<CharacterPortraitId, CharacterPortraitEntry>,
  );

export function getPortraitForBioId(bioId: string): CharacterPortraitEntry | null {
  return CHARACTER_PORTRAITS.find((c) => c.bioId === bioId) ?? null;
}

export interface PortraitUnlockContext {
  chapter: ChapterId;
  flags?: StoryFlags;
  profile?: ProfileProgress;
}

/**
 * Strict spoiler-protection gate:
 * - Never reveals Nishi Wraith before Chapter 5 Final Diary / Chapter 6 / ending unlocked.
 * - Never reveals Nishi Stalker before Chapter 2 stalker chase / Chapter 3+.
 * - Never reveals Maya's final fate before Chapter 5 Final Diary (`foundMayaFinalDiary`).
 */
export function isCharacterPortraitUnlocked(
  entry: CharacterPortraitEntry,
  ctx: PortraitUnlockContext,
): boolean {
  const activeIdx = ALL_CHAPTERS.indexOf(ctx.chapter);
  const completedMaxIdx = (ctx.profile?.chaptersCompleted ?? []).reduce(
    (best, cid) => Math.max(best, ALL_CHAPTERS.indexOf(cid)),
    -1,
  );
  const hasAnyEnding = (ctx.profile?.unlockedEndings?.length ?? 0) > 0;
  const maxReachedIdx = Math.max(activeIdx, completedMaxIdx + 1);
  const minIdx = ALL_CHAPTERS.indexOf(entry.minChapter);

  if (entry.id === 'arif' || entry.id === 'boatman' || entry.category === 'villager') {
    return true;
  }
  if (entry.id === 'dadi') {
    return Boolean(ctx.flags?.spokeToDadi) || maxReachedIdx >= ALL_CHAPTERS.indexOf('chapter1') || hasAnyEnding;
  }
  if (entry.id === 'maya') {
    return (
      Boolean(ctx.flags?.readDiary) ||
      maxReachedIdx >= ALL_CHAPTERS.indexOf('chapter2') ||
      hasAnyEnding
    );
  }
  if (entry.id === 'nishi_mimic') {
    return (
      maxReachedIdx >= ALL_CHAPTERS.indexOf('chapter2') ||
      Boolean(ctx.flags?.chaseStarted) ||
      Boolean(ctx.flags?.escapedForest) ||
      hasAnyEnding
    );
  }
  if (entry.id === 'nishi_stalker') {
    return (
      maxReachedIdx >= ALL_CHAPTERS.indexOf('chapter3') ||
      Boolean(ctx.flags?.escapedPond) ||
      hasAnyEnding
    );
  }
  if (entry.id === 'nishi_wraith') {
    return (
      Boolean(ctx.flags?.foundMayaFinalDiary) ||
      activeIdx >= ALL_CHAPTERS.indexOf('chapter6') ||
      completedMaxIdx >= ALL_CHAPTERS.indexOf('chapter5') ||
      hasAnyEnding
    );
  }

  if (entry.unlockFlag && ctx.flags && ctx.flags[entry.unlockFlag]) {
    return true;
  }
  return maxReachedIdx >= minIdx;
}

/**
 * Picks a strictly spoiler-safe character portrait to show on the chapter loading screen.
 */
export function getLoadingPortraitForChapter(chapter: ChapterId): CharacterPortraitEntry {
  switch (chapter) {
    case 'prologue':
      return CHARACTER_PORTRAIT_BY_ID.boatman;
    case 'chapter1':
      return CHARACTER_PORTRAIT_BY_ID.dadi;
    case 'chapter2':
      return CHARACTER_PORTRAIT_BY_ID.arif;
    case 'chapter3':
      return CHARACTER_PORTRAIT_BY_ID.maya;
    case 'chapter4':
      return CHARACTER_PORTRAIT_BY_ID.arif;
    case 'chapter5':
      return CHARACTER_PORTRAIT_BY_ID.maya;
    case 'chapter6':
      return CHARACTER_PORTRAIT_BY_ID.arif;
    default:
      return CHARACTER_PORTRAIT_BY_ID.arif;
  }
}
