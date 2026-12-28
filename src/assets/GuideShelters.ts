import * as THREE from 'three';
import type {CollisionSystem} from '../game/CollisionSystem';
import {createHaystack} from './ProceduralModels';
import type {ProceduralTextureSet} from './ProceduralTextures';
/** A real visible prop and its reachable hiding trigger are authored together.
 * No collider on the removable cover, so it cannot block the walking route. */
export function addGuideShelter(group:THREE.Group,collision:CollisionSystem,textures:ProceduralTextureSet,id:string,x:number,kind:'hay'|'crate'='hay'){
 const z=Math.max(collision.bounds.minZ+.24,-2.48);
 let prop:THREE.Object3D;
 if(kind==='hay'){
  prop=createHaystack(.84,textures);
 }else{
  const crate=new THREE.Group();
  const dark=new THREE.MeshStandardMaterial({map:textures.woodPlank,normalMap:textures.woodNormal,color:0x493625,roughness:.9});
  const body=new THREE.Mesh(new THREE.BoxGeometry(1.48,2.05,1.2),dark);
  body.position.y=1.03;body.castShadow=true;crate.add(body);
  for(const dx of [-.6,.6]){const rail=new THREE.Mesh(new THREE.BoxGeometry(.08,1.85,.14),dark);rail.position.set(dx,1.03,.63);crate.add(rail);}
  const lid=new THREE.Mesh(new THREE.BoxGeometry(1.58,.13,1.3),dark);lid.position.y=2.08;crate.add(lid);
  prop=crate;
 }
 prop.name='Shelter '+id;prop.position.set(x,collision.groundHeightFn(x,z),z);group.add(prop);
 collision.addHidingSpot({id,label:kind==='hay'?{bn:'খড়ের গাদায় লুকাও',en:'Hide in haystack'}:{bn:'কাঠের আলমারিতে লুকাও',en:'Hide in wooden cabinet'},type:'enclosed',triggerX:x,triggerZ:-.6,triggerRadius:2.8,hideX:x,hideZ:z,exitX:x,exitZ:-.55,peekDir:1});
}
