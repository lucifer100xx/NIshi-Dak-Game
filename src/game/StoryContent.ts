import { ChapterId, LocalizedText, StoryFlags } from './types';

export interface ChapterSkipRecap {
  chapter: ChapterId;
  nextChapter: ChapterId | null;
  voiceId: string;
  lines: LocalizedText[];
}

export interface ContextualInnerThought {
  id: string;
  chapter: ChapterId;
  scene: string;
  text: LocalizedText;
}

export interface AreaLocationDef {
  id: string;
  chapter: ChapterId;
  minX: number;
  maxX: number;
  title: LocalizedText;
  subtitle: LocalizedText;
}

export interface MemoryFlashbackDef {
  id: string;
  index: number;
  chapter: ChapterId;
  requiredFlag: keyof StoryFlags;
  title: LocalizedText;
  subtitle: LocalizedText;
  speaker: LocalizedText;
  narration: LocalizedText;
  moodColor: string;
}

export interface FolkloreEntry {
  id: string;
  name: LocalizedText;
  traditionalNote: LocalizedText;
  gameMythNote: LocalizedText;
  unlockedByChapter: ChapterId;
}

export interface CharacterBioEntry {
  id: string;
  name: LocalizedText;
  role: LocalizedText;
  bio: LocalizedText;
  unlockedByFlag?: keyof StoryFlags;
}

/**
 * Concise Bengali voice-narrated recaps played whenever a player chooses
 * to skip a difficult chapter after 3 genuine failures.
 * Discovered automatically by scripts/voicePipeline.ts for Gemini TTS generation.
 */
export const CHAPTER_SKIP_RECAPS: Record<ChapterId, ChapterSkipRecap> = {
  prologue: {
    chapter: 'prologue',
    nextChapter: 'chapter1',
    voiceId: 'narrator_pro_skip',
    lines: [
      {
        bn: 'সন্ধ্যা নামার আগেই আরিফ বুড়ো মাঝির সতর্কতা শুনে দাদির বাড়িতে পৌঁছাল। দাদি হাতে হারিকেন দিয়ে বলেছিলেন—রাতে কেউ নাম ধরে ডাকলে কখনো উত্তর দিয়ো না।',
        en: 'Before dusk fell, Arif heeded the old boatman’s warning and reached Dadi’s home. She placed a hurricane lantern in his hands: never answer a voice calling your name at night.',
      },
    ],
  },
  chapter1: {
    chapter: 'chapter1',
    nextChapter: 'chapter2',
    voiceId: 'narrator_ch1_skip',
    lines: [
      {
        bn: 'মধ্যরাতে দরজার বাইরের নকল ডাক এড়িয়ে আরিফ হারিকেন জ্বালিয়ে দাদির ডায়েরি পড়ল। পেছনের দরজা খুলে কাদায় ভেজা পায়ের ছাপ অনুসরণ করে সে গভীর বাঁশবনের দিকে পা বাড়াল।',
        en: 'Ignoring the deceptive voice outside at midnight, Arif lit the lantern and read Dadi’s diary. Unlocking the rear door, he followed wet bare footprints straight into the dark bamboo forest.',
      },
    ],
  },
  chapter2: {
    chapter: 'chapter2',
    nextChapter: 'chapter3',
    voiceId: 'narrator_ch2_skip',
    lines: [
      {
        bn: 'বাঁশবনের ঘন কুয়াশা আর নিশির ধাওয়া পেরিয়ে আরিফ মায়ার শৈশবের ছবি ও ফটকের চাবি পেল। কোনোমতে সাঁকো পার হয়ে সে শৈশবের নিঃশব্দ পুকুরপাড়ে এসে পৌঁছাল।',
        en: 'Surviving the fog-choked bamboo forest and Nishi’s pursuit, Arif recovered Maya’s childhood photo and forced open the gate, escaping across the bridge toward the Silent Pond.',
      },
    ],
  },
  chapter3: {
    chapter: 'chapter3',
    nextChapter: 'chapter4',
    voiceId: 'narrator_ch3_skip',
    lines: [
      {
        bn: 'নিঃশব্দ পুকুরের অদ্ভুত প্রতিবিম্বের ধাঁধা ভেঙে আরিফ মায়ার ভাঙা কাঁচের চুড়ি খুঁজে পেল। জলের ছায়া থেকে ছুটে এসে সে পরিত্যক্ত শিমুলতলী গ্রামের পথে ঢুকে পড়ল।',
        en: 'Solving the impossible reflection upon the dark pond, Arif recovered Maya’s glass bracelet and fled across the damaged walkway into the Forgotten Village of Shimultoli.',
      },
    ],
  },
  chapter4: {
    chapter: 'chapter4',
    nextChapter: 'chapter5',
    voiceId: 'narrator_ch4_skip',
    lines: [
      {
        bn: 'পরিত্যক্ত প্রাথমিক বিদ্যালয়ে সতেরো জন নিখোঁজ গ্রামবাসীর খাতা ও ছবির ক্রম মিলিয়ে আরিফ জমিদারবাড়ির লাল কালির মানচিত্র পেল। এখন সে অভিশপ্ত জমিদারবাড়ির দোরগোড়ায়।',
        en: 'Inside the abandoned school, Arif uncovered the ledger of seventeen vanished villagers and pieced together Maya’s red-ink map leading straight to the ruined Zamindar Mansion.',
      },
    ],
  },
  chapter5: {
    chapter: 'chapter5',
    nextChapter: 'chapter6',
    voiceId: 'narrator_ch5_skip',
    lines: [
      {
        bn: 'জমিদারবাড়ির অন্তহীন বারান্দার বিভ্রম ভেঙে ভূগর্ভস্থ কক্ষে আরিফ মায়ার শেষ ডায়েরি ও শতবর্ষী সত্যের সন্ধান পেল। ভোরের আগে অভিশাপ ভাঙতে সে প্রাচীন বটতলার দিকে ছুটল।',
        en: 'Breaking the looping corridor illusion inside the mansion, Arif recovered Maya’s final diary from the flooded cellar. Now he races into the pre-dawn storm toward the Ancient Banyan Tree.',
      },
    ],
  },
  chapter6: {
    chapter: 'chapter6',
    nextChapter: null,
    voiceId: 'narrator_ch6_skip',
    lines: [
      {
        bn: 'ঝড়ের প্রচণ্ড তাণ্ডব আর নিশির শেষ বিভ্রম পেরিয়ে আরিফ প্রাচীন বটতলার সামনে দাঁড়িয়েছে। ভোরের আলো ফুটতে আর বেশি দেরি নেই—এবার চূড়ান্ত সিদ্ধান্তের সময়।',
        en: 'Pushing through the violent storm and Nishi’s final illusions, Arif reaches the Ancient Banyan Tree just before dawn. It is time to make the final decision.',
      },
    ],
  },
};

