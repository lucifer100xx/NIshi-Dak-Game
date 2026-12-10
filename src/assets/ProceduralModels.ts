import * as THREE from 'three';
import { ProceduralTextureSet } from './ProceduralTextures';

export interface LanternRig {
  group: THREE.Group;
  flameMesh: THREE.Mesh;
  glassMesh: THREE.Mesh;
  light: THREE.PointLight;
}

/**
 * Composite 7-part Bangladeshi Hurricane Lantern (হারিকেন)
 */
export function createHurricaneLantern(withLight = true): LanternRig {
  const group = new THREE.Group();

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0x5c4728,
    roughness: 0.35,
    metalness: 0.78,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x222629,
    roughness: 0.55,
    metalness: 0.7,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xffd394,
    emissive: 0xff9436,
    emissiveIntensity: 0.45,
    transparent: true,
    opacity: 0.55,
    roughness: 0.12,
    metalness: 0.05,
    depthWrite: false,
  });
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0xffd27a,
  });

  // 1. Oil reservoir base (LatheGeometry)
  const basePts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.11, 0.0),
    new THREE.Vector2(0.12, 0.045),
    new THREE.Vector2(0.08, 0.095),
    new THREE.Vector2(0.055, 0.11),
  ];
  const base = new THREE.Mesh(new THREE.LatheGeometry(basePts, 14), brassMat);
  group.add(base);

  // 2. Glass chimney globe (LatheGeometry)
  const globePts = [
    new THREE.Vector2(0.052, 0.11),
    new THREE.Vector2(0.088, 0.17),
    new THREE.Vector2(0.082, 0.25),
    new THREE.Vector2(0.05, 0.3),
  ];
  const glassMesh = new THREE.Mesh(new THREE.LatheGeometry(globePts, 14), glassMat);
  glassMesh.renderOrder = 2;
  group.add(glassMesh);

  // 3. Animated flame tear-drop inside chimney
  const flameMesh = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.075, 8), flameMat);
  flameMesh.position.y = 0.175;
  group.add(flameMesh);

  // 4. Vented top cap
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.07, 12), darkMetalMat);
  cap.position.y = 0.335;
  group.add(cap);

  // 5. Two side air tubes
  for (const side of [-1, 1]) {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.23, 6), darkMetalMat);
    tube.position.set(side * 0.1, 0.21, 0);
    group.add(tube);
  }

  // 6. Top bail handle
  const handle = new THREE.Mesh(
    new THREE.TorusGeometry(0.095, 0.007, 6, 16, Math.PI),
    darkMetalMat,
  );
  handle.position.y = 0.35;
  group.add(handle);

  // 7. Dynamic amber point light
  const light = new THREE.PointLight(0xffb65c, withLight ? 4.8 : 0, 16, 1.55);
  light.position.set(0, 0.2, 0.06);
  group.add(light);

  return { group, flameMesh, glassMesh, light };
}

