import * as THREE from 'three';
import { AssetManager } from './AssetManager';
import { ProceduralTextureSet } from './ProceduralTextures';

export interface LanternRig {
  group: THREE.Group;
  flameMesh: THREE.Mesh;
  glassMesh: THREE.Mesh;
  light: THREE.PointLight;
  smokeGroup: THREE.Group;
  haloSprite?: THREE.Sprite;
}

// Cached texture reference so zero-arg model builders (e.g. createBanyanTree(1.1)) automatically get PBR maps
let _sharedModelTextures: ProceduralTextureSet | null = null;
export function setSharedModelTextures(textures: ProceduralTextureSet | null): void {
  _sharedModelTextures = textures;
}

function getTex(explicit?: ProceduralTextureSet): ProceduralTextureSet | null {
  return explicit ?? _sharedModelTextures;
}

/**
 * Helper: Builds a multi-card intersecting foliage bough cluster (zero spheres or dodecahedrons!)
 */
function createLeafClusterMesh(
  tex: THREE.Texture | null,
  size: number,
  tintHex: number,
): THREE.Group {
  const cluster = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    color: tintHex,
    alphaTest: 0.34,
    side: THREE.DoubleSide,
    roughness: 0.72,
    metalness: 0.02,
  });

  const geo = new THREE.PlaneGeometry(size, size);
  const angles: Array<[number, number, number]> = [
    [0.18, 0, 0],
    [-0.16, Math.PI / 3, 0.12],
    [0.14, (2 * Math.PI) / 3, -0.14],
    [Math.PI / 2 - 0.25, 0.4, 0.2],
  ];
  for (const [rx, ry, rz] of angles) {
    const card = new THREE.Mesh(geo, mat);
    card.rotation.set(rx, ry, rz);
    card.castShadow = true;
    card.receiveShadow = true;
    cluster.add(card);
  }
  return cluster;
}

/**
 * Composite 9-part Bangladeshi Hurricane Lantern (হারিকেন) with brass reservoir, glass chimney,
 * animated flame, soft volumetric amber glow halo, and rising smoke wisps.
 */
export function createHurricaneLantern(withLight = true, textures?: ProceduralTextureSet): LanternRig {
  const tex = getTex(textures);
  const group = new THREE.Group();

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0x7a5c32,
    roughness: 0.28,
    metalness: 0.85,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x20262b,
    roughness: 0.46,
    metalness: 0.78,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xffd79b,
    emissive: 0xff9436,
    emissiveIntensity: 0.65,
    transparent: true,
    opacity: 0.6,
    roughness: 0.1,
    metalness: 0.05,
    depthWrite: false,
  });
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffe296 });

  // 1. Oil reservoir base with fill cap
  const basePts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.118, 0.0),
    new THREE.Vector2(0.128, 0.045),
    new THREE.Vector2(0.088, 0.095),
    new THREE.Vector2(0.056, 0.115),
  ];
  const base = new THREE.Mesh(new THREE.LatheGeometry(basePts, 16), brassMat);
  base.castShadow = true;
  group.add(base);

  const fillerCap = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.022, 8), brassMat);
  fillerCap.position.set(0.075, 0.088, 0.02);
  fillerCap.rotation.z = -0.45;
  group.add(fillerCap);

  // 2. Curved glass chimney globe
  const globePts = [
    new THREE.Vector2(0.052, 0.112),
    new THREE.Vector2(0.092, 0.175),
    new THREE.Vector2(0.084, 0.255),
    new THREE.Vector2(0.052, 0.305),
  ];
  const glassMesh = new THREE.Mesh(new THREE.LatheGeometry(globePts, 16), glassMat);
  glassMesh.renderOrder = 2;
  group.add(glassMesh);

  // 3. Protective wire cage rings around glass globe
  for (const ry of [0.16, 0.24]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.004, 5, 16), darkMetalMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = ry;
    group.add(ring);
  }

  // 4. Animated inner flame
  const flameMesh = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.078, 8), flameMat);
  flameMesh.position.y = 0.178;
  group.add(flameMesh);

  // 5. Vented top hood cap
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.092, 0.078, 14), darkMetalMat);
  cap.position.y = 0.34;
  group.add(cap);

  // 6. Two curved side air tubes
  for (const side of [-1, 1]) {
    const tubeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.09, 0.06, 0),
      new THREE.Vector3(side * 0.118, 0.18, 0),
      new THREE.Vector3(side * 0.106, 0.31, 0),
      new THREE.Vector3(side * 0.055, 0.34, 0),
    ]);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(tubeCurve, 10, 0.0085, 6, false), darkMetalMat);
    group.add(tube);
  }

  // 7. Top bail handle
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.098, 0.007, 6, 18, Math.PI), darkMetalMat);
  handle.position.y = 0.355;
  group.add(handle);

  // 8. Soft volumetric atmospheric amber halo sprite (subtle atmospheric scattering)
  let haloSprite: THREE.Sprite | undefined;
  if (tex?.lanternGlow) {
    const haloMat = new THREE.SpriteMaterial({
      map: tex.lanternGlow,
      color: 0xffb85c,
      transparent: true,
      opacity: withLight ? 0.58 : 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    haloSprite = new THREE.Sprite(haloMat);
    haloSprite.position.set(0, 0.2, 0);
    haloSprite.scale.set(1.55, 1.55, 1);
    haloSprite.renderOrder = 4;
    group.add(haloSprite);
  }

  // 9. Rising warm smoke wisps using soft mist texture (never solid balls)
  const smokeGroup = new THREE.Group();
  smokeGroup.position.y = 0.4;
  const smokeMat = new THREE.MeshBasicMaterial({
    map: tex?.mistPuff ?? null,
    color: 0x9aa4ac,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const smokeGeo = new THREE.PlaneGeometry(0.16, 0.16);
  for (let i = 0; i < 4; i++) {
    const puff = new THREE.Mesh(smokeGeo, smokeMat);
    puff.position.y = i * 0.075;
    smokeGroup.add(puff);
  }
  group.add(smokeGroup);

  // 10. Warm orange-amber point light
  const light = new THREE.PointLight(0xffa94d, withLight ? 6.2 : 0, 18, 1.55);
  light.position.set(0, 0.2, 0.08);
  group.add(light);

  return { group, flameMesh, glassMesh, light, smokeGroup, haloSprite };
}

/**
 * Reconstructed Traditional Bangladeshi Corrugated Tin-Roof House (টিনের ঘর):
 * Raised brick-and-mud plinth with front steps, gable-end triangular pediments closing roof peaks,
 * normal/roughness-mapped rusted corrugated tin slopes, exposed rafters & veranda beams,
 * recessed slatted wooden door & shutters, warm glowing windows + subtle exterior bounce light,
 * and optional draped red-checkered gamcha.
 */
export function createTinHouse(
  textures: ProceduralTextureSet,
  options: {
    width?: number;
    depth?: number;
    height?: number;
    hasVeranda?: boolean;
    warmWindow?: boolean;
    abandoned?: boolean;
    withGamcha?: boolean;
  } = {},
): THREE.Group {
  const {
    width = 7.4,
    depth = 5.2,
    height = 3.2,
    hasVeranda = true,
    warmWindow = false,
    abandoned = false,
    withGamcha = false,
  } = options;

  const group = new THREE.Group();

  const plinthMat = new THREE.MeshStandardMaterial({
    map: textures.brickPlaster,
    roughness: 0.92,
    metalness: 0.02,
    color: abandoned ? 0x5c5851 : 0x8a8275,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    map: textures.wovenBambooWall,
    normalMap: textures.wovenBambooNormal,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughness: 0.88,
    metalness: 0.02,
    color: abandoned ? 0x595146 : 0x8b7e68,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    map: textures.corrugatedTin,
    normalMap: textures.corrugatedTinNormal,
    normalScale: new THREE.Vector2(1.4, 1.4),
    roughnessMap: textures.corrugatedTinRoughness,
    roughness: 0.62,
    metalness: 0.56,
    color: abandoned ? 0x6c757d : 0x9aaab4,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    normalMap: textures.woodNormal,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughness: 0.84,
    metalness: 0.03,
    color: abandoned ? 0x4c3a2c : 0x765840,
  });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x26292c, roughness: 0.5, metalness: 0.78 });

  // 1. Raised brick & mud plinth + worn entrance steps
  const plinthDepth = hasVeranda ? depth + 2.0 : depth + 0.4;
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(width + 0.7, 0.48, plinthDepth), plinthMat);
  plinth.position.set(0, 0.24, hasVeranda ? 0.78 : 0);
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  group.add(plinth);

  if (hasVeranda) {
    const step1 = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.26, 0.62), plinthMat);
    step1.position.set(-0.9, 0.13, depth / 2 + 1.92);
    step1.receiveShadow = true;
    group.add(step1);
  }

  // 2. Main woven-bamboo & timber-framed body
  const body = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), wallMat);
  body.position.set(0, 0.48 + height / 2, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Horizontal & vertical timber framing posts
  for (const sx of [-width / 2, -width * 0.16, width * 0.16, width / 2]) {
    const batten = new THREE.Mesh(new THREE.BoxGeometry(0.13, height, 0.14), woodMat);
    batten.position.set(sx, 0.48 + height / 2, depth / 2 + 0.02);
    group.add(batten);
  }
  const midBeam = new THREE.Mesh(new THREE.BoxGeometry(width + 0.08, 0.12, 0.12), woodMat);
  midBeam.position.set(0, 0.48 + height * 0.46, depth / 2 + 0.02);
  group.add(midBeam);

  // 3. True Gable-End Triangular Pediments (closes roof ends cleanly!)
  const gableH = 1.12;
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-depth / 2, 0);
  gableShape.lineTo(depth / 2, 0);
  gableShape.lineTo(0, gableH);
  gableShape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.14, bevelEnabled: false });
  gableGeo.rotateY(Math.PI / 2);
  for (const sx of [-width / 2, width / 2 - 0.14]) {
    const gable = new THREE.Mesh(gableGeo, wallMat);
    gable.position.set(sx, 0.48 + height, 0);
    gable.castShadow = true;
    group.add(gable);
  }

  // 4. Pitched corrugated tin roof + ridge cap + exposed wooden rafters & fascia
  const roofOverhangX = 0.82;
  const roofLen = width + roofOverhangX * 2;
  const slopeAngle = Math.atan2(gableH, depth * 0.5);
  const backSlopeLen = Math.hypot(depth * 0.5, gableH) + 0.65;
  const frontSlopeLen = backSlopeLen + (hasVeranda ? 1.75 : 0.0);
  const ridgeY = 0.48 + height + gableH;

  const frontSlope = new THREE.Mesh(new THREE.BoxGeometry(roofLen, 0.09, frontSlopeLen), roofMat);
  frontSlope.position.set(
    0,
    ridgeY - Math.sin(slopeAngle) * (frontSlopeLen * 0.5) + 0.04,
    Math.cos(slopeAngle) * (frontSlopeLen * 0.5),
  );
  frontSlope.rotation.x = slopeAngle;
  frontSlope.castShadow = true;
  frontSlope.receiveShadow = true;
  group.add(frontSlope);

  const backSlope = new THREE.Mesh(new THREE.BoxGeometry(roofLen, 0.09, backSlopeLen), roofMat);
  backSlope.position.set(
    0,
    ridgeY - Math.sin(slopeAngle) * (backSlopeLen * 0.5) + 0.04,
    -Math.cos(slopeAngle) * (backSlopeLen * 0.5),
  );
  backSlope.rotation.x = -slopeAngle;
  backSlope.castShadow = true;
  group.add(backSlope);

  // Corrugated tin ridge cap
  const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, roofLen + 0.14, 8, 1, false, 0, Math.PI), roofMat);
  ridge.rotation.z = Math.PI / 2;
  ridge.rotation.x = -Math.PI / 2;
  ridge.position.set(0, ridgeY + 0.08, 0);
  group.add(ridge);

  // Exposed wooden rafters peeking under roof eave
  for (let r = -4; r <= 4; r++) {
    const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, hasVeranda ? 2.15 : 0.75), woodMat);
    rafter.position.set((r / 4) * (width * 0.47), 0.48 + height - 0.18, depth / 2 + (hasVeranda ? 0.85 : 0.26));
    rafter.rotation.x = slopeAngle;
    group.add(rafter);
  }

  // 5. Veranda posts, bamboo side railing & hanging gamcha
  if (hasVeranda) {
    const verandaZ = depth / 2 + 1.5;
    const postH = height - 0.58;
    const postPositions = [-width * 0.46, -width * 0.16, width * 0.16, width * 0.46];
    for (const px of postPositions) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.092, postH, 8), woodMat);
      post.position.set(px, 0.48 + postH / 2, verandaZ);
      post.castShadow = true;
      group.add(post);
    }
    const headerBeam = new THREE.Mesh(new THREE.BoxGeometry(width * 0.96, 0.12, 0.12), woodMat);
    headerBeam.position.set(0, 0.48 + postH, verandaZ);
    group.add(headerBeam);

    // Low wooden veranda railing on right half
    const railTop = new THREE.Mesh(new THREE.BoxGeometry(width * 0.45, 0.07, 0.07), woodMat);
    railTop.position.set(width * 0.24, 0.48 + 0.82, verandaZ);
    group.add(railTop);

    if (withGamcha) {
      const gamcha = new THREE.Mesh(
        new THREE.PlaneGeometry(0.56, 0.88, 2, 4),
        new THREE.MeshStandardMaterial({
          map: textures.gamchaCloth,
          normalMap: textures.clothNormal,
          roughness: 0.9,
          side: THREE.DoubleSide,
        }),
      );
      gamcha.position.set(width * 0.3, 0.48 + 1.5, verandaZ + 0.08);
      gamcha.rotation.z = 0.04;
      group.add(gamcha);
    }
  }

  // 6. Recessed wooden paneled door with iron latch & threshold
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.42, 2.4, 0.18), woodMat);
  doorFrame.position.set(-0.9, 0.48 + 1.2, depth / 2 + 0.04);
  group.add(doorFrame);

  const doorPanel = new THREE.Mesh(
    new THREE.BoxGeometry(1.16, 2.2, 0.12),
    new THREE.MeshStandardMaterial({
      map: textures.woodPlank,
      normalMap: textures.woodNormal,
      color: 0x3b2618,
      roughness: 0.78,
    }),
  );
  doorPanel.position.set(-0.9, 0.48 + 1.16, depth / 2 + 0.08);
  group.add(doorPanel);

  const latch = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.045, 0.04), ironMat);
  latch.position.set(-0.48, 0.48 + 1.18, depth / 2 + 0.15);
  group.add(latch);

  // 7. Recessed wooden window with iron bars, sill, hinged shutters & warm interior glow
  const winFrame = new THREE.Mesh(new THREE.BoxGeometry(1.36, 1.22, 0.18), woodMat);
  winFrame.position.set(1.5, 0.48 + 1.75, depth / 2 + 0.04);
  group.add(winFrame);

  const winSill = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.09, 0.26), woodMat);
  winSill.position.set(1.5, 0.48 + 1.12, depth / 2 + 0.08);
  group.add(winSill);

  const winPaneMat = new THREE.MeshStandardMaterial({
    color: warmWindow ? 0xffbf6b : 0x0b1218,
    emissive: warmWindow ? 0xff9432 : 0x04080e,
    emissiveIntensity: warmWindow ? 1.15 : 0.08,
    roughness: 0.25,
  });
  const winPane = new THREE.Mesh(new THREE.PlaneGeometry(1.08, 0.96), winPaneMat);
  winPane.position.set(1.5, 0.48 + 1.75, depth / 2 + 0.135);
  group.add(winPane);

  for (let b = -1; b <= 1; b++) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.98, 6), ironMat);
    bar.position.set(1.5 + b * 0.28, 0.48 + 1.75, depth / 2 + 0.15);
    group.add(bar);
  }

  for (const s of [-1, 1]) {
    const shutter = new THREE.Mesh(new THREE.BoxGeometry(0.48, 1.06, 0.06), woodMat);
    shutter.position.set(1.5 + s * 0.86, 0.48 + 1.75, depth / 2 + 0.18);
    shutter.rotation.y = s * -0.38;
    group.add(shutter);
  }

  // Subtle warm interior window spill onto veranda/yard
  if (warmWindow) {
    const winLight = new THREE.PointLight(0xffa64a, 2.6, 8.5, 1.8);
    winLight.position.set(1.5, 0.48 + 1.75, depth / 2 + 0.85);
    group.add(winLight);
  }

  AssetManager.getInstance().attachImportedReplacement('env_tin_house', group);
  return group;
}

