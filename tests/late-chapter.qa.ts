// Actual GameEngine chapter4–6 puzzle and ending flow with renderer boundary mocked.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {GameEngine} from '../src/game/GameEngine';
import {createDefaultFlags,SaveManager,createInitialSave} from '../src/game/SaveManager';
import type {EndingInfo,SaveData} from '../src/game/types';
const store=new Map<string,string>();
Object.assign(globalThis,{localStorage:{getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>store.set(k,v),removeItem:(k:string)=>store.delete(k)}});
const open:string[]=[],checkpoints:string[]=[],items:string[]=[];
let chase=0,cutscene:any=null,finish:(()=>void)|null=null;
const engine=Object.assign(Object.create(GameEngine.prototype),{
 chapter:'chapter4',gameState:'PLAYING',activePuzzle:{id:'photo_sequence'},flags:createDefaultFlags(),settings:{reducedFlashing:true},
 collision:{setColliderActive(id:string,active:boolean){assert.equal(active,false);open.push(id);}},
 fear:{addSpike(){},calm(){},reset(){}},audio:{setAmbienceMode(){},setMusicState(){},playDoorCreak(){},playThunder(){},playStinger(){}},
 weather:{triggerLightning(){},setConfig(){}},cameraCtrl:{addShake(){},triggerCinematicFocus(){}},
 player:{position:new THREE.Vector3(93.8,0,0)},difficulty:'story',assistActive:true,clues:[],
 enemy:{configure(){},startChase(){chase++;}},lantern:{configure(){}},input:{clearAll(){}},
 scene:new THREE.Scene(),hemiLight:new THREE.HemisphereLight(),moonLight:new THREE.DirectionalLight(),
 assistedCompletions:[],syncSkyToWeather(){},addItem(id:string){items.push(id);},rebuildCluesAndJournal(){},
 saveCheckpoint(id:string){checkpoints.push(id);},queueDialogue(){},triggerSpatialNishiVoice(){},emitHUD(){},showNotification(){},
 startCutscene(data:any,done:()=>void){cutscene=data;finish=done;this.gameState='CUTSCENE';},
});
const puzzle=(chapter:string,id:string)=>{engine.chapter=chapter;engine.activePuzzle={id};engine.gameState='PLAYING';};
assert(!engine.solvePuzzle('photo_sequence','banyan-flood-dock-mansion').success);
assert(!engine.flags.solvedPhotoSequence&&!open.includes('village_gate_collider'));
assert(engine.solvePuzzle('photo_sequence','flood-banyan-dock-mansion').success);
assert(engine.flags.foundMansionMap&&items.includes('mansion_map')&&open.includes('village_gate_collider'));
assert(checkpoints.includes('chapter4_has_map'));
puzzle('chapter5','mansion_portraits');
assert(!engine.solvePuzzle('mansion_portraits','2019-fog-school').success);
assert(engine.solvePuzzle('mansion_portraits','1911-silence-banyan').success);
assert(engine.flags.solvedPortraitPuzzle&&open.includes('mansion_portrait_door')&&checkpoints.includes('chapter5_corridor'));
puzzle('chapter5','mansion_seal');
assert(!engine.solvePuzzle('mansion_seal','storm-shadow-silence').success);
assert(engine.solvePuzzle('mansion_seal','silence-shadow-storm').success);
assert(engine.flags.solvedMansionSeal&&open.includes('mansion_vault_gate')&&checkpoints.includes('chapter5_vault_open'));
puzzle('chapter6','final_illusion');
assert(!engine.solvePuzzle('final_illusion','answer_dadi').success);
assert(!engine.flags.passedFinalIllusion&&engine.flags.answeredNishiCount===1);
assert(engine.solvePuzzle('final_illusion','reject_imitations').success);
assert(engine.flags.passedFinalIllusion&&open.includes('ch6_illusion_wall')&&checkpoints.includes('chapter6_storm_escape')&&chase===1);
puzzle('chapter6','final_decision');
assert(!engine.solvePuzzle('final_decision','truth').success,'missing evidence cannot unlock secret');
assert(!engine.solvePuzzle('final_decision','invalid-choice').success);
assert.equal(engine.flags.finalChoice,'none');assert(!cutscene);
engine.flags.passedFinalIllusion=false;
assert(!engine.solvePuzzle('final_decision','reject').success,'mandatory illusion gate');
engine.flags.passedFinalIllusion=true;
for(const [choice,type] of [['reject','good'],['follow','bad'],['truth','secret']] as const){
  puzzle('chapter6','final_decision');engine.flags.finalChoice='none';engine.flags.completedFinalEscape=false;
  if(choice==='follow')engine.flags.answeredNishiCount=0;
  if(choice==='truth')Object.assign(engine.flags,{foundMayaPhoto:true,foundMayaBracelet:true,foundMissingRecords:true,foundMayaFinalDiary:true,foundZamindarChronicle:true});
  const result=engine.solvePuzzle('final_decision',choice);assert(result.success);
  assert.equal(engine.flags.finalChoice,choice);assert(engine.flags.completedFinalEscape);assert.equal(engine.activePuzzle,null);
  assert.equal(cutscene.id,'ending_'+type);assert(finish);(finish as ()=>void)();
  assert.equal(engine.gameState,'ENDING');assert.equal((engine.endingInfo as EndingInfo).type,type);
  assert(!engine.solvePuzzle('final_decision',choice).success,'stale ending choice');
  if(choice==='follow')assert(!SaveManager.loadProfile().achievements.includes('never_answer'),'following final call cannot earn never-answer achievement');
}
const profile=SaveManager.loadProfile();
assert.deepEqual(profile.unlockedEndings,['good','bad','secret']);assert(profile.nightmareUnlocked);
assert(profile.achievements.includes('new_dawn')&&profile.achievements.includes('complete_truth'));
console.log('chapter4/5/6 real puzzle branches, gates, checkpoints, all 3 ending cutscenes and persistent profile: PASS');