/**
 * Additional quiet Bengali inner monologues for Arif discovered by voicePipeline.ts.
 */
export const CONTEXTUAL_INNER_MONOLOGUES: ContextualInnerThought[] = [
  {
    id: 'arif_ch1_lantern_pickup',
    chapter: 'chapter1',
    scene: 'ch1_lantern_thought',
    text: {
      bn: 'হারিকেনটা হাতে পেলাম... কিন্তু দেশলাই ছাড়া এটা জ্বালানো যাবে না। তাকের ওপর খুঁজে দেখি।',
      en: 'Got the hurricane lantern... but I cannot light it without matches. Let me check the wooden shelf.',
    },
  },
  {
    id: 'arif_ch2_escape_relief',
    chapter: 'chapter2',
    scene: 'ch2_hiding_thought',
    text: {
      bn: 'নিশ্বাস আটকে রাখি... আলো নেভানো থাকলে ও আমাকে দেখতে পাবে না।',
      en: 'Hold my breath... with the lantern out, it cannot spot me in cover.',
    },
  },
  {
    id: 'arif_ch4_rain_thought',
    chapter: 'chapter4',
    scene: 'ch4_village_thought',
    text: {
      bn: 'পুরো গ্রামে একটাও বাতি জ্বলছে না... সবাই যেন রাতারাতি হাওয়া হয়ে গেছে।',
      en: 'Not a single lamp burns across the whole village... as if everyone vanished in one night.',
    },
  },
];

export interface OpeningBoatDialogueLine {
  id: string;
  speaker: 'boatman' | 'arif';
  displaySpeaker: LocalizedText;
  text: LocalizedText;
  isInnerThought?: boolean;
  duration: number;
  postPauseSec?: number;
  triggerThunderBefore?: boolean;
  boatmanTurnsToArif?: boolean;
}

/**
 * V5.1 Expanded River Boat Opening Sequence — 10 river-crossing dialogue/thought lines
 * plus the boatman's final ghat warning (11 total), auto-discovered by voicePipeline.ts
 * using stable explicit IDs so no existing voice MP3 mappings ever shift.
 */
export const OPENING_BOAT_DIALOGUE: OpeningBoatDialogueLine[] = [
  {
    id: 'boatman_pro_open_01',
    speaker: 'boatman',
    displaySpeaker: { bn: 'বুড়ো মাঝি', en: 'Old Boatman' },
    text: {
      bn: 'বাবা, এই গ্রামে আগে কখনো আইছো?',
      en: 'Son, have you ever been to this village before?',
    },
    duration: 3.6,
  },
  {
    id: 'arif_pro_open_01',
    speaker: 'arif',
    displaySpeaker: { bn: 'আরিফ', en: 'Arif' },
    text: {
      bn: 'অনেক বছর আগে এসেছিলাম। এবার একটা পুরোনো ঘটনার খোঁজ নিতে এসেছি।',
      en: 'I came many years ago. This time I am here to look into an old incident.',
    },
    duration: 4.5,
  },
  {
    id: 'boatman_pro_open_02',
    speaker: 'boatman',
    displaySpeaker: { bn: 'বুড়ো মাঝি', en: 'Old Boatman' },
    text: {
      bn: 'কার বাড়িতে যাইবা?',
      en: 'Whose house are you heading to?',
    },
    duration: 2.8,
  },
  {
    id: 'arif_pro_open_02',
    speaker: 'arif',
    displaySpeaker: { bn: 'আরিফ', en: 'Arif' },
    text: {
      bn: 'মায়া রহমানকে চিনতেন?',
      en: 'Did you know Maya Rahman?',
    },
    duration: 3.0,
    postPauseSec: 0.9,
    boatmanTurnsToArif: true,
  },
  {
    id: 'boatman_pro_open_03',
    speaker: 'boatman',
    displaySpeaker: { bn: 'বুড়ো মাঝি', en: 'Old Boatman' },
    text: {
      bn: 'ওই মেয়েটার কথা এখনো মনে আছে তোমার?',
      en: 'You still remember that girl?',
    },
    duration: 3.6,
    boatmanTurnsToArif: true,
  },
  {
    id: 'arif_pro_open_03',
    speaker: 'arif',
    displaySpeaker: { bn: 'আরিফ', en: 'Arif' },
    text: {
      bn: 'তিন বছর হয়ে গেল। কিছু প্রশ্নের উত্তর এখনো পাইনি।',
      en: 'It has been three years. There are still questions I have not found answers to.',
    },
    duration: 4.3,
  },
  {
    id: 'boatman_pro_open_04',
    speaker: 'boatman',
    displaySpeaker: { bn: 'বুড়ো মাঝি', en: 'Old Boatman' },
    text: {
      bn: 'দিনের বেলায় গ্রামটা আর দশটা গ্রামের মতোই। কিন্তু সন্ধ্যার পরে একটু সাবধানে থাইকো।',
      en: 'During the day, this village is like any other. But after dusk, stay careful.',
    },
    duration: 5.0,
  },
  {
    id: 'arif_pro_open_04',
    speaker: 'arif',
    displaySpeaker: { bn: 'আরিফ', en: 'Arif' },
    text: {
      bn: 'কেন? কী হয়েছে?',
      en: 'Why? What happened?',
    },
    duration: 2.6,
  },
  {
    id: 'boatman_pro_open_05',
    speaker: 'boatman',
    displaySpeaker: { bn: 'বুড়ো মাঝি', en: 'Old Boatman' },
    text: {
      bn: 'রাতে কেউ নাম ধরে ডাকলে... আগে ভালো করে দেখবা।',
      en: 'If someone calls your name at night... look carefully before you answer.',
    },
    duration: 4.5,
    postPauseSec: 1.0,
  },
  {
    id: 'arif_pro_open_05',
    speaker: 'arif',
    displaySpeaker: { bn: 'আরিফ', en: 'Arif' },
    text: {
      bn: 'তিন বছর পর আবার ফিরে এলাম। জানি না, এখানে আমার জন্য কী অপেক্ষা করছে।',
      en: 'Back again after three years. I do not know what waits for me here.',
    },
    isInnerThought: true,
    triggerThunderBefore: true,
    duration: 4.6,
  },
];

