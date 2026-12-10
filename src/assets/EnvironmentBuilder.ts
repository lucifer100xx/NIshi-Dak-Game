import * as THREE from 'three';
import { ProceduralTextureSet } from './ProceduralTextures';

export interface AnimatedFoliage {
  bambooCulms: THREE.InstancedMesh | null;
  bambooBaseTransforms: { x: number; y: number; z: number; sx: number; sy: number; leanZ: number; phase: number }[];
  grassMesh: THREE.InstancedMesh | null;
  fireflies: THREE.Points | null;
  fireflyBase: Float32Array | null;
  update: (time: number, windStrength: number) => void;
}

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

/**
 * Generates high-density instanced bamboo groves, swaying roadside grass,
 * water hyacinths, and glowing monsoon fireflies with minimal draw calls.
 */
export function buildInstancedBambooGrove(
  scene: THREE.Scene,
  textures: ProceduralTextureSet,
  placements: Array<{ x: number; z: number; height?: number; lean?: number }>,
): {
  culmMesh: THREE.InstancedMesh;
  leafMesh: THREE.InstancedMesh;
  baseTransforms: { x: number; y: number; z: number; sx: number; sy: number; leanZ: number; phase: number }[];
} {
  const count = placements.length;
  const culmGeo = new THREE.CylinderGeometry(0.055, 0.095, 1, 6);
  culmGeo.translate(0, 0.5, 0);
  const culmMat = new THREE.MeshStandardMaterial({
    map: textures.bambooCulm,
    roughness: 0.65,
    metalness: 0.04,
  });

  const culmMesh = new THREE.InstancedMesh(culmGeo, culmMat, count);
  culmMesh.frustumCulled = false;

  const leafGeo = new THREE.ConeGeometry(0.85, 2.2, 5);
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x162b1c,
    roughness: 0.82,
  });
  const leafMesh = new THREE.InstancedMesh(leafGeo, leafMat, count);
  leafMesh.frustumCulled = false;

  const baseTransforms: { x: number; y: number; z: number; sx: number; sy: number; leanZ: number; phase: number }[] = [];

  for (let i = 0; i < count; i++) {
    const p = placements[i];
    const h = p.height ?? 7.5 + ((i * 37) % 55) * 0.1;
    const sx = 0.85 + ((i * 19) % 30) * 0.012;
    const leanZ = p.lean ?? (Math.sin(i * 4.3) * 0.12);
    const phase = i * 0.73;

    baseTransforms.push({ x: p.x, y: 0, z: p.z, sx, sy: h, leanZ, phase });

    _dummy.position.set(p.x, 0, p.z);
    _dummy.rotation.set(leanZ * 0.6, (i * 1.1) % (Math.PI * 2), leanZ);
    _dummy.scale.set(sx, h, sx);
    _dummy.updateMatrix();
    culmMesh.setMatrixAt(i, _dummy.matrix);

    // Subtle color tint variation per bamboo stalk
    _color.setHSL(0.28 + ((i % 7) - 3) * 0.012, 0.28, 0.24 + (i % 5) * 0.025);
    culmMesh.setColorAt(i, _color);

    // Canopy tuft near top of culm
    _dummy.position.set(p.x - Math.sin(leanZ) * h * 0.75, h * 0.82, p.z + Math.sin(leanZ * 0.6) * h * 0.4);
    _dummy.rotation.set(0, i * 0.9, leanZ * 1.1);
    _dummy.scale.set(0.8 + (i % 4) * 0.22, 0.9 + (i % 3) * 0.2, 0.8 + (i % 4) * 0.22);
    _dummy.updateMatrix();
    leafMesh.setMatrixAt(i, _dummy.matrix);
    _color.setHSL(0.32, 0.32, 0.12 + (i % 4) * 0.02);
    leafMesh.setColorAt(i, _color);
  }

  culmMesh.instanceMatrix.needsUpdate = true;
  if (culmMesh.instanceColor) culmMesh.instanceColor.needsUpdate = true;
  leafMesh.instanceMatrix.needsUpdate = true;
  if (leafMesh.instanceColor) leafMesh.instanceColor.needsUpdate = true;

  scene.add(culmMesh);
  scene.add(leafMesh);

  return { culmMesh, leafMesh, baseTransforms };
}

