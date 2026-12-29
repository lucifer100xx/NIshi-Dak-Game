import assert from 'node:assert/strict';
import {test} from 'node:test';
import {missionStep,directionForTarget,shortAction,automaticAssist,chaseSpeed,runStaminaDrain,chaseGrace} from '../src/game/MissionGuide.ts';
import {RIVER_LAND_CENTER,RIVER_LAND_WIDTH,RIVER_SHORE_X,BOAT_DOCK_X,BOAT_HULL_HALF_LENGTH,RIVER_WATER_Y,BOAT_DRAFT_Y} from '../src/game/PrologueRiverLayout.ts';
import type {StoryFlags} from '../src/game/types';
const flags=(patch:Partial<StoryFlags>={})=>({...patch} as StoryFlags);
test('river land begins at the shoreline and draft stays below water',()=>{
 assert(Math.abs(RIVER_LAND_CENTER-RIVER_LAND_WIDTH/2-RIVER_SHORE_X)<1e-7);
 assert(BOAT_DOCK_X+BOAT_HULL_HALF_LENGTH<RIVER_SHORE_X);
 assert(RIVER_WATER_Y-BOAT_DRAFT_Y>.05);
});
test('guide targets real stage-specific actions and directional movement',()=>{
 assert.equal(missionStep('prologue',flags()).id,'boat');
 assert.equal(missionStep('chapter1',flags({guidedSleepCompleted:true})).targetId,'ch1_lantern');
 assert.equal(missionStep('chapter2',flags({forestPathChosen:'none'})).targetId,'ch2_broken_lantern');
 assert.equal(missionStep('chapter2',flags({forestPathChosen:'footprints',foundGateKey:true,unlockedForestGate:true})).targetId,'ch2_sanctuary_door');
 assert.equal(missionStep('chapter6',flags({passedFinalIllusion:false})).targetId,'ch6_illusion_gate');
 assert.match(directionForTarget(0,0,{x:9,z:0,radius:1}).direction.bn,/ডান/);
 assert.match(directionForTarget(0,0,{x:-7,z:0,radius:1}).direction.bn,/বাম/);
 assert.match(directionForTarget(0,0,{x:0,z:-4,radius:1}).direction.en,/background/);
 assert.match(directionForTarget(0,0,{x:1,z:0,radius:2}).direction.en,/In reach/);
 assert.match(directionForTarget(48,0,{x:49.5,z:0,radius:1.5,walkThrough:true}).direction.en,/Keep walking/);
 assert.equal(missionStep('chapter5',flags({solvedPortraitPuzzle:true,corridorLoopsCount:0})).fallbackX,49.5);
});
test('contextual action labels and fair survival assistance',()=>{
 assert.equal(shortAction('ch1_lantern').bn,'নাও');
 assert.equal(shortAction('ch1_back_door').bn,'খোলো');
 assert.equal(shortAction('ch1_diary').bn,'পড়ো');
 assert.equal(shortAction('ch1_forest_gate').bn,'প্রবেশ');
 assert.equal(shortAction('ch6_illusion_gate').bn,'সমাধান');
 assert.equal(shortAction('ch5_corridor_mirror').bn,'দেখো');
 assert(automaticAssist('normal',1));assert(!automaticAssist('nightmare',3));
 assert(chaseSpeed('normal',false,true,20)<5.75);
 assert(chaseSpeed('story',true,true,20)<chaseSpeed('normal',false,true,20));
 assert(chaseSpeed('nightmare',false,true,20)>5.75);
 assert(runStaminaDrain('story',true)<runStaminaDrain('normal',false));
 assert(chaseGrace('story',true)>chaseGrace('nightmare',false));
});