export const BOATMAN_FINAL_WARNING: OpeningBoatDialogueLine = {
  id: 'boatman_pro_open_06',
  speaker: 'boatman',
  displaySpeaker: { bn: 'বুড়ো মাঝি', en: 'Old Boatman' },
  text: {
    bn: 'বাবা, সন্ধ্যার আগেই বাড়িতে পৌঁছাইও।',
    en: 'Son, make sure you reach the house before evening falls.',
  },
  duration: 3.6,
};

export const RESIDENCE_INTERACTION_LINES: Record<string, { id: string; text: LocalizedText }> = {
  water_drink: {
    id: 'arif_ch1_res_water',
    text: {
      bn: 'মাটির কলসের ঠান্ডা পানি... অনেকক্ষণ পর একটু স্বস্তি লাগছে।',
      en: 'Cool water from the clay pitcher... a quiet relief after the long journey.',
    },
  },
  freshen_up: {
    id: 'arif_ch1_res_wash',
    text: {
      bn: 'হাত-মুখ ধুয়ে শুকনো কাপড় পরে নিলাম। বাইরের বৃষ্টি এখনো থামেনি।',
      en: 'Washed up and changed into dry indoor clothes. The rain outside has still not stopped.',
    },
  },
  sit_chair: {
    id: 'arif_ch1_res_chair',
    text: {
      bn: 'পুরোনো কাঠের চেয়ারটায় বসে দাদির কথা মনে পড়ছে... একটু দম নিয়ে নিই।',
      en: 'Sitting in this old wooden chair brings back so many memories... let me catch my breath.',
    },
  },
  wake_up_storm: {
    id: 'arif_ch1_res_wake',
    text: {
      bn: 'এত রাতে কে ডাকছে... দাদির বাড়িতে আমি একা, দরজার বাইরে ওটা কার গলা?!',
      en: 'Who is calling at this hour... whose voice is that outside the door?!',
    },
  },
};

export interface PrologueVillagerDialogue {
  id: string;
  speaker: 'villager_male' | 'villager_female' | 'villager_elder';
  displaySpeaker: LocalizedText;
  text: LocalizedText;
}

/**
 * Optional supporting Prologue village road dialogues (strictly Tier 8 priority
 * after all mandatory canonical lines, each with a distinct Bangladeshi voice profile).
 */
export const PROLOGUE_VILLAGER_DIALOGUES: Record<string, PrologueVillagerDialogue> = {
  male: {
    id: 'villager_pro_male_01',
    speaker: 'villager_male',
    displaySpeaker: { bn: 'গ্রামের লোক', en: 'Male Villager' },
    text: {
      bn: 'আরিফ না? অনেক দিন পর দেখলাম! মেঘ করে আসছে, অন্ধকার নামার আগেই দাদির বাড়িতে ঢুকে পড়ো ভাই।',
      en: 'Arif, is that you? Good to see you after so long! Clouds are gathering—get inside your grandmother’s house before dark, brother.',
    },
  },
  female: {
    id: 'villager_pro_female_01',
    speaker: 'villager_female',
    displaySpeaker: { bn: 'গ্রামের গৃহিণী', en: 'Female Villager' },
    text: {
      bn: 'বৃষ্টি নামলে রাস্তাটা খুব পিচ্ছিল হয়ে যায় বাবা। আজকাল সন্ধ্যার পর কেউ আর বাঁশবনের দিক দিয়ে হাঁটে না।',
      en: 'The path gets very slippery once rain starts, son. These days nobody walks near the bamboo grove after dusk.',
    },
  },
  elder: {
    id: 'villager_pro_elder_01',
    speaker: 'villager_elder',
    displaySpeaker: { bn: 'বৃদ্ধ গ্রামবাসী', en: 'Elderly Villager' },
    text: {
      bn: 'আসমানের রঙ ভালো না বাপু... শ্রাবণের মেঘ জমলেই পুরোনো গাঁয়ে অচেনা ডাক শোনা যায়। ঘরে তাড়াতাড়ি যাও।',
      en: 'The sky does not look kind, young man... whenever Shravan clouds gather, strange calls drift across this old village. Hurry home.',
    },
  },
};

/**
 * 6 Emotional Flashbacks contrasting warm golden rural memories against the cold midnight horror.
 * Triggered organically as Arif recovers personal keepsakes and diaries.
 */