/**
 * Traditional Bangladeshi Bamboo Bridge (বাঁশের সাঁকো) with lashed jute joints & split slats.
 */
export function createBambooBridge(textures: ProceduralTextureSet, length = 11, damaged = false): THREE.Group {
  const group = new THREE.Group();
  const bamMat = new THREE.MeshStandardMaterial({
    map: textures.bambooCulm,
    normalMap: textures.bambooCulmNormal,
    roughness: 0.58,
    metalness: 0.04,
    color: 0x829166,
  });
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0x423424, roughness: 0.95 });

  for (const dz of [-0.58, 0, 0.58]) {
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, length, 8), bamMat);
    beam.rotation.z = Math.PI / 2;
    beam.position.set(0, 0.06, dz);
    beam.castShadow = true;
    beam.receiveShadow = true;
    group.add(beam);
  }

  const slatCount = Math.floor(length * 2.8);
  for (let i = 0; i < slatCount; i++) {
    if (damaged && i % 7 === 3) continue;
    const x = -length / 2 + (i + 0.5) * (length / slatCount);
    const slat = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.56, 6), bamMat);
    slat.scale.set(1.2, 1, 0.48);
    slat.rotation.x = Math.PI / 2;
    slat.position.set(x, 0.135, 0);
    slat.rotation.z = Math.sin(i * 1.7) * (damaged ? 0.1 : 0.03);
    slat.receiveShadow = true;
    group.add(slat);
  }

  const stiltX = [-length * 0.38, -length * 0.13, length * 0.13, length * 0.38];
  for (const sx of stiltX) {
    for (const tilt of [-0.24, 0.24]) {
      const stilt = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.075, 3.25, 7), bamMat);
      stilt.position.set(sx, -0.35, tilt * 2.4);
      stilt.rotation.x = tilt;
      stilt.castShadow = true;
      group.add(stilt);
    }
    const knot = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.032, 6, 10), ropeMat);
    knot.position.set(sx, 0.09, -0.74);
    group.add(knot);
  }

  const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.058, length, 8), bamMat);
  rail.rotation.z = Math.PI / 2;
  rail.position.set(0, 1.14, -0.78);
  if (damaged) rail.rotation.y = 0.05;
  group.add(rail);

  return group;
}

/**
 * Reconstructed Traditional Bangladeshi Country Boat (নৌকা / ডিঙি):
 * Smooth crescent-shaped hull with upturned pointed bow & stern, wooden floor ribs,
 * seating benches, wooden oar, mooring rope coil, and arched woven-bamboo canopy (ছই).
 */
