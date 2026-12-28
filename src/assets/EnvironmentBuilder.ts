import * as THREE from 'three';
import {visualBlend} from '../game/PerformanceBudget';
import { ProceduralTextureSet } from './ProceduralTextures';

export interface AnimatedFoliage {
  bambooCulms: THREE.InstancedMesh | null;
  bambooBaseTransforms: { x: number; y: number; z: number; sx: number; sy: number; leanZ: number; phase: number }[];
  grassMesh: THREE.InstancedMesh | null;
  fireflies: THREE.Points | null;
  fireflyBase: Float32Array | null;
  foregroundMeshes?: THREE.Object3D[];
  mistPlanes?: Array<{ mesh: THREE.Mesh; baseX: number; baseY: number; speed: number; phase: number }>;
  update: (time: number, windStrength: number, playerX?: number, dt?: number) => void;
}

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

// Shared wind shader uniforms updated once per frame for ALL instanced grass, bamboo leaves, and paddy stalks
const _windUniforms = {
  uTime: { value: 0 },
  uWind: { value: 0.7 },
};

// Cached reference to active ProceduralTextureSet so legacy 5-arg chapter calls automatically receive alpha-tested textures
let _activeTextures: ProceduralTextureSet | null = null;
export function setSharedFoliageTextures(textures: ProceduralTextureSet | null): void {
  _activeTextures = textures;
}

function hash1(i: number, seed = 1): number {
  const n = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453;
  return n - Math.floor(n);
}

/**
 * Injects smooth traveling GPU wind sway into MeshStandardMaterial while preserving full PBR lighting & shadows.
 */
function applyWindShader(mat: THREE.MeshStandardMaterial, bendAmplitude = 0.24, heightScale = 1.0): void {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = _windUniforms.uTime;
    shader.uniforms.uWind = _windUniforms.uWind;
    shader.vertexShader =
      `uniform float uTime;\nuniform float uWind;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        float hFactor = clamp(position.y / ${heightScale.toFixed(2)}, 0.0, 1.0);
        float bendPow = hFactor * hFactor;
        #ifdef USE_INSTANCING
          vec4 instWorld = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          float phase = instWorld.x * 0.42 + instWorld.z * 0.31;
        #else
          float phase = position.x * 0.5 + position.z * 0.35;
        #endif
        float gust = sin(uTime * (1.55 + uWind * 0.65) + phase) + sin(uTime * 2.9 + phase * 1.7) * 0.32;
        transformed.x += gust * ${bendAmplitude.toFixed(3)} * uWind * bendPow;
        transformed.z += cos(uTime * 1.25 + phase * 1.3) * ${(bendAmplitude * 0.45).toFixed(3)} * uWind * bendPow;
        `,
      );
  };
  mat.customProgramCacheKey = () => `nishi_wind_${bendAmplitude}_${heightScale}`;
}

/**
 * Builds a single multi-card crossed curved geometry (e.g. 3 intersecting arched quads)
 * so alpha-tested grass tufts & foliage clusters look dense and volumetric from every camera angle.
 */