export const MEMORY_FLASHBACKS: MemoryFlashbackDef[] = [
  {
    id: 'mem_1_pond',
    index: 1,
    chapter: 'chapter3',
    requiredFlag: 'foundMayaBracelet',
    title: { bn: 'স্মৃতি ১ — শৈশবের পুকুরপাড়', en: 'Memory 1 — Childhood Pond' },
    subtitle: { bn: 'সোনালি রোদ ও শান্ত শিমুলতলী', en: 'Golden afternoon sunlight & calm village water' },
    speaker: { bn: 'মায়া (স্মৃতি)', en: 'Maya (Memory)' },
    narration: {
      bn: 'তুই শহরে গেলে আমাকে ভুলে যাবি না তো? সবাই তো একদিন চলে যায়।',
      en: '"When you go to the city, you won’t forget me, will you? Everyone leaves someday."',
    },
    moodColor: '#E5B468',
  },
  {
    id: 'mem_2_rain',
    index: 2,
    chapter: 'chapter1',
    requiredFlag: 'readDiary',
    title: { bn: 'স্মৃতি ২ — বৃষ্টির বিকেল', en: 'Memory 2 — Rainy Afternoon' },
    subtitle: { bn: 'টিনের চালের নিচে বর্ষার আশ্রয়', en: 'Sheltering together under the tin roof' },
    speaker: { bn: 'মায়া (স্মৃতি)', en: 'Maya (Memory)' },
    narration: {
      bn: 'বৃষ্টি থামার নামই নেই... কিন্তু তোর হাতে হারিকেন থাকলে অন্ধকারটা একটুও ভয়ের লাগে না, আরিফ।',
      en: '"The rain won’t stop... yet as long as you hold the hurricane lantern, the dark doesn’t scare me at all, Arif."',
    },
    moodColor: '#D6A45C',
  },
  {
    id: 'mem_3_fair',
    index: 3,
    chapter: 'chapter2',
    requiredFlag: 'foundMayaPhoto',
    title: { bn: 'স্মৃতি ৩ — গ্রামের মেলা', en: 'Memory 3 — The Village Fair' },
    subtitle: { bn: 'সবুজ কাঁচের চুড়ি ও বৈশাখী হাসি', en: 'Green glass bangles & village fair laughter' },
    speaker: { bn: 'মায়া (স্মৃতি)', en: 'Maya (Memory)' },
    narration: {
      bn: 'এই সবুজ কাঁচের চুড়িটা আমি কখনো হাতছাড়া করব না। হারিয়ে গেলেও তুই এই চুড়ি দেখলেই আমাকে চিনে ফেলবি।',
      en: '"I will never part with this green glass bangle. Even if I ever get lost, you’ll know where I went the moment you find it."',
    },
    moodColor: '#88C299',
  },
  {
    id: 'mem_4_letter',
    index: 4,
    chapter: 'chapter4',
    requiredFlag: 'foundSchoolDiary',
    title: { bn: 'স্মৃতি ৪ — অসমাপ্ত চিঠি', en: 'Memory 4 — The Unfinished Letter' },
    subtitle: { bn: 'শিমুলতলী বিদ্যালয়ের বারান্দা', en: 'Shimultoli Primary School Veranda' },
    speaker: { bn: 'মায়া (স্মৃতি)', en: 'Maya (Memory)' },
    narration: {
      bn: 'আরিফ, এই গ্রামে যা ঘটছে, সেটা সবাই যা ভাবে তার চেয়েও ভয়ংকর। আমি কিছু সত্য খুঁজে পেয়েছি—জমিদারবাড়িতেই সব উত্তর লুকানো।',
      en: '"Arif, what is happening in this village is far worse than anyone imagines. I found the truth—every answer lies hidden inside the Zamindar Mansion."',
    },
    moodColor: '#DFB06E',
  },
  {
    id: 'mem_5_last_meeting',
    index: 5,
    chapter: 'chapter5',
    requiredFlag: 'foundMayaFinalDiary',
    title: { bn: 'স্মৃতি ৫ — মায়ার শেষ ডায়েরি', en: "Memory 5 — Maya's Final Diary" },
    subtitle: { bn: 'তিন বছর আগের সেই রাত · ভূগর্ভস্থ কক্ষ', en: 'Three Years Ago · The Hidden Chamber' },
    speaker: { bn: 'মায়া (শেষ বার্তা)', en: 'Maya (Final Words)' },
    narration: {
      bn: 'আজ আরিফের গলা শুনলাম। প্রথমে মনে হলো সে সত্যিই এসেছে। কিন্তু এখন বুঝতে পারছি, এটা আরিফ নয়। যদি কোনোদিন আরিফ এই ডায়েরিটা খুঁজে পায়, সে যেন আমাকে খুঁজতে গিয়ে নিজের জীবন হারিয়ে না ফেলে। আরিফ, আমি চাই তুই বেঁচে থাকিস।',
      en: '"Today I heard Arif’s voice. At first I believed he had truly come back. Now I realize it is not Arif. If Arif ever finds this diary, let him not lose his own life searching for me. Arif, I want you to live."',
    },
    moodColor: '#C9986E',
  },
  {
    id: 'mem_6_truth',
    index: 6,
    chapter: 'chapter5',
    requiredFlag: 'foundZamindarChronicle',
    title: { bn: 'স্মৃতি ৬ — ভুলে যাওয়া সত্য', en: 'Memory 6 — The Forgotten Truth' },
    subtitle: { bn: 'আশি বছর আগের মহাবন্যা ও গোপন কক্ষ', en: 'The Flood Eighty Years Ago & The Sealed Chamber' },
    speaker: { bn: 'কথক', en: 'Narrator' },
    narration: {
      bn: 'আশি বছর আগে প্রলয়ংকরী বন্যায় আশ্রয় নিতে আসা গ্রামবাসীদের জমিদার নিচের গুদামঘরে তালাবদ্ধ করে রেখেছিলেন। রাতে বন্যার পানি ঢুকে পড়লে তারা প্রিয়জনদের নাম ধরে চিৎকার করেছিল—কেউ বাঁচাতে আসেনি।',
      en: 'Eighty years ago, during a devastating monsoon flood, the Zamindar locked shelter-seeking villagers inside a low storage chamber. As floodwater rose through the night, they cried their loved ones’ names—and no one came.',
    },
    moodColor: '#E8C588',
  },
];

/**
 * Bengali Folklore Encyclopedia entries distinguishing traditional rural lore from the game's fictional mythology.
 */
