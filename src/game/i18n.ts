import {
  AchievementDef,
  ChapterId,
  EvidenceNode,
  InventoryItem,
  Language,
  LocalizedText,
} from './types';

export function t(text: LocalizedText, lang: Language): string {
  return lang === 'bn' ? text.bn : text.en;
}

export const ALL_CHAPTERS: ChapterId[] = [
  'prologue',
  'chapter1',
  'chapter2',
  'chapter3',
  'chapter4',
  'chapter5',
  'chapter6',
];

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
      bn: 'মেঘলা বিকেল ৫টা। তিন বছর পর দাদির চিঠির টানে গ্রামে ফেরা।',
      en: 'Cloudy 5 PM. Returning to the village after three years upon Dadi’s letter.',
    },
    weather: { bn: 'হালকা বৃষ্টি ও নদীর কুয়াশা', en: 'Light rain & river mist' },
  },
  chapter1: {
    number: '01',
    title: { bn: 'অধ্যায় ১ — প্রথম ডাক', en: 'Chapter 1 — The First Call' },
    subtitle: {
      bn: 'মধ্যরাত। দরজার বাইরে থেকে চেনা কণ্ঠের ডাক ভেসে আসছে।',
      en: 'Midnight. A familiar voice calls from outside the locked door.',
    },
    weather: { bn: 'অন্ধকার ও টিনের চালে বৃষ্টি', en: 'Midnight rain on tin roof' },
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
  chapter3: {
    number: '03',
    title: { bn: 'অধ্যায় ৩ — নিঃশব্দ পুকুর', en: 'Chapter 3 — The Silent Pond' },
    subtitle: {
      bn: 'শৈশবের পরিত্যক্ত পুকুরপাড়—যেখানে পানির প্রতিবিম্ব বাস্তবের সাথে মেলে না।',
      en: 'The abandoned childhood pond—where water reflections defy reality.',
    },
    weather: { bn: 'স্তব্ধ কুয়াশা ও নিস্তরঙ্গ জল', en: 'Dead stillness & creeping pond fog' },
  },
  chapter4: {
    number: '04',
    title: { bn: 'অধ্যায় ৪ — হারিয়ে যাওয়া গ্রাম', en: 'Chapter 4 — The Forgotten Village' },
    subtitle: {
      bn: 'বহু বছর ধরে পরিত্যক্ত গ্রাম ও প্রাথমিক বিদ্যালয়ে নিখোঁজ মানুষদের নথি।',
      en: 'Abandoned village lanes, a derelict school, and records of the vanished.',
    },
    weather: { bn: 'প্রবল শ্রাবণের বর্ষণ', en: 'Heavy monsoon downpour' },
  },
  chapter5: {
    number: '05',
    title: { bn: 'অধ্যায় ৫ — জমিদারবাড়ির অভিশাপ', en: 'Chapter 5 — The Cursed Zamindar Mansion' },
    subtitle: {
      bn: 'ফাটলধরা স্তম্ভ, অন্তহীন বারান্দা আর মায়ার হারিয়ে যাওয়ার অন্ধকার উৎস।',
      en: 'Cracked pillars, looping corridors, and the hidden tragedy Maya uncovered.',
    },
    weather: { bn: 'ছাদ চুইয়ে বৃষ্টি ও বিজলি', en: 'Rain through broken roofs & lightning' },
  },
  chapter6: {
    number: '06',
    title: { bn: 'অধ্যায় ৬ — শেষ ডাক', en: 'Chapter 6 — The Final Call' },
    subtitle: {
      bn: 'ভোরের ঠিক আগে প্রচণ্ড ঝড়। প্রাচীন বটতলায় শেষ মুখোমুখি ও চূড়ান্ত সিদ্ধান্ত।',
      en: 'Before dawn amid a violent storm. The final confrontation beneath the ancient banyan.',
    },
    weather: { bn: 'প্রলয়ংকরী কালবৈশাখী ঝড়', en: 'Extreme pre-dawn thunderstorm' },
  },
};

