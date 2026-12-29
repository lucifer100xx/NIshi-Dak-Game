import type {ChapterId,DifficultyMode,LocalizedText,StoryFlags} from './types';
export interface MissionStep {id:string;targetId:string|null;title:LocalizedText;detail:LocalizedText;fallbackX?:number}
export interface MissionGuide extends MissionStep {direction:LocalizedText;distance:number|null;survival:LocalizedText}
const step=(id:string,targetId:string|null,bn:string,en:string,detailBn:string,detailEn:string,fallbackX?:number):MissionStep=>({id,targetId,title:{bn,en},detail:{bn:detailBn,en:detailEn},fallbackX});
export function missionStep(ch:ChapterId,f:StoryFlags):MissionStep{
 switch(ch){
 case 'prologue':
  if(!f.boatArrivalCompleted)return step('boat',null,'নৌকায় নদী পেরোচ্ছো','Cross the river','মাঝির কথা মন দিয়ে শোনো। নৌকা ঘাটে ভিড়লে নামতে পারবে। চাইলে দৃশ্য এড়িয়ে যাও।','Listen to the boatman. Wait until the boat docks, or skip the cinematic.');
  if(!f.spokeToBoatman)return step('boatman','prologue_boatman','মাঝির কাছে যাও','Meet the boatman','ঘাটের পাশে মাঝির কাছে গিয়ে কথা বলো। তারপর ডানদিকে গ্রামের রাস্তা ধরে যাও।','Speak to the boatman at the landing, then follow the village road right.');
  return step('dadi','prologue_dadi','দাদির বাড়িতে যাও','Reach Dadi’s house','ডানদিকে রাস্তা ও বাঁশের সাঁকো পার হয়ে দাদির কাছে যাও। কাছে গেলে কথা বলো চাপো।','Move right, cross the bamboo bridge, and speak to Dadi.');
 case 'chapter1':
  if(!f.guidedSleepCompleted&&!f.gotLantern)return step('sleep','ch1_bed_rest','বিছানায় বিশ্রাম নাও','Rest on the bed','বিছানার কাছে গিয়ে বিশ্রাম চাপো। ঘুমের পর রাতে হারিকেন খুঁজবে।','Approach the bed and press Rest to begin the night sequence.');
  if(!f.gotLantern)return step('lantern','ch1_lantern','হারিকেন সংগ্রহ করো','Pick up the lantern','ঘরের টেবিলের পাশে হারিকেনটি আছে। কাছে গিয়ে নাও চাপো।','Find the hurricane lantern near the table and press Take.');
  if(!f.gotMatches)return step('matches','ch1_matches','দেশলাই নাও','Collect matches','তাকের দেশলাইটি নাও। হারিকেন জ্বালানোর জন্য এটি দরকার।','Take the matchbox from the shelf.');
  if(!f.gotKerosene)return step('fuel','ch1_kerosene','কেরোসিন নাও','Collect kerosene','ঘরের পাশের বোতলটি নাও; আলো জ্বালানোর জন্য জ্বালানি দরকার।','Take kerosene to fuel your lantern.');
  if(!f.lanternLit)return step('light',null,'হারিকেন জ্বালাও','Light the lantern','মোবাইলে জ্বালাও বোতাম বা PC-তে F চাপো।','Tap Light or press F.');
  if(!f.checkedWindow)return step('window','ch1_window','জানালায় তাকাও','Check the window','জানালার কাছে গিয়ে দেখো চাপো; বাইরে কী হচ্ছে বুঝে নাও।','Approach the window and inspect the disturbance.');
  if(!f.readDiary)return step('diary','ch1_diary','পুরোনো ডায়েরি পড়ো','Read the diary','ডায়েরি খুঁজে পড়ো। চাবির ধাঁধার তিনটি প্রতীক এতে আছে।','Read the diary for the clay-pot symbols.');
  if(!f.foundBackyardKey)return step('pot','ch1_clay_pots','কলসের তালা খোলো','Solve the clay pot','৩টি ডায়াল সাজাও: চাঁদ → বাঁশপাতা → বৃষ্টি। তারপর কলসের ঢাকনা খোলো।','Set the dials to Moon → Bamboo → Rain, then open the seal.');
  if(!f.unlockedBackDoor)return step('door','ch1_back_door','পেছনের দরজা খোলো','Unlock the rear door','চাবি পেয়েছ। দরজার কাছে গিয়ে খোলো চাপো।','Use the collected key at the rear door.');
  if(!f.examinedFootprints)return step('footprints','ch1_footprints','ভেজা পায়ের ছাপ পরীক্ষা করো','Inspect the wet footprints','উঠানের কাদামাটিতে পায়ের ছাপ আছে। দেখে ডানদিকে এগোও।','Inspect the footprints in the muddy yard.');
  return step('forest','ch1_forest_gate','বাঁশবনে প্রবেশ করো','Enter the bamboo forest','ডানদিকে পায়ের ছাপ অনুসরণ করো। প্রবেশ চাপলে পরের অধ্যায়।','Follow the trail right and enter the forest.');
 case 'chapter2':
  if(!f.foundMayaPhoto&&f.forestPathChosen==='none')return step('photo','ch2_broken_lantern','ভাঙা লণ্ঠন ও ছবি পরীক্ষা করো','Inspect the lantern and photo','মোড়ের কাছে ভাঙা লণ্ঠন ও ছবি দেখো। এগুলো সঠিক রাস্তা বুঝতে সাহায্য করবে।','Inspect the broken lantern and photo near the crossroads.');
  if(f.forestPathChosen==='none')return step('crossroads','ch2_crossroads','সঠিক পথ বেছে নাও','Choose the correct trail','তিন রাস্তার মোড়ে “কাদায় ভেজা পায়ের ছাপ” বেছে নাও। কোনো নকল কণ্ঠ অনুসরণ কোরো না।','Choose the center trail with wet footprints; never follow the voice.');
  if(!f.foundGateKey)return step('gatekey','ch2_gate_key','ফটকের চাবি খোঁজো','Find the gate key','ডানদিকে চায়ের দোকানের কাছে জংধরা চাবি। নিশি কাছে এলে হারিকেন নেভাও, খড়ের গাদা বা ঝোপের কাছে লুকাও।','Move right toward the tea stall. Extinguish the lantern and hide in hay or cover when Nishi approaches.');
  if(!f.unlockedForestGate)return step('forestgate','ch2_forest_gate','বাঁশবনের ফটক খোলো','Unlock the forest gate','চাবি পেয়েছ। ডানদিকে ফটকে গিয়ে খোলো চাপো। এরপর দৌড়ের জন্য প্রস্তুত থাকো।','Open the gate with the key and prepare to sprint.');
  return step('sanctuary','ch2_sanctuary_door','ডানদিকে আলোর আশ্রয়ে পৌঁছাও','Run to the lit sanctuary','দৌড় বোতাম চালু করে ডানদিকে চলতে থাকো; পড়ে থাকা বাঁশের কাছে লাফ চাপো। সাঁকো পেরিয়ে আলোকিত ঘরে প্রবেশ করো।','Sprint right, jump fallen logs, cross the bridge and enter the lit shed.');
 case 'chapter3':
  if(!f.foundPondPhoto)return step('pondphoto','ch3_pond_photo','ঘাটের ভেজা ছবি নাও','Take the wet photo','পুকুরের বাঁশের ঘাটে এগিয়ে গিয়ে ছবিটি নাও।','Collect the photograph at the broken dock.');
  if(!f.foundMayaBracelet)return step('bracelet','ch3_boat_bracelet','নৌকার কাছে মায়ার চুড়ি নাও','Find Maya’s bracelet','ডানদিকে নৌকা পরীক্ষা করে চুড়িটি সংগ্রহ করো।','Inspect the abandoned boat and take the bracelet.');
  if(!f.solvedReflectionPuzzle)return step('reflection','ch3_reflection_shrine','পানির প্রতিবিম্বের ধাঁধা সমাধান করো','Solve the reflection shrine','স্তম্ভে গিয়ে “শুধু পানিতে ভাসমান হারিকেনের প্রতিবিম্ব” বেছে নাও।','At the shrine choose the lantern visible only in the reflection.');
  return step('pondexit','ch3_village_exit','সাঁকো পেরিয়ে গ্রামের দিকে যাও','Cross the walkway','ডানদিকে দৌড়ে ভাঙা বাঁশের ফাঁকা অংশে লাফ দাও। শেষে গ্রামের পথে প্রবেশ করো।','Sprint right, jump damaged gaps, enter the village.');
 case 'chapter4':
  if(!f.foundMissingRecords)return step('records','ch4_missing_records','নিখোঁজ মানুষের খাতা নাও','Find missing-person records','পরিত্যক্ত চায়ের দোকানের কাছে খাতা। নিশির চোখ এড়িয়ে ধীরে এগোও, প্রয়োজন হলে লুকাও।','Find the ledger by the abandoned tea stall; hide if spotted.');
  if(!f.foundSchoolDiary)return step('schooldiary','ch4_school_diary','বিদ্যালয়ে ডায়েরির পাতা নাও','Find the school diary','ডানদিকে প্রাথমিক বিদ্যালয়ের বারান্দায় মায়ার ডায়েরির পাতা আছে।','Follow the road right to Maya’s diary page at the school.');
  if(!f.foundSchoolKey&&!f.solvedPhotoSequence)return step('schoolkey','ch4_school_key','বিদ্যালয়ের চাবি নাও','Collect the school key','বিদ্যালয়ের ডান পাশে গুদামের চাবিটি নাও।','Collect the storeroom key on the school’s right.');
  if(!f.solvedPhotoSequence)return step('timeline','ch4_photo_board','ছবির বোর্ড সাজাও','Solve photo timeline','ছবি সাজাও: বন্যার রাত → বটতলা → ভাঙা ঘাট → জমিদারবাড়ি।','Order: Flood Night → Banyan Tree → Silent Dock → Mansion.');
  if(!f.foundMansionMap)return step('map','ch4_mansion_gate','জমিদারবাড়ির পথ খোলো','Unlock the mansion route','ডানদিকে ফটকে যাও এবং নকশা/চাবি দিয়ে খোলো।','Go right to the gate and unlock the route.');
  return step('villageexit','ch4_exit_road','জমিদারবাড়ির পথে প্রবেশ করো','Enter mansion road','গ্রামের শেষ ফটক পেরিয়ে ডানদিকে বেরিয়ে যাও।','Proceed right through the village exit.');
 case 'chapter5':
  if(!f.solvedPortraitPuzzle)return step('portraits','ch5_portraits','তৈলচিত্রের ধাঁধা সমাধান করো','Solve the portrait puzzle','উত্তর: ১৩১৮ বঙ্গাব্দ → নীরবতা → বটতলা।','Answer: 1911 → Silence → Banyan.');
  if(!f.brokeCorridorLoop){
   if(f.corridorLoopsCount<1)return step('walkloop',null,'বারান্দায় সামনে এগোও','Walk through the looping hall','ডানদিকে বারান্দার শেষ পর্যন্ত যাও। ফিরে এলে লাল আলোয় উল্টানো ছবিটি পরীক্ষা করতে হবে।','Walk to the end of the corridor; after the loop, inspect the inverted picture.',49.5);
   return step('mirror','ch5_corridor_mirror','উল্টানো তৈলচিত্র পরীক্ষা করো','Inspect the inverted portrait','লাল আলোয় মাঝের উল্টানো ছবিটি দেখে বিভ্রম ভাঙো।','Inspect the inverted portrait under the red light.');
  }
  if(!f.solvedMansionSeal)return step('seal','ch5_mansion_seal','ভূগর্ভস্থ শপথের তালা খোলো','Open the vault seal','ক্রম: নীরবতা → ছায়া → ঝড়।','Order: Silence → Shadow → Storm.');
  if(!f.foundMayaFinalDiary)return step('finaldiary','ch5_maya_final_diary','মায়ার শেষ ডায়েরি সংগ্রহ করো','Collect Maya’s final diary','তালা খুললে ডানদিকে সিন্দুকের কাছে শেষ ডায়েরিটি নাও।','Take the diary inside the opened vault.');
  if(!f.foundZamindarChronicle)return step('chronicle','ch5_zamindar_chronicle','গোপন দলিলটি নাও','Collect the secret chronicle','শেষ ডায়েরির পাশে শতবর্ষী দলিলটি নাও। প্রকৃত ending-এর জন্য দরকার।','Collect the chronicle beside the diary for the secret ending.');
  return step('stormexit','ch5_storm_exit','ঝড়ের রাতে বেরিয়ে যাও','Exit into the storm','ডানদিকে বের হওয়ার দরজা দিয়ে পরের অধ্যায়ে যাও।','Exit right into the storm.');
 case 'chapter6':
  if(!f.passedFinalIllusion)return step('illusion','ch6_illusion_gate','নিশির বিভ্রম ভাঙো','Reject the final illusion','নকল কণ্ঠে সাড়া দেবে না; “সব নকল ডাক প্রত্যাখ্যান” বেছে নাও।','Choose Reject All Imitations.');
  if(f.finalChoice==='none')return step('banyan','ch6_final_shrine','প্রাচীন বটতলায় পৌঁছাও','Reach the ancient banyan','ডানদিকে দৌড়াও, ভাঙা সাঁকো ও ডাল লাফ দিয়ে পার হও। বটতলায় শেষ সিদ্ধান্ত নাও।','Sprint right, jump debris and bridge gaps, then make the final choice.');
  return step('ending',null,'রাতের অভিশাপ শেষ','The night is over','Ending দেখো।','Watch the ending.');
 }
}
export function directionForTarget(px:number,pz:number,target:{x:number;z:number;radius:number;walkThrough?:boolean}|null){
 if(!target)return {direction:{bn:'',en:''},distance:null};
 const dx=target.x-px,dz=target.z-pz,dist=Math.hypot(dx,dz);
 if(dist<=target.radius)return {direction:target.walkThrough?{bn:'→ ডানদিকে আরও এগোও',en:'→ Keep walking right'}:{bn:'● কাছেই আছে — অ্যাকশন চাপো',en:'● In reach — press action'},distance:Math.round(dist)};
 const direction= Math.abs(dx)>Math.abs(dz)*1.3?(dx>0?{bn:'→ ডানদিকে যাও',en:'→ Move right'}:{bn:'← বামদিকে যাও',en:'← Move left'}):(dz<0?{bn:'↑ পেছনের দিকে যাও',en:'↑ Move toward the background'}:{bn:'↓ সামনের দিকে যাও',en:'↓ Move toward the foreground'});
 return {direction,distance:Math.round(dist)};
}
export function survivalGuide(ch:ChapterId,enemyState:string,lanternOn:boolean):LocalizedText{
 if(enemyState==='CHASING'||enemyState==='AMBUSH_WARNING')return {bn:'বিপদ! আলো নেভাও, নিশি থেকে দূরে নিরাপদ পথে যাও। বাধা এলে লাফ দাও। কাছে নিরাপদ আড়াল পেলে লুকাও।',en:'Danger! Sprint toward safety; jump obstacles. In ordinary pursuit, hide nearby and extinguish the light.'};
 if(['chapter2','chapter3','chapter4','chapter5','chapter6'].includes(ch))return {bn:lanternOn?'নিশি কাছে এলে আলো নেভাও। খড়ের গাদা/ঝোপের কাছে লুকাও বোতাম চাপো। নিশ্চুপ থাকো, নিশি সরে গেলে বের হও।':'আলো বন্ধ আছে। ধীরে চল, নিশি কাছে এলে নিরাপদ আড়ালে লুকাও।',en:'Douse the lantern near Nishi. Hide in hay or cover, wait until she leaves, then exit.'};
 return {bn:'কোনো অচেনা ডাকের উত্তর দিও না। কাছে গেলে যে অ্যাকশন দেখাবে সেটি চাপো।',en:'Never answer a strange call. Approach objects and use the shown action.'};
}
export function automaticAssist(difficulty:DifficultyMode,failures:number){return difficulty==='story'||(difficulty==='normal'&&failures>=1);}
export function shortAction(id:string|null|undefined):LocalizedText{
 if(!id)return {bn:'দেখো',en:'Use'};
 if(id.includes('bed_rest'))return {bn:'বিশ্রাম',en:'Rest'};
 if(id.includes('chair'))return {bn:'বসো',en:'Sit'};
 if(id.includes('drink'))return {bn:'পান করো',en:'Drink'};
 if(id.includes('wash'))return {bn:'ধোও',en:'Wash'};
 if(id.includes('light_switch'))return {bn:'সুইচ',en:'Switch'};
 if(id==='ch6_illusion_gate')return {bn:'সমাধান',en:'Solve'};
 if(id==='ch5_corridor_mirror')return {bn:'দেখো',en:'Inspect'};
 if(id==='ch1_forest_gate'||id==='ch2_sanctuary_door')return {bn:'প্রবেশ',en:'Enter'};
 if(id.includes('shutter')||id.includes('door')||id.includes('gate')&&!id.includes('key'))return id.includes('sanctuary')?{bn:'প্রবেশ',en:'Enter'}:{bn:'খোলো',en:'Open'};
 if(id.includes('exit')||id.includes('forest_gate'))return {bn:'প্রবেশ',en:'Enter'};
 if(/(boatman|dadi|villager|teastall)/.test(id))return {bn:'কথা বলো',en:'Talk'};
 if(/(lantern|matches|kerosene|key|photo|bracelet|records|diary|chronicle)/.test(id)&&!/(broken_lantern|photo_board|portraits)/.test(id))return id.includes('diary')?{bn:'পড়ো',en:'Read'}:{bn:'নাও',en:'Take'};
 if(/(clay_pots|reflection_shrine|photo_board|portraits|mansion_seal|corridor_mirror|illusion|final_shrine|crossroads)/.test(id))return {bn:'সমাধান',en:'Solve'};
 return {bn:'দেখো',en:'Inspect'};
}
export function chaseSpeed(difficulty:DifficultyMode,assisted:boolean,forced:boolean,dist:number){
 const base=forced?4.85:4.5;
 const scale=(difficulty==='story'?.73:difficulty==='nightmare'?1.07:.94)*(assisted?.78:1);
 if(forced&&dist>15.5)return difficulty==='nightmare'?6.65:difficulty==='story'||assisted?4.15:5;
 return Math.min(5.28,base*scale);
}
export function runStaminaDrain(difficulty:DifficultyMode,assisted:boolean){return difficulty==='nightmare'?16.5:assisted||difficulty==='story'?6.5:12.5;}
export function chaseGrace(difficulty:DifficultyMode,assisted:boolean){return difficulty==='nightmare'?.8:assisted||difficulty==='story'?2.5:1.6;}