/**
 * Traditional Bangladeshi Corrugated Tin-Roof House (টিনের ঘর)
 * Composite multi-part structure with plinth, woven walls, veranda, roof, door, and window.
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
  } = {},
): THREE.Group {
  const {
    width = 7.4,
    depth = 5.2,
    height = 3.2,
    hasVeranda = true,
    warmWindow = false,
    abandoned = false,
  } = options;

  const group = new THREE.Group();

  const plinthMat = new THREE.MeshStandardMaterial({
    map: textures.brickPlaster,
    roughness: 0.92,
    metalness: 0.02,
    color: abandoned ? 0x6b6862 : 0x8f887d,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    map: textures.wovenBambooWall,
    roughness: 0.88,
    metalness: 0.02,
    color: abandoned ? 0x665e52 : 0x8a7d68,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    map: textures.corrugatedTin,
    bumpMap: textures.corrugatedTinBump,
    bumpScale: 0.08,
    roughness: 0.48,
    metalness: 0.58,
    color: abandoned ? 0x768087 : 0x9aa9b2,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    roughness: 0.82,
    metalness: 0.05,
    color: abandoned ? 0x5c4738 : 0x7a5c44,
  });

  // 1. Mud/brick plinth
  const plinthDepth = hasVeranda ? depth + 1.8 : depth;
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(width + 0.6, 0.45, plinthDepth), plinthMat);
  plinth.position.set(0, 0.225, hasVeranda ? 0.7 : 0);
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  group.add(plinth);

  // 2. Main house body
  const body = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), wallMat);
  body.position.set(0, 0.45 + height / 2, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // 3. Pitched corrugated tin roof (two angled slopes)
  const roofOverhangX = 0.7;
  const roofLen = width + roofOverhangX * 2;
  const slopeW = depth * 0.64;
  const roofAngle = 0.36;
  const ridgeY = 0.45 + height + 0.9;

  const frontSlope = new THREE.Mesh(new THREE.BoxGeometry(roofLen, 0.1, slopeW + (hasVeranda ? 1.5 : 0.4)), roofMat);
  frontSlope.position.set(0, ridgeY - 0.38, (slopeW * 0.42) + (hasVeranda ? 0.55 : 0));
  frontSlope.rotation.x = roofAngle;
  frontSlope.castShadow = true;
  frontSlope.receiveShadow = true;
  group.add(frontSlope);

  const backSlope = new THREE.Mesh(new THREE.BoxGeometry(roofLen, 0.1, slopeW + 0.4), roofMat);
  backSlope.position.set(0, ridgeY - 0.38, -slopeW * 0.45);
  backSlope.rotation.x = -roofAngle;
  backSlope.castShadow = true;
  group.add(backSlope);

  // Ridge cap beam
  const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, roofLen + 0.1, 6), roofMat);
  ridge.rotation.z = Math.PI / 2;
  ridge.position.set(0, ridgeY + 0.05, 0);
  group.add(ridge);

  // 4. Veranda bamboo/timber posts
  if (hasVeranda) {
    const postPositions = [-width * 0.46, -width * 0.16, width * 0.16, width * 0.46];
    for (const px of postPositions) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.095, height - 0.15, 8), woodMat);
      post.position.set(px, 0.45 + (height - 0.15) / 2, depth / 2 + 1.35);
      post.castShadow = true;
      group.add(post);
    }
    // Veranda horizontal rail
    const rail = new THREE.Mesh(new THREE.BoxGeometry(width * 0.94, 0.12, 0.12), woodMat);
    rail.position.set(0, 0.45 + height - 0.2, depth / 2 + 1.35);
    group.add(rail);
  }

  // 5. Old wooden door with frame
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.35, 2.35, 0.16), woodMat);
  doorFrame.position.set(-0.9, 0.45 + 1.18, depth / 2 + 0.04);
  group.add(doorFrame);

  const doorPanel = new THREE.Mesh(
    new THREE.BoxGeometry(1.12, 2.18, 0.12),
    new THREE.MeshStandardMaterial({
      map: textures.woodPlank,
      color: 0x3b2618,
      roughness: 0.78,
    }),
  );
  doorPanel.position.set(-0.9, 0.45 + 1.14, depth / 2 + 0.08);
  group.add(doorPanel);

  // 6. Slatted wooden window
  const winFrame = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.15, 0.16), woodMat);
  winFrame.position.set(1.5, 0.45 + 1.75, depth / 2 + 0.04);
  group.add(winFrame);

  const winPaneMat = new THREE.MeshStandardMaterial({
    color: warmWindow ? 0xffb65c : 0x101820,
    emissive: warmWindow ? 0xff9a38 : 0x050a10,
    emissiveIntensity: warmWindow ? 0.85 : 0.1,
    roughness: 0.3,
  });
  const winPane = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 0.92), winPaneMat);
  winPane.position.set(1.5, 0.45 + 1.75, depth / 2 + 0.13);
  group.add(winPane);

  // Window vertical bars
  for (let b = -1; b <= 1; b++) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.95, 5), woodMat);
    bar.position.set(1.5 + b * 0.28, 0.45 + 1.75, depth / 2 + 0.14);
    group.add(bar);
  }

  return group;
}

/**
 * Traditional Bangladeshi Bamboo Bridge (বাঁশের সাঁকো)
 */