export function createWoodenBoat(
  textures: ProceduralTextureSet,
  withCanopy = true,
  includeIdleOar = true,
): THREE.Group {
  const group = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    normalMap: textures.woodNormal,
    color: 0x453122,
    roughness: 0.64,
    metalness: 0.06,
    side: THREE.DoubleSide,
  });
  const tarMat = new THREE.MeshStandardMaterial({
    color: 0x151412,
    roughness: 0.34, // wet tarred lower hull sheen
    metalness: 0.16,
    side: THREE.DoubleSide,
  });
  const railMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    normalMap: textures.woodNormal,
    color: 0x5c422e,
    roughness: 0.72,
  });
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0x8f7954, roughness: 0.94 });
  const canopyMat = new THREE.MeshStandardMaterial({
    map: textures.wovenBambooWall,
    normalMap: textures.wovenBambooNormal,
    color: 0x6b5c46,
    roughness: 0.88,
    side: THREE.DoubleSide,
  });

  // Sculpted tapered curved Bangladeshi country boat (নৌকা) hull
  const stations = 20;
  const ringPts = 11;
  const verts: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  for (let s = 0; s <= stations; s++) {
    const u = s / stations; // 0 (stern) -> 1 (bow)
    const x = (u - 0.5) * 5.8;
    const widthProfile = Math.sin(u * Math.PI);
    const halfW = 0.035 + Math.pow(widthProfile, 0.7) * 0.85;
    const rockerY = Math.pow(Math.abs(u - 0.5) * 2, 2.15) * 0.72;
    const depth = 0.19 + widthProfile * 0.45;

    for (let r = 0; r <= ringPts; r++) {
      const v = r / ringPts; // 0 (port gunwale) -> 0.5 (keel) -> 1 (starboard gunwale)
      const angle = (v - 0.5) * Math.PI;
      const z = Math.sin(angle) * halfW;
      const y = rockerY + (1 - Math.cos(angle)) * depth;
      verts.push(x, y, z);
      uvs.push(u * 3.5, v);
      // Darken wet tarred lower hull below the waterline naturally via vertex color
      const waterlineShade = THREE.MathUtils.smoothstep(y, 0.18, 0.44);
      const cVal = 0.44 + waterlineShade * 0.56;
      colors.push(cVal, cVal * 0.96, cVal * 0.92);
    }
  }
  const stride = ringPts + 1;
  for (let s = 0; s < stations; s++) {
    for (let r = 0; r < ringPts; r++) {
      const a = s * stride + r;
      const b = a + stride;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const hullGeo = new THREE.BufferGeometry();
  hullGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  hullGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  hullGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  hullGeo.setIndex(indices);
  hullGeo.computeVertexNormals();

  hullMat.vertexColors = true;
  const hull = new THREE.Mesh(hullGeo, hullMat);
  hull.castShadow = true;
  hull.receiveShadow = true;
  group.add(hull);

  // Curved interior structural ribs & wooden gunwale trim rails
  for (const ribX of [-1.7, -0.85, 0.0, 0.85, 1.7]) {
    const u = ribX / 5.8 + 0.5;
    const wp = Math.sin(u * Math.PI);
    const hw = 0.06 + Math.pow(wp, 0.7) * 0.78;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, hw * 1.82), tarMat);
    rib.position.set(ribX, 0.24, 0);
    group.add(rib);
  }

  // Slatted wooden floorboards (পাটাতন)
  for (let p = -2; p <= 2; p++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.035, 0.16), p % 2 === 0 ? railMat : tarMat);
    slat.position.set(0, 0.24, p * 0.19);
    slat.receiveShadow = true;
    group.add(slat);
  }

  // Seating thwarts / crossbars (stern boatman seat, mid crossbar, bow passenger seat)
  for (const [bx, bw] of [
    [-1.45, 1.18],
    [-0.12, 1.46],
    [0.95, 1.36],
  ] as [number, number][]) {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.065, bw), railMat);
    bench.position.set(bx, 0.47, 0);
    bench.castShadow = true;
    bench.receiveShadow = true;
    group.add(bench);
  }

  // Coiled jute mooring rope resting at the upturned bow
  for (let c = 0; c < 3; c++) {
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.14 - c * 0.025, 0.018, 6, 14), ropeMat);
    coil.rotation.x = Math.PI / 2;
    coil.position.set(2.12, 0.56 + c * 0.028, -0.05);
    group.add(coil);
  }

  // Bow & stern dark iron prow bands
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x202326, roughness: 0.48, metalness: 0.75 });
  for (const px of [-2.82, 2.82]) {
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.09), ironMat);
    cap.position.set(px, 0.88, 0);
    group.add(cap);
  }

  // Wooden rowing oar resting along gunwale (omitted when actively rowed by the boatman)
  if (includeIdleOar) {
    const oarShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 2.6, 7), railMat);
    oarShaft.rotation.z = Math.PI / 2 - 0.06;
    oarShaft.position.set(0.5, 0.58, 0.58);
    group.add(oarShaft);
    const oarBlade = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.024, 0.17), railMat);
    oarBlade.position.set(1.8, 0.5, 0.58);
    group.add(oarBlade);
  }

  // Arched woven bamboo choi canopy (ছই) with bamboo support hoops
  if (withCanopy) {
    const canopy = new THREE.Mesh(
      new THREE.CylinderGeometry(0.77, 0.79, 1.98, 16, 1, true, -Math.PI * 0.5, Math.PI),
      canopyMat,
    );
    canopy.rotation.z = Math.PI / 2;
    canopy.position.set(-0.22, 0.52, 0);
    canopy.castShadow = true;
    canopy.receiveShadow = true;
    group.add(canopy);

    const hoopMat = new THREE.MeshStandardMaterial({ map: textures.bambooCulm, roughness: 0.78 });
    for (const hx of [-1.18, -0.22, 0.74]) {
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.022, 6, 18, Math.PI), hoopMat);
      hoop.rotation.y = Math.PI / 2;
      hoop.position.set(hx, 0.52, 0);
      group.add(hoop);
    }
  }

  AssetManager.getInstance().attachImportedReplacement('env_wooden_boat', group);
  return group;
}

/**
 * Rebuilt Rural Banana Tree (কলা গাছ):
 * Layered tapered pseudostem with dried leaf sheaths + 10 wide curved alpha-tested veined banana leaves
 * with authentic wind-torn edges (completely replaces flat plain green rectangles!).
 */
export function createBananaTree(scale = 1, textures?: ProceduralTextureSet): THREE.Group {
  const tex = getTex(textures);
  const group = new THREE.Group();

  const stemMat = new THREE.MeshStandardMaterial({
    map: tex?.bambooCulm ?? null,
    normalMap: tex?.bambooCulmNormal ?? null,
    color: 0x3b4d2a,
    roughness: 0.72,
    metalness: 0.03,
  });
  const sheathMat = new THREE.MeshStandardMaterial({
    color: 0x4b3f28,
    roughness: 0.92,
  });
  const leafMat = new THREE.MeshStandardMaterial({
    map: tex?.bananaLeaf ?? null,
    color: tex ? 0xbfd4ad : 0x264826,
    alphaTest: 0.34,
    roughness: 0.44, // rain-wet banana leaf waxiness
    metalness: 0.04,
    side: THREE.DoubleSide,
  });

  // Layered tapering banana pseudostem (LatheGeometry)
  const stemPts = [
    new THREE.Vector2(0.24, 0),
    new THREE.Vector2(0.21, 0.35),
    new THREE.Vector2(0.175, 1.15),
    new THREE.Vector2(0.145, 1.95),
    new THREE.Vector2(0.115, 2.45),
  ];
  const stem = new THREE.Mesh(new THREE.LatheGeometry(stemPts, 10), stemMat);
  stem.castShadow = true;
  stem.receiveShadow = true;
  group.add(stem);

  // Dried brown sheathing collars clinging to base of pseudostem
  for (let s = 0; s < 3; s++) {
    const sheath = new THREE.Mesh(new THREE.CylinderGeometry(0.17 - s * 0.015, 0.2 - s * 0.015, 0.45, 8, 1, true), sheathMat);
    sheath.position.y = 0.45 + s * 0.58;
    sheath.rotation.y = s * 1.6;
    group.add(sheath);
  }

  // Graceful wide arched banana frond geometry with concave V-fold along midrib
  const frondGeo = new THREE.PlaneGeometry(0.95, 2.35, 4, 8);
  frondGeo.translate(0, 1.175, 0);
  const pos = frondGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const t = py / 2.35;
    // Drooping parabolic arch + slight V-trough cross section
    const archZ = -t * t * 1.05;
    const vFold = Math.abs(px) * 0.16;
    pos.setZ(i, archZ + vFold);
  }
  frondGeo.computeVertexNormals();

  const frondCount = 10;
  for (let i = 0; i < frondCount; i++) {
    const tier = i < 4 ? 0 : i < 8 ? 1 : 2;
    const angle = (i / frondCount) * Math.PI * 2 + tier * 0.55;
    const pivot = new THREE.Group();
    pivot.position.set(0, 2.18 + tier * 0.16, 0);
    pivot.rotation.y = angle;
    pivot.rotation.x = tier === 0 ? 0.92 : tier === 1 ? 0.56 : 0.25;

    const frond = new THREE.Mesh(frondGeo, leafMat);
    const sc = tier === 2 ? 0.72 : 0.92 + (i % 3) * 0.1;
    frond.scale.set(sc, sc, sc);
    frond.castShadow = true;
    pivot.add(frond);
    group.add(pivot);
  }

  group.scale.setScalar(scale);
  AssetManager.getInstance().attachImportedReplacement('veg_banana_tree', group);
  return group;
}

/**
 * Rebuilt Tall Slender Betel Nut Tree (সুপারি গাছ) with ringed curved trunk & feathery palm fronds.
 */
export function createBetelNutTree(height = 8.5, textures?: ProceduralTextureSet): THREE.Group {
  const tex = getTex(textures);
  const group = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({
    map: tex?.bambooCulm ?? null,
    normalMap: tex?.bambooCulmNormal ?? null,
    color: 0x625a4c,
    roughness: 0.84,
  });
  const frondMat = new THREE.MeshStandardMaterial({
    map: tex?.palmFrond ?? null,
    color: tex ? 0xbad0a8 : 0x1c3a22,
    alphaTest: 0.3,
    roughness: 0.58,
    side: THREE.DoubleSide,
  });

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.18, height * 0.35, 0.06),
    new THREE.Vector3(0.1, height * 0.72, -0.05),
    new THREE.Vector3(0.22, height, 0),
  ]);
  const trunk = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.088, 7, false), trunkMat);
  trunk.castShadow = true;
  group.add(trunk);

  const crown = new THREE.Group();
  crown.position.set(0.22, height, 0);
  group.add(crown);

  const frondGeo = new THREE.PlaneGeometry(0.9, 2.25, 2, 5);
  frondGeo.translate(0, 1.125, 0);
  const pos = frondGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const t = pos.getY(i) / 2.25;
    pos.setZ(i, -t * t * 0.75);
  }
  frondGeo.computeVertexNormals();

  for (let i = 0; i < 8; i++) {
    const pivot = new THREE.Group();
    pivot.rotation.y = (i / 8) * Math.PI * 2;
    pivot.rotation.x = 0.62 + (i % 2) * 0.28;
    const leaf = new THREE.Mesh(frondGeo, frondMat);
    pivot.add(leaf);
    crown.add(pivot);
  }
  return group;
}