export function buildInstancedGrass(
  scene: THREE.Scene,
  xMin: number,
  xMax: number,
  count: number,
  zBands: Array<[number, number]>,
): THREE.InstancedMesh {
  const geo = new THREE.ConeGeometry(0.08, 0.72, 4);
  geo.translate(0, 0.36, 0);
  const mat = new THREE.MeshStandardMaterial({
    color: 0x1b3021,
    roughness: 0.9,
  });

  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false;

  for (let i = 0; i < count; i++) {
    const t = Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1);
    const t2 = Math.abs((Math.sin(i * 78.233) * 19341.123) % 1);
    const band = zBands[i % zBands.length];
    const x = xMin + t * (xMax - xMin);
    const z = band[0] + t2 * (band[1] - band[0]);
    const s = 0.65 + (i % 5) * 0.22;

    _dummy.position.set(x, 0, z);
    _dummy.rotation.set(Math.sin(i) * 0.22, i * 1.4, Math.cos(i) * 0.22);
    _dummy.scale.set(s, s * (0.9 + (i % 4) * 0.2), s);
    _dummy.updateMatrix();
    mesh.setMatrixAt(i, _dummy.matrix);

    _color.setHSL(0.32 + ((i % 5) - 2) * 0.015, 0.3, 0.14 + (i % 4) * 0.025);
    mesh.setColorAt(i, _color);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  scene.add(mesh);
  return mesh;
}

export function buildFireflies(
  scene: THREE.Scene,
  xMin: number,
  xMax: number,
  count: number,
): { points: THREE.Points; basePositions: Float32Array } {
  const positions = new Float32Array(count * 3);
  const basePositions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const x = xMin + Math.random() * (xMax - xMin);
    const y = 0.65 + Math.random() * 2.8;
    const z = -9 + Math.random() * 14;
    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
    basePositions[i * 3] = x;
    basePositions[i * 3 + 1] = y;
    basePositions[i * 3 + 2] = z;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xd8ff8a,
    size: 0.14,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  scene.add(points);
  return { points, basePositions };
}

export function buildWaterHyacinths(
  scene: THREE.Scene,
  centerX: number,
  centerZ: number,
  spreadX: number,
  spreadZ: number,
  waterY: number,
  count = 28,
): THREE.InstancedMesh {
  const geo = new THREE.CylinderGeometry(0.28, 0.22, 0.08, 7);
  const mat = new THREE.MeshStandardMaterial({ color: 0x1c3d25, roughness: 0.75 });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false;
  for (let i = 0; i < count; i++) {
    const rx = (Math.sin(i * 9.7) * 0.5) * spreadX;
    const rz = (Math.cos(i * 13.3) * 0.5) * spreadZ;
    const s = 0.6 + (i % 5) * 0.2;
    _dummy.position.set(centerX + rx, waterY + 0.03, centerZ + rz);
    _dummy.rotation.set(0, i * 0.7, 0);
    _dummy.scale.set(s, 1, s * 0.85);
    _dummy.updateMatrix();
    mesh.setMatrixAt(i, _dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  scene.add(mesh);
  return mesh;
}

export function createFoliageAnimator(
  bambooCulms: THREE.InstancedMesh | null,
  bambooBaseTransforms: { x: number; y: number; z: number; sx: number; sy: number; leanZ: number; phase: number }[],
  grassMesh: THREE.InstancedMesh | null,
  fireflies: THREE.Points | null,
  fireflyBase: Float32Array | null,
): AnimatedFoliage {
  return {
    bambooCulms,
    bambooBaseTransforms,
    grassMesh,
    fireflies,
    fireflyBase,
    update(time: number, windStrength: number) {
      if (bambooCulms && bambooBaseTransforms.length > 0) {
        for (let i = 0; i < bambooBaseTransforms.length; i++) {
          const b = bambooBaseTransforms[i];
          const sway = Math.sin(time * (1.2 + windStrength * 0.6) + b.phase) * 0.045 * windStrength;
          _dummy.position.set(b.x, b.y, b.z);
          _dummy.rotation.set(b.leanZ * 0.6 + sway * 0.4, (i * 1.1) % (Math.PI * 2), b.leanZ + sway);
          _dummy.scale.set(b.sx, b.sy, b.sx);
          _dummy.updateMatrix();
          bambooCulms.setMatrixAt(i, _dummy.matrix);
        }
        bambooCulms.instanceMatrix.needsUpdate = true;
      }

      if (fireflies && fireflyBase) {
        const pos = fireflies.geometry.attributes.position as THREE.BufferAttribute;
        const count = fireflyBase.length / 3;
        for (let i = 0; i < count; i++) {
          const bx = fireflyBase[i * 3];
          const by = fireflyBase[i * 3 + 1];
          const bz = fireflyBase[i * 3 + 2];
          pos.setXYZ(
            i,
            bx + Math.sin(time * 0.9 + i * 1.7) * 0.6,
            by + Math.sin(time * 1.4 + i * 2.3) * 0.35,
            bz + Math.cos(time * 0.8 + i * 1.1) * 0.45,
          );
        }
        pos.needsUpdate = true;
      }
    },
  };
}