export function createBambooBridge(textures: ProceduralTextureSet, length = 11): THREE.Group {
  const group = new THREE.Group();
  const bamMat = new THREE.MeshStandardMaterial({
    map: textures.bambooCulm,
    roughness: 0.62,
    metalness: 0.04,
    color: 0x7c8a62,
  });
  const ropeMat = new THREE.MeshStandardMaterial({
    color: 0x3f3324,
    roughness: 0.95,
  });

  // Main walkway beams
  for (const dz of [-0.55, 0, 0.55]) {
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, length, 8), bamMat);
    beam.rotation.z = Math.PI / 2;
    beam.position.set(0, 0.06, dz);
    beam.castShadow = true;
    beam.receiveShadow = true;
    group.add(beam);
  }

  // Cross-tied slats
  const slatCount = Math.floor(length * 2.6);
  for (let i = 0; i < slatCount; i++) {
    const x = -length / 2 + (i + 0.5) * (length / slatCount);
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 1.55), bamMat);
    slat.position.set(x, 0.13, 0);
    slat.rotation.y = (Math.sin(i * 1.7) * 0.04);
    slat.receiveShadow = true;
    group.add(slat);
  }

  // Crossed X-stilts anchored into pond bed
  const stiltX = [-length * 0.38, -length * 0.12, length * 0.12, length * 0.38];
  for (const sx of stiltX) {
    for (const tilt of [-0.24, 0.24]) {
      const stilt = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 3.2, 7), bamMat);
      stilt.position.set(sx, -0.35, tilt * 2.4);
      stilt.rotation.x = tilt;
      group.add(stilt);
    }
    // Rope lash
    const knot = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.03, 5, 10), ropeMat);
    knot.position.set(sx, 0.08, -0.72);
    group.add(knot);
  }

  // Single rustic bamboo handrail on far side (-Z) so camera view isn't blocked
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, length, 7), bamMat);
  rail.rotation.z = Math.PI / 2;
  rail.position.set(0, 1.15, -0.78);
  group.add(rail);

  return group;
}

/**
 * Traditional Wooden Country Boat (নৌকা) with curved hull & arched bamboo canopy (ছই)
 */
export function createWoodenBoat(textures: ProceduralTextureSet, withCanopy = true): THREE.Group {
  const group = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    color: 0x3b2b1f,
    roughness: 0.72,
    metalness: 0.05,
  });
  const canopyMat = new THREE.MeshStandardMaterial({
    map: textures.wovenBambooWall,
    color: 0x5c4f3d,
    roughness: 0.9,
    side: THREE.DoubleSide,
  });

  // Curved hull using stretched hemisphere/cylinder segments
  const hullMid = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.56, 3.6, 10, 1, false, 0, Math.PI), hullMat);
  hullMid.rotation.z = Math.PI / 2;
  hullMid.rotation.x = Math.PI;
  hullMid.position.y = 0.42;
  group.add(hullMid);

  // Tapered bow and stern prows
  for (const dir of [-1, 1]) {
    const prow = new THREE.Mesh(new THREE.ConeGeometry(0.68, 1.45, 7), hullMat);
    prow.rotation.z = -dir * (Math.PI / 2 - 0.28);
    prow.position.set(dir * 2.32, 0.46, 0);
    group.add(prow);
  }

  // Wooden deck benches
  for (const bx of [-0.9, 0.9]) {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.07, 1.35), hullMat);
    bench.position.set(bx, 0.46, 0);
    group.add(bench);
  }

  // Arched bamboo Chhoi canopy
  if (withCanopy) {
    const canopy = new THREE.Mesh(
      new THREE.CylinderGeometry(0.76, 0.78, 2.0, 12, 1, true, -Math.PI * 0.5, Math.PI),
      canopyMat,
    );
    canopy.rotation.z = Math.PI / 2;
    canopy.position.set(-0.2, 0.52, 0);
    group.add(canopy);
  }

  return group;
}

/**
 * Rural Banana Tree (কলা গাছ)
 */
export function createBananaTree(scale = 1): THREE.Group {
  const group = new THREE.Group();
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x2f4326, roughness: 0.8 });
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x1e3a24,
    roughness: 0.55,
    side: THREE.DoubleSide,
  });

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.18, 2.4, 8), stemMat);
  stem.position.y = 1.2;
  stem.castShadow = true;
  group.add(stem);

  // 7 arching banana fronds
  const frondGeo = new THREE.PlaneGeometry(0.55, 1.9, 2, 5);
  const pos = frondGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const py = pos.getY(i) + 0.95; // 0 to 1.9
    const bend = py * py * 0.24;
    pos.setZ(i, -bend);
    // Taper tip
    const widthFactor = Math.sin((py / 1.9) * Math.PI);
    pos.setX(i, pos.getX(i) * (0.35 + widthFactor * 0.75));
  }
  frondGeo.computeVertexNormals();

  for (let i = 0; i < 7; i++) {
    const angle = (i / 7) * Math.PI * 2 + (i % 2) * 0.25;
    const pivot = new THREE.Group();
    pivot.position.set(0, 2.25 + (i % 3) * 0.12, 0);
    pivot.rotation.y = angle;
    pivot.rotation.x = 0.55 + (i % 3) * 0.18;
    const frond = new THREE.Mesh(frondGeo, leafMat);
    frond.position.y = 0.9;
    pivot.add(frond);
    group.add(pivot);
  }

  group.scale.setScalar(scale);
  return group;
}