export const FOLKLORE_ENTRIES: FolkloreEntry[] = [
  {
    id: 'lore_nishi',
    name: { bn: 'নিশি (Nishi)', en: 'Nishi — The Midnight Caller' },
    traditionalNote: {
      bn: 'বাংলার লোককথায় নিশি রাতের অন্ধকারে পরিচিত মানুষের কণ্ঠ নকল করে ঘুমন্ত মানুষকে ঘরের বাইরে ডেকে নেয়। প্রচলিত বিশ্বাস অনুযায়ী কখনো দুই বা তিনবার ডাকের উত্তর দিতে নেই।',
      en: 'In traditional Bengali folklore, Nishi is a nocturnal spirit that mimics a loved one’s voice to lure sleepers out into the dark. Custom warns never to answer a midnight call.',
    },
    gameMythNote: {
      bn: 'গেমের কাহিনীতে: নিশি ভেজা কাদায় পায়ের ছাপ ফেলে না, কণ্ঠে হালকা প্রতিধ্বনি থাকে এবং তার ডাকে ঝিঁঝিঁ পোকা হঠাৎ চুপ হয়ে যায়।',
      en: 'In this story: Nishi leaves no wet footprints in mud, carries a subtle hollow echo, and causes crickets to fall dead silent when it calls.',
    },
    unlockedByChapter: 'prologue',
  },
  {
    id: 'lore_petni',
    name: { bn: 'পেত্নী (Petni)', en: 'Petni — Restless Spirit' },
    traditionalNote: {
      bn: 'বাংলার গ্রামীণ গল্পে অপূর্ণ ইচ্ছা নিয়ে বিদায় নেওয়া অতৃপ্ত আত্মাকে পেত্নী বলা হয়, যারা সাধারণত অন্ধকার বন ও পরিত্যক্ত বাঁশঝাড়ে বিচরণ করে।',
      en: 'In Bengali folk tales, Petni is a restless female spirit bound by unfulfilled longing, traditionally said to haunt shadowed bamboo groves and lonely paths.',
    },
    gameMythNote: {
      bn: 'গেমের কাহিনীতে: শিমুলতলীর বৃদ্ধরা বাঁশবনের ছায়াগুলোকে প্রায়ই পেত্নী বলে ভুল করত, যদিও আসল অভিশাপ ছিল আরও প্রাচীন।',
      en: 'In this story: Village elders often blamed shadows in the bamboo grove on Petni, unaware of the century-old secret beneath the banyan.',
    },
    unlockedByChapter: 'chapter2',
  },
  {
    id: 'lore_shakchunni',
    name: { bn: 'শাকচুন্নি (Shakchunni)', en: 'Shakchunni — Spirit of the Pond & Trees' },
    traditionalNote: {
      bn: 'লোকবিশ্বাসে শাকচুন্নি শাঁখা-পলা পরা বিবাহিত নারীর অতৃপ্ত আত্মা, যে শ্যাওড়া গাছ ও নির্জন পুকুরপাড়ে অবস্থান করে।',
      en: 'In Bengali folklore, Shakchunni is the spirit of a departed married woman wearing white conch bangles, associated with solitary sheora trees and dark village ponds.',
    },
    gameMythNote: {
      bn: 'গেমের কাহিনীতে: পুকুরপাড়ের ভৌতিক প্রতিবিম্ব ও কাঁচের চুড়ির গল্প গ্রামবাসীদের মনে এই পুরোনো ভয় নতুন করে জাগিয়ে তুলেছিল।',
      en: 'In this story: Impossible pond reflections and Maya’s lost glass bangle echoed these rural legends in the minds of Shimultoli residents.',
    },
    unlockedByChapter: 'chapter3',
  },
  {
    id: 'lore_aleya',
    name: { bn: 'আলেয়া (Aleya / Marsh Light)', en: 'Aleya — The Deceptive Marsh Light' },
    traditionalNote: {
      bn: 'বাংলার জলাভূমি ও ধানখেতে রাতের বেলা ভেসে থাকা রহস্যময় আলোকে আলেয়া বলে, যা জেলে ও পথিকদের পথ ভুলিয়ে বিপদে ফেলে।',
      en: 'Traditional Bengali wetland lore speaks of Aleya—eerie floating lights over marshes and paddy fields that lead fishermen and midnight travelers astray.',
    },
    gameMythNote: {
      bn: 'গেমের কাহিনীতে: পুকুরের পানিতে ভাসমান অলীক হারিকেনের প্রতিবিম্ব আলেয়ার মতোই বিভ্রম সৃষ্টি করে, যা চিনতে পারলেই সঠিক পথ খোলে।',
      en: 'In this story: The phantom lantern reflected only in the pond water mirrors the Aleya phenomenon, revealing truth only to observant eyes.',
    },
    unlockedByChapter: 'chapter3',
  },
  {
    id: 'lore_shadow',
    name: { bn: 'রহস্যময় ছায়া (Mysterious Shadow)', en: 'The Silent Shadow of Shimultoli' },
    traditionalNote: {
      bn: 'বর্ষার বজ্রপাতের ক্ষণিক আলোয় যে ছায়া দেখা যায় কিন্তু পরমুহূর্তে অদৃশ্য হয়ে যায়, গ্রামবাংলায় তাকে অশুভ সংকেত মনে করা হয়।',
      en: 'Across rural Bengal, a tall silhouette glimpsed only in a lightning flash and gone a heartbeat later is taken as an omen of a lingering presence.',
    },
    gameMythNote: {
      bn: 'গেমের কাহিনীতে: আশি বছর আগে বন্যার রাতে জমিদারবাড়ির তালাবদ্ধ গুদামে হারিয়ে যাওয়া গ্রামবাসীদের চাপা শোক ও অপূর্ণ আর্তনাদ থেকেই এই অভিশপ্ত ছায়ার জন্ম।',
      en: 'In this story: Born from the suppressed grief and unanswered cries of villagers locked in the flooded Zamindar storage chamber eighty years ago.',
    },
    unlockedByChapter: 'chapter5',
  },
];

