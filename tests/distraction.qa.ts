// Run via node --import tsx tests/distraction.qa.ts
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {EnemyAI} from '../src/game/EnemyAI';
import {GameEngine} from '../src/game/GameEngine';
import {CollisionSystem} from '../src/game/CollisionSystem';
import type {NishiRig} from '../src/assets/CharacterBuilder';
import {createDefaultFlags} from '../src/game/SaveManager';
const rig=()=>Object.assign(Object.fromEntries(['root','leftLeg','rightLeg','head','torso','leftArm','rightArm','smokeGroup'].map(x=>[x,new THREE.Group()])),{setForm(){},setTransitionVeil(){},hairStrands:[],eyes:[]}) as unknown as NishiRig;
const enemy=new EnemyAI(rig());
const collision=new CollisionSystem();collision.reset({minX:-40,maxX:110,minZ:-3.5,maxZ:3.5});
const player={position:new THREE.Vector3(0,0,0),facingDir:1,isHiding:false,activeHidingSpot:null,isInForcedPosture:()=>false};
const flags=createDefaultFlags(),initialFlags=JSON.stringify(flags);
let sounds=0,notes=0;
const engine=Object.assign(Object.create(GameEngine.prototype),{
 gameState:'PLAYING',chapter:'chapter2',enemy,player,collision,currentLevel:{safeZones:[]},distractionCooldown:0,
 activePuzzle:null,voiceEncounter:null,flags,dialogueController:{isBlocking:()=>false},cinematicDirector:{isActive:()=>false},
 audio:{playStoneDistraction(pan:number){assert(pan<0);sounds++;}},showNotification(){notes++;},emitHUD(){},
});
const configure=(state:any,x=-8,forcedChase=false)=>enemy.configure({active:true,state,x,z:0,forcedChase,graceSec:0});
const attempt=()=>engine.tryThrowDistraction();
configure('INVESTIGATING');enemy.awareness=46;
assert(attempt());assert.equal(enemy.state,'INVESTIGATING');assert.equal(enemy.detectionReason,'distraction');
assert.equal(enemy.awareness,46,'no awareness reset');assert.equal(engine.distractionCooldown,16);
assert(!attempt());assert.equal(sounds,1);assert.equal(notes,1);assert.equal(JSON.stringify(flags),initialFlags);
const posBefore=enemy.position.clone();
enemy.update(.25,{playerPos:player.position,playerNoise:0,playerLanternOn:false,playerHiding:false,inSafeZone:false,nightmareMode:false,collision});
assert(enemy.position.distanceTo(posBefore)>.1,'real AI moves toward the noise');
assert(enemy.position.x>posBefore.x&&enemy.position.z<posBefore.z,'stone is the movement target, not player');
engine.distractionCooldown=0;
for(const state of ['CHASING','AMBUSH_WARNING','RETREATING','DORMANT','LURING']){
 configure(state);assert(!attempt(),state+' cannot be interrupted');
}
configure('INVESTIGATING',-2);assert(!attempt(),'cannot cancel close attack');
configure('INVESTIGATING',-8,true);assert(!attempt(),'scripted forced chase cannot be interrupted');
configure('INVESTIGATING',-30);assert(!attempt(),'cannot distract out of range');
configure('INVESTIGATING');player.isHiding=true;assert(!attempt());player.isHiding=false;
engine.activePuzzle={id:'forest_crossroads'};assert(!attempt());engine.activePuzzle=null;
engine.currentLevel.safeZones=[{minX:-1,maxX:1}];assert(!attempt());engine.currentLevel.safeZones=[];
engine.gameState='PAUSED';assert(!attempt());engine.gameState='PLAYING';
engine.distractionCooldown=0;configure('INVESTIGATING');assert(attempt(),'ready again after completed cooldown');
assert.equal(sounds,2);
console.log('actual GameEngine + EnemyAI: finite cooldown, stone movement, attack/chase/calm/hide/puzzle/pause/distance guards, no flag mutation PASS');
