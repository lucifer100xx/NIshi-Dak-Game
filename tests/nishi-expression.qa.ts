import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createNishiCharacter} from '../src/assets/CharacterBuilder';
import {EnemyAI} from '../src/game/EnemyAI';
const rig=createNishiCharacter(), enemy=new EnemyAI(rig);
for(const form of ['mimic','stalker','wraith'] as const){
 enemy.configure({active:true,state:'AMBUSH_WARNING',x:5,z:0,form,graceSec:10});
 const expression=rig.head.getObjectByName('nishi_expression');
 assert(expression&&expression.children.length>0);
 assert.equal(rig.activeForm,form);
 const old=expression.scale.y;
 for(let i=0;i<12;i++)enemy.update(.1,{playerPos:new THREE.Vector3(0,0,0),playerNoise:0,playerLanternOn:false,playerHiding:false,inSafeZone:false,nightmareMode:false,difficulty:'story'});
 assert(expression.scale.y>old);
 const box=new THREE.Box3().setFromObject(rig.forms[form].group);
 const size=box.getSize(new THREE.Vector3());
 assert(Number.isFinite(size.y)&&size.y>1&&size.y<4.5);
 console.log(form,'expressive face morph, finite rig bounds:',size.y.toFixed(2));
}