export const ITEM_CATALOG: Record<string, InventoryItem> = {
  grandmother_letter: {
    id: 'grandmother_letter',
    name: { bn: 'দাদির চিঠি', en: "Grandmother's Letter" },
    description: {
      bn: 'হলুদ হয়ে যাওয়া পুরোনো কাগজ। দাদি জরুরি ভিত্তিতে গ্রামে ফিরে আসতে লিখেছেন।',
      en: 'Yellowed folded paper. Dadi urged Arif to return to the ancestral village at once.',
    },
    category: 'personal',
    chapterFound: 'prologue',
    readableText: {
      bn: '“দাদুভাই, অনেক দিন হলো তুই বাড়ি আসিস না। এবার একবার চলে আয়। তোকে কিছু কথা বলা দরকার। মায়ার ব্যাপারে।” — তোর দাদি',
      en: '"Grandson, it has been so long since you came home. Come back once now. I need to tell you something important. About Maya." — Dadi',
    },
  },
  lantern: {
    id: 'lantern',
    name: { bn: 'হারিকেন লণ্ঠন', en: 'Hurricane Lantern' },
    description: {
      bn: 'পুরোনো পিতল ও কাঁচের হারিকেন। অন্ধকারে পথ দেখায় এবং ভয় কমায়। [F] চেপে জ্বালান বা নেভান।',
      en: 'Weathered brass-and-glass hurricane lantern. Lights the dark and steadies fear. Press [F] to toggle.',
    },
    category: 'survival',
    chapterFound: 'chapter1',
  },
  matches: {
    id: 'matches',
    name: { bn: 'দেশলাইয়ের বাক্স', en: 'Matchbox' },
    description: {
      bn: 'ভেজা বাতাস থেকে বাঁচিয়ে রাখা শুকনো দেশলাই। হারিকেন জ্বালাতে কাজে লাগে।',
      en: 'Dry wooden matches kept safe from the damp monsoon air. Used to light or relight the lantern.',
    },
    category: 'survival',
    chapterFound: 'chapter1',
  },
  kerosene: {
    id: 'kerosene',
    name: { bn: 'কেরোসিন তেলের বোতল', en: 'Kerosene Bottle' },
    description: {
      bn: 'নীলচে কেরোসিন তেল। হারিকেনের জ্বালানি ভরতে ব্যবহার করা যায়।',
      en: 'Pale blue kerosene oil. Use to refill the hurricane lantern fuel.',
    },
    category: 'survival',
    usable: true,
    chapterFound: 'chapter1',
  },
  old_diary: {
    id: 'old_diary',
    name: { bn: 'দাদির পুরোনো ডায়েরি', en: "Dadi's Old Diary" },
    description: {
      bn: 'দাদির হাতে লেখা বিবর্ণ ডায়েরি। নিশি ও মায়ার নিখোঁজ হওয়ার রাতের কথা লেখা আছে।',
      en: "Dadi's faded handwritten diary detailing the night Maya disappeared and the rules of Nishi.",
    },
    category: 'diary',
    chapterFound: 'chapter1',
    readableText: {
      bn: '“১২ই শ্রাবণ — নিশি কখনো মানুষের মতো ভেজা কাদায় পায়ের ছাপ ফেলে না, সে শুধু চেনা গলায় ডাকে। মায়া যে রাতে হারিয়ে গেল, তার ভেজা পায়ের ছাপ ছিল বাঁশবনের দিকে। পেছনের দরজার চাবি মাটির কলসের গোপন চিহ্নে—চাঁদ, বাঁশপাতা, বৃষ্টি।”',
      en: '"12th Shravan — Nishi leaves no wet footprints in mud; it only imitates familiar voices to lure you off the path. The night Maya vanished, wet footprints led toward the bamboo forest. Backyard key seal: Moon, Bamboo, Rain."',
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
    chapterFound: 'chapter1',
  },
  maya_photo: {
    id: 'maya_photo',
    name: { bn: 'মায়ার শৈশবের ছবি', en: "Maya's Childhood Photograph" },
    description: {
      bn: 'ভাঙা লণ্ঠনের পাশে পাওয়া সাদাকালো ছবি। পেছনে মায়ার হাতে লেখা সতর্কতা আছে।',
      en: 'Faded childhood photograph found by a shattered lantern in the bamboo forest.',
    },
    category: 'photograph',
    chapterFound: 'chapter2',
    readableText: {
      bn: 'আরিফ আর মায়া পুকুরঘাটে দাঁড়িয়ে হাসছে। পেছনে লেখা: “ডাক শুনলে তাকিও না, শুধু কাদার ছাপ দেখো। — মায়া”',
      en: 'Young Arif and Maya smiling by the village pond. On the back: "When the call comes, do not answer—follow only the footprints in the mud. — Maya"',
    },
  },
  forest_gate_key: {
    id: 'forest_gate_key',
    name: { bn: 'জংধরা ফটকের চাবি', en: 'Rusted Forest Gate Key' },
    description: {
      bn: 'বটতলার পুরোনো চায়ের দোকানের পাশে পাওয়া ভারী লোহার চাবি। বাঁশবনের ফটক খোলে।',
      en: 'Heavy iron key found by the abandoned tea stall near the banyan tree.',
    },
    category: 'key',
    chapterFound: 'chapter2',
  },
  pond_photo: {
    id: 'pond_photo',
    name: { bn: 'পুকুরঘাটের ছবি (১৯৯৮)', en: 'Pond Ghat Photograph (1998)' },
    description: {
      bn: 'অর্ধেক জলে ভেজা ছবি। ভাঙা বাঁশের ঘাটের ওপর মায়া দাঁড়িয়ে, কিন্তু পানিতে আরেকটি লম্বা ছায়া।',
      en: 'Water-stained photograph of Maya on the bamboo dock—with an extra tall reflection in the still pond.',
    },
    category: 'photograph',
    chapterFound: 'chapter3',
    readableText: {
      bn: '“পুকুরের পানি মিথ্যা বলে। যা তীরে নেই কিন্তু জলে ভাসে, সেটাই নিশির চিহ্ন।”',
      en: '"The pond water lies. What exists only in the reflection and not upon the bank is the mark of Nishi."',
    },
  },
  maya_bracelet: {
    id: 'maya_bracelet',
    name: { bn: 'মায়ার কাঁচের চুড়ি', en: "Maya's Glass Bracelet" },
    description: {
      bn: 'সবুজ ও সোনালি রঙের ভাঙা কাঁচের চুড়ি। পরিত্যক্ত নৌকার ভেতর পাওয়া গেছে।',
      en: 'A chipped green-and-gold glass bangle found inside the rotting fishing boat.',
    },
    category: 'personal',
    chapterFound: 'chapter3',
    readableText: {
      bn: 'ঈদের মেলায় আরিফ মায়াকে এই চুড়ি কিনে দিয়েছিল। চুড়ির সাথে বাঁধা কাগজে লেখা: “ওরা সবাই পুরোনো গ্রামে হারিয়ে গেছে...”',
      en: 'Arif bought this bangle for Maya at the village fair. Tied to it is a damp slip: "They all vanished into the old village..."',
    },
  },
  missing_records: {
    id: 'missing_records',
    name: { bn: 'নিখোঁজ গ্রামবাসীদের খাতা', en: 'Missing Villagers Ledger' },
    description: {
      bn: 'ইউনিয়ন পরিষদের জীর্ণ খাতা। ১৯৮৪ থেকে ২০১৯ পর্যন্ত রাতের ডাকে নিখোঁজ ১৭ জনের নাম।',
      en: 'A tattered village ledger listing 17 villagers who vanished at night between 1984 and 2019.',
    },
    category: 'evidence',
    chapterFound: 'chapter4',
    readableText: {
      bn: '“নং ১৪: করিম মণ্ডল — প্রয়াত বাবার কণ্ঠ শুনে বেরিয়েছিলেন। নং ১৭: মায়া রহমান — নিখোঁজ। জমিদারবাড়ির পুরোনো নথি খুঁজতে গিয়ে আর ফেরেনি।”',
      en: '"#14: Karim Mondol — stepped out hearing his late father’s voice. #17: Maya Rahman — Missing. Went searching the Zamindar Mansion records and never returned."',
    },
  },
  school_diary: {
    id: 'school_diary',
    name: { bn: 'মায়ার স্কুলের ডায়েরি পাতা', en: "Maya's School Diary Page" },
    description: {
      bn: 'শিমুলতলী প্রাথমিক বিদ্যালয়ের ক্লাসরুমে পাওয়া ছেঁড়া পাতা।',
      en: 'Torn diary sheet discovered inside an abandoned classroom at Shimultoli Primary School.',
    },
    category: 'diary',
    chapterFound: 'chapter4',
    readableText: {
      bn: '“আরিফ, কেউ আমার কথা বিশ্বাস করেনি। জমিদারবাড়ির ছবিগুলো উল্টো করে সাজালেই সত্য বেরোবে—প্রথমে বন্যার রাত, তারপর বটতলা, তারপর ভাঙা ঘাট, শেষে জমিদারবাড়ি।”',
      en: '"Arif, no one believed me. The village photographs reveal the timeline: Flood Night → Banyan Tree → Silent Dock → Zamindar Mansion."',
    },
  },
  school_key: {
    id: 'school_key',
    name: { bn: 'বিদ্যালয়ের গুদামের চাবি', en: 'School Storeroom Key' },
    description: {
      bn: 'প্রধান শিক্ষকের টেবিলের ড্রয়ারে লুকানো পিতলের চাবি।',
      en: 'Brass key found hidden in the abandoned school office.',
    },
    category: 'key',
    chapterFound: 'chapter4',
  },
  mansion_map: {
    id: 'mansion_map',
    name: { bn: 'জমিদারবাড়ির নকশা', en: 'Map to the Zamindar Mansion' },
    description: {
      bn: 'লাল কালিতে আঁকা পুরোনো গ্রামের মানচিত্র। জমিদারবাড়ির গোপন পথ চিহ্নিত।',
      en: 'Hand-drawn red-ink map marking the hidden road to the ruined Zamindar Mansion.',
    },
    category: 'evidence',
    chapterFound: 'chapter4',
    readableText: {
      bn: 'মায়ার হাতে লেখা নোট: “আমি জমিদারবাড়ির ভূগর্ভস্থ কক্ষে যাচ্ছি। যদি ফিরতে না পারি, বটতলার নিচে যে সত্য চাপা আছে তা খুঁজে বের করিস।”',
      en: 'Margin note in Maya’s handwriting: "I am going into the mansion’s underground chamber. If I do not return, uncover what they buried beneath the banyan tree."',
    },
  },
  maya_final_diary: {
    id: 'maya_final_diary',
    name: { bn: 'মায়ার শেষ ডায়েরি', en: "Maya's Final Diary" },
    description: {
      bn: 'জমিদারবাড়ির ভূগর্ভস্থ কক্ষে পাওয়া মায়ার শেষ লেখা।',
      en: "Maya's final journal recovered from the flooded cellar of the Zamindar Mansion.",
    },
    category: 'diary',
    chapterFound: 'chapter5',
    readableText: {
      bn: '“আজ আরিফের গলা শুনলাম। প্রথমে মনে হলো সে সত্যিই এসেছে। কিন্তু এখন বুঝতে পারছি, এটা আরিফ নয়। যদি কোনোদিন আরিফ এই ডায়েরিটা খুঁজে পায়, সে যেন আমাকে খুঁজতে গিয়ে নিজের জীবন হারিয়ে না ফেলে। আরিফ, আমি চাই তুই বেঁচে থাকিস।” — মায়া',
      en: '"Today I heard Arif’s voice. At first I thought he had truly come. Now I understand it is not Arif. If Arif ever finds this diary, let him not lose his own life searching for me. Arif, I want you to live." — Maya',
    },
  },
  zamindar_chronicle: {
    id: 'zamindar_chronicle',
    name: { bn: 'জমিদারবাড়ির গোপন দলিল (৮০ বছর আগের বন্যা)', en: 'Secret Zamindar Chronicle (Flood Tragedy)' },
    description: {
      bn: 'ভূগর্ভস্থ গুদামে তালাবদ্ধ পুরোনো দলিল—আশি বছর আগের বন্যার চাপা দেওয়া সত্যের প্রমাণ।',
      en: 'A concealed ledger proving the flood tragedy the Zamindar erased eighty years ago.',
    },
    category: 'evidence',
    chapterFound: 'chapter5',
    readableText: {
      bn: '“আশি বছর আগের মহাবন্যা: সম্পদ রক্ষার অজুহাতে আশ্রয়প্রার্থী গ্রামবাসীদের নিচের গুদামে তালাবদ্ধ করা হয়। রাতে বন্যার পানি ঢুকে পড়লে তারা প্রিয়জনদের নাম ধরে ডেকেছিল—কেউ বাঁচাতে আসেনি। পরদিন সকালে সব নাম ও নথি পুড়িয়ে নীরবতা চাপিয়ে দেওয়া হয়।”',
      en: '"The Great Flood, 80 Years Ago: To protect his supplies, the Zamindar locked shelter-seeking villagers into the low storage chamber. Floodwater entered overnight while they cried out for loved ones. Next morning all records were destroyed and silence enforced."',
    },
  },
};

export const EVIDENCE_NODES: EvidenceNode[] = [
  {
    id: 'ev_diary',
    title: { bn: 'নিশির নিয়ম', en: 'Rules of Nishi' },
    summary: {
      bn: 'নিশি কাদায় পায়ের ছাপ ফেলে না, শুধু পরিচিত কণ্ঠ নকল করে।',
      en: 'Nishi leaves no wet footprints; it imitates loved voices.',
    },
    linksTo: ['ev_photo', 'ev_pond'],
    requiredFlag: 'readDiary',
  },
  {
    id: 'ev_photo',
    title: { bn: 'মায়ার সতর্কতা', en: "Maya's Warning" },
    summary: {
      bn: 'বাঁশবনের ছবিতে মায়া লিখে গেছে—ডাকে নয়, পায়ের ছাপে বিশ্বাস রাখো।',
      en: 'Maya left her photo in the forest urging Arif to trust physical tracks.',
    },
    linksTo: ['ev_pond', 'ev_records'],
    requiredFlag: 'foundMayaPhoto',
  },
  {
    id: 'ev_pond',
    title: { bn: 'পুকুরের প্রতিবিম্ব ও চুড়ি', en: 'Pond Reflection & Bracelet' },
    summary: {
      bn: 'মায়ার চুড়ি ও জলের ছায়া ইঙ্গিত দেয়—সে পরিত্যক্ত গ্রামের দিকে গেছে।',
      en: 'Maya’s glass bangle and the impossible reflection point toward the Forgotten Village.',
    },
    linksTo: ['ev_records'],
    requiredFlag: 'foundMayaBracelet',
  },
  {
    id: 'ev_records',
    title: { bn: '১৭ জন নিখোঁজের তালিকা', en: 'Ledger of 17 Vanished' },
    summary: {
      bn: 'বহু দশক ধরে গ্রামবাসীরা হারিয়েছে—মায়া জমিদারবাড়ির নথি খুঁজছিল।',
      en: 'Villagers vanished for decades; Maya traced the curse to the Zamindar Mansion.',
    },
    linksTo: ['ev_mansion'],
    requiredFlag: 'foundMissingRecords',
  },
  {
    id: 'ev_mansion',
    title: { bn: 'আশি বছর আগের বন্যা ও মায়ার শেষ সত্য', en: "The 80-Year Flood & Maya's Final Truth" },
    summary: {
      bn: 'বন্যার রাতে তালাবদ্ধ গ্রামবাসীদের চাপা শোক থেকেই নিশির জন্ম। তিন বছর আগে আরিফের গলা নকল করে নিশি মায়াকে গুদামে বন্দী করেছিল—মায়ার শেষ ইচ্ছা আরিফ যেন বেঁচে থাকে।',
      en: 'Nishi was born from villagers locked in the flooded storage chamber 80 years ago. Imitating Arif’s voice three years ago, Nishi trapped Maya—whose final wish was for Arif to live.',
    },
    linksTo: [],
    requiredFlag: 'foundMayaFinalDiary',
  },
];

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_call',
    title: { bn: 'প্রথম ডাক', en: 'The First Call' },
    description: {
      bn: 'অধ্যায় ১-এ মধ্যরাতের প্রথম ডাক পেরিয়ে বাড়ি থেকে বের হয়েছ।',
      en: 'Survive Chapter 1 and step into the night.',
    },
  },
  {
    id: 'into_darkness',
    title: { bn: 'অন্ধকারের ভেতর', en: 'Into the Darkness' },
    description: {
      bn: 'বাঁশবনের ধাওয়া থেকে বেঁচে নিঃশব্দ পুকুরে পৌঁছেছ।',
      en: 'Escape the Bamboo Forest chase and reach the Silent Pond.',
    },
  },
  {
    id: 'silent_survivor',
    title: { bn: 'নীরব বেঁচে ফেরা', en: 'Silent Survivor' },
    description: {
      bn: 'লুকিয়ে ও হারিকেন নিভিয়ে নিশির চোখ এড়িয়ে বেঁচে গেছ।',
      en: 'Evade Nishi while hiding in cover with your lantern extinguished.',
    },
  },
  {
    id: 'never_answer',
    title: { bn: 'কখনো উত্তর দিয়ো না', en: 'Never Answer' },
    description: {
      bn: 'একবারও নিশির ফাঁদের ডাকে সাড়া না দিয়ে অভিযান শেষ করেছ।',
      en: 'Complete the campaign without answering a single Nishi trap voice.',
    },
  },
  {
    id: 'keeper_of_flame',
    title: { bn: 'শিখার রক্ষক', en: 'Keeper of the Flame' },
    description: {
      bn: 'অন্ধকারে অন্তত দুবার কেরোসিন ভরে হারিকেন জ্বালিয়ে রেখেছ।',
      en: 'Refill your hurricane lantern with kerosene at least twice.',
    },
  },
  {
    id: 'forgotten_memories',
    title: { bn: 'ভুলে যাওয়া স্মৃতি', en: 'Forgotten Memories' },
    description: {
      bn: 'মায়ার শৈশবের ছবি, কাঁচের চুড়ি এবং শেষ ডায়েরি সংগ্রহ করেছ।',
      en: 'Recover Maya’s photograph, glass bracelet, and final diary.',
    },
  },
  {
    id: 'new_dawn',
    title: { bn: 'নতুন ভোর', en: 'A New Dawn' },
    description: {
      bn: 'ভালো পরিণতি — “নতুন ভোর” অর্জন করেছ।',
      en: 'Unlock the Good Ending — A New Dawn.',
    },
  },
  {
    id: 'complete_truth',
    title: { bn: 'সম্পূর্ণ সত্য', en: 'The Complete Truth' },
    description: {
      bn: 'গোপন পরিণতি — “ভুলে যাওয়া সত্য” উন্মোচন করেছ।',
      en: 'Unlock the Secret Ending — The Forgotten Truth.',
    },
  },
];

