import assert from 'node:assert/strict';
import * as THREE from 'three';
import {EnemyAI, type EnemyUpdateInput} from '../src/game/EnemyAI';
import type {NishiRig} from '../src/assets/CharacterBuilder';
const rig=()=>Object.assign(Object.fromEntries(['root','leftLeg','rightLeg','head','torso','leftArm','rightArm','smokeGroup'].map(x=>[x,new THREE.Group()])),{setForm(){},setTransitionVeil(){},hairStrands:[],eyes:[]}) as unknown as NishiRig;
const input:EnemyUpdateInput={playerPos:new THREE.Vector3(0,0,0),playerNoise:0,playerLanternOn:false,playerHiding:false,inSafeZone:false,nightmareMode:false,difficulty:'story'};
const enemy=()=>new EnemyAI(rig());
const close=enemy();close.configure({active:true,state:'CHASING',x:0,z:0,graceSec:0});
for(let i=0;i<18;i++){close.update(.1,input);assert.equal(close.caughtPlayer,false,'no instant death');}
close.update(.1,input);assert.equal(close.caughtPlayer,true,'sustained contact');
const scripted=enemy();scripted.configure({active:false,state:'DORMANT',x:30,z:-6});
scripted.startChase(-10);
assert.equal(scripted.state,'AMBUSH_WARNING');
assert.equal(scripted.update(.1,{...input,frozen:true}).justEnteredAmbushWarning,false);
assert.equal(scripted.update(.1,input).justEnteredAmbushWarning,true);
for(let i=0;i<20;i++){scripted.update(.1,input);assert.equal(scripted.state,'AMBUSH_WARNING');}
for(let i=0;i<10;i++)scripted.update(.1,input);
assert.equal(scripted.state,'CHASING');
const escape=enemy();escape.configure({active:true,state:'CHASING',x:6,z:0,forcedChase:true,graceSec:0});
escape.update(.1,{...input,playerHiding:true,playerHidingType:'enclosed'});
assert.equal(escape.state,'SEARCHING');
for(let i=0;i<25;i++)escape.update(.1,{...input,playerHiding:true,playerHidingType:'enclosed'});
assert.equal(escape.state,'RETREATING');assert(escape.calmSeconds>34);
for(let i=0;i<300;i++){escape.update(.1,{...input,playerNoise:1,playerLanternOn:true});assert.equal(escape.state,'RETREATING');assert(!escape.caughtPlayer);}
const safe=enemy();safe.configure({active:true,state:'CHASING',x:0,z:0,graceSec:0});
safe.update(.1,{...input,inSafeZone:true});assert.equal(safe.state,'RETREATING');assert(!safe.caughtPlayer);
const sound=enemy();sound.configure({active:true,state:'OBSERVING',x:3,z:0,graceSec:0});
sound.update(.1,{...input,playerNoise:1});assert.equal(sound.detectionReason,'sound');assert.equal(sound.state,'LISTENING');
const lantern=enemy();lantern.configure({active:true,state:'OBSERVING',x:9,z:0,graceSec:0});
lantern.update(.1,{...input,playerLanternOn:true});assert.equal(lantern.detectionReason,'lantern');
lantern.alertTo(0,0);assert.equal(lantern.detectionReason,'call');
const finite=enemy();finite.configure({active:true,state:'CHASING',x:8,z:0,forcedChase:true,graceSec:0});
for(let i=0;i<182;i++)finite.update(.1,{...input,playerPos:new THREE.Vector3(0,2,0)});
assert.equal(finite.state,'RETREATING');assert(finite.calmSeconds>34);
const visible=enemy();visible.configure({active:true,state:'OBSERVING',x:23,z:-6});
visible.startChase(-10);assert.equal(visible.position.x,23);assert.equal(visible.position.z,-6);
console.log('Fair chase QA: warning + frozen timer, contact windup, 35s retreat, shelter, safe zone, noise/lantern/false call all passed.');