/**
 * Rebuilt Tall Coconut Palm (নারিকেল গাছ) with graceful curved bark trunk, coconuts & feathered pinnate fronds.
 */
export function createCoconutPalm(height = 9.5, textures?: ProceduralTextureSet): THREE.Group {
  const tex = getTex(textures);
  const group = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({
    map: tex?.treeBark ?? null,
    normalMap: tex?.treeBarkNormal ?? null,
    color: 0x5c5044,
    roughness: 0.88,
  });
  const frondMat = new THREE.MeshStandardMaterial({
    map: tex?.palmFrond ?? null,
    color: tex ? 0xb4ca9f : 0x1e3c23,
    alphaTest: 0.3,
    roughness: 0.56,
    side: THREE.DoubleSide,
  });
  const nutMat = new THREE.MeshStandardMaterial({ color: 0x3f4f22, roughness: 0.65 });

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.45, height * 0.34, 0.1),
    new THREE.Vector3(0.75, height * 0.7, -0.08),
    new THREE.Vector3(0.62, height, 0),
  ]);
  const trunk = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.21, 8, false), trunkMat);
  trunk.castShadow = true;
  group.add(trunk);

  const crown = new THREE.Group();
  crown.position.set(0.62, height, 0);
  group.add(crown);

  for (let c = 0; c < 5; c++) {
    const nut = new THREE.Mesh(new THREE.SphereGeometry(0.15, 7, 6), nutMat);
    const a = (c / 5) * Math.PI * 2;
    nut.position.set(Math.cos(a) * 0.24, -0.24, Math.sin(a) * 0.24);
    crown.add(nut);
  }

  const leafGeo = new THREE.PlaneGeometry(1.15, 3.55, 2, 7);
  leafGeo.translate(0, 1.775, 0);
  const pos = leafGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const t = pos.getY(i) / 3.55;
    pos.setZ(i, -t * t * 1.45);
  }
  leafGeo.computeVertexNormals();

  for (let i = 0; i < 10; i++) {
    const pivot = new THREE.Group();
    pivot.rotation.y = (i / 10) * Math.PI * 2;
    pivot.rotation.x = 0.68 + (i % 3) * 0.22;
    const leaf = new THREE.Mesh(leafGeo, frondMat);
    pivot.add(leaf);
    crown.add(pivot);
  }

  return group;
}

/**
 * Reconstructed Ancient Banyan Tree (বটগাছ):
 * Sculpted flaring buttressed bark trunk, curving multi-tier TubeGeometry limbs,
 * 20 braided hanging aerial roots reaching toward the mud, and dense layered alpha-tested
 * leaf-cluster canopy cards (COMPLETELY replaces oversized dodecahedron/sphere canopies!).
 */
export function createBanyanTree(scale = 1, textures?: ProceduralTextureSet): THREE.Group {
  const tex = getTex(textures);
  const group = new THREE.Group();

  const barkMat = new THREE.MeshStandardMaterial({
    map: tex?.treeBark ?? null,
    normalMap: tex?.treeBarkNormal ?? null,
    normalScale: new THREE.Vector2(1.4, 1.4),
    color: 0x4d4339,
    roughness: 0.92,
  });

  // 1. Gnarled buttressed central trunk (LatheGeometry)
  const trunkPts = [
    new THREE.Vector2(1.45, 0),
    new THREE.Vector2(1.05, 0.75),
    new THREE.Vector2(0.84, 1.85),
    new THREE.Vector2(0.76, 3.05),
    new THREE.Vector2(0.95, 4.05),
    new THREE.Vector2(0.62, 4.45),
  ];
  const trunk = new THREE.Mesh(new THREE.LatheGeometry(trunkPts, 12), barkMat);
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  group.add(trunk);

  // Flaring exposed surface roots gripping the earth
  for (let r = 0; r < 6; r++) {
    const a = (r / 6) * Math.PI * 2 + 0.2;
    const rootCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(a) * 0.65, 1.45, Math.sin(a) * 0.65),
      new THREE.Vector3(Math.cos(a) * 1.35, 0.52, Math.sin(a) * 1.35),
      new THREE.Vector3(Math.cos(a) * 2.25, 0.06, Math.sin(a) * 2.25),
    ]);
    const rootMesh = new THREE.Mesh(new THREE.TubeGeometry(rootCurve, 8, 0.22, 6, false), barkMat);
    rootMesh.castShadow = true;
    group.add(rootMesh);
  }

  // 2. Broad curving banyan limbs + layered alpha-tested leaf canopies (NO SPHERES!)
  const limbs: Array<{ pts: [number, number, number][]; rad: number; clusters: [number, number, number, number][] }> = [
    {
      pts: [
        [-0.3, 3.6, 0],
        [-1.8, 4.5, 0.3],
        [-3.4, 4.9, 0.45],
      ],
      rad: 0.28,
      clusters: [
        [-2.2, 5.1, 0.4, 3.4],
        [-3.5, 5.2, 0.5, 3.2],
        [-2.8, 5.8, -0.4, 3.0],
      ],
    },
    {
      pts: [
        [0.3, 3.7, -0.1],
        [1.9, 4.6, -0.35],
        [3.6, 5.0, -0.45],
      ],
      rad: 0.28,
      clusters: [
        [2.3, 5.2, -0.3, 3.5],
        [3.6, 5.1, -0.5, 3.2],
        [2.9, 5.9, 0.4, 3.0],
      ],
    },
    {
      pts: [
        [0.0, 3.9, -0.3],
        [0.35, 5.1, -1.6],
        [0.5, 5.4, -2.9],
      ],
      rad: 0.24,
      clusters: [
        [0.4, 5.7, -2.2, 3.3],
        [-0.9, 5.6, -2.4, 2.9],
      ],
    },
    {
      pts: [
        [-0.1, 3.8, 0.3],
        [-0.5, 4.9, 1.5],
        [-0.8, 5.1, 2.6],
      ],
      rad: 0.23,
      clusters: [
        [-0.6, 5.4, 2.1, 3.1],
        [0.9, 5.3, 1.9, 2.8],
      ],
    },
    {
      pts: [
        [0, 4.0, 0],
        [0.2, 5.4, 0.1],
        [-0.15, 6.4, -0.2],
      ],
      rad: 0.25,
      clusters: [
        [0, 6.5, 0, 3.8],
        [-1.3, 6.2, 0.2, 3.1],
        [1.3, 6.3, -0.2, 3.1],
      ],
    },
  ];

  const leafTex = tex?.banyanLeafCluster ?? null;
  for (const limb of limbs) {
    const curve = new THREE.CatmullRomCurve3(limb.pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    const branch = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, limb.rad, 7, false), barkMat);
    branch.castShadow = true;
    group.add(branch);

    limb.clusters.forEach(([cx, cy, cz, sz], idx) => {
      const tint = idx % 2 === 0 ? 0x9db892 : 0x7c9976;
      const cluster = createLeafClusterMesh(leafTex, sz, tint);
      cluster.position.set(cx, cy, cz);
      cluster.rotation.y = idx * 1.1;
      group.add(cluster);
    });
  }

  // 3. Hanging braided aerial roots draping down from limbs
  for (let r = 0; r < 18; r++) {
    const angle = (r / 18) * Math.PI * 2;
    const rad = 1.25 + (r % 4) * 0.62;
    const topY = 4.65 + (r % 3) * 0.25;
    const botY = 0.05 + (r % 5) * 0.42;
    const sx = Math.cos(angle) * rad;
    const sz = Math.sin(angle) * rad;
    const aerialCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx, topY, sz),
      new THREE.Vector3(sx + Math.sin(r) * 0.14, (topY + botY) * 0.55, sz + Math.cos(r) * 0.12),
      new THREE.Vector3(sx - Math.sin(r) * 0.08, botY, sz),
    ]);
    const aerial = new THREE.Mesh(new THREE.TubeGeometry(aerialCurve, 8, 0.024 + (r % 3) * 0.01, 5, false), barkMat);
    group.add(aerial);
  }

  group.scale.setScalar(scale);
  AssetManager.getInstance().attachImportedReplacement('veg_banyan_tree', group);
  return group;
}

/**
 * Large Rural Bangladeshi Village Shade Tree (আম/কদম/শিরীষ গাছ):
 * Forked organic bark trunk, exposed roots, curved spreading limbs, and layered alpha-tested leaf clusters.
 */
