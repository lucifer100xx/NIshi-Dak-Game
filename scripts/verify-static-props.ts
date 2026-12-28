import assert from 'node:assert/strict';
import * as THREE from 'three';
import { batchStaticProp } from '../src/assets/StaticPropBatch';
import { createAbandonedBicycle, createBambooBridge, createBambooFence, createBedBeddingDetails, createClayStove, createSchoolBuilding, createWovenMat, createZamindarPillar } from '../src/assets/ProceduralModels';
import type { ProceduralTextureSet } from '../src/assets/ProceduralTextures';

// Test the real factories without DOM/canvas or GPU; supply a stable placeholder texture
// where the production scene supplies its own procedural texture.
const tex = new THREE.Texture();
const textures = new Proxy({}, {get:()=>tex}) as ProceduralTextureSet;
const cases: Array<[string,()=>THREE.Group]> = [
 ['bed bedding',()=>createBedBeddingDetails(textures)],
 ['woven mat',()=>createWovenMat(textures)],
 ['yard fence',()=>createBambooFence(textures,5.5)],
 ['clay stove',()=>createClayStove()],
 ['forest bridge',()=>createBambooBridge(textures,13)],
 ['pond dock',()=>createBambooBridge(textures,5.4,true)],
 ['pond escape bridge',()=>createBambooBridge(textures,20.5,true)],
 ['bicycle',()=>createAbandonedBicycle()],
 ['school',()=>createSchoolBuilding(textures)],
 ['mansion pillar',()=>createZamindarPillar(textures,5.5)],
 ['broken pillar',()=>createZamindarPillar(textures,5.2,true)],
 ['storm bridge',()=>createBambooBridge(textures,13,true)]
];
function stats(root:THREE.Group){
  const byMaterial=new Map<string,number>(); let meshes=0,triangles=0;
  root.updateWorldMatrix(true,true);
  root.traverseVisible(o=>{
    if(!(o instanceof THREE.Mesh))return;meshes++;
    assert(!Array.isArray(o.material));
    const count=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;
    triangles+=count;
    const key=o.material.uuid+'|'+o.castShadow+'|'+o.receiveShadow;
    byMaterial.set(key,(byMaterial.get(key)??0)+count)
  });
  const box=new THREE.Box3().setFromObject(root,true);
  return {meshes,triangles,byMaterial,box};
}
let total=0;
for(const [name,create] of cases){
 const prop=create(); const scene=new THREE.Scene();scene.add(prop);
 prop.position.set(8.5,1.2,-3);prop.rotation.y+=.42;
 const before=stats(prop);const result=batchStaticProp(prop);const after=stats(prop);
 assert.equal(result.before,before.meshes);assert.equal(result.after,after.meshes);
 assert.equal(before.triangles,after.triangles);assert.deepEqual(before.byMaterial,after.byMaterial);
 assert(before.box.min.distanceTo(after.box.min)<1e-4,name+' min bounds');
 assert(before.box.max.distanceTo(after.box.max)<1e-4,name+' max bounds');
 assert.equal(prop.parent,scene);
 total+=result.merged;
 console.log(name,before.meshes+' -> '+after.meshes,'triangles',after.triangles)
}
assert(total>100,'expected meaningful reduction for the audited props');
console.log('Verified '+cases.length+' actual factory configurations: '+total+' redundant meshes removed; world bounds, material and triangles preserved.');
