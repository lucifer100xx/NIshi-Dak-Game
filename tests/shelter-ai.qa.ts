// Execute with node --import tsx tests/shelter-ai.qa.ts (actual enemy state machine, dummy render rig).
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {EnemyAI} from '../src/game/EnemyAI';
import type {NishiRig} from '../src/assets/CharacterBuilder';
import type {DifficultyMode} from '../src/game/types';
const rig=()=>Object.assign(Object.fromEntries(['root','leftLeg','rightLeg','head','torso','leftArm','rightArm','smokeGroup'].map(x=>[x,new THREE.Group()])),{setForm(){},setTransitionVeil(){},hairStrands:[],eyes:[]}) as unknown as NishiRig;
const cases:[DifficultyMode,boolean,boolean,'SEARCHING'|'CHASING'][]=[
 ['story',false,false,'SEARCHING'],
 ['normal',true,false,'SEARCHING'],
 ['story',false,true,'CHASING'],
 ['nightmare',true,false,'CHASING'],
];
for(const [difficulty,assistActive,lantern,expected] of cases){
 const e=new EnemyAI(rig());e.configure({active:true,state:'CHASING',x:48.5,z:0,forcedChase:true});
 e.update(.016,{playerPos:new THREE.Vector3(59.5,0,-2.48),playerNoise:.02,playerLanternOn:lantern,playerHiding:true,playerHidingType:'enclosed',playerEnteredHidingWhileVisible:true,inSafeZone:false,nightmareMode:difficulty==='nightmare',difficulty,assistActive});
 assert.equal(e.state,expected);
 if(expected==='SEARCHING'){assert.equal(e.forcedChase,false);assert.equal(e.caughtPlayer,false);}
 console.log(difficulty,assistActive,lantern,e.state);
}

import {CollisionSystem} from '../src/game/CollisionSystem';
import {PlayerController} from '../src/game/PlayerController';
import {addGuideShelter} from '../src/assets/GuideShelters';
import type {ArifRig} from '../src/assets/CharacterBuilder';
import type {ProceduralTextureSet} from '../src/assets/ProceduralTextures';
for(const kind of ['hay','crate'] as const){
 const group=new THREE.Group(),collision=new CollisionSystem();
 collision.reset({minX:-40,maxX:110,minZ:-3.5,maxZ:3.5});
 addGuideShelter(group,collision,{} as ProceduralTextureSet,'qa_shelter',59.5,kind);
 assert.equal(group.children.length,1);
 assert(group.children[0].children.length>0);
 const spot=collision.findNearestHidingSpot(59.5,-.6);
 assert(spot&&spot.type==='enclosed');assert(collision.hasLineOfSight(59.5,-.6,spot.triggerX,spot.triggerZ));
 const player=new PlayerController({} as ArifRig);player.position.set(59.5,0,-.6);
 player.enterHidingSpot(spot,true);
 assert(player.isHiding&&player.getHidingType()==='enclosed'&&player.enteredHidingWhileVisible);
 player.exitHidingSpot(collision);
 assert(!player.isHiding&&!player.activeHidingSpot);assert(Math.abs(player.position.z+.55)<.01);
 console.log(kind,'visible prop and real hiding trigger; enter/exit successful');
}
