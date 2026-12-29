import assert from 'node:assert/strict';
import * as THREE from 'three';
import {GameEngine} from '../src/game/GameEngine';
import {createDefaultFlags} from '../src/game/SaveManager';
import {missionStep,shortAction} from '../src/game/MissionGuide';
import type {ChapterId,StoryFlags} from '../src/game/types';
import type {LevelInteractable} from '../src/levels/LevelTypes';
const routes:Record<ChapterId,Array<[string,Partial<StoryFlags>]>>={
 'prologue':[['boat',{}],['boatman',{boatArrivalCompleted:true}],['dadi',{spokeToBoatman:true}]],
 'chapter1':[['sleep',{}],['lantern',{guidedSleepCompleted:true}],['matches',{gotLantern:true}],['fuel',{gotMatches:true}],['light',{gotKerosene:true}],['window',{lanternLit:true}],['diary',{checkedWindow:true}],['pot',{readDiary:true}],['door',{foundBackyardKey:true}],['footprints',{unlockedBackDoor:true}],['forest',{examinedFootprints:true}]],
 'chapter2':[['photo',{}],['crossroads',{foundMayaPhoto:true}],['gatekey',{forestPathChosen:'footprints'}],['forestgate',{foundGateKey:true}],['sanctuary',{unlockedForestGate:true}]],
 'chapter3':[['pondphoto',{}],['bracelet',{foundPondPhoto:true}],['reflection',{foundMayaBracelet:true}],['pondexit',{solvedReflectionPuzzle:true}]],
 'chapter4':[['records',{}],['schooldiary',{foundMissingRecords:true}],['schoolkey',{foundSchoolDiary:true}],['timeline',{foundSchoolKey:true}],['villageexit',{solvedPhotoSequence:true,foundMansionMap:true}]],
 'chapter5':[['portraits',{}],['walkloop',{solvedPortraitPuzzle:true}],['mirror',{corridorLoopsCount:1}],['seal',{brokeCorridorLoop:true}],['finaldiary',{solvedMansionSeal:true}],['chronicle',{foundMayaFinalDiary:true}],['stormexit',{foundZamindarChronicle:true}]],
 'chapter6':[['illusion',{}],['banyan',{passedFinalIllusion:true}],['ending',{finalChoice:'reject'}]]
};
const item=(id:string,x:number,available=true):LevelInteractable=>({id,position:new THREE.Vector3(x,0,0),radius:2.4,label:{bn:id,en:id},isAvailable:()=>available});
let stages=0,interactions=0;
for(const [chapter,sequence] of Object.entries(routes) as [ChapterId,Array<[string,Partial<StoryFlags>]>][]){
 const flags=createDefaultFlags();
 for(const [id,patch] of sequence){
  Object.assign(flags,patch);
  const guide=missionStep(chapter,flags);assert.equal(guide.id,id,chapter+':'+id);assert(guide.title.bn&&guide.detail.bn&&guide.title.en&&guide.detail.en);stages++;
  if(!guide.targetId)continue;
  const target=guide.targetId;
  const engine=Object.assign(Object.create(GameEngine.prototype),{chapter,flags,player:{position:new THREE.Vector3(),isHiding:false},voiceEncounter:null,activePuzzle:null,
    currentLevel:{interactables:[item('nearer_optional',.3),item(target,1.7)]},inventoryIds:[],settings:{guidanceEnabled:true},nearbyHidingSpot:null,inspectedAtmosphere:new Set(),enemy:null});
  assert.equal(engine.getNearbyInteractable().hint.id,target,'guide/action mismatch: '+target);
  engine.settings.guidanceEnabled=false;assert.equal(engine.getNearbyInteractable().hint.id,'nearer_optional');
  engine.settings.guidanceEnabled=true;engine.currentLevel.interactables=[item('nearer_optional',.3),item(target,1.7,false)];
  assert.equal(engine.getNearbyInteractable().hint.id,'nearer_optional','unavailable target must not be offered');
  engine.currentLevel.interactables=[item('nearer_optional',.3),item(target,5)];
  assert.equal(engine.getNearbyInteractable().hint.id,'nearer_optional','distant target must not be offered');
  interactions++;
 }
}
assert.equal(shortAction('ch6_illusion_gate').en,'Solve');
console.log('Campaign route QA:',stages,'stages;',interactions,'actual GameEngine overlapping action tests across all chapters PASS');
