import { ChapterId, InventoryItem, Language, LocalizedText } from './types';

export function t(text: LocalizedText, lang: Language): string {
  return lang === 'bn' ? text.bn : text.en;
}

export const CHAPTER_META: Record<
  ChapterId,
  {
    number: string;
    title: LocalizedText;
    subtitle: LocalizedText;
    weather: LocalizedText;
  }
> = {
  prologue: {
    number: '00',
    title: { bn: 'প্রস্তাবনা — ফিরে আসা', en: 'Prologue — Returning Home' },
    subtitle: {
      bn: 'মেঘলা বিকেল। বহু বছর পর দাদির চিঠির টানে গ্রামে ফেরা।',
      en: 'Cloudy late afternoon. Returning to the ancestral village after years away.',
    },
    weather: { bn: 'হালকা বৃষ্টি ও কুয়াশা', en: 'Light rain & river mist' },
  },
  chapter1: {
    number: '01',
    title: { bn: 'অধ্যায় ১ — প্রথম ডাক', en: 'Chapter 1 — The First Call' },
    subtitle: {
      bn: 'মধ্যরাত। দরজার বাইরে থেকে চেনা কণ্ঠের ডাক ভেসে আসছে।',
      en: 'Midnight. A familiar voice calls from outside the locked door.',
    },
    weather: { bn: 'অন্ধকার ও ঝিরঝিরে বৃষ্টি', en: 'Midnight drizzle & gloom' },
  },
  chapter2: {
    number: '02',
    title: { bn: 'অধ্যায় ২ — বাঁশবনের ছায়া', en: 'Chapter 2 — Shadow of the Bamboo Forest' },
    subtitle: {
      bn: 'গভীর রাত। ভেজা পায়ের ছাপ অনুসরণ করে ঘন বাঁশবনের ভেতর প্রবেশ।',
      en: 'Deep night. Following wet footprints into the wind-swept bamboo forest.',
    },
    weather: { bn: 'ঘন কুয়াশা, ঝড়ো বাতাস ও বজ্রপাত', en: 'Heavy fog, gale wind & lightning' },
  },
};

export const UPCOMING_CHAPTERS: Array<{
  number: string;
  title: LocalizedText;
  subtitle: LocalizedText;
}> = [
  {
    number: '03',
    title: { bn: 'অধ্যায় ৩ — নিঃশব্দ পুকুর', en: 'Chapter 3 — The Silent Pond' },
    subtitle: {
      bn: 'পানির প্রতিবিম্ব যেখানে বাস্তবের সাথে মেলে না। (আসছে পরবর্তী পর্বে)',
      en: 'Where water reflections defy reality. (In development)',
    },
  },
  {
    number: '04',
    title: { bn: 'অধ্যায় ৪ — হারিয়ে যাওয়া গ্রাম', en: 'Chapter 4 — The Vanished Village' },
    subtitle: {
      bn: 'পরিত্যক্ত ঘরবাড়ি আর নিখোঁজ মানুষদের গোপন নথি। (আসছে পরবর্তী পর্বে)',
      en: 'Abandoned homes and forgotten missing-person records. (In development)',
    },
  },
  {
    number: '05',
    title: { bn: 'অধ্যায় ৫ — জমিদারবাড়ির অভিশাপ', en: 'Chapter 5 — Curse of the Zamindar House' },
    subtitle: {
      bn: 'ভগ্ন স্তম্ভ, আয়নার ধাঁধা আর মায়ার হারিয়ে যাওয়ার উৎস। (আসছে পরবর্তী পর্বে)',
      en: 'Ruined pillars, mirror riddles, and the origin of Maya’s vanishing. (In development)',
    },
  },
  {
    number: '06',
    title: { bn: 'অধ্যায় ৬ — শেষ ডাক', en: 'Chapter 6 — The Final Call' },
    subtitle: {
      bn: 'ভোরের আগে শেষ মুখোমুখি ও চূড়ান্ত সিদ্ধান্ত। (আসছে পরবর্তী পর্বে)',
      en: 'Before dawn: the final encounter and emotional choice. (In development)',
    },
  },
];

