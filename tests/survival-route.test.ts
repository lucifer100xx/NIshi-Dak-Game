import assert from 'node:assert/strict';
import {test} from 'node:test';
import {chooseRefuge,routeClearance,forwardSafeZone} from '../src/game/SurvivalRoute.ts';
import type {HidingSpot} from '../src/game/CollisionSystem.ts';
const spot=(id:string,x:number,z=0,type:HidingSpot['type']='enclosed'):HidingSpot=>({id,label:{bn:id,en:id},type,triggerX:x,triggerZ:z,triggerRadius:1.5,hideX:x,hideZ:z,exitX:x,exitZ:z,peekDir:0});
const base={player:{x:0,z:0},enemy:{x:5,z:0},danger:true,gentle:true,forced:false,clear:()=>true};
test('route scoring prefers reachable shelter without passing through Nishi',()=>{
 assert.equal(chooseRefuge({...base,spots:[spot('occupied',5),spot('unsafe-route',8),spot('behind',-7)]})?.id,'behind');
 assert.equal(routeClearance({x:0,z:0},{x:10,z:0},{x:5,z:1}),1);
});
test('blocked and distant shelters never falsely advertised as reachable',()=>{
 assert.equal(chooseRefuge({...base,clear:()=>false,spots:[spot('wall',-5),spot('distant',-40)]}),null);
});
test('assisted enclosed shelter can interrupt a forced chase, challenge modes preserve route',()=>{
 assert.equal(chooseRefuge({...base,enemy:{x:1,z:0},forced:true,spots:[spot('near',.7)]})?.id,'near');
 assert.equal(chooseRefuge({...base,gentle:false,forced:true,spots:[spot('near',.7)]}),null);
 assert.equal(chooseRefuge({...base,forced:true,spots:[spot('cover',-2,0,'cover'),spot('far',-13)]}),null);
});
test('safe area follows actual forward chapter zone rather than the previous checkpoint',()=>{
 assert.equal(forwardSafeZone(55,[{minX:-42,maxX:-28},{minX:96,maxX:112}]),96);
 assert.equal(forwardSafeZone(110,[{minX:-42,maxX:-28},{minX:96,maxX:112}]),null);
});