export const CHARACTER_BIOS: CharacterBioEntry[] = [
  {
    id: 'char_arif',
    name: { bn: 'আরিফ', en: 'Arif' },
    role: { bn: 'প্রধান চরিত্র (২৪ বছর, বিশ্ববিদ্যালয় ছাত্র)', en: 'Protagonist (Age 24, University Student)' },
    bio: {
      bn: 'ঢাকায় পড়াশোনা করা আরিফ তিন বছর পর দাদির জরুরি চিঠি পেয়ে নিজের গ্রামে ফিরে এসেছে। শৈশবের বন্ধু ও অব্যক্ত ভালোবাসা মায়ার নিখোঁজ হওয়ার অপরাধবোধ আজও তাকে তাড়া করে ফেরে।',
      en: 'A 24-year-old university student in Dhaka returning home after three years upon receiving Dadi’s urgent letter, haunted by unresolved guilt over his childhood friend Maya’s disappearance.',
    },
  },
  {
    id: 'char_dadi',
    name: { bn: 'দাদি', en: 'Grandmother (Dadi)' },
    role: { bn: 'আরিফের দাদি', en: "Arif's Grandmother" },
    bio: {
      bn: 'শিমুলতলীর পুরোনো টিনের বাড়িতে থাকেন। গ্রামের লুকানো ইতিহাস ও মায়ার অনুসন্ধানের একটি সূত্র খুঁজে পেয়ে তিনি আরিফকে চিঠি পাঠিয়েছিলেন, কিন্তু রাতের অন্ধকারে সত্য বলতে ভয় পান।',
      en: 'Lives in the ancestral tin-roof house. She uncovered a clue tied to Maya’s investigation and sent for Arif, giving him a hurricane lantern and warning him never to answer midnight calls.',
    },
    unlockedByFlag: 'spokeToDadi',
  },
  {
    id: 'char_boatman',
    name: { bn: 'বৃদ্ধ মাঝি', en: 'Old Boatman' },
    role: { bn: 'নদীর ঘাটের মাঝি', en: 'Village River Ferryman' },
    bio: {
      bn: 'বহু দশক ধরে বর্ষার নদীতে নৌকা চালান। গ্রামের অদ্ভুত নিখোঁজ হওয়ার ঘটনাগুলো নিজ চোখে দেখেছেন এবং সন্ধ্যার আগেই আরিফকে বাড়ি ফিরতে সতর্ক করেন।',
      en: 'An elderly ferryman who has witnessed mysterious disappearances across the monsoon village and warns Arif never to answer anyone calling his name at night.',
    },
    unlockedByFlag: 'spokeToBoatman',
  },
  {
    id: 'char_maya',
    name: { bn: 'মায়া রহমান', en: 'Maya Rahman' },
    role: { bn: 'আরিফের শৈশবের বন্ধু', en: "Arif's Childhood Friend" },
    bio: {
      bn: 'বুদ্ধিমতী, সাহসী ও কৌতূহলী। আরিফ শহরে চলে যাওয়ার পর মায়া গ্রামের রহস্যময় নিখোঁজ হওয়া ও জমিদারবাড়ির গোপন ইতিহাস অনুসন্ধান শুরু করেছিল এবং তিন বছর আগে নিখোঁজ হয়।',
      en: 'Intelligent, compassionate, and determined. After Arif left for Dhaka, Maya began investigating the village’s disappearances and the Zamindar Mansion before vanishing three years ago.',
    },
    unlockedByFlag: 'readDiary',
  },
];

export interface MissingVillagerRecord {
  id: string;
  name: LocalizedText;
  year: LocalizedText;
  note: LocalizedText;
  requiredFlag: keyof StoryFlags;
}

export const MISSING_VILLAGERS: MissingVillagerRecord[] = [
  {
    id: 'miss_flood_group',
    name: { bn: 'আশি বছর আগের বন্যার নিখোঁজ পরিবারসমূহ (১৭+ জন)', en: 'Flood Night Families (17+ Unrecorded Victims)' },
    year: { bn: 'প্রায় ৮০ বছর আগে · প্রলয়ংকরী বর্ষা', en: 'Approx. 80 Years Ago · Great Monsoon Flood' },
    note: {
      bn: 'বন্যার রাতে জমিদারবাড়ির নিচু গুদামে আশ্রয় নিতে গিয়ে আর ফিরে আসেনি। পরদিন সকালে তাদের সব নাম খাতা থেকে মুছে ফেলা হয়।',
      en: 'Sought shelter inside the Zamindar Mansion’s low storage chamber during the flood and never emerged. Their names were erased the very next morning.',
    },
    requiredFlag: 'foundZamindarChronicle',
  },
  {
    id: 'miss_karim',
    name: { bn: 'করিম মণ্ডল (কৃষক)', en: 'Karim Mondol (Farmer)' },
    year: { bn: '১২ বছর আগে', en: '12 Years Ago' },
    note: {
      bn: 'শ্রাবণের রাতে প্রয়াত বাবার গলায় ডাক শুনে ঘরের বাইরে বের হয়েছিল। পরদিন শুধু বাঁশবনের ধারে তার গামছা পাওয়া যায়।',
      en: 'Stepped outside at midnight after hearing his deceased father’s voice. Only his gamcha was found beside the bamboo grove.',
    },
    requiredFlag: 'foundMissingRecords',
  },
  {
    id: 'miss_rahena',
    name: { bn: 'রাহেনা বেগম (স্কুল শিক্ষিকা)', en: 'Rahena Begum (Village Teacher)' },
    year: { bn: '৭ বছর আগে', en: '7 Years Ago' },
    note: {
      bn: 'বিদ্যালয়ের পুরোনো নিখোঁজ তালিকা সংরক্ষণ করতে চেয়েছিলেন। নিখোঁজ হওয়ার রাতে পুকুরপাড় থেকে তার নাম ধরে ডাক শোনা গিয়েছিল।',
      en: 'Attempted to preserve the school’s missing-person ledger. Villagers heard her name called from the silent pond the night she vanished.',
    },
    requiredFlag: 'foundMissingRecords',
  },
  {
    id: 'miss_maya',
    name: { bn: 'মায়া রহমান — নিখোঁজ', en: 'Maya Rahman — Missing' },
    year: { bn: '৩ বছর আগে', en: '3 Years Ago' },
    note: {
      bn: 'জমিদারবাড়ির গোপন ইতিহাস ও নিখোঁজ মানুষের তালিকা অনুসন্ধান করছিল। শেষবার তাকে পরিত্যক্ত জমিদারবাড়ির পথে দেখা গিয়েছিল।',
      en: 'Was investigating the missing villagers and the concealed history of the Zamindar Mansion. Last seen heading down the mansion road.',
    },
    requiredFlag: 'foundSchoolDiary',
  },
];

export interface VillageHistoryRecord {
  id: string;
  era: LocalizedText;
  title: LocalizedText;
  body: LocalizedText;
  requiredFlag: keyof StoryFlags;
}