export const ITEM_CATALOG: Record<string, InventoryItem> = {
  grandmother_letter: {
    id: 'grandmother_letter',
    name: { bn: 'দাদির চিঠি', en: "Grandmother's Letter" },
    description: {
      bn: 'হলুদ হয়ে যাওয়া পুরোনো কাগজ। দাদি জরুরি ভিত্তিতে গ্রামে ফিরে আসতে লিখেছেন।',
      en: 'Yellowed folded paper. Dadi urged Arif to return to the ancestral village at once.',
    },
    category: 'clue',
    readableText: {
      bn: '“আরিফ ভাই, সময় হলে একবার বাড়ি ঘুরে যাস। কয়েক রাত ধরে পুকুরপাড়ে আবার মায়ার গলার মতো ডাক শোনা যাচ্ছে। দরজা খোলার আগে দুইবার ভাবিস...” — তোর দাদি',
      en: '"Arif, please come home when you can. For several nights now, a voice like Maya’s has been calling near the pond. Think twice before opening any door..." — Dadi',
    },
  },
  lantern: {
    id: 'lantern',
    name: { bn: 'হারিকেন লণ্ঠন', en: 'Hurricane Lantern' },
    description: {
      bn: 'পুরোনো পিতল ও কাঁচের হারিকেন। অন্ধকারে পথ দেখায় এবং নিশির ভয় কমায়। [F] চেপে জ্বালান বা নেভান।',
      en: 'Weathered brass-and-glass hurricane lantern. Lights the dark and steadies fear. Press [F] to toggle.',
    },
    category: 'tool',
  },
  matches: {
    id: 'matches',
    name: { bn: 'দেশলাইয়ের বাক্স', en: 'Matchbox' },
    description: {
      bn: 'ভেজা বাতাস থেকে বাঁচিয়ে রাখা শুকনো দেশলাই। হারিকেন জ্বালাতে কাজে লাগবে।',
      en: 'Dry wooden matches kept safe from the damp monsoon air. Needed to light the lantern.',
    },
    category: 'tool',
  },
  kerosene: {
    id: 'kerosene',
    name: { bn: 'কেরোসিন তেলের বোতল', en: 'Kerosene Bottle' },
    description: {
      bn: 'নীলচে কেরোসিন তেল। হারিকেনের জ্বালানি ভরতে ব্যবহার করা যায়।',
      en: 'Pale blue kerosene oil. Use to refill the hurricane lantern fuel.',
    },
    category: 'consumable',
    usable: true,
  },
  old_diary: {
    id: 'old_diary',
    name: { bn: 'পুরোনো ডায়েরি', en: 'Old Diary' },
    description: {
      bn: 'দাদির হাতে লেখা বিবর্ণ ডায়েরি। নিশি ও মায়ার নিখোঁজ হওয়ার রাতের কথা লেখা আছে।',
      en: "Dadi's faded handwritten diary detailing the night Maya disappeared and the rules of Nishi.",
    },
    category: 'clue',
    readableText: {
      bn: '“১২ই শ্রাবণ — নিশি কখনো মানুষের মতো ভেজা কাদায় পায়ের ছাপ ফেলে না, সে শুধু চেনা গলায় ডাকে। মায়া যে রাতে হারিয়ে গেল, তার ভেজা পায়ের ছাপ ছিল বাঁশবনের দিকে। পেছনের দরজার চাবি আমি উঠোনের মাটির কলসের ভেতর লুকিয়ে রেখেছি—তিন ফোঁটা চুন, চাঁদ আর বাঁশপাতা চিহ্নে।”',
      en: '"12th Shravan — Nishi leaves no wet footprints in the mud; it only imitates familiar voices to lure you off the path. The night Maya vanished, wet footprints led toward the bamboo forest. I hid the backyard key inside the clay pot cabinet—aligned to Moon, Bamboo, and Rain."',
    },
  },
  backyard_key: {
    id: 'backyard_key',
    name: { bn: 'পেছনের দরজার চাবি', en: 'Backyard Door Key' },
    description: {
      bn: 'জং ধরা লোহার চাবি। দাদির ঘরের পেছনের কাঠের দরজা খোলে।',
      en: 'Rusted iron key. Unlocks the rear wooden door leading behind the house.',
    },
    category: 'key',
  },
  maya_photo: {
    id: 'maya_photo',
    name: { bn: 'মায়ার ছেঁড়া ছবি', en: "Maya's Torn Photograph" },
    description: {
      bn: 'ভাঙা লণ্ঠনের পাশে পাওয়া শৈশবের সাদাকালো ছবি। পেছনে লেখা: “পুকুরঘাটে দেখা হবে।”',
      en: 'A faded childhood photograph found by a shattered lantern. On the back: "Meet me at the pond ghat."',
    },
    category: 'clue',
    readableText: {
      bn: 'শৈশবে আরিফ আর মায়া গ্রামের পুকুরপাড়ে দাঁড়িয়ে হাসছে। ছবির পেছনে হালকা পেন্সিলে লেখা: “ডাক শুনলে তাকিও না, শুধু কাদার ছাপ দেখো। — মায়া”',
      en: 'Young Arif and Maya smiling by the village pond. Written faintly on the back: "When the call comes, do not answer—follow only the footprints in the mud. — Maya"',
    },
  },
  forest_gate_key: {
    id: 'forest_gate_key',
    name: { bn: 'জংধরা ফটকের চাবি', en: 'Rusted Forest Gate Key' },
    description: {
      bn: 'বটতলার পুরোনো চায়ের দোকানের পাশে পাওয়া ভারী লোহার চাবি। বাঁশবনের ফটক খোলে।',
      en: 'Heavy iron key found by the abandoned tea stall near the banyan tree. Unlocks the bamboo forest gate.',
    },
    category: 'key',
  },
};