export function createVillageTree(scale = 1, textures?: ProceduralTextureSet): THREE.Group {
  const tex = getTex(textures);
  const group = new THREE.Group();
  const barkMat = new THREE.MeshStandardMaterial({
    map: tex?.treeBark ?? null,
    normalMap: tex?.treeBarkNormal ?? null,
    color: 0x4a3f34,
    roughness: 0.92,
  });

  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.12, 1.5, 0.05),
    new THREE.Vector3(-0.08, 3.1, -0.05),
    new THREE.Vector3(0.05, 4.2, 0),
  ]);
  const trunk = new THREE.Mesh(new THREE.TubeGeometry(trunkCurve, 10, 0.34, 8, false), barkMat);
  trunk.castShadow = true;
  group.add(trunk);

  // Exposed surface roots
  for (let r = 0; r < 4; r++) {
    const a = (r / 4) * Math.PI * 2 + 0.4;
    const rc = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(a) * 0.25, 0.75, Math.sin(a) * 0.25),
      new THREE.Vector3(Math.cos(a) * 0.95, 0.12, Math.sin(a) * 0.95),
    ]);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(rc, 6, 0.12, 5, false), barkMat));
  }

  const branchSpecs: Array<[number, number, number, number]> = [
    [-2.0, 5.4, 0.4, 2.9],
    [2.1, 5.2, -0.3, 2.9],
    [0.2, 5.8, -1.7, 2.7],
    [-0.4, 5.5, 1.6, 2.6],
    [0.0, 6.6, 0.0, 3.4],
  ];
  const leafTex = tex?.banyanLeafCluster ?? null;
  branchSpecs.forEach(([bx, by, bz, sz], idx) => {
    const bc = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 3.4 + (idx % 2) * 0.4, 0),
      new THREE.Vector3(bx * 0.55, by - 0.5, bz * 0.55),
      new THREE.Vector3(bx, by, bz),
    ]);
    const bm = new THREE.Mesh(new THREE.TubeGeometry(bc, 8, 0.14, 6, false), barkMat);
    bm.castShadow = true;
    group.add(bm);

    const cl = createLeafClusterMesh(leafTex, sz, idx % 2 === 0 ? 0x90ad85 : 0x76946e);
    cl.position.set(bx, by + 0.4, bz);
    group.add(cl);
  });

  group.scale.setScalar(scale);
  AssetManager.getInstance().attachImportedReplacement('veg_village_tree', group);
  return group;
}

/**
 * Reconstructed Hand-Operated Rural Tube Well (টিউবওয়েল):
 * Wet mossy concrete drainage platform, sculpted LatheGeometry cast-iron pump head,
 * curved spout, linked pivot lever handle, and damp drainage puddle.
 */
export function createTubeWell(textures?: ProceduralTextureSet): THREE.Group {
  const tex = getTex(textures);
  const group = new THREE.Group();

  const concreteMat = new THREE.MeshStandardMaterial({
    map: tex?.brickPlaster ?? null,
    color: 0x5c6260,
    roughness: 0.88,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x26464f,
    roughness: 0.38,
    metalness: 0.76,
  });
  const rustMat = new THREE.MeshStandardMaterial({ color: 0x5c3624, roughness: 0.82, metalness: 0.35 });

  // Concrete platform with raised outer drainage rim
  const slab = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.92, 0.16, 14), concreteMat);
  slab.position.y = 0.08;
  slab.receiveShadow = true;
  group.add(slab);

  const wetPool = new THREE.Mesh(
    new THREE.CircleGeometry(0.68, 14),
    new THREE.MeshStandardMaterial({ color: 0x16242c, roughness: 0.12, metalness: 0.45 }),
  );
  wetPool.rotation.x = -Math.PI / 2;
  wetPool.position.y = 0.165;
  group.add(wetPool);

  // Sculpted cast-iron pump column & flared head (LatheGeometry)
  const pumpPts = [
    new THREE.Vector2(0.14, 0.16),
    new THREE.Vector2(0.11, 0.24),
    new THREE.Vector2(0.082, 0.32),
    new THREE.Vector2(0.082, 0.96),
    new THREE.Vector2(0.128, 1.05),
    new THREE.Vector2(0.122, 1.32),
    new THREE.Vector2(0.142, 1.36),
    new THREE.Vector2(0.09, 1.4),
  ];
  const pumpBody = new THREE.Mesh(new THREE.LatheGeometry(pumpPts, 14), ironMat);
  pumpBody.castShadow = true;
  group.add(pumpBody);

  // Curved water spout
  const spoutCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.09, 1.06, 0),
    new THREE.Vector3(0.24, 1.04, 0),
    new THREE.Vector3(0.32, 0.92, 0),
  ]);
  const spout = new THREE.Mesh(new THREE.TubeGeometry(spoutCurve, 8, 0.036, 8, false), ironMat);
  group.add(spout);

  // Fulcrum bracket & curved cast-iron pump lever handle
  const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.18, 0.08), rustMat);
  bracket.position.set(-0.14, 1.36, 0);
  group.add(bracket);

  const handleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, 1.38, 0),
    new THREE.Vector3(-0.24, 1.44, 0),
    new THREE.Vector3(-0.62, 1.12, 0),
    new THREE.Vector3(-0.72, 1.02, 0),
  ]);
  const handle = new THREE.Mesh(new THREE.TubeGeometry(handleCurve, 10, 0.022, 7, false), ironMat);
  handle.castShadow = true;
  group.add(handle);

  AssetManager.getInstance().attachImportedReplacement('prop_tube_well', group);
  return group;
}

/**
 * Reconstructed Rural Bangladeshi Tea Stall (চায়ের দোকান):
 * Timber/bamboo frame, rusted corrugated tin roof, woven bamboo wall, wooden counter,
 * translucent glass tea cups (কাঁচের কাপ), glass biscuit jars, brass kettle on glowing stove,
 * hanging warm tungsten bulb + glow sprite, wooden customer bench with legs, and Bengali signboard.
 */
export function createTeaStall(textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    normalMap: textures.woodNormal,
    color: 0x664d36,
    roughness: 0.84,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    map: textures.wovenBambooWall,
    normalMap: textures.wovenBambooNormal,
    color: 0x6e604a,
    roughness: 0.9,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    map: textures.corrugatedTin,
    normalMap: textures.corrugatedTinNormal,
    roughnessMap: textures.corrugatedTinRoughness,
    roughness: 0.56,
    metalness: 0.56,
  });
  const signMat = new THREE.MeshStandardMaterial({ map: textures.teaStallSign, roughness: 0.62 });
  const glassCupMat = new THREE.MeshStandardMaterial({
    color: 0xdce8ee,
    transparent: true,
    opacity: 0.55,
    roughness: 0.12,
    metalness: 0.1,
  });

  // 4 bamboo/wood corner posts
  for (const [px, pz] of [
    [-1.8, -1.05],
    [1.8, -1.05],
    [-1.8, 1.05],
    [1.8, 1.05],
  ]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.082, 2.65, 8), woodMat);
    p.position.set(px, 1.325, pz);
    p.castShadow = true;
    group.add(p);
  }

  // Woven bamboo back & side windbreak walls
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(3.65, 2.4, 0.1), wallMat);
  backWall.position.set(0, 1.2, -1.05);
  backWall.receiveShadow = true;
  group.add(backWall);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.1, 2.1), wallMat);
  leftWall.position.set(-1.8, 1.05, 0);
  group.add(leftWall);

  // Back wall shelf with biscuit & condensed milk jars
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.07, 0.34), woodMat);
  shelf.position.set(0, 1.48, -0.85);
  group.add(shelf);
  for (let j = -2; j <= 2; j++) {
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.24, 10), glassCupMat);
    jar.position.set(j * 0.52, 1.64, -0.82);
    group.add(jar);
  }

  // Wooden tea counter + tabletop overhang
  const counter = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.94, 0.62), woodMat);
  counter.position.set(0, 0.47, 0.78);
  counter.castShadow = true;
  counter.receiveShadow = true;
  group.add(counter);

  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(3.62, 0.06, 0.72), woodMat);
  counterTop.position.set(0, 0.96, 0.8);
  group.add(counterTop);

  // Brass tea kettle on small glowing stove embers
  const stoveRing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.19, 0.22, 0.14, 10),
    new THREE.MeshStandardMaterial({ color: 0x3b3028, roughness: 0.95 }),
  );
  stoveRing.position.set(0.85, 1.05, 0.76);
  group.add(stoveRing);

  const embers = new THREE.Mesh(
    new THREE.CircleGeometry(0.14, 10),
    new THREE.MeshBasicMaterial({ color: 0xff6222 }),
  );
  embers.rotation.x = -Math.PI / 2;
  embers.position.set(0.85, 1.125, 0.76);
  group.add(embers);

  const kettle = new THREE.Mesh(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, 0),
        new THREE.Vector2(0.14, 0),
        new THREE.Vector2(0.16, 0.12),
        new THREE.Vector2(0.11, 0.22),
        new THREE.Vector2(0.09, 0.25),
      ],
      12,
    ),
    new THREE.MeshStandardMaterial({ color: 0x9c8b68, roughness: 0.3, metalness: 0.84 }),
  );
  kettle.position.set(0.85, 1.12, 0.76);
  group.add(kettle);

  // Row of authentic small Bangladeshi glass tea cups on counter!
  const cupGeo = new THREE.CylinderGeometry(0.036, 0.028, 0.085, 10);
  for (let c = 0; c < 5; c++) {
    const cup = new THREE.Mesh(cupGeo, glassCupMat);
    cup.position.set(-0.95 + c * 0.14, 1.035, 0.85 + (c % 2) * 0.07);
    group.add(cup);
  }

  // Hanging bare warm tungsten bulb on cord + halo
  const cord = new THREE.Mesh(
    new THREE.CylinderGeometry(0.006, 0.006, 0.52, 5),
    new THREE.MeshBasicMaterial({ color: 0x151515 }),
  );
  cord.position.set(0, 2.26, 0.65);
  group.add(cord);

  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.052, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xffe0a0 }),
  );
  bulb.position.set(0, 1.98, 0.65);
  group.add(bulb);

  if (textures.lanternGlow) {
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: textures.lanternGlow,
        color: 0xffba66,
        transparent: true,
        opacity: 0.68,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    glow.position.set(0, 1.98, 0.65);
    glow.scale.set(1.6, 1.6, 1);
    group.add(glow);
  }

  // Sloped corrugated tin roof with front eave overhang
  const roof = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.09, 3.15), roofMat);
  roof.position.set(0, 2.66, 0.12);
  roof.rotation.x = 0.18;
  roof.castShadow = true;
  group.add(roof);

  // Weathered Bengali signboard
  const sign = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.76, 0.08), signMat);
  sign.position.set(0, 2.38, 1.28);
  group.add(sign);

  // Detailed wooden customer bench with 4 legs & cross-braces
  const benchGroup = new THREE.Group();
  benchGroup.position.set(0, 0, 1.72);
  const benchTop = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.08, 0.44), woodMat);
  benchTop.position.y = 0.46;
  benchTop.castShadow = true;
  benchGroup.add(benchTop);
  for (const bx of [-0.95, 0.95]) {
    for (const bz of [-0.15, 0.15]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.46, 0.07), woodMat);
      leg.position.set(bx, 0.23, bz);
      benchGroup.add(leg);
    }
  }
  const stretcher = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.05, 0.05), woodMat);
  stretcher.position.set(0, 0.18, 0);
  benchGroup.add(stretcher);
  group.add(benchGroup);

  AssetManager.getInstance().attachImportedReplacement('env_tea_stall', group);
  return group;
}