function createCrossedCardGeometry(
  cardCount: number,
  width: number,
  height: number,
  archOut = 0.12,
  liftY = 0,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let vertOffset = 0;

  for (let c = 0; c < cardCount; c++) {
    const angle = (c / cardCount) * Math.PI + (c % 2) * 0.14;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const segY = 3;
    const hw = width * 0.5;

    for (let iy = 0; iy <= segY; iy++) {
      const v = iy / segY;
      const y = liftY + v * height;
      const bend = v * v * archOut;
      const taper = 1 - v * 0.12;

      for (let ix = 0; ix <= 1; ix++) {
        const u = ix;
        const lx = (u - 0.5) * 2 * hw * taper;
        const lz = bend;

        const wx = lx * cos - lz * sin;
        const wz = lx * sin + lz * cos;
        positions.push(wx, y, wz);
        // Gently upward-biased soft foliage normal to prevent harsh dark backface edges
        normals.push(-sin * 0.35, 0.88, cos * 0.35);
        uvs.push(u, v);
      }
    }

    for (let iy = 0; iy < segY; iy++) {
      const row0 = vertOffset + iy * 2;
      const row1 = row0 + 2;
      indices.push(row0, row0 + 1, row1, row0 + 1, row1 + 1, row1);
    }
    vertOffset += (segY + 1) * 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Creates a naturally curved, multi-segment bamboo culm with slightly swollen nodal rings.
 */
function createCurvedBambooCulmGeometry(): THREE.BufferGeometry {
  const radialSegs = 7;
  const heightSegs = 12;
  const geo = new THREE.CylinderGeometry(0.042, 0.082, 1.0, radialSegs, heightSegs, false);
  geo.translate(0, 0.5, 0);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    // Natural graceful parabolic bow toward the upper third of the bamboo stalk
    const curveX = y * y * 0.085;
    const curveZ = Math.sin(y * Math.PI) * 0.018;
    // Swollen bamboo nodal joints every ~1/5th height
    const nodePhase = (y * 5.0) % 1.0;
    const nodeBulge = Math.exp(-Math.pow((nodePhase - 0.5) * 14, 2)) * 0.14;
    const x = pos.getX(i) * (1 + nodeBulge) + curveX;
    const z = pos.getZ(i) * (1 + nodeBulge) + curveZ;
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds dense, realistic segmented bamboo groves with curved culms and multi-tiered
 * alpha-tested slender bamboo leaf clusters (replaces primitive triangular cones completely).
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
  _activeTextures = textures;
  const count = placements.length;

  const culmGeo = createCurvedBambooCulmGeometry();
  const culmMat = new THREE.MeshStandardMaterial({
    map: textures.bambooCulm,
    normalMap: textures.bambooCulmNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.52,
    metalness: 0.05,
  });
  applyWindShader(culmMat, 0.055, 1.0);

  const culmMesh = new THREE.InstancedMesh(culmGeo, culmMat, count);
  culmMesh.frustumCulled = false;

  // 3 leafy branch clusters per bamboo stalk (upper-mid, sub-crown, crown) using alpha-tested bamboo leaves
  const tiersPerCulm = 3;
  const totalClusters = count * tiersPerCulm;
  const leafGeo = createCrossedCardGeometry(3, 2.35, 1.95, 0.28, -0.35);
  const leafMat = new THREE.MeshStandardMaterial({
    map: textures.bambooLeafCluster,
    alphaTest: 0.36,
    side: THREE.DoubleSide,
    roughness: 0.68,
    metalness: 0.02,
  });
  applyWindShader(leafMat, 0.28, 1.8);

  const leafMesh = new THREE.InstancedMesh(leafGeo, leafMat, totalClusters);
  leafMesh.frustumCulled = false;

  const baseTransforms: { x: number; y: number; z: number; sx: number; sy: number; leanZ: number; phase: number }[] = [];

  for (let i = 0; i < count; i++) {
    const p = placements[i];
    const h = p.height ?? 7.8 + ((i * 37) % 55) * 0.1;
    const sx = 0.85 + ((i * 19) % 32) * 0.015;
    const leanZ = p.lean ?? (Math.sin(i * 4.3) * 0.13);
    const yaw = (i * 1.37) % (Math.PI * 2);
    const phase = i * 0.73;

    baseTransforms.push({ x: p.x, y: 0, z: p.z, sx, sy: h, leanZ, phase });

    _dummy.position.set(p.x, -0.1, p.z);
    _dummy.rotation.set(leanZ * 0.55, yaw, leanZ);
    _dummy.scale.set(sx, h, sx);
    _dummy.updateMatrix();
    culmMesh.setMatrixAt(i, _dummy.matrix);

    // Natural variation from young fresh bamboo green to weathered olive-ochre culms
    _color.setHSL(0.24 + (hash1(i, 1) - 0.5) * 0.08, 0.34, 0.32 + hash1(i, 2) * 0.16);
    culmMesh.setColorAt(i, _color);

    // Mount 3 staggered alpha-tested leafy branch tiers along the upper half of each stalk
    const tierHeights = [0.56, 0.76, 0.93];
    for (let t = 0; t < tiersPerCulm; t++) {
      const idx = i * tiersPerCulm + t;
      const frac = tierHeights[t];
      const curveOff = frac * frac * 0.085 * sx;
      const tipX = p.x - Math.sin(leanZ) * h * frac + Math.cos(yaw) * curveOff;
      const tipY = h * frac;
      const tipZ = p.z + Math.sin(leanZ * 0.55) * h * frac * 0.55 - Math.sin(yaw) * curveOff;
      const clusterScale = (0.78 + t * 0.18 + hash1(idx, 3) * 0.35);

      _dummy.position.set(tipX, tipY, tipZ);
      _dummy.rotation.set(
        (hash1(idx, 4) - 0.5) * 0.28,
        yaw + t * 2.1,
        leanZ * 0.8 + (hash1(idx, 5) - 0.5) * 0.24,
      );
      _dummy.scale.set(clusterScale, clusterScale * (0.9 + hash1(idx, 6) * 0.25), clusterScale);
      _dummy.updateMatrix();
      leafMesh.setMatrixAt(idx, _dummy.matrix);

      _color.setHSL(0.28 + (hash1(idx, 7) - 0.5) * 0.06, 0.36, 0.28 + t * 0.06 + hash1(idx, 8) * 0.1);
      leafMesh.setColorAt(idx, _color);
    }
  }

  culmMesh.instanceMatrix.needsUpdate = true;
  if (culmMesh.instanceColor) culmMesh.instanceColor.needsUpdate = true;
  leafMesh.instanceMatrix.needsUpdate = true;
  if (leafMesh.instanceColor) leafMesh.instanceColor.needsUpdate = true;

  scene.add(culmMesh);
  scene.add(leafMesh);

  return { culmMesh, leafMesh, baseTransforms };
}

/**
 * Rebuilt instanced organic village grass using 3-card alpha-tested slender grass blade clusters
 * with GPU wind waves (completely removes primitive cone grass).
 */
export function buildInstancedGrass(
  scene: THREE.Scene,
  xMin: number,
  xMax: number,
  count: number,
  zBands: Array<[number, number]>,
  textures?: ProceduralTextureSet,
): THREE.InstancedMesh {
  const tex = textures ?? _activeTextures;
  const geo = createCrossedCardGeometry(3, 0.72, 0.74, 0.16, 0);
  const mat = new THREE.MeshStandardMaterial({
    map: tex?.grassBladeCluster ?? null,
    color: tex ? 0xdbe6cf : 0x2a4826,
    alphaTest: 0.34,
    side: THREE.DoubleSide,
    roughness: 0.82,
    metalness: 0.02,
  });
  applyWindShader(mat, 0.16, 0.74);

  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false;

  for (let i = 0; i < count; i++) {
    const t = hash1(i, 1);
    const t2 = hash1(i, 2);
    const band = zBands[i % zBands.length];
    const x = xMin + t * (xMax - xMin);
    const z = band[0] + t2 * (band[1] - band[0]);

    // Natural clumping + randomized height/width
    const clumpBoost = Math.sin(x * 0.75 + z * 1.1) * 0.22;
    const sW = 0.72 + hash1(i, 3) * 0.65;
    const sH = 0.62 + hash1(i, 4) * 0.85 + clumpBoost;

    _dummy.position.set(x, -0.04, z);
    _dummy.rotation.set((hash1(i, 5) - 0.5) * 0.16, hash1(i, 6) * Math.PI * 2, (hash1(i, 7) - 0.5) * 0.16);
    _dummy.scale.set(sW, Math.max(0.42, sH), sW);
    _dummy.updateMatrix();
    mesh.setMatrixAt(i, _dummy.matrix);

    // Rich green, damp moss, and dry ochre-brown blade cluster variation
    const isDry = i % 7 === 0;
    if (isDry) {
      _color.setHSL(0.14 + hash1(i, 8) * 0.04, 0.32, 0.34 + hash1(i, 9) * 0.1);
    } else {
      _color.setHSL(0.26 + (hash1(i, 8) - 0.5) * 0.08, 0.34, 0.34 + hash1(i, 9) * 0.18);
    }
    mesh.setColorAt(i, _color);
  }

  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  scene.add(mesh);
  return mesh;
}

/**
 * Soft glowing monsoon fireflies using radial CanvasTexture sprites (no square particles!).
 */
export function buildFireflies(
  scene: THREE.Scene,
  xMin: number,
  xMax: number,
  count: number,
  textures?: ProceduralTextureSet,
): { points: THREE.Points; basePositions: Float32Array } {
  const tex = textures ?? _activeTextures;
  const positions = new Float32Array(count * 3);
  const basePositions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const x = xMin + Math.random() * (xMax - xMin);
    const y = 0.55 + Math.random() * 2.9;
    const z = -9 + Math.random() * 13;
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
    color: 0xe2ff94,
    map: tex?.fireflyGlow ?? null,
    size: 0.38,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  scene.add(points);
  return { points, basePositions };
}

/**
 * Rebuilt organic floating water hyacinth rosettes (কচুরিপানা) using alpha-tested leaf rosettes.
 */
export function buildWaterHyacinths(
  scene: THREE.Scene,
  centerX: number,
  centerZ: number,
  spreadX: number,
  spreadZ: number,
  waterY: number,
  count = 28,
  textures?: ProceduralTextureSet,
): THREE.InstancedMesh {
  const tex = textures ?? _activeTextures;
  const geo = new THREE.PlaneGeometry(0.92, 0.92);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshStandardMaterial({
    map: tex?.waterHyacinthTex ?? null,
    color: 0xd2e4cc,
    alphaTest: 0.3,
    roughness: 0.45,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false;
  for (let i = 0; i < count; i++) {
    const rx = (hash1(i, 11) - 0.5) * spreadX;
    const rz = (hash1(i, 12) - 0.5) * spreadZ;
    const s = 0.65 + hash1(i, 13) * 0.72;
    _dummy.position.set(centerX + rx, waterY + 0.035 + (i % 3) * 0.008, centerZ + rz);
    _dummy.rotation.set(0, hash1(i, 14) * Math.PI * 2, 0);
    _dummy.scale.set(s, 1, s * (0.85 + hash1(i, 15) * 0.3));
    _dummy.updateMatrix();
    mesh.setMatrixAt(i, _dummy.matrix);
    _color.setHSL(0.28 + (hash1(i, 16) - 0.5) * 0.05, 0.35, 0.38 + hash1(i, 17) * 0.14);
    mesh.setColorAt(i, _color);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  scene.add(mesh);
  return mesh;
}

/**
 * Rebuilt organic multi-material village terrain:
 * - Keeps the walkable village path (|z| <= 2.3) accurately flush at y=0 for collision & character grounding.
 * - Gently undulates grassy embankments, ditches, and outer fields for natural depth.
 * - Blends muddy walking road, grassy verges, dark damp embankment soil, and subtle rain wetness
 *   via vertex colors + procedural normal/roughness variation (no flat repetitive plane!).
 */
export function buildOrganicTerrain(
  textures: ProceduralTextureSet,
  options: {
    width: number;
    depth: number;
    centerX: number;
    centerZ?: number;
    pathCenterZ?: number;
    pathHalfWidth?: number;
    pondSlopeLeftX?: number;
    pondSlopeRightX?: number;
    wetness?: number;
    segmentsX?: number;
    segmentsZ?: number;
  },
): THREE.Mesh {
  const {
    width,
    depth,
    centerX,
    centerZ = -6,
    pathCenterZ = 0,
    pathHalfWidth = 2.15,
    pondSlopeLeftX,
    pondSlopeRightX,
    wetness = 0.55,
    segmentsX = 56,
    segmentsZ = 28,
  } = options;

  const geo = new THREE.PlaneGeometry(width, depth, segmentsX, segmentsZ);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cMud = new THREE.Color(0x6b5a48);
  const cWetMud = new THREE.Color(0x3a342c);
  const cGrass = new THREE.Color(0x4a633b);
  const cDeepGrass = new THREE.Color(0x283a24);
  const cTmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i);
    const lz = pos.getZ(i);
    const wx = lx + centerX;
    const wz = lz + centerZ;

    // Gentle meandering village path center line
    const meander = Math.sin(wx * 0.085) * 0.35;
    const distFromPath = Math.abs(wz - (pathCenterZ + meander));
    const pathBlend = THREE.MathUtils.smoothstep(distFromPath, pathHalfWidth * 0.72, pathHalfWidth * 1.95);

    // Organic terrain relief outside the walkable trail (zero displacement on walkable path!)
    let y = 0;
    if (pathBlend > 0.01) {
      const hill =
        Math.sin(wx * 0.14 + wz * 0.18) * 0.24 +
        Math.cos(wx * 0.31 - wz * 0.22) * 0.12 +
        Math.sin(wx * 0.63 + wz * 0.51) * 0.05;
      // Subtle raised village bank behind path and gentle dip in foreground ditch
      const bankLift = wz < -4 ? Math.min(0.65, (-wz - 4) * 0.038) : wz > 4.5 ? -0.16 : 0;
      y = (hill + bankLift) * pathBlend;
    }

    // Natural pond/riverbank embankment slope at channel edges
    if (pondSlopeLeftX !== undefined && wx > pondSlopeLeftX - 3.0) {
      const slopeT = THREE.MathUtils.clamp((wx - (pondSlopeLeftX - 3.0)) / 3.0, 0, 1);
      // Keep narrow bridge approach at z near 0 higher
      const bridgeMask = THREE.MathUtils.smoothstep(Math.abs(wz), 1.1, 2.6);
      y -= slopeT * slopeT * 0.78 * (0.22 + 0.78 * bridgeMask);
    }
    if (pondSlopeRightX !== undefined && wx < pondSlopeRightX + 3.0) {
      const slopeT = THREE.MathUtils.clamp((pondSlopeRightX + 3.0 - wx) / 3.0, 0, 1);
      const bridgeMask = THREE.MathUtils.smoothstep(Math.abs(wz), 1.1, 2.6);
      y -= slopeT * slopeT * 0.78 * (0.22 + 0.78 * bridgeMask);
    }

    pos.setY(i, y);

    // Multi-material vertex color blending (mud road -> wet ruts -> grassy verge -> deep dark foliage soil)
    const patchNoise = 0.5 + 0.5 * Math.sin(wx * 0.38 + wz * 0.44) * Math.cos(wx * 0.19 - wz * 0.27);
    const mudTone = cTmp.copy(cMud).lerp(cWetMud, patchNoise * 0.55 + wetness * 0.22);
    const grassTone = new THREE.Color().copy(cGrass).lerp(cDeepGrass, THREE.MathUtils.clamp((-wz - 2) / 18, 0, 0.75) + patchNoise * 0.25);
    mudTone.lerp(grassTone, pathBlend);

    colors[i * 3] = mudTone.r;
    colors[i * 3 + 1] = mudTone.g;
    colors[i * 3 + 2] = mudTone.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  // Scale texture repeat proportionally to world meters so texel density stays consistent
  const mudMap = textures.mudRoad.clone();
  mudMap.needsUpdate = true;
  mudMap.wrapS = THREE.RepeatWrapping; mudMap.wrapT = THREE.RepeatWrapping;
  mudMap.repeat.set(Math.max(2, width / 3.5), Math.max(2, depth / 3.5));
  const mudNrm = textures.mudNormal.clone();
  mudNrm.needsUpdate = true;
  mudNrm.wrapS = THREE.RepeatWrapping; mudNrm.wrapT = THREE.RepeatWrapping;
  mudNrm.repeat.copy(mudMap.repeat);
  const mudRgh = textures.mudRoughness.clone();
  mudRgh.needsUpdate = true;
  mudRgh.wrapS = THREE.RepeatWrapping; mudRgh.wrapT = THREE.RepeatWrapping;
  mudRgh.repeat.copy(mudMap.repeat);
  const mat = new THREE.MeshStandardMaterial({
    map: mudMap,
    normalMap: mudNrm,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: mudRgh,
    roughness: Math.max(0.82, 0.95 - wetness * 0.13),
    metalness: 0,
    envMapIntensity: 0.12,
    vertexColors: true,
  });

  // Subtle world-space anti-tiling break-up shader so terrain never looks repetitive
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      `varying vec3 vTerrainWorld;\n` +
      shader.vertexShader.replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>\nvTerrainWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );
    shader.fragmentShader =
      `varying vec3 vTerrainWorld;\n` +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
        #include <color_fragment>
        float macro = sin(vTerrainWorld.x * 0.17 + vTerrainWorld.z * 0.23) * cos(vTerrainWorld.x * 0.09 - vTerrainWorld.z * 0.14);
        diffuseColor.rgb *= (0.88 + macro * 0.14);
        `,
      );
  };
  mat.customProgramCacheKey = () => 'nishi_organic_terrain_v1';

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(centerX, 0, centerZ);
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Instanced scattered stones and fallen leaves along muddy village path edges.
 */
export function buildGroundDetails(
  scene: THREE.Scene,
  textures: ProceduralTextureSet,
  xMin: number,
  xMax: number,
  stoneCount = 55,
  leafCount = 90,
): THREE.Group {
  const group = new THREE.Group();

  // Scattered mossy path stones
  const stoneGeo = new THREE.DodecahedronGeometry(0.11, 0);
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x3a4038,
    roughness: 1,
    metalness: 0,
    flatShading: true,
    envMapIntensity: 0.1,
  });
  const stones = new THREE.InstancedMesh(stoneGeo, stoneMat, stoneCount);
  stones.frustumCulled = false;
  for (let i = 0; i < stoneCount; i++) {
    const x = xMin + hash1(i, 21) * (xMax - xMin);
    const side = i % 2 === 0 ? -1 : 1;
    const z = side < 0 ? -(1.55 + hash1(i, 22) * 2.4) : (1.55 + hash1(i, 22) * 1.05);
    const sx = 0.5 + hash1(i, 23) * 0.5;
    const sy = 0.35 + hash1(i, 24) * 0.45;
    _dummy.position.set(x, sy * 0.05, z);
    _dummy.rotation.set(hash1(i, 25), hash1(i, 26) * 3, hash1(i, 27));
    _dummy.scale.set(sx, sy, sx * (0.7 + hash1(i, 28) * 0.5));
    _dummy.updateMatrix();
    stones.setMatrixAt(i, _dummy.matrix);
    _color.setHSL(0.25, 0.18, 0.16 + hash1(i, 29) * 0.10);
    stones.setColorAt(i, _color);
  }
  stones.instanceMatrix.needsUpdate = true;
  if (stones.instanceColor) stones.instanceColor.needsUpdate = true;
  group.add(stones);

  // Fallen damp leaves scattered across mud & verges
  const leafGeo = new THREE.PlaneGeometry(0.18, 0.11);
  leafGeo.rotateX(-Math.PI / 2);
  const leafMat = new THREE.MeshStandardMaterial({
    map: textures.fallingLeaf,
    alphaTest: 0.3,
    roughness: 0.65,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const leaves = new THREE.InstancedMesh(leafGeo, leafMat, leafCount);
  leaves.frustumCulled = false;
  for (let i = 0; i < leafCount; i++) {
    const x = xMin + hash1(i, 31) * (xMax - xMin);
    const z = -3.8 + hash1(i, 32) * 7.2;
    const s = 0.6 + hash1(i, 33) * 0.9;
    _dummy.position.set(x, 0.022, z);
    _dummy.rotation.set(0, hash1(i, 34) * Math.PI * 2, 0);
    _dummy.scale.set(s, 1, s);
    _dummy.updateMatrix();
    leaves.setMatrixAt(i, _dummy.matrix);
    _color.setHSL(0.1 + hash1(i, 35) * 0.14, 0.35, 0.25 + hash1(i, 36) * 0.16);
    leaves.setColorAt(i, _color);
  }
  leaves.instanceMatrix.needsUpdate = true;
  if (leaves.instanceColor) leaves.instanceColor.needsUpdate = true;
  group.add(leaves);

  scene.add(group);
  return group;
}

/**
 * Instanced swaying rural Bangladeshi paddy field (ধান ক্ষেত) for background/midground storytelling.
 */
export function buildPaddyField(
  scene: THREE.Scene,
  textures: ProceduralTextureSet,
  xMin: number,
  xMax: number,
  zMin: number,
  zMax: number,
  count = 220,
): THREE.InstancedMesh {
  const geo = createCrossedCardGeometry(2, 0.95, 1.05, 0.22, 0);
  const mat = new THREE.MeshStandardMaterial({
    map: textures.grassBladeCluster,
    color: 0xaab86c,
    alphaTest: 0.35,
    side: THREE.DoubleSide,
    roughness: 0.78,
  });
  applyWindShader(mat, 0.22, 1.05);

  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false;
  for (let i = 0; i < count; i++) {
    const x = xMin + hash1(i, 41) * (xMax - xMin);
    const z = zMin + hash1(i, 42) * (zMax - zMin);
    const s = 0.85 + hash1(i, 43) * 0.55;
    _dummy.position.set(x, -0.05, z);
    _dummy.rotation.set(0, hash1(i, 44) * Math.PI * 2, 0);
    _dummy.scale.set(s, s * (0.9 + hash1(i, 45) * 0.3), s);
    _dummy.updateMatrix();
    mesh.setMatrixAt(i, _dummy.matrix);
    _color.setHSL(0.18 + hash1(i, 46) * 0.08, 0.36, 0.34 + hash1(i, 47) * 0.14);
    mesh.setColorAt(i, _color);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  scene.add(mesh);
  return mesh;
}

/**
 * Localized low-lying mist banks drifting over village ponds, riverbanks, bamboo forests,
 * and damp abandoned courtyards (creates true depth layers without opaque gray fog).
 */
export function buildLocalizedMist(
  scene: THREE.Scene,
  textures: ProceduralTextureSet,
  zones: Array<{ x: number; y?: number; z: number; width?: number; height?: number; opacity?: number }>,
): Array<{ mesh: THREE.Mesh; baseX: number; baseY: number; speed: number; phase: number }> {
  const result: Array<{ mesh: THREE.Mesh; baseX: number; baseY: number; speed: number; phase: number }> = [];
  zones.forEach((zone, idx) => {
    const mat = new THREE.MeshBasicMaterial({
      map: textures.mistPuff,
      color: 0x8fb0c7,
      transparent: true,
      opacity: zone.opacity ?? 0.36,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const geo = new THREE.PlaneGeometry(zone.width ?? 14, zone.height ?? 3.4);
    const mesh = new THREE.Mesh(geo, mat);
    const baseY = zone.y ?? 1.15;
    mesh.position.set(zone.x, baseY, zone.z);
    mesh.renderOrder = 3;
    scene.add(mesh);
    result.push({
      mesh,
      baseX: zone.x,
      baseY,
      speed: 0.18 + (idx % 3) * 0.08,
      phase: idx * 1.4,
    });
  });
  return result;
}

/**
 * Distant moonlit Bangladeshi tree-line & horizon silhouette so the world has deep cinematic layers.
 */
export function buildDistantHorizon(
  scene: THREE.Scene,
  xMin: number,
  xMax: number,
  zDepth = -26,
): THREE.Group {
  const group = new THREE.Group();
  const width = xMax - xMin + 40;
  const centerX = (xMin + xMax) * 0.5;

  // Create organic rolling treeline canvas silhouette with palm & banyan crowns
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 1024, 256);

  ctx.fillStyle = '#08121c';
  ctx.beginPath();
  ctx.moveTo(0, 256);
  for (let x = 0; x <= 1024; x += 12) {
    const mound =
      Math.sin(x * 0.018) * 32 +
      Math.sin(x * 0.052) * 20 +
      Math.cos(x * 0.11) * 11;
    ctx.lineTo(x, 148 - mound);
  }
  ctx.lineTo(1024, 256);
  ctx.closePath();
  ctx.fill();

  // Distant coconut palm & village roofline silhouettes rising from the treeline
  for (let i = 0; i < 18; i++) {
    const px = 35 + i * 56 + hash1(i, 70) * 24;
    const py = 58 + hash1(i, 71) * 55;
    ctx.strokeStyle = '#07111a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(px, 195);
    ctx.quadraticCurveTo(px + 6, (195 + py) * 0.5, px + 3, py);
    ctx.stroke();
    for (let f = 0; f < 6; f++) {
      const a = (f / 6) * Math.PI * 2;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px + 3, py);
      ctx.quadraticCurveTo(px + Math.cos(a) * 15, py + Math.sin(a) * 8 - 4, px + Math.cos(a) * 24, py + Math.sin(a) * 14 + 8);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(Math.max(2, Math.round(width / 42)), 1);
  tex.colorSpace = THREE.SRGBColorSpace;

  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    fog: true,
  });

  const ridge = new THREE.Mesh(new THREE.PlaneGeometry(width, 16), mat);
  ridge.position.set(centerX, 6.2, zDepth);
  group.add(ridge);

  scene.add(group);
  return group;
}

/**
 * Foreground parallax silhouette clusters (tall grass, roots, dark foliage at z = +3.5 to +5.2)
 * that give INSIDE / Little Nightmares 2.5D cinematic framing and fade gently when Arif passes behind them.
 */
export function buildForegroundParallax(
  scene: THREE.Scene,
  textures: ProceduralTextureSet,
  xMin: number,
  xMax: number,
  count = 14,
): THREE.Object3D[] {
  const meshes: THREE.Object3D[] = [];
  const geo = createCrossedCardGeometry(2, 1.55, 1.45, 0.22, 0);

  for (let i = 0; i < count; i++) {
    const x = xMin + ((i + 0.35) / count) * (xMax - xMin) + (hash1(i, 81) - 0.5) * 2.2;
    const z = 3.7 + hash1(i, 82) * 1.45;
    const mat = new THREE.MeshStandardMaterial({
      map: i % 3 === 0 ? textures.bambooLeafCluster : textures.grassBladeCluster,
      color: 0x132018, // dark foreground framing silhouette
      alphaTest: 0.28,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      roughness: 0.9,
    });
    applyWindShader(mat, 0.2, 1.45);
    const m = new THREE.Mesh(geo, mat);
    const s = 0.5 + hash1(i, 83) * 0.25;
    m.position.set(x, -0.35, z);
    m.rotation.y = hash1(i, 84) * Math.PI;
    m.scale.set(s, s * 1.1, s);
    m.userData.fgX = x;
    scene.add(m);
    meshes.push(m);
  }
  return meshes;
}

export function createFoliageAnimator(
  bambooCulms: THREE.InstancedMesh | null,
  bambooBaseTransforms: { x: number; y: number; z: number; sx: number; sy: number; leanZ: number; phase: number }[],
  grassMesh: THREE.InstancedMesh | null,
  fireflies: THREE.Points | null,
  fireflyBase: Float32Array | null,
  extras?: {
    foregroundMeshes?: THREE.Object3D[];
    mistPlanes?: Array<{ mesh: THREE.Mesh; baseX: number; baseY: number; speed: number; phase: number }>;
  },
): AnimatedFoliage {
  const foregroundMeshes = extras?.foregroundMeshes ?? [];
  const mistPlanes = extras?.mistPlanes ?? [];

  return {
    bambooCulms,
    bambooBaseTransforms,
    grassMesh,
    fireflies,
    fireflyBase,
    foregroundMeshes,
    mistPlanes,
    update(time: number, windStrength: number, playerX?: number, dt = 1/60) {
      // Drive GPU vertex wind across ALL grass, bamboo culms, bamboo leaves & paddy stalks in O(1)
      _windUniforms.uTime.value = time;
      _windUniforms.uWind.value = Math.max(0.25, windStrength);

      // Animate glowing fireflies smoothly with natural pulsing opacity
      if (fireflies && fireflyBase) {
        const pos = fireflies.geometry.attributes.position as THREE.BufferAttribute;
        const count = fireflyBase.length / 3;
        for (let i = 0; i < count; i++) {
          const bx = fireflyBase[i * 3];
          const by = fireflyBase[i * 3 + 1];
          const bz = fireflyBase[i * 3 + 2];
          pos.setXYZ(
            i,
            bx + Math.sin(time * 0.85 + i * 1.7) * 0.65,
            by + Math.sin(time * 1.35 + i * 2.3) * 0.38,
            bz + Math.cos(time * 0.75 + i * 1.1) * 0.45,
          );
        }
        pos.needsUpdate = true;
        const mat = fireflies.material as THREE.PointsMaterial;
        mat.opacity = 0.62 + Math.sin(time * 2.4) * 0.24;
      }

      // Gently drift localized mist banks
      for (let i = 0; i < mistPlanes.length; i++) {
        const mp = mistPlanes[i];
        mp.mesh.position.x = mp.baseX + Math.sin(time * mp.speed + mp.phase) * 2.8;
        mp.mesh.position.y = mp.baseY + Math.sin(time * 0.45 + mp.phase) * 0.16;
      }

      // Smoothly fade foreground parallax silhouettes when Arif passes directly behind them
      if (playerX !== undefined && foregroundMeshes.length > 0) {
        const blend=visualBlend(.12,dt);
        for (let i = 0; i < foregroundMeshes.length; i++) {
          const m = foregroundMeshes[i] as THREE.Mesh;
          const dist = Math.abs((m.userData.fgX as number) - playerX);
          const targetOpacity = dist < 2.2 ? THREE.MathUtils.lerp(0.22, 0.92, dist / 2.2) : 0.92;
          const mat = m.material as THREE.MeshStandardMaterial;
          if (mat && Math.abs(mat.opacity - targetOpacity) > 0.01) {
            mat.opacity = THREE.MathUtils.lerp(mat.opacity, targetOpacity, blend);
          }
        }
      }
    },
  };
}