export const UI_STRINGS = {
  objectiveHeader: { bn: 'বর্তমান উদ্দেশ্য', en: 'Current Objective' },
  fearLabel: { bn: 'আতঙ্ক', en: 'Fear' },
  staminaLabel: { bn: 'দম', en: 'Stamina' },
  fuelLabel: { bn: 'হারিকেন', en: 'Lantern' },
  hidingTag: { bn: 'লুকিয়ে আছেন', en: 'Hidden' },
  safeZoneTag: { bn: 'নিরাপদ আশ্রয়', en: 'Safe Zone' },
  awarenessTag: { bn: 'সতর্কতা: নিশি শুনছে', en: 'Nishi Sensing You' },
  lanternOff: { bn: 'নেভানো', en: 'Off' },
  lanternOn: { bn: 'জ্বলছে', en: 'Lit' },
  lanternGlitch: { bn: 'কাঁপছে', en: 'Flickering' },
  pause: { bn: 'বিরতি', en: 'Pause' },
  resume: { bn: 'খেলা চালিয়ে যান', en: 'Resume' },
  newGame: { bn: 'নতুন খেলা', en: 'New Game' },
  continueGame: { bn: 'আগের খেলা চালিয়ে যান', en: 'Continue' },
  chapters: { bn: 'অধ্যায় নির্বাচন', en: 'Chapter Selection' },
  extras: { bn: 'সংগ্রহ ও অর্জন', en: 'Extras' },
  journal: { bn: 'ডায়েরি ও প্রমাণ বোর্ড', en: 'Journal & Board' },
  settings: { bn: 'সেটিংস', en: 'Settings' },
  howToPlay: { bn: 'খেলার নিয়ম', en: 'How to Play' },
  credits: { bn: 'কৃতজ্ঞতা', en: 'Credits' },
  inventory: { bn: 'জিনিসপত্র, ডায়েরি ও প্রমাণ', en: 'Inventory & Journal' },
  restartCheckpoint: { bn: 'চেকপয়েন্ট থেকে শুরু', en: 'Restart Checkpoint' },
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