/**
 * Traditional Terracotta Clay Water Pots (মাটির কলসি)
 */
export function createClayPots(): THREE.Group {
  const group = new THREE.Group();
  const clayMat = new THREE.MeshStandardMaterial({ color: 0x7c432b, roughness: 0.84, metalness: 0.02 });
  const pts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.14, 0),
    new THREE.Vector2(0.24, 0.18),
    new THREE.Vector2(0.22, 0.34),
    new THREE.Vector2(0.11, 0.44),
    new THREE.Vector2(0.14, 0.5),
  ];
  const geo = new THREE.LatheGeometry(pts, 14);
  const positions: [number, number, number][] = [
    [0, 0, 0],
    [0.42, 0, -0.15],
    [-0.35, 0, 0.18],
  ];
  positions.forEach(([x, y, z], idx) => {
    const pot = new THREE.Mesh(geo, clayMat);
    pot.position.set(x, y, z);
    pot.scale.setScalar(idx === 0 ? 1.0 : 0.78 + idx * 0.08);
    pot.castShadow = true;
    pot.receiveShadow = true;
    group.add(pot);
  });
  return group;
}

/**
 * Traditional Clay Cooking Stove (মাটির চুলা) with blackened cooking pot
 */
export function createClayStove(): THREE.Group {
  const group = new THREE.Group();
  const mudMat = new THREE.MeshStandardMaterial({ color: 0x5c4738, roughness: 0.94 });
  const sootMat = new THREE.MeshStandardMaterial({ color: 0x1a1715, roughness: 0.82, metalness: 0.25 });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 0.36, 12), mudMat);
  base.position.y = 0.18;
  base.receiveShadow = true;
  group.add(base);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.06, 6, 12), mudMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.36;
  group.add(rim);

  const pot = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), sootMat);
  pot.scale.set(1, 0.78, 1);
  pot.position.y = 0.44;
  group.add(pot);

  return group;
}

/**
 * Reconstructed Traditional Bangladeshi Paddy Haystack (খড়ের গাদা):
 * Sculpted bulging organic domed LatheGeometry profile with normal-mapped straw thatch,
 * protruding weathered bamboo center pole, and scattered loose straw tufts around base (NO cylinder+cone!).
 */
export function createHaystack(scale = 1, textures?: ProceduralTextureSet): THREE.Group {
  const tex = getTex(textures);
  const group = new THREE.Group();

  const strawMat = new THREE.MeshStandardMaterial({
    map: tex?.strawThatch ?? null,
    normalMap: tex?.strawThatchNormal ?? null,
    normalScale: new THREE.Vector2(1.4, 1.4),
    color: tex ? 0xbaa374 : 0x735d34,
    roughness: 0.94,
    metalness: 0.0,
  });

  // Organic bulging rural khorer gada silhouette with thatched skirt lip
  const pts = [
    new THREE.Vector2(1.18, 0.0),
    new THREE.Vector2(1.32, 0.35),
    new THREE.Vector2(1.42, 0.95),
    new THREE.Vector2(1.38, 1.48),
    new THREE.Vector2(1.16, 1.98),
    new THREE.Vector2(0.74, 2.48),
    new THREE.Vector2(0.28, 2.82),
    new THREE.Vector2(0.05, 2.94),
  ];
  const bodyGeo = new THREE.LatheGeometry(pts, 18);
  // Subtle organic vertex perturbation so the haystack isn't a mathematically sterile lathe
  const pos = bodyGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const bump = 1 + Math.sin(x * 3.1 + y * 4.2) * 0.045 + Math.cos(z * 2.8 - y * 3.5) * 0.035;
    pos.setX(i, x * bump);
    pos.setZ(i, z * bump);
  }
  bodyGeo.computeVertexNormals();

  const body = new THREE.Mesh(bodyGeo, strawMat);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Protruding central bamboo stake wrapped with straw crown knot
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.055, 3.45, 7),
    new THREE.MeshStandardMaterial({
      map: tex?.bambooCulm ?? null,
      color: 0x524834,
      roughness: 0.85,
    }),
  );
  pole.position.y = 1.72;
  group.add(pole);

  // Scattered fallen straw mounds around base
  const skirt = new THREE.Mesh(
    new THREE.TorusGeometry(1.22, 0.16, 6, 16),
    strawMat,
  );
  skirt.rotation.x = Math.PI / 2;
  skirt.scale.set(1, 1, 0.45);
  skirt.position.y = 0.06;
  group.add(skirt);

  group.scale.setScalar(scale);
  AssetManager.getInstance().attachImportedReplacement('prop_haystack', group);
  return group;
}

/**
 * Reconstructed Traditional Village Bamboo Fence (বাঁশের বেড়া) with woven split-bamboo panels & twine.
 */
export function createBambooFence(textures: ProceduralTextureSet, length = 6): THREE.Group {
  const group = new THREE.Group();
  const bamMat = new THREE.MeshStandardMaterial({
    map: textures.bambooCulm,
    normalMap: textures.bambooCulmNormal,
    color: 0x6c7752,
    roughness: 0.74,
  });
  const weaveMat = new THREE.MeshStandardMaterial({
    map: textures.wovenBambooWall,
    normalMap: textures.wovenBambooNormal,
    color: 0x6b5c43,
    roughness: 0.9,
    side: THREE.DoubleSide,
  });

  const postCount = Math.max(3, Math.floor(length / 1.45) + 1);
  for (let i = 0; i < postCount; i++) {
    const x = -length / 2 + (i / (postCount - 1)) * length;
    const h = 1.32 + Math.sin(i * 3.1) * 0.12;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.052, h, 7), bamMat);
    post.position.set(x, h * 0.5, 0);
    post.rotation.z = Math.sin(i * 2.1) * 0.055;
    post.castShadow = true;
    group.add(post);
  }
  const panel = new THREE.Mesh(new THREE.BoxGeometry(length - 0.15, 0.92, 0.04), weaveMat);
  panel.position.set(0, 0.62, 0.01);
  panel.castShadow = true;
  panel.receiveShadow = true;
  group.add(panel);

  for (const hy of [0.22, 1.08]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, length, 6), bamMat);
    rail.rotation.z = Math.PI / 2;
    rail.position.set(0, hy, 0.04);
    group.add(rail);
  }
  return group;
}

/**
 * Reconstructed Old Rural Bicycle (পুরনো সাইকেল) with spoked wheels, frame triangle, saddle & carrier.
 */
export function createAbandonedBicycle(): THREE.Group {
  const group = new THREE.Group();
  const rustMat = new THREE.MeshStandardMaterial({ color: 0x3f2e24, roughness: 0.58, metalness: 0.68 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x16181a, roughness: 0.9 });
  const spokeMat = new THREE.MeshStandardMaterial({ color: 0x5c5b58, roughness: 0.45, metalness: 0.72 });

  for (const wx of [-0.55, 0.55]) {
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.03, 7, 18), tireMat);
    wheel.position.set(wx, 0.34, 0);
    group.add(wheel);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.08, 8), rustMat);
    hub.rotation.x = Math.PI / 2;
    hub.position.set(wx, 0.34, 0);
    group.add(hub);
    for (let sp = 0; sp < 4; sp++) {
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.66, 4), spokeMat);
      spoke.position.set(wx, 0.34, 0);
      spoke.rotation.z = (sp / 4) * Math.PI;
      group.add(spoke);
    }
  }

  // Classic diamond frame tubes
  const topTube = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.72, 6), rustMat);
  topTube.rotation.z = Math.PI / 2 - 0.06;
  topTube.position.set(0.05, 0.74, 0);
  group.add(topTube);

  const downTube = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.78, 6), rustMat);
  downTube.rotation.z = 0.72;
  downTube.position.set(0.1, 0.54, 0);
  group.add(downTube);

  const seatPost = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.62, 6), rustMat);
  seatPost.position.set(-0.24, 0.62, 0);
  seatPost.rotation.z = 0.2;
  group.add(seatPost);

  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.055, 0.14), tireMat);
  saddle.position.set(-0.28, 0.92, 0);
  group.add(saddle);

  const rearRack = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.03, 0.16), rustMat);
  rearRack.position.set(-0.56, 0.72, 0);
  group.add(rearRack);

  const handleBar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.52, 6), rustMat);
  handleBar.rotation.x = Math.PI / 2;
  handleBar.position.set(0.45, 0.92, 0);
  group.add(handleBar);

  group.rotation.x = 0.24;
  return group;
}

/**
 * Hanging Village Clothesline with Gamcha & Saree (দড়িতে ঝোলানো কাপড়)
 */
export function createHangingClothes(textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();
  const postMat = new THREE.MeshStandardMaterial({ map: textures.bambooCulm, roughness: 0.78 });
  for (const sx of [-1.8, 1.8]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 2.25, 6), postMat);
    post.position.set(sx, 1.125, 0);
    group.add(post);
  }
  const rope = new THREE.Mesh(
    new THREE.CylinderGeometry(0.008, 0.008, 3.6, 5),
    new THREE.MeshStandardMaterial({ color: 0x4b4235, roughness: 0.95 }),
  );
  rope.rotation.z = Math.PI / 2;
  rope.position.y = 1.98;
  group.add(rope);

  const gamcha = new THREE.Mesh(
    new THREE.PlaneGeometry(0.62, 0.9),
    new THREE.MeshStandardMaterial({
      map: textures.gamchaCloth,
      normalMap: textures.clothNormal,
      roughness: 0.9,
      side: THREE.DoubleSide,
    }),
  );
  gamcha.position.set(-0.75, 1.53, 0);
  group.add(gamcha);

  const cloth = new THREE.Mesh(
    new THREE.PlaneGeometry(0.85, 1.12),
    new THREE.MeshStandardMaterial({
      color: 0x9e9585,
      normalMap: textures.clothNormal,
      roughness: 0.92,
      side: THREE.DoubleSide,
    }),
  );
  cloth.position.set(0.55, 1.42, 0);
  group.add(cloth);

  return group;
}

