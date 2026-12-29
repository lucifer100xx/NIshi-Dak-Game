import type {ChapterId,LocalizedText} from './types';
export interface AmbientInspection {
 id:string;chapter:ChapterId;x:number;z:number;radius:number;label:LocalizedText;note:LocalizedText;
}
/** Optional observations tied to real existing props. They are not inventory evidence,
 * do not alter story flags or unlock paths and never take priority over mandatory interactions. */
export const AMBIENT_INSPECTIONS:AmbientInspection[]=[
 {id:'ambient_yard_well',chapter:'chapter1',x:18.5,z:-1.6,radius:2.2,label:{bn:'উঠানের কলটি দেখো',en:'Examine the backyard tube well'},note:{bn:'কলের মুখ থেকে টুপটাপ পানি পড়ে। উঠানে আর কোনো শব্দ নেই।',en:'Water drips from the spout. The yard is otherwise silent.'}},
 {id:'ambient_forest_stall',chapter:'chapter2',x:39.5,z:-1.3,radius:2.1,label:{bn:'পুরোনো চায়ের দোকানটি দেখো',en:'Examine the abandoned tea stall'},note:{bn:'খালি বেঞ্চ, ঠান্ডা চায়ের কেটলি। মনে হয় সন্ধ্যা থেকে এখানে কেউ আসেনি।',en:'An empty bench, a cold kettle. It feels as though no one has been here since dusk.'}},
 {id:'ambient_pond_dock',chapter:'chapter3',x:7.5,z:-1.2,radius:2.0,label:{bn:'ভাঙা ঘাটের দিকে তাকাও',en:'Look toward the broken dock'},note:{bn:'ভেজা বাঁশের গায়ে পুরোনো দড়ির দাগ। জল নড়ে, তবু কোনো নৌকা নেই।',en:'Old rope marks score the wet bamboo. The water moves, yet no boat is here.'}},
 {id:'ambient_village_well',chapter:'chapter4',x:22.7,z:-1.3,radius:2.0,label:{bn:'গ্রামের পরিত্যক্ত কলটি দেখো',en:'Inspect the deserted village well'},note:{bn:'জং ধরা হাতল আর কাদায় ডোবা উঠান। এখানে একসময় জীবন ছিল।',en:'A rusted handle and a yard swallowed by mud. There was once life here.'}},
 {id:'ambient_mansion_pillar',chapter:'chapter5',x:-12,z:-1.5,radius:2.2,label:{bn:'ফাটলধরা স্তম্ভটি পরীক্ষা করো',en:'Examine the cracked mansion pillar'},note:{bn:'খসে পড়া পলেস্তারার ভেতর পুরোনো ইট দেখা যায়। প্রাসাদটি ধীরে ধীরে মাটির কাছে ফিরে যাচ্ছে।',en:'Old bricks show through the peeling plaster. The mansion is slowly returning to the earth.'}},
 {id:'ambient_school_veranda',chapter:'chapter4',x:51.5,z:-1.0,radius:1.7,label:{bn:'বিদ্যালয়ের ফাঁকা বারান্দা দেখো',en:'Inspect the empty school veranda'},note:{bn:'বৃষ্টিতে বারান্দা ভিজে গেছে। শ্রেণিকক্ষের ভেতর থেকে কোনো আলো আসে না।',en:'Rain covers the veranda. No light reaches out from the classrooms.'}},
 {id:'ambient_mansion_lantern',chapter:'chapter5',x:75.9,z:-1.0,radius:1.5,label:{bn:'ভূগর্ভের লণ্ঠনটি দেখো',en:'Examine the cellar lantern'},note:{bn:'মৃদু আগুন পাথরের দেয়ালে নড়তে থাকা ছায়া ফেলে। বাতাসে পুরোনো স্যাঁতসেঁতে গন্ধ।',en:'The little flame casts moving shadows across damp stone. The air smells ancient.'}},
 {id:'ambient_final_banyan',chapter:'chapter6',x:99.3,z:0.8,radius:1.5,label:{bn:'বটগাছের আলোর দিকে তাকাও',en:'Observe the banyan lights'},note:{bn:'ঝড়ের মধ্যেও জোড়া বাতি জ্বলছে। দীর্ঘ রাতের শেষে ক্ষীণ আলোয় পথটি দেখা যায়।',en:'Two lamps remain lit through the storm. The path is visible in their faint glow.'}},
];
export function closestOptionalInspection(chapter:ChapterId,x:number,z:number,seen:ReadonlySet<string>,blocked:boolean):AmbientInspection|null{
 if(blocked)return null;
 let result:AmbientInspection|null=null,best=Infinity;
 for(const d of AMBIENT_INSPECTIONS){
  if(d.chapter!==chapter||seen.has(d.id))continue;
  const dist=Math.hypot(x-d.x,z-d.z);
  if(dist<=d.radius&&dist<best){result=d;best=dist;}
 }
 return result;
}
