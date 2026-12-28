import assert from 'node:assert/strict';
import {test} from 'node:test';
import {sceneLightPalette,ambientScareAllowed,discoveryQuietSeconds} from '../src/game/AtmosphereProfile.ts';
import {makePhantomBody,makePhantomShadow} from '../src/game/PhantomVisuals.ts';
import type {ChapterId} from '../src/game/types.ts';
test('distinct, bounded lighting palettes for menu and all 7 scenes, independent copies',()=>{
 const chapters:(ChapterId|'menu')[]=['menu','prologue','chapter1','chapter2','chapter3','chapter4','chapter5','chapter6'];
 const colors=new Set();
 for(const ch of chapters){const p=sceneLightPalette(ch);colors.add(p.key);
  assert(p.fillIntensity>=.45&&p.fillIntensity<=1.1);
  assert(p.keyIntensity>=.75&&p.keyIntensity<=1.3);
  assert(p.rimIntensity>=.4&&p.rimIntensity<=.6);
  for(const c of [p.sky,p.ground,p.key,p.rim])assert(Number.isInteger(c)&&c>=0&&c<=0xffffff);
  p.key=0;assert.notEqual(sceneLightPalette(ch).key,0);
 }
 assert.equal(colors.size,chapters.length);
});
test('ambient scares throttle at elevated fear and reduced intensity has longer discovery grace',()=>{
 assert(ambientScareAllowed(40,false));assert(!ambientScareAllowed(90,false));
 assert(ambientScareAllowed(64,true));assert(!ambientScareAllowed(65,true));assert(!ambientScareAllowed(NaN,false));
 assert(discoveryQuietSeconds(true)>discoveryQuietSeconds(false));
});
test('apparition meshes retain human-scale bounds and modest triangle count',()=>{
 const body=makePhantomBody();const shadow=makePhantomShadow();
 for(const mesh of [body,shadow]){
  mesh.computeBoundingBox();assert(mesh.boundingBox);
  const triangles=(mesh.index?.count??mesh.attributes.position.count)/3;
  assert(triangles>10&&triangles<1000);
  const data=mesh.attributes.position.array;assert(Array.from(data).every(Number.isFinite));
  assert(mesh.boundingBox!.max.y-mesh.boundingBox!.min.y>1.8);
 }
 body.dispose();shadow.dispose();
});