/**
 * Draped Fishing Net on Bamboo Stakes (জাল)
 */
export function createFishingNet(textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();
  const bamMat = new THREE.MeshStandardMaterial({ map: textures.bambooCulm, roughness: 0.78 });
  const netMat = new THREE.MeshStandardMaterial({
    color: 0x262d32,
    roughness: 0.95,
    wireframe: true,
    transparent: true,
    opacity: 0.62,
  });

  for (const sx of [-1.2, 1.2]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 2.1, 6), bamMat);
    pole.position.set(sx, 1.05, 0);
    pole.rotation.z = sx * -0.14;
    group.add(pole);
  }
  const net = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.4, 10, 6), netMat);
  net.position.set(0, 1.15, 0.05);
  group.add(net);
  return group;
}

/**
 * Traditional Wooden Bed with Mosquito Net (মশারি টানানো খাট) for authentic interiors
 */
export function createMosquitoNetBed(textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    normalMap: textures.woodNormal,
    color: 0x523926,
    roughness: 0.82,
  });
  const sheetMat = new THREE.MeshStandardMaterial({
    color: 0x7e7668,
    normalMap: textures.clothNormal,
    roughness: 0.94,
  });
  const netMat = new THREE.MeshStandardMaterial({
    color: 0xc2ccd4,
    transparent: true,
    opacity: 0.24,
    roughness: 0.9,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const frame = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.22, 1.45), woodMat);
  frame.position.y = 0.56;
  group.add(frame);

  const mattress = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.16, 1.32), sheetMat);
  mattress.position.y = 0.74;
  group.add(mattress);

  for (const [lx, lz] of [
    [-1.08, -0.66],
    [1.08, -0.66],
    [-1.08, 0.66],
    [1.08, 0.66],
  ]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 2.25, 6), woodMat);
    post.position.set(lx, 1.125, lz);
    group.add(post);
  }

  const netBox = new THREE.Mesh(new THREE.BoxGeometry(2.22, 1.5, 1.38), netMat);
  netBox.position.y = 1.52;
  group.add(netBox);

  return group;
}

/**
 * Organic Irregular Reflective Rainwater Puddle (replaces perfect geometric circles!).
 */
export function createPuddle(radiusX = 1.4, radiusZ = 0.85, textures?: ProceduralTextureSet): THREE.Mesh {
  const tex = getTex(textures);
  const shape = new THREE.Shape();
  const pts = 20;
  for (let i = 0; i <= pts; i++) {
    const a = (i / pts) * Math.PI * 2;
    const wobble = 1 + Math.sin(a * 3 + 0.5) * 0.16 + Math.cos(a * 5 - 0.3) * 0.09;
    const x = Math.cos(a) * wobble;
    const y = Math.sin(a) * wobble;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  const geo = new THREE.ShapeGeometry(shape, 12);
  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({
      color: 0x0f1f2d,
      normalMap: tex?.waterNormal ?? null,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughness: 0.07,
      metalness: 0.65,
      transparent: true,
      opacity: 0.82,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.scale.set(radiusX, radiusZ, 1);
  mesh.position.y = 0.02;
  return mesh;
}

/**
 * Abandoned Rural Primary School Building (প্রাথমিক বিদ্যালয়) for Chapter 4
 */
export function createSchoolBuilding(textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({
    map: textures.brickPlaster,
    color: 0x6f7572,
    roughness: 0.9,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    map: textures.corrugatedTin,
    normalMap: textures.corrugatedTinNormal,
    roughnessMap: textures.corrugatedTinRoughness,
    color: 0x76828a,
    roughness: 0.52,
    metalness: 0.55,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    normalMap: textures.woodNormal,
    color: 0x473628,
    roughness: 0.85,
  });

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.5, 6.8), wallMat);
  plinth.position.set(0, 0.25, 0.5);
  plinth.receiveShadow = true;
  group.add(plinth);

  const body = new THREE.Mesh(new THREE.BoxGeometry(12.6, 3.8, 5.2), wallMat);
  body.position.set(0, 2.4, -0.2);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  for (let i = -2; i <= 2; i++) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.6, 0.28), wallMat);
    col.position.set(i * 2.9, 2.3, 3.6);
    col.castShadow = true;
    group.add(col);
  }

  const roof = new THREE.Mesh(new THREE.BoxGeometry(14.2, 0.14, 7.6), roofMat);
  roof.position.set(0, 4.55, 0.9);
  roof.rotation.x = 0.14;
  roof.castShadow = true;
  group.add(roof);

  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 1.15, 0.1),
    new THREE.MeshStandardMaterial({ map: textures.schoolSign, roughness: 0.68 }),
  );
  sign.position.set(0, 3.9, 3.72);
  group.add(sign);

  const bell = new THREE.Mesh(
    new THREE.ConeGeometry(0.18, 0.28, 10),
    new THREE.MeshStandardMaterial({ color: 0x8f7438, roughness: 0.35, metalness: 0.8 }),
  );
  bell.position.set(-4.3, 3.25, 3.55);
  group.add(bell);

  for (const wx of [-3.6, 0, 3.6]) {
    const win = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6, 1.25),
      new THREE.MeshStandardMaterial({ color: 0x090e14, roughness: 0.3 }),
    );
    win.position.set(wx, 2.35, 2.42);
    group.add(win);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.4, 0.1), woodMat);
    frame.position.set(wx, 2.35, 2.37);
    group.add(frame);
  }

  return group;
}

/**
 * Zamindar Mansion Classical Fluted Cracked Pillar (জমিদারবাড়ির স্তম্ভ)
 */
export function createZamindarPillar(textures: ProceduralTextureSet, height = 5.4, broken = false): THREE.Group {
  const group = new THREE.Group();
  const plasterMat = new THREE.MeshStandardMaterial({
    map: textures.mansionPlaster,
    bumpMap: textures.mansionPlasterBump,
    bumpScale: 0.08,
    roughness: 0.88,
  });

  const h = broken ? height * 0.62 : height;
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.55, 0.95), plasterMat);
  plinth.position.y = 0.275;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, h - 0.55, 14), plasterMat);
  shaft.position.y = 0.55 + (h - 0.55) / 2;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  group.add(shaft);

  if (!broken) {
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.38, 0.96), plasterMat);
    cap.position.y = h + 0.12;
    group.add(cap);
  }
  return group;
}

/**
 * Ornate Zamindar Framed Portrait (ক্ষতিগ্রস্ত তৈলচিত্র)
 */
export function createPortraitFrame(tex: THREE.CanvasTexture): THREE.Group {
  const group = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x4b3822, roughness: 0.52, metalness: 0.35 });
  const outer = new THREE.Mesh(new THREE.BoxGeometry(1.36, 1.72, 0.1), frameMat);
  group.add(outer);

  const canvas = new THREE.Mesh(
    new THREE.PlaneGeometry(1.16, 1.5),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }),
  );
  canvas.position.z = 0.056;
  group.add(canvas);
  return group;
}

/**
 * Broken Bamboo Forest Gate with iron padlock
 */
export function createForestGate(textures: ProceduralTextureSet): {
  group: THREE.Group;
  doorPivot: THREE.Group;
  lockMesh: THREE.Mesh;
} {
  const group = new THREE.Group();
  const postMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    normalMap: textures.woodNormal,
    color: 0x463526,
    roughness: 0.88,
  });
  const bamMat = new THREE.MeshStandardMaterial({
    map: textures.bambooCulm,
    normalMap: textures.bambooCulmNormal,
    color: 0x646e4c,
    roughness: 0.75,
  });
  const lockMat = new THREE.MeshStandardMaterial({ color: 0x9b7236, roughness: 0.35, metalness: 0.8 });

  for (const pz of [-2.4, 2.4]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 2.8, 8), postMat);
    post.position.set(0, 1.4, pz);
    post.castShadow = true;
    group.add(post);
  }

  const lintel = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 5.2, 8), postMat);
  lintel.rotation.x = Math.PI / 2;
  lintel.position.set(0, 2.65, 0);
  group.add(lintel);

  const doorPivot = new THREE.Group();
  doorPivot.position.set(0, 0, -2.25);
  group.add(doorPivot);

  for (let i = 0; i < 9; i++) {
    const slat = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 2.2, 6), bamMat);
    slat.position.set(0, 1.15, 0.25 + i * 0.48);
    doorPivot.add(slat);
  }
  for (const hy of [0.55, 1.75]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 4.4), postMat);
    bar.position.set(0, hy, 2.2);
    doorPivot.add(bar);
  }

  const lockMesh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.16), lockMat);
  lockMesh.position.set(0.12, 1.2, 4.15);
  doorPivot.add(lockMesh);

  return { group, doorPivot, lockMesh };
}

/**
 * Iconic Bangladeshi Riverside Kashful Grass Clump (কাশফুল) with slender arched stems & silvery-white feathery plumes.
 */
export function createKashfulClump(scale = 1): THREE.Group {
  const group = new THREE.Group();
  const stalkMat = new THREE.MeshStandardMaterial({ color: 0x4b6138, roughness: 0.85 });
  const plumeMat = new THREE.MeshStandardMaterial({
    color: 0xdce0da,
    emissive: 0x202528,
    emissiveIntensity: 0.25,
    roughness: 0.94,
  });

  for (let i = 0; i < 7; i++) {
    const ang = (i / 7) * Math.PI * 2 + (i % 2) * 0.3;
    const dist = 0.08 + (i % 3) * 0.14;
    const h = 1.45 + (i % 4) * 0.32;
    const lean = 0.16 + (i % 3) * 0.07;
    const stalkGroup = new THREE.Group();
    stalkGroup.position.set(Math.cos(ang) * dist, 0, Math.sin(ang) * dist);
    stalkGroup.rotation.set(Math.sin(ang) * lean, ang, Math.cos(ang) * lean);

    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.014, h, 5), stalkMat);
    stalk.position.y = h * 0.5;
    stalkGroup.add(stalk);

    // Feathery tapering white plume cluster at the tip
    const plume = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.42, 7), plumeMat);
    plume.position.y = h + 0.16;
    plume.scale.set(0.85, 1.15, 0.85);
    stalkGroup.add(plume);

    const plumeBase = new THREE.Mesh(new THREE.SphereGeometry(0.068, 6, 5), plumeMat);
    plumeBase.scale.set(0.8, 1.35, 0.8);
    plumeBase.position.y = h + 0.02;
    stalkGroup.add(plumeBase);

    group.add(stalkGroup);
  }

  group.scale.setScalar(scale);
  return group;
}

