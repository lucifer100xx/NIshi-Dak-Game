import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { batchStaticProp } from '../src/assets/StaticPropBatch.ts';
const meshCount=(root:THREE.Object3D)=>{let n=0;root.traverseVisible(o=>{if(o instanceof THREE.Mesh)n++});return n};
const triangles=(root:THREE.Object3D)=>{let n=0;root.traverseVisible(o=>{if(o instanceof THREE.Mesh)n+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3});return n};
test('merge rigid indexed meshes by identical material, preserve shape and triangles',()=>{
 const prop=new THREE.Group();prop.position.set(3,2,-4);prop.rotation.y=.4;
 const mat=new THREE.MeshStandardMaterial({color:0x897544});
 for(let i=0;i<5;i++){
  const m=new THREE.Mesh(new THREE.BoxGeometry(1,2,1),mat);m.position.set(i*2,.4,i*.12);m.castShadow=true;m.receiveShadow=true;prop.add(m);
 }
 const verts:number[]=[];prop.updateWorldMatrix(true,true);prop.traverse(o=>{if(o instanceof THREE.Mesh){const attr=o.geometry.attributes.position;const v=new THREE.Vector3();for(let i=0;i<attr.count;i++){v.fromBufferAttribute(attr,i).applyMatrix4(o.matrixWorld);verts.push(v.x,v.y,v.z)}}});
 const nt=triangles(prop); const before=meshCount(prop);const result=batchStaticProp(prop);
 assert.equal(before,5);assert.equal(result.after,1);assert.equal(triangles(prop),nt);
 const m=prop.children[0] as THREE.Mesh;assert.equal(m.material,mat);assert.ok(m.castShadow&&m.receiveShadow);
 prop.updateWorldMatrix(true,true);const a=m.geometry.attributes.position;assert.equal(a.count,verts.length/3);
 for(let i=0;i<a.count;i++){const v=new THREE.Vector3().fromBufferAttribute(a,i).applyMatrix4(m.matrixWorld);assert.ok(v.distanceTo(new THREE.Vector3(...verts.slice(i*3,i*3+3) as [number,number,number]))<1e-5)}
});
test('do not merge transparent, custom shader, mismatched normals/layers, or dynamic mesh children',()=>{
 const prop=new THREE.Group(),geo=new THREE.BoxGeometry(1,1,1),mat=new THREE.MeshStandardMaterial(),transparent=new THREE.MeshStandardMaterial({transparent:true,opacity:.5});
 for(let i=0;i<2;i++){prop.add(new THREE.Mesh(geo,transparent))}
 const custom=new THREE.MeshStandardMaterial();custom.onBeforeCompile=()=>{};
 prop.add(new THREE.Mesh(geo,custom),new THREE.Mesh(geo,custom));
 const first=new THREE.Mesh(geo,mat),second=new THREE.Mesh(geo,mat);second.layers.set(2);prop.add(first,second);
 const dynamic=new THREE.Mesh(geo,mat);dynamic.userData.animated=true;prop.add(dynamic);
 assert.equal(batchStaticProp(prop).merged,0);assert.equal(meshCount(prop),7);
});
test('root-only sway still rotates rigid batched pieces together',()=>{
 const prop=new THREE.Group();const mat=new THREE.MeshBasicMaterial();
 for(let i=0;i<2;i++){let child=new THREE.Group();child.position.set(2*i,0,0);const m=new THREE.Mesh(new THREE.SphereGeometry(.2,6,4),mat);child.add(m);prop.add(child)}
 const original=triangles(prop);assert.equal(batchStaticProp(prop).merged,1);prop.rotation.z=.2;prop.updateWorldMatrix(true,true);
 assert.equal(triangles(prop),original);assert.equal(meshCount(prop),1);
});
