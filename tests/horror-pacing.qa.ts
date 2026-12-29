import assert from 'node:assert/strict';
import * as THREE from 'three';
import {HorrorDirector} from '../src/game/HorrorDirector';
const director=new HorrorDirector();
const params={chapter:'chapter2' as const,playerPos:new THREE.Vector3(),playerSpeed:2,fear:10,lanternOn:false,inSafeZone:false,enemyChasing:false,nightmareMode:false};
director.resetForChapter(new THREE.Scene(),'chapter2',false);
const oldRandom=Math.random;Math.random=()=>0;
try{
 // Wait through checkpoint grace while hiding.
 for(let i=0;i<120;i++)assert.equal(director.update(.1,{...params,isHiding:true}),null);
 // Movement during calm cannot queue an echo when the safe window ends.
 for(let i=0;i<30;i++)assert.equal(director.update(.1,{...params,enemyChasing:true}),null);
 for(let i=0;i<7;i++)assert.equal(director.update(.1,{...params,playerSpeed:0}),null);
 // Actual movement and a stop outside safety allows the two-footstep cue.
 director.update(.1,params);
 let result=null;
 for(let i=0;i<5;i++)result=director.update(.1,{...params,playerSpeed:0})??result;
 assert.equal(result?.type,'echo_footsteps');
 for(let i=0;i<80;i++)assert.equal(director.update(.1,{...params,playerSpeed:0}),null,'next scare should not overlap echo');
 for(let i=0;i<200;i++)assert.equal(director.update(.1,{...params,suppressDuringDialogue:true}),null);
 console.log('Actual HorrorDirector: safety, warning/calm suppression, voice window, wet footstep pacing PASS');
}finally{Math.random=oldRandom;}