/**
 * Mossy Brick & Mud Bangladeshi Village River Ghat Steps (নদীর ঘাট) with bamboo mooring stakes & jute tie rope.
 */
export function createGhatSteps(textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();
  const brickMat = new THREE.MeshStandardMaterial({
    map: textures.brickPlaster,
    color: 0x5c574d,
    roughness: 0.88,
  });
  const wetBrickMat = new THREE.MeshStandardMaterial({
    map: textures.brickPlaster,
    color: 0x353c34,
    roughness: 0.42,
    metalness: 0.08,
  });
  const bamMat = new THREE.MeshStandardMaterial({
    map: textures.bambooCulm,
    normalMap: textures.bambooCulmNormal,
    roughness: 0.78,
  });

  // 5 weathered steps descending into the water toward -X
  for (let i = 0; i < 5; i++) {
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.22, 2.75),
      i >= 3 ? wetBrickMat : brickMat,
    );
    step.position.set(-i * 0.56, -i * 0.14 + 0.02, 0);
    step.receiveShadow = true;
    step.castShadow = true;
    group.add(step);
  }

  // Side cheek walls
  for (const sz of [-1.42, 1.42]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.55, 0.2), brickMat);
    wall.position.set(-1.1, -0.08, sz);
    wall.rotation.z = 0.22;
    wall.receiveShadow = true;
    group.add(wall);
  }

  // Bamboo mooring stakes driven into the riverbed beside the ghat
  for (const [sx, sz, h] of [
    [-2.5, -1.65, 2.2],
    [-2.8, 1.55, 2.0],
    [-1.4, 1.75, 1.9],
  ] as [number, number, number][]) {
    const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, h, 7), bamMat);
    stake.position.set(sx, h * 0.5 - 0.75, sz);
    stake.rotation.z = (sx + 2) * 0.06;
    stake.castShadow = true;
    group.add(stake);
  }

  return group;
}

/**
 * Subtle Rural Bangladeshi Swimming Duck (হাঁস) for Prologue village pond/riverbank.
 */
export function createVillageDuck(scale = 1): THREE.Group {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xd9d5ca, roughness: 0.85 });
  const wingMat = new THREE.MeshStandardMaterial({ color: 0xbcb6a8, roughness: 0.88 });
  const beakMat = new THREE.MeshStandardMaterial({ color: 0xc9822c, roughness: 0.55 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), bodyMat);
  body.scale.set(1.45, 0.78, 0.92);
  body.position.y = 0.08;
  group.add(body);

  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.16, 6), wingMat);
  tail.rotation.z = 1.15;
  tail.position.set(-0.22, 0.14, 0);
  group.add(tail);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.056, 0.18, 7), bodyMat);
  neck.position.set(0.15, 0.21, 0);
  neck.rotation.z = -0.22;
  group.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 7), bodyMat);
  head.position.set(0.19, 0.3, 0);
  group.add(head);

  const beak = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.028, 0.048), beakMat);
  beak.position.set(0.27, 0.29, 0);
  group.add(beak);

  group.scale.setScalar(scale);
  return group;
}

/**
 * Subtle Rural Bangladeshi Courtyard Hen (মুরগি) for Prologue daytime village ambience.
 */
export function createVillageHen(scale = 1): THREE.Group {
  const group = new THREE.Group();
  const featherMat = new THREE.MeshStandardMaterial({ color: 0x7b4c2d, roughness: 0.9 });
  const combMat = new THREE.MeshStandardMaterial({ color: 0xa42a22, roughness: 0.6 });
  const legMat = new THREE.MeshStandardMaterial({ color: 0xb58d46, roughness: 0.7 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.13, 9, 7), featherMat);
  body.scale.set(1.32, 0.92, 0.88);
  body.position.set(0, 0.24, 0);
  body.castShadow = true;
  group.add(body);

  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.16, 6), featherMat);
  tail.rotation.z = 0.85;
  tail.position.set(-0.15, 0.31, 0);
  group.add(tail);

  const headPivot = new THREE.Group();
  headPivot.name = 'henHead';
  headPivot.position.set(0.12, 0.3, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 7), featherMat);
  head.position.set(0.03, 0.08, 0);
  headPivot.add(head);
  const comb = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.018), combMat);
  comb.position.set(0.03, 0.14, 0);
  headPivot.add(comb);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.055, 5), legMat);
  beak.rotation.z = -Math.PI / 2;
  beak.position.set(0.1, 0.075, 0);
  headPivot.add(beak);
  group.add(headPivot);

  for (const lz of [-0.04, 0.04]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 5), legMat);
    leg.position.set(0, 0.08, lz);
    group.add(leg);
  }

  group.scale.setScalar(scale);
  return group;
}

/**
 * Quiet Resting Bangladeshi Street/Village Dog (দেশি কুকুর) curled beside the Prologue village road.
 */
export function createRestingVillageDog(): THREE.Group {
  const group = new THREE.Group();
  const coatMat = new THREE.MeshStandardMaterial({ color: 0x7e5a38, roughness: 0.92 });
  const snoutMat = new THREE.MeshStandardMaterial({ color: 0x3b2c20, roughness: 0.85 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), coatMat);
  body.scale.set(1.55, 0.68, 0.92);
  body.position.set(0, 0.17, 0);
  body.castShadow = true;
  group.add(body);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 9, 8), coatMat);
  head.position.set(0.32, 0.24, 0.04);
  group.add(head);

  const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.075, 0.08), snoutMat);
  muzzle.position.set(0.42, 0.21, 0.04);
  group.add(muzzle);

  for (const ez of [-0.06, 0.06]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.09, 5), snoutMat);
    ear.position.set(0.29, 0.34, 0.04 + ez);
    ear.rotation.z = 0.28;
    group.add(ear);
  }

  const frontPaws = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.065, 0.2), coatMat);
  frontPaws.position.set(0.34, 0.05, 0.02);
  group.add(frontPaws);

  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.036, 0.32, 6), coatMat);
  tail.rotation.z = Math.PI / 2 - 0.12;
  tail.rotation.y = 0.5;
  tail.position.set(-0.34, 0.09, 0.1);
  group.add(tail);

  return group;
}

/**
 * Classic Rural Bangladeshi 3-Blade Ceiling Fan (সিলিং ফ্যান) for authentic house interiors.
 */
export function createCeilingFan(): { group: THREE.Group; bladesPivot: THREE.Group } {
  const group = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x3b4240, roughness: 0.48, metalness: 0.62 });
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0x4b534f, roughness: 0.55, metalness: 0.45 });

  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.72, 8), metalMat);
  rod.position.y = -0.36;
  group.add(rod);

  const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.05, 0.08, 10), metalMat);
  canopy.position.y = -0.04;
  group.add(canopy);

  const bladesPivot = new THREE.Group();
  bladesPivot.position.y = -0.74;
  group.add(bladesPivot);

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.09, 14), metalMat);
  bladesPivot.add(hub);

  for (let i = 0; i < 3; i++) {
    const ang = (i / 3) * Math.PI * 2;
    const arm = new THREE.Group();
    arm.rotation.y = ang;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.014, 0.15), bladeMat);
    blade.position.set(0.42, 0, 0);
    blade.rotation.x = 0.08;
    arm.add(blade);
    bladesPivot.add(arm);
  }

  return { group, bladesPivot };
}

/**
 * Traditional Woven Cane Floor Mat (শীতলপাটি / পাটি) with red-ochre woven border.
 */
export function createWovenMat(textures: ProceduralTextureSet, width = 2.4, depth = 1.55): THREE.Group {
  const group = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({
    map: textures.wovenBambooWall,
    color: 0xa48d64,
    roughness: 0.88,
  });
  const borderMat = new THREE.MeshStandardMaterial({
    color: 0x6c2d24,
    roughness: 0.9,
  });

  const main = new THREE.Mesh(new THREE.BoxGeometry(width, 0.018, depth), baseMat);
  main.position.y = 0.009;
  main.receiveShadow = true;
  group.add(main);

  for (const bz of [-depth * 0.45, depth * 0.45]) {
    const trim = new THREE.Mesh(new THREE.BoxGeometry(width - 0.08, 0.022, 0.065), borderMat);
    trim.position.set(0, 0.011, bz);
    group.add(trim);
  }
  return group;
}

/**
 * Soft Pillows & Folded Kantha Quilt (বালিশ ও নকশিকাঁথা) placed neatly on the Chapter 1 wooden bed.
 */
export function createBedBeddingDetails(textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();
  const pillowMat = new THREE.MeshStandardMaterial({
    color: 0xb9b09f,
    normalMap: textures.clothNormal,
    roughness: 0.92,
  });
  const kanthaMat = new THREE.MeshStandardMaterial({
    map: textures.gamchaCloth,
    normalMap: textures.clothNormal,
    color: 0x8f6b58,
    roughness: 0.94,
  });

  for (const pz of [-0.32, 0.28]) {
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.56), pillowMat);
    pillow.position.set(-0.78, 0.87, pz);
    pillow.rotation.z = -0.14;
    pillow.castShadow = true;
    group.add(pillow);
  }

  // Folded kantha quilt at the foot of the bed
  const kantha = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.11, 1.24), kanthaMat);
  kantha.position.set(0.62, 0.87, 0);
  kantha.castShadow = true;
  group.add(kantha);

  return group;
}

