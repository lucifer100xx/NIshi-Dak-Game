import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export interface BatchResult { before: number; after: number; merged: number }

/**
 * Join rigid, opaque mesh pieces within an explicitly opted-in prop, not the world.
 * The prop's own transform and frustum remain intact (including root-only animation).
 * Materials, UVs, triangle winding, layers, draw order and cast/receive flags are
 * retained. Never batch skeletons, transparent pieces, custom shader materials,
 * morphs, instanced meshes, or independently animated/interactive objects.
 */
export function batchStaticProp(root: THREE.Group): BatchResult {
  root.updateWorldMatrix(true, true);
  const inverseRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map<string, THREE.Mesh[]>();
  let before = 0;
  root.traverseVisible((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    before++;
    if (obj instanceof THREE.SkinnedMesh || obj instanceof THREE.InstancedMesh || obj.children.length ||
        Array.isArray(obj.material) || obj.customDepthMaterial || obj.customDistanceMaterial ||
        Object.keys(obj.userData).length || obj.morphTargetInfluences?.length) return;
    const material = obj.material;
    if (material.transparent || !material.visible || material.opacity !== 1 ||
        material.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile ||
        !(material instanceof THREE.MeshStandardMaterial || material instanceof THREE.MeshBasicMaterial ||
          material instanceof THREE.MeshLambertMaterial || material instanceof THREE.MeshPhongMaterial) ||
        (material instanceof THREE.MeshPhysicalMaterial && material.transmission > 0)) return;
    if (!obj.frustumCulled || obj.matrixWorld.determinant() * inverseRoot.determinant() <= 0) return;
    const geometry = obj.geometry;
    if (!geometry.getAttribute('position') || Object.keys(geometry.morphAttributes).length ||
        geometry.drawRange.start !== 0 || geometry.drawRange.count !== Infinity) return;
    const attrs = Object.keys(geometry.attributes).sort().map((name) => {
      const a = geometry.attributes[name];
      return a instanceof THREE.BufferAttribute
        ? [name, a.itemSize, a.normalized, a.array.constructor.name].join(':')
        : 'interleaved';
    });
    if (attrs.includes('interleaved')) return;
    const key = [material.uuid, obj.castShadow, obj.receiveShadow, obj.layers.mask,
      obj.renderOrder, Boolean(geometry.index), attrs.join(',')].join('|');
    const list = buckets.get(key) ?? [];
    list.push(obj); buckets.set(key,list);
  });
  let removed = 0;
  const originals = new Set<THREE.BufferGeometry>();
  for (const meshes of buckets.values()) {
    if (meshes.length < 2) continue;
    const copies = meshes.map((m) => m.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverseRoot,m.matrixWorld)));
    const merged = mergeGeometries(copies,false);
    for (const g of copies) g.dispose();
    if (!merged) continue;
    merged.computeBoundingBox(); merged.computeBoundingSphere();
    const first = meshes[0];
    const batch = new THREE.Mesh(merged,first.material);
    batch.name = 'Rigid prop batch';
    batch.castShadow=first.castShadow;batch.receiveShadow=first.receiveShadow;
    batch.layers.mask=first.layers.mask;batch.renderOrder=first.renderOrder;
    for (const m of meshes) {
      originals.add(m.geometry);
      m.removeFromParent();
    }
    root.add(batch);
    removed+=meshes.length-1;
  }
  // Remove GPU-side resources of detached geometry only if no remaining
  // mesh in the scene references it. Geometry objects remain valid for
  // any external shared cache and can be uploaded again later.
  let sceneRoot: THREE.Object3D = root;
  while (sceneRoot.parent) sceneRoot=sceneRoot.parent;
  sceneRoot.traverse(o=>{if(o instanceof THREE.Mesh)originals.delete(o.geometry)});
  for(const geometry of originals)geometry.dispose();
  return {before,after:before-removed,merged:removed};
}