/**
 * Tall Coconut Palm (নারিকেল গাছ)
 */
export function createCoconutPalm(height = 9.5): THREE.Group {
  const group = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b4238, roughness: 0.9 });
  const frondMat = new THREE.MeshStandardMaterial({
    color: 0x1b3421,
    roughness: 0.65,
    side: THREE.DoubleSide,
  });
  const nutMat = new THREE.MeshStandardMaterial({ color: 0x3b4920, roughness: 0.7 });

  // Slightly curved segmented trunk via TubeGeometry
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.35, height * 0.35, 0.1),
    new THREE.Vector3(0.55, height * 0.72, -0.08),
    new THREE.Vector3(0.45, height, 0),
  ]);
  const trunk = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.2, 7, false), trunkMat);
  trunk.castShadow = true;
  group.add(trunk);

  const crown = new THREE.Group();
  crown.position.set(0.45, height, 0);
  group.add(crown);

  // Coconut cluster
  for (let c = 0; c < 4; c++) {
    const nut = new THREE.Mesh(new THREE.SphereGeometry(0.15, 7, 6), nutMat);
    const a = (c / 4) * Math.PI * 2;
    nut.position.set(Math.cos(a) * 0.22, -0.22, Math.sin(a) * 0.22);
    crown.add(nut);
  }

  // 8 drooping palm fronds
  const leafGeo = new THREE.PlaneGeometry(0.65, 3.2, 2, 6);
  const pos = leafGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const py = pos.getY(i) + 1.6;
    pos.setZ(i, -(py * py) * 0.16);
    pos.setX(i, pos.getX(i) * (1 - (py / 3.4) * 0.75));
  }
  leafGeo.computeVertexNormals();

  for (let i = 0; i < 8; i++) {
    const pivot = new THREE.Group();
    pivot.rotation.y = (i / 8) * Math.PI * 2;
    pivot.rotation.x = 0.75 + (i % 2) * 0.25;
    const leaf = new THREE.Mesh(leafGeo, frondMat);
    leaf.position.y = 1.5;
    pivot.add(leaf);
    crown.add(pivot);
  }

  return group;
}

/**
 * Ancient Banyan Tree (বটগাছ) with buttressed trunk & hanging aerial roots
 */
export function createBanyanTree(scale = 1): THREE.Group {
  const group = new THREE.Group();
  const barkMat = new THREE.MeshStandardMaterial({ color: 0x332b24, roughness: 0.94 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x132419, roughness: 0.85 });

  // Central gnarled trunk
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.05, 4.4, 9), barkMat);
  trunk.position.y = 2.2;
  trunk.castShadow = true;
  group.add(trunk);

  // Buttress roots & major spreading limbs
  const limbOffsets: [number, number, number, number][] = [
    [-1.6, 4.3, 0.2, 0.65],
    [1.7, 4.5, -0.3, -0.68],
    [0.2, 4.7, -1.5, 0.3],
    [-0.4, 4.4, 1.3, -0.35],
  ];
  for (const [lx, ly, lz, rz] of limbOffsets) {
    const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.38, 3.2, 7), barkMat);
    branch.position.set(lx * 0.55, ly - 0.3, lz * 0.55);
    branch.rotation.z = rz;
    group.add(branch);

    // Foliage mass
    const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(2.1, 1), canopyMat);
    crown.scale.set(1.25, 0.72, 1.15);
    crown.position.set(lx, ly + 0.8, lz);
    crown.castShadow = true;
    group.add(crown);
  }
  const topCrown = new THREE.Mesh(new THREE.DodecahedronGeometry(2.5, 1), canopyMat);
  topCrown.scale.set(1.3, 0.75, 1.2);
  topCrown.position.set(0, 5.8, 0);
  group.add(topCrown);

  // Hanging aerial prop roots (iconic banyan silhouette)
  for (let r = 0; r < 11; r++) {
    const angle = (r / 11) * Math.PI * 2;
    const rad = 1.2 + (r % 3) * 0.65;
    const rootH = 2.4 + (r % 4) * 0.65;
    const root = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.04, rootH, 5), barkMat);
    root.position.set(Math.cos(angle) * rad, 4.4 - rootH / 2, Math.sin(angle) * rad);
    group.add(root);
  }

  group.scale.setScalar(scale);
  return group;
}

/**
 * Hand-operated Rural Tube Well (টিউবওয়েল)
 */