export const VILLAGE_HISTORY_RECORDS: VillageHistoryRecord[] = [
  {
    id: 'hist_warning',
    era: { bn: 'গ্রামের প্রচলিত সতর্কতা', en: 'Village Warning' },
    title: { bn: 'সব ডাকের উত্তর দিতে নেই', en: 'Not Every Call Should Be Answered' },
    body: {
      bn: 'বহু দশক ধরে বর্ষার রাতে শিমুলতলীতে প্রিয়জনদের পরিচিত গলায় ডাক শোনা যায়। বৃদ্ধরা বলেন—গলাটা যতই চেনা হোক, রাতে নাম ধরে ডাকলে কখনো সাড়া দিতে নেই।',
      en: 'For decades, monsoon nights in Shimultoli have echoed with familiar voices calling villagers’ names. Elders warn never to answer, no matter how beloved the voice sounds.',
    },
    requiredFlag: 'spokeToBoatman',
  },
  {
    id: 'hist_records',
    era: { bn: 'পরিত্যক্ত বিদ্যালয়ের নথি', en: 'Abandoned School Archives' },
    title: { bn: 'হারিয়ে যাওয়া মানুষের গোপন তালিকা', en: 'The Suppressed Disappearance Ledger' },
    body: {
      bn: 'স্কুলের তালাবদ্ধ গুদামে পাওয়া পুরোনো খাতায় দেখা যায়—প্রতিটি নিখোঁজ ঘটনার সূত্র ঘুরেফিরে অভিশপ্ত জমিদারবাড়িতে গিয়ে মেশে।',
      en: 'Hidden ledgers inside the derelict primary school reveal that every unexplained disappearance traces back to the Zamindar Mansion.',
    },
    requiredFlag: 'foundMissingRecords',
  },
  {
    id: 'hist_flood',
    era: { bn: 'আশি বছর আগের চাপা দেওয়া অধ্যায়', en: 'The Concealed Tragedy (80 Years Ago)' },
    title: { bn: 'মহাবন্যার রাত ও তালাবদ্ধ গুদাম', en: 'The Monsoon Flood & Sealed Storage Chamber' },
    body: {
      bn: 'আশি বছর আগে প্রবল বন্যায় আশ্রয়প্রার্থী গ্রামবাসীদের সম্পদ রক্ষার অজুহাতে জমিদার নিচু গুদামে বন্দী করেন। রাতে বন্যার জল ঢুকে সবার মৃত্যু হয়; পরদিন জমিদার সব নথি পুড়িয়ে গ্রামবাসীদের মুখ বন্ধ করে দেন।',
      en: 'Eighty years ago, to protect his storehouses during a catastrophic monsoon flood, the Zamindar locked shelter-seeking villagers into a low chamber. Floodwaters rose overnight; the next morning he burned the records and forbade anyone from speaking their names.',
    },
    requiredFlag: 'foundZamindarChronicle',
  },
];

/**
 * Contextual Bengali & English hints shown after Failure 2 or when pressing the Hint button.
 */
export const CHAPTER_FAILURE_HINTS: Record<ChapterId, LocalizedText> = {
  prologue: {
    bn: 'ইঙ্গিত: ডানদিকে এগিয়ে ঘাটের বুড়ো মাঝির সাথে [E] চেপে কথা বলো, তারপর সাঁকো পার হয়ে দাদির বাড়িতে যাও।',
    en: 'Hint: Walk right, press [E] to speak with the old boatman, then cross the bamboo bridge to Dadi’s house.',
  },
  chapter1: {
    bn: 'ইঙ্গিত: টেবিল থেকে হারিকেন ও তাক থেকে দেশলাই নাও। ডায়েরি পড়ে মাটির কলসে চাঁদ → বাঁশপাতা → বৃষ্টি সাজিয়ে পেছনের দরজার চাবি বের করো।',
    en: 'Hint: Grab the lantern and matches first. Read Dadi’s diary, then enter Moon → Bamboo → Rain on the clay pots for the backyard key.',
  },
  chapter2: {
    bn: 'ইঙ্গিত: তিন রাস্তার মোড়ে “ভেজা পায়ের ছাপ” বেছে নাও। নিশি কাছে এলে খড়ের গাদায় [C] চেপে লুকাও ও [F] দিয়ে হারিকেন নেভাও। ফটক খুললে [Shift]+[Space] দিয়ে দৌড়ে লাফ দাও!',
    en: 'Hint: Choose "Wet Footprints" at the crossroads. Hide in cover with [C] and turn off your lantern [F] when Nishi stalks near. Once the gate opens, hold [Shift] and jump [Space] over logs!',
  },
  chapter3: {
    bn: 'ইঙ্গিত: প্রতিবিম্ব ধাঁধায় “ভাসমান হারিকেন” বেছে নাও। ধাওয়া শুরু হলে বাঁশের সাঁকোর ফাঁকা জায়গা [Space] চেপে লাফ দিয়ে পার হও।',
    en: 'Hint: Choose "Floating Lantern (Reflection Only)" at the shrine. When the chase begins, sprint right and press [Space] to leap the broken walkway gaps.',
  },
  chapter4: {
    bn: 'ইঙ্গিত: খড়ের গাদায় [C] চেপে লুকিয়ে হারিকেন [F] নেভালে নিশি চলে যাবে। বিদ্যালয়ের ছবির ক্রম: বন্যার রাত → বটতলা → ভাঙা ঘাট → জমিদারবাড়ি।',
    en: 'Hint: Crouch inside haystacks [C] with your lantern off [F] to slip past Nishi. School board order: Flood Night → Banyan Tree → Silent Dock → Zamindar Mansion.',
  },
  chapter5: {
    bn: 'ইঙ্গিত: তৈলচিত্রের উত্তর: ১৩১৮ · নীরবতা · বটতলা। বারান্দায় ঘুরতে থাকলে লাল আলোর নিচে উল্টানো ছবিটি [E] দিয়ে পরীক্ষা করো। ভূগর্ভস্থ তালা: নীরবতা → ছায়া → ঝড়।',
    en: 'Hint: Portraits answer: 1911 · Silence · Banyan. In the looping hall, inspect the upside-down portrait beneath the crimson lantern. Cellar seal: Silence → Shadow → Storm.',
  },
  chapter6: {
    bn: 'ইঙ্গিত: প্রথমে “সব নকল ডাক প্রত্যাখ্যান করো” বেছে নাও। তারপর ঝড়ের মধ্যে [Shift] চেপে ডানদিকে দৌড়াও ও ভাঙা ডাল/সাঁকোর ওপর [Space] চেপে লাফ দিয়ে বটতলায় পৌঁছাও!',
    en: 'Hint: Reject all imitations at the courtyard gate, then sprint right [Shift] and press [Space] over fallen branches and bridge gaps to reach the Ancient Banyan!',
  },
};

/**
 * Subtle cinematic location banners that fade in as Arif enters new landmarks.
 */
