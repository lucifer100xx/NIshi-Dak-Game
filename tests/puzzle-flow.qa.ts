// Actual GameEngine puzzle accept/reject logic, no GPU.
import assert from 'node:assert/strict';
import {GameEngine} from '../src/game/GameEngine';
import {createDefaultFlags} from '../src/game/SaveManager';
let unlocked:string[]=[],checkpoints:string[]=[],items:string[]=[],chases=0;
const engine=Object.assign(Object.create(GameEngine.prototype),{
 chapter:'chapter2',activePuzzle:{id:'forest_crossroads'},flags:createDefaultFlags(),settings:{reducedFlashing:true},
 collision:{setColliderActive(id:string,active:boolean){assert.equal(active,false);unlocked.push(id);}},
 fear:{calm(){},addSpike(){}},audio:{playPickup(){},playDoorCreak(){},playStinger(){},playThunder(){}},
 weather:{triggerLightning(){}},cameraCtrl:{addShake(){}},player:{position:{x:40}},difficulty:'story',assistActive:true,
 enemy:{configure(){},startChase(){chases++;}},lantern:{addFuel(){}},addItem(id:string){items.push(id);},rebuildCluesAndJournal(){},
 saveCheckpoint(id:string){checkpoints.push(id);},queueDialogue(){},triggerSpatialNishiVoice(){},emitHUD(){},
});
assert(!engine.solvePuzzle('clay_pot_key','moon-bamboo-rain').success,'stale puzzle id rejected');
assert(!engine.solvePuzzle('forest_crossroads','voice').success);assert.equal(engine.flags.answeredNishiCount,1);
assert(!engine.solvePuzzle('forest_crossroads','lantern').success);assert(engine.flags.foundMayaPhoto);assert(items.includes('maya_photo'));
assert(!engine.solvePuzzle('forest_crossroads','lantern').success);assert.equal(items.filter(x=>x==='maya_photo').length,1);
assert(engine.solvePuzzle('forest_crossroads','footprints').success);assert.equal(engine.flags.forestPathChosen,'footprints');
assert.equal(engine.activePuzzle,null);assert(unlocked.includes('crossroads_fog_wall'));assert(checkpoints.includes('chapter2_past_crossroads'));
assert(!engine.solvePuzzle('forest_crossroads','footprints').success,'duplicate success rejected after close');
engine.activePuzzle={id:'gate_lock'};assert(engine.solvePuzzle('gate_lock','unlock').success);
assert(engine.flags.unlockedForestGate&&engine.flags.chaseStarted);assert(unlocked.includes('forest_gate_collider'));assert.equal(chases,1);
engine.activePuzzle={id:'pond_reflection'};assert(!engine.solvePuzzle('pond_reflection','boat').success);
assert(engine.solvePuzzle('pond_reflection','lantern_reflection').success);assert(engine.flags.solvedReflectionPuzzle);
assert(unlocked.includes('pond_barrier'));assert.equal(chases,2);
console.log('actual chapter 2/3 puzzle gate, clue idempotence, wrong/correct/stale choices, checkpoints PASS');