export function createTubeWell(): THREE.Group {
  const group = new THREE.Group();
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x5c6062, roughness: 0.92 });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x28434a,
    roughness: 0.45,
    metalness: 0.68,
  });

  const slab = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.82, 0.16, 12), concreteMat);
  slab.position.y = 0.08;
  slab.receiveShadow = true;
  group.add(slab);

  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.05, 10), ironMat);
  pipe.position.y = 0.65;
  pipe.castShadow = true;
  group.add(pipe);

  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.28, 10), ironMat);
  head.position.y = 1.22;
  group.add(head);

  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.34, 8), ironMat);
  spout.rotation.z = Math.PI / 2.6;
  spout.position.set(0.18, 0.96, 0);
  group.add(spout);

  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.72, 6), ironMat);
  handle.rotation.z = -Math.PI / 3;
  handle.position.set(-0.28, 1.25, 0);
  group.add(handle);

  return group;
}

/**
 * Rural Tea Stall (চায়ের দোকান) with authentic Bengali signboard
 */
export function createTeaStall(textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    color: 0x624a34,
    roughness: 0.85,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    map: textures.corrugatedTin,
    bumpMap: textures.corrugatedTinBump,
    bumpScale: 0.06,
    roughness: 0.52,
    metalness: 0.55,
  });
  const signMat = new THREE.MeshStandardMaterial({
    map: textures.teaStallSign,
    roughness: 0.65,
  });

  // 4 corner posts
  for (const [px, pz] of [
    [-1.7, -1.0],
    [1.7, -1.0],
    [-1.7, 1.0],
    [1.7, 1.0],
  ]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 2.55, 7), woodMat);
    p.position.set(px, 1.275, pz);
    p.castShadow = true;
    group.add(p);
  }

  // Back wall & counter
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(3.5, 2.3, 0.12), woodMat);
  backWall.position.set(0, 1.15, -1.0);
  group.add(backWall);

  const counter = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.95, 0.6), woodMat);
  counter.position.set(0, 0.48, 0.75);
  group.add(counter);

  // Slanted tin roof
  const roof = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.1, 2.8), roofMat);
  roof.position.set(0, 2.55, 0.05);
  roof.rotation.x = 0.18;
  roof.castShadow = true;
  group.add(roof);

  // Bengali signboard
  const sign = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.72, 0.08), signMat);
  sign.position.set(0, 2.32, 1.22);
  group.add(sign);

  // Wooden bench in front
  const bench = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.09, 0.42), woodMat);
  bench.position.set(0, 0.46, 1.65);
  group.add(bench);

  return group;
}

/**
 * Traditional Terracotta Clay Water Pots (মাটির কলসি)
 */
export function createClayPots(): THREE.Group {
  const group = new THREE.Group();
  const clayMat = new THREE.MeshStandardMaterial({
    color: 0x7c432b,
    roughness: 0.86,
    metalness: 0.02,
  });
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
 * Traditional Village Haystack (খড়ের গাদা)
 */
export function createHaystack(scale = 1): THREE.Group {
  const group = new THREE.Group();
  const strawMat = new THREE.MeshStandardMaterial({
    color: 0x6f5a33,
    roughness: 0.96,
  });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.35, 1.35, 12), strawMat);
  base.position.y = 0.675;
  base.castShadow = true;
  group.add(base);

  const dome = new THREE.Mesh(new THREE.ConeGeometry(1.22, 1.25, 12), strawMat);
  dome.position.y = 1.95;
  dome.castShadow = true;
  group.add(dome);

  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.055, 3.0, 6),
    new THREE.MeshStandardMaterial({ color: 0x453b2c, roughness: 0.85 }),
  );
  pole.position.y = 1.5;
  group.add(pole);

  group.scale.setScalar(scale);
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
    color: 0x463526,
    roughness: 0.88,
  });
  const bamMat = new THREE.MeshStandardMaterial({
    map: textures.bambooCulm,
    color: 0x646e4c,
    roughness: 0.75,
  });
  const lockMat = new THREE.MeshStandardMaterial({
    color: 0x9b7236,
    roughness: 0.35,
    metalness: 0.8,
  });

  for (const pz of [-2.4, 2.4]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 2.8, 8), postMat);
    post.position.set(0, 1.4, pz);
    post.castShadow = true;
    group.add(post);
  }

  // Top lintel arch
  const lintel = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 5.2, 8), postMat);
  lintel.rotation.x = Math.PI / 2;
  lintel.position.set(0, 2.65, 0);
  group.add(lintel);

  // Swinging bamboo gate panel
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