export const AREA_LOCATIONS: AreaLocationDef[] = [
  {
    id: 'loc_pro_ghat',
    chapter: 'prologue',
    minX: -36,
    maxX: -12,
    title: { bn: 'শিমুলতলী নদীর ঘাট', en: 'Shimultoli River Ghat' },
    subtitle: { bn: 'বর্ষার মেঘলা বিকেল', en: 'Overcast Monsoon Dusk' },
  },
  {
    id: 'loc_pro_home',
    chapter: 'prologue',
    minX: 14,
    maxX: 34,
    title: { bn: 'দাদির ভিটেবাড়ি', en: "Grandmother's Homestead" },
    subtitle: { bn: 'তিন বছর পর ফিরে আসা', en: 'Three Years Later' },
  },
  {
    id: 'loc_ch1_house',
    chapter: 'chapter1',
    minX: -12,
    maxX: 10,
    title: { bn: 'দাদির ঘরের ভেতর', en: "Inside Dadi's House" },
    subtitle: { bn: 'মধ্যরাত · শ্রাবণের বৃষ্টি', en: 'Midnight · Monsoon Rain' },
  },
  {
    id: 'loc_ch1_yard',
    chapter: 'chapter1',
    minX: 12,
    maxX: 34,
    title: { bn: 'পেছনের উঠান ও বাঁশবনের মুখ', en: 'Muddy Backyard & Forest Edge' },
    subtitle: { bn: 'ভেজা পায়ের ছাপ', en: 'Fresh Bare Footprints' },
  },
  {
    id: 'loc_ch2_forest',
    chapter: 'chapter2',
    minX: -40,
    maxX: 10,
    title: { bn: 'গভীর বাঁশবন', en: 'The Bamboo Forest' },
    subtitle: { bn: 'ঘন কুয়াশা ও বাতাস', en: 'Heavy Fog & Gale Wind' },
  },
  {
    id: 'loc_ch3_pond',
    chapter: 'chapter3',
    minX: -38,
    maxX: 10,
    title: { bn: 'নিঃশব্দ পুকুরপাড়', en: 'The Silent Pond' },
    subtitle: { bn: 'স্তব্ধ জল ও শৈশবের ঘাট', en: 'Dead Stillness & Broken Dock' },
  },
  {
    id: 'loc_ch4_village',
    chapter: 'chapter4',
    minX: -36,
    maxX: 25,
    title: { bn: 'পরিত্যক্ত শিমুলতলী গ্রাম', en: 'Forgotten Shimultoli Lanes' },
    subtitle: { bn: 'নিখোঁজ মানুষের স্মৃতি', en: 'Abandoned Monsoon Village' },
  },
  {
    id: 'loc_ch4_school',
    chapter: 'chapter4',
    minX: 40,
    maxX: 64,
    title: { bn: 'শিমুলতলী প্রাথমিক বিদ্যালয়', en: 'Shimultoli Primary School' },
    subtitle: { bn: 'নথি ও পুরোনো ছবি', en: 'Derelict Veranda & Records' },
  },
  {
    id: 'loc_ch5_hall',
    chapter: 'chapter5',
    minX: -32,
    maxX: 12,
    title: { bn: 'জমিদারবাড়ির মূল দালান', en: 'Zamindar Mansion Grand Hall' },
    subtitle: { bn: 'ফাটলধরা স্তম্ভ ও তৈলচিত্র', en: 'Cracked Pillars & Portraits' },
  },
  {
    id: 'loc_ch5_cellar',
    chapter: 'chapter5',
    minX: 64,
    maxX: 96,
    title: { bn: 'জমিদারবাড়ির ভূগর্ভস্থ কক্ষ', en: 'Flooded Underground Cellar' },
    subtitle: { bn: 'শতবর্ষী গোপন সত্য', en: 'The Century-Old Vault' },
  },
  {
    id: 'loc_ch6_storm',
    chapter: 'chapter6',
    minX: -50,
    maxX: 15,
    title: { bn: 'কালবৈশাখী প্রান্তর', en: 'Pre-Dawn Storm Courtyard' },
    subtitle: { bn: 'ভোরের আগে শেষ রাত', en: 'Final Hour Before Dawn' },
  },
  {
    id: 'loc_ch6_banyan',
    chapter: 'chapter6',
    minX: 78,
    maxX: 108,
    title: { bn: 'প্রাচীন বটতলা', en: 'The Ancient Banyan Tree' },
    subtitle: { bn: 'শেষ ডাক ও চূড়ান্ত সিদ্ধান্ত', en: 'The Final Confrontation' },
  },
  {id:"loc_ch2_banyan",chapter:"chapter2",minX:24,maxX:45,title:{bn:"বটগাছ ও পরিত্যক্ত চায়ের দোকান",en:"Banyan Roots & Abandoned Tea Stall"},subtitle:{bn:"পুরোনো বেঞ্চে কেউ আর বসে না",en:"The old bench stands empty"}},
  {id:"loc_ch2_sanctuary",chapter:"chapter2",minX:99,maxX:112,title:{bn:"বনের প্রহরীর আশ্রয়",en:"Forest Watch-Shed"},subtitle:{bn:"ঘন অন্ধকারে উষ্ণ হারিকেন",en:"Warm lanterns in the darkness"}},
  {id:"loc_ch3_shrine",chapter:"chapter3",minX:30,maxX:41,title:{bn:"পুকুরপাড়ের পাথরের বেদি",en:"Stone Plinth by the Pond"},subtitle:{bn:"নিস্তব্ধ পানিতে অস্বাভাবিক আলো",en:"An uncanny light in still water"}},
  {id:"loc_ch3_walkway",chapter:"chapter3",minX:47,maxX:67,title:{bn:"ভাঙা বাঁশের সাঁকো",en:"Damaged Bamboo Walkway"},subtitle:{bn:"ভেজা বাঁশের নিচে কালো পানি",en:"Dark water beneath the wet bamboo"}},
  {id:"loc_ch5_corridor",chapter:"chapter5",minX:20,maxX:52,title:{bn:"প্রতিধ্বনির দালান",en:"Echoing Mansion Corridor"},subtitle:{bn:"চেনা তৈলচিত্র, অচেনা নীরবতা",en:"A familiar portrait, an unfamiliar silence"}},
  {id:"loc_ch6_bridge",chapter:"chapter6",minX:46,maxX:58,title:{bn:"ঝড়ের মধ্যে ভাঙা সাঁকো",en:"The Storm Bridge"},subtitle:{bn:"বাতাস ও কালো জলের গর্জন",en:"Howling wind and black water"}},
];