export const UI_STRINGS = {
  objectiveHeader: { bn: 'বর্তমান উদ্দেশ্য', en: 'Current Objective' },
  fearLabel: { bn: 'আতঙ্ক', en: 'Fear' },
  fuelLabel: { bn: 'জ্বালানি', en: 'Lantern' },
  hidingTag: { bn: 'লুকিয়ে আছেন', en: 'Hidden' },
  lanternOff: { bn: 'নেভানো', en: 'Off' },
  lanternOn: { bn: 'জ্বলছে', en: 'Lit' },
  pause: { bn: 'বিরতি', en: 'Pause' },
  resume: { bn: 'খেলা চালিয়ে যান', en: 'Resume' },
  newGame: { bn: 'নতুন খেলা', en: 'New Game' },
  continueGame: { bn: 'আগের খেলা চালিয়ে যান', en: 'Continue' },
  chapters: { bn: 'অধ্যায়সমূহ', en: 'Chapters' },
  settings: { bn: 'সেটিংস', en: 'Settings' },
  howToPlay: { bn: 'খেলার নিয়ম', en: 'How to Play' },
  credits: { bn: 'কৃতজ্ঞতা', en: 'Credits' },
  inventory: { bn: 'জিনিসপত্র ও সূত্র', en: 'Inventory & Clues' },
  restartCheckpoint: { bn: 'চেকপয়েন্ট থেকে শুরু', en: 'Retry Checkpoint' },
  restartChapter: { bn: 'অধ্যায় পুনরায় শুরু', en: 'Restart Chapter' },
  mainMenu: { bn: 'প্রধান মেনু', en: 'Main Menu' },
  skipCutscene: { bn: 'এড়িয়ে যান [Space]', en: 'Skip [Space]' },
  deathTitle: { bn: 'তুমি ভুল ডাকের উত্তর দিয়েছ...', en: 'You answered the wrong call...' },
  deathSub: {
    bn: 'অন্ধকারে সেই কণ্ঠটি কখনোই মানুষের ছিল না।',
    en: 'The voice in the dark was never human.',
  },
  back: { bn: 'ফিরে যান', en: 'Back' },
  close: { bn: 'বন্ধ করুন', en: 'Close' },
  useItem: { bn: 'ব্যবহার করুন', en: 'Use' },
  nextChapter: { bn: 'পরবর্তী অধ্যায়', en: 'Continue to Next Chapter' },
  voiceWarning: { bn: 'রাতের ডাক শোনা যাচ্ছে', en: 'A Midnight Call' },
  rotatePhone: {
    bn: 'সেরা অভিজ্ঞতার জন্য মোবাইলটি আড়াআড়ি (Landscape) করে ধরুন',
    en: 'Rotate your device to landscape for the best cinematic view',
  },
};
