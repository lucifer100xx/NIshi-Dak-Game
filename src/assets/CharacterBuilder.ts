import * as THREE from 'three';
import { AssetManager, MorphTargetBinding } from './AssetManager';
import { createHurricaneLantern, LanternRig } from './ProceduralModels';
import { ProceduralTextureSet } from './ProceduralTextures';

import type { ArifOutfitId, CharacterEmotionState, FearTier, NishiForm } from '../game/types';

export interface UmbrellaRig {
  group: THREE.Group;
  canopyPivot: THREE.Group;
  runner: THREE.Mesh;
  canopyMesh: THREE.Mesh;
  ribs: THREE.Mesh[];
  dripLines: THREE.LineSegments;
  dripPositions: Float32Array;
  dripPhases: Float32Array;
  openProgress: number;
  setOpenAmount: (t: number, rainIntensity: number, dt: number) => void;
}

export interface ArifWardrobeController {
  currentOutfit: ArifOutfitId;
  wetness: number;
  dirtWear: number;
  applyAppearance: (outfit: ArifOutfitId, wetness: number, dirtWear: number) => void;
}

export interface ArifRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftForearm: THREE.Group;
  rightForearm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftShin: THREE.Group;
  rightShin: THREE.Group;
  leftHandSocket: THREE.Group;
  setLeftHandGrip: (gripAmount: number) => void;
  setEmotionExpression: (emotion: CharacterEmotionState, fearTier: FearTier) => void;
  updateMouthOpen: (amplitude: number) => void;
  lanternRig: LanternRig;
  umbrellaRig: UmbrellaRig;
  backpackGroup: THREE.Group;
  wardrobe: ArifWardrobeController;
  setBackpackWorn: (worn: boolean) => void;
  shadowPlane: THREE.Mesh;
  // Optional GLB skeletal & morph bindings when external rigged arif GLB is imported
  mixer?: THREE.AnimationMixer | null;
  actions?: Record<string, THREE.AnimationAction>;
  mouthMorphs?: MorphTargetBinding[];
  activeAction?: string;
}

export interface NishiFormSubRig {
  group: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  eyes: THREE.Mesh[];
  hairStrands: THREE.Mesh[];
}

export interface NishiRig {
  root: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  smokeGroup: THREE.Group;
  transitionVeil: THREE.Group;
  eyes: THREE.Mesh[];
  hairStrands: THREE.Mesh[];
  activeForm: NishiForm;
  forms: Record<NishiForm, NishiFormSubRig>;
  setForm: (form: NishiForm) => void;
  setTransitionVeil: (intensity: number, timeSec: number) => void;
  mixer?: THREE.AnimationMixer | null;
}

/**
 * Helper: Creates an anatomically contoured limb segment via LatheGeometry
 * (eliminating primitive straight cylinders on arms, legs, torsos, and garments).
 */
function createContouredLathe(
  radii: Array<[number, number]>,
  segments = 12,
  scaleX = 1,
  scaleZ = 1,
): THREE.BufferGeometry {
  const pts = radii.map(([r, y]) => new THREE.Vector2(Math.max(0.001, r), y));
  const geo = new THREE.LatheGeometry(pts, segments);
  if (scaleX !== 1 || scaleZ !== 1) {
    geo.scale(scaleX, 1, scaleZ);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Helper: Creates a curved tapering hair lock so hair reads organically instead of blocks or cones.
 */
function createHairLockGeometry(length: number, width: number, bend: number): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, length, 2, 6);
  geo.translate(0, -length * 0.5, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const t = Math.min(1, Math.max(0, -pos.getY(i) / length));
    const taper = 1 - t * 0.78;
    pos.setX(i, pos.getX(i) * taper);
    pos.setZ(i, Math.sin(t * Math.PI) * bend - t * t * bend * 0.5);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a realistic contoured head with jawline, cheekbones, nose bridge, brow ridge,
 * recessed eyes with sclera & pupil, ears, and neck.
 */
function buildSculptedHead(
  skinMat: THREE.MeshStandardMaterial,
  hairMat: THREE.MeshStandardMaterial,
  options: {
    jawWidth?: number;
    hasBeard?: boolean;
    hasStubble?: boolean;
    isElderly?: boolean;
    beardMat?: THREE.MeshStandardMaterial;
    eyeColor?: number;
  } = {},
): THREE.Group {
  const head = new THREE.Group();
  const jawW = options.jawWidth ?? 1.0;

  // Neck with natural sternocleidomastoid taper
  const neckGeo = createContouredLathe(
    [
      [0.068, 0.0],
      [0.056, 0.055],
      [0.058, 0.105],
    ],
    10,
    0.95,
    0.9,
  );
  const neck = new THREE.Mesh(neckGeo, skinMat);
  neck.castShadow = true;
  head.add(neck);

  // Sculpted cranium + tapered lower face/chin profile
  const headGeo = createContouredLathe(
    [
      [0.002, 0.075],
      [0.048 * jawW, 0.088],
      [0.084 * jawW, 0.125],
      [0.106, 0.175],
      [0.114, 0.228],
      [0.105, 0.278],
      [0.072, 0.312],
      [0.002, 0.326],
    ],
    16,
    0.92,
    1.04,
  );
  const skull = new THREE.Mesh(headGeo, skinMat);
  skull.position.z = 0.008;
  skull.castShadow = true;
  head.add(skull);

  // Defined nose bridge & tip
  const nosePts = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(0.015, 0.008),
    new THREE.Vector2(0.018, 0.025),
    new THREE.Vector2(0.012, 0.055),
    new THREE.Vector2(0.002, 0.062),
  ];
  const nose = new THREE.Mesh(new THREE.LatheGeometry(nosePts, 7), skinMat);
  nose.scale.set(0.85, 1.0, 1.15);
  nose.position.set(0, 0.155, 0.114);
  nose.rotation.x = 0.18;
  head.add(nose);

  // Subtle brow ridge, sculpted eyes (sclera + dark iris + subtle catchlight), and articulated eyelids for blinking
  const scleraMat = new THREE.MeshStandardMaterial({ color: 0xd6d2ca, roughness: 0.3 });
  const irisMat = new THREE.MeshStandardMaterial({ color: options.eyeColor ?? 0x161210, roughness: 0.14 });
  const catchlightMat = new THREE.MeshBasicMaterial({ color: 0xe6e0d4 });
  const eyelids: THREE.Mesh[] = [];
  const brows: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.0135, 8, 6), scleraMat);
    sclera.scale.set(1.15, 0.7, 0.65);
    sclera.position.set(side * 0.04, 0.205, 0.103);
    head.add(sclera);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.0076, 7, 6), irisMat);
    iris.position.set(side * 0.04, 0.205, 0.111);
    head.add(iris);

    const catchlight = new THREE.Mesh(new THREE.SphereGeometry(0.002, 5, 4), catchlightMat);
    catchlight.position.set(side * 0.04 + 0.0025, 0.207, 0.1175);
    head.add(catchlight);

    const eyelid = new THREE.Mesh(new THREE.SphereGeometry(0.0155, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.55), skinMat);
    eyelid.scale.set(1.18, 0.78, 0.72);
    eyelid.position.set(side * 0.04, 0.206, 0.104);
    eyelid.rotation.x = -0.78;
    head.add(eyelid);
    eyelids.push(eyelid);

    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.0052, 0.026, 4, 6), hairMat);
    brow.rotation.z = Math.PI / 2 + side * -0.09;
    brow.position.set(side * 0.041, 0.226, 0.11);
    brow.userData.baseRotZ = Math.PI / 2 + side * -0.09;
    brow.userData.baseY = 0.226;
    brow.userData.side = side;
    head.add(brow);
    brows.push(brow);

    // Sculpted ear
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.024, 7, 6), skinMat);
    ear.scale.set(0.38, 1.05, 0.68);
    ear.position.set(side * 0.104, 0.195, -0.005);
    head.add(ear);
  }

  // Subtle elderly age creases (nasolabial / forehead lines) for older characters
  if (options.isElderly) {
    const creaseMat = new THREE.MeshStandardMaterial({
      color: 0x5c3e2b,
      roughness: 0.9,
      transparent: true,
      opacity: 0.45,
    });
    for (const side of [-1, 1]) {
      const nasolabial = new THREE.Mesh(new THREE.CapsuleGeometry(0.0022, 0.032, 3, 4), creaseMat);
      nasolabial.position.set(side * 0.032, 0.15, 0.106);
      nasolabial.rotation.z = side * 0.32;
      head.add(nasolabial);
    }
    const browLine = new THREE.Mesh(new THREE.CapsuleGeometry(0.0018, 0.048, 3, 4), creaseMat);
    browLine.rotation.z = Math.PI / 2;
    browLine.position.set(0, 0.244, 0.112);
    head.add(browLine);
  }

  // Subtle mouth shadow crease (scales vertically with real-time spoken voice amplitude — stays closed during inner thoughts)
  const lipMat = new THREE.MeshStandardMaterial({ color: 0x5c362a, roughness: 0.8 });
  const mouth = new THREE.Mesh(new THREE.CapsuleGeometry(0.0045, 0.032, 4, 6), lipMat);
  mouth.rotation.z = Math.PI / 2;
  mouth.position.set(0, 0.132, 0.104);
  head.add(mouth);

  head.userData.eyelids = eyelids;
  head.userData.brows = brows;
  head.userData.mouth = mouth;

  if (options.hasBeard) {
    const bMat = options.beardMat ?? hairMat;
    const beardGeo = createContouredLathe(
      [
        [0.002, 0.056],
        [0.058, 0.078],
        [0.09, 0.118],
        [0.096, 0.152],
        [0.07, 0.162],
      ],
      12,
      0.95,
      1.06,
    );
    const beard = new THREE.Mesh(beardGeo, bMat);
    beard.position.set(0, 0.0, 0.015);
    head.add(beard);

    const moustache = new THREE.Mesh(new THREE.CapsuleGeometry(0.01, 0.044, 4, 6), bMat);
    moustache.rotation.z = Math.PI / 2;
    moustache.position.set(0, 0.144, 0.108);
    head.add(moustache);
  } else if (options.hasStubble) {
    // Light trimmed stubble & neat moustache (Arif & Male Villager reference match)
    const stubbleMat = new THREE.MeshStandardMaterial({
      color: 0x241d19,
      roughness: 0.92,
      transparent: true,
      opacity: 0.42,
    });
    const jawShadowGeo = createContouredLathe(
      [
        [0.002, 0.073],
        [0.05 * jawW, 0.087],
        [0.085 * jawW, 0.123],
        [0.095, 0.15],
        [0.066, 0.156],
      ],
      14,
      0.93,
      1.05,
    );
    const jawStubble = new THREE.Mesh(jawShadowGeo, stubbleMat);
    jawStubble.position.set(0, 0.0, 0.011);
    head.add(jawStubble);

    const trimmedMoustache = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.0052, 0.036, 4, 5),
      new THREE.MeshStandardMaterial({ color: 0x1d1714, roughness: 0.88, transparent: true, opacity: 0.72 }),
    );
    trimmedMoustache.rotation.z = Math.PI / 2;
    trimmedMoustache.position.set(0, 0.143, 0.108);
    head.add(trimmedMoustache);
  }

  return head;
}

/**
 * ARIF — Reconstructed 1.76m Bangladeshi protagonist:
 * Sculpted anatomical proportions, rain-damp dark olive-green collared shirt with fabric weave,
 * rolled sleeves, articulated elbows & knees, detailed canvas backpack with brass buckles & chest straps,
 * dark brown contoured trousers, weathered laced shoes, and hurricane lantern held naturally in right hand.
 * Automatically swaps to external rigged `public/assets/models/characters/arif.glb` when imported.
 */
export function createArifCharacter(textures: ProceduralTextureSet): ArifRig {
  const root = new THREE.Group();

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.25, 1.25),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.024;
  shadowPlane.userData.keepWithGLB = true;
  root.add(shadowPlane);

  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xa67754, // Warm South Asian skin matching Arif reference
    normalMap: textures.skinDetailNormal,
    normalScale: new THREE.Vector2(0.28, 0.28),
    roughness: 0.66,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.72, metalness: 0.04 });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: 0x8b7a62, // Weathered khaki-tan cotton collared shirt matching Arif reference
    normalMap: textures.clothNormal,
    normalScale: new THREE.Vector2(0.48, 0.48),
    roughness: 0.76,
    metalness: 0.03,
  });
  const shirtTrimMat = new THREE.MeshStandardMaterial({ color: 0x6f5f4b, roughness: 0.8 });
  const trouserMat = new THREE.MeshStandardMaterial({
    color: 0x44352b, // Dark espresso-brown textured trousers matching Arif reference
    normalMap: textures.clothNormal,
    normalScale: new THREE.Vector2(0.54, 0.54),
    roughness: 0.8,
    metalness: 0.02,
  });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x4b392c, roughness: 0.62, metalness: 0.06 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0x241d17, roughness: 0.92 });
  const bagMat = new THREE.MeshStandardMaterial({
    color: 0x4c3728,
    normalMap: textures.clothNormal,
    normalScale: new THREE.Vector2(0.68, 0.68),
    roughness: 0.78,
  });
  const strapMat = new THREE.MeshStandardMaterial({ color: 0x2d2017, roughness: 0.8 });
  const buckleMat = new THREE.MeshStandardMaterial({ color: 0x947b4c, roughness: 0.36, metalness: 0.78 });

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // Sculpted pelvis & leather belt
  const pelvisGeo = createContouredLathe(
    [
      [0.155, 0.0],
      [0.188, 0.08],
      [0.178, 0.17],
      [0.165, 0.21],
    ],
    12,
    1.08,
    0.76,
  );
  const pelvis = new THREE.Mesh(pelvisGeo, trouserMat);
  pelvis.position.y = 0.79;
  pelvis.castShadow = true;
  pelvis.receiveShadow = true;
  bodyPivot.add(pelvis);

  const beltGroup = new THREE.Group();
  const belt = new THREE.Mesh(createContouredLathe([[0.174, 0], [0.174, 0.042]], 12, 1.09, 0.78), strapMat);
  belt.position.y = 0.96;
  beltGroup.add(belt);

  const beltBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.046, 0.022), buckleMat);
  beltBuckle.position.set(0, 0.98, 0.138);
  beltGroup.add(beltBuckle);
  bodyPivot.add(beltGroup);

  // Sculpted Torso (natural ribcage, chest depth, shoulder deltoids, open shirt collar)
  const torso = new THREE.Group();
  torso.position.y = 0.99;
  bodyPivot.add(torso);

  const chestGeo = createContouredLathe(
    [
      [0.168, 0.0],
      [0.162, 0.12],
      [0.195, 0.29],
      [0.218, 0.44],
      [0.185, 0.52],
      [0.095, 0.56],
    ],
    14,
    1.08,
    0.68,
  );
  const chest = new THREE.Mesh(chestGeo, shirtMat);
  chest.castShadow = true;
  chest.receiveShadow = true;
  torso.add(chest);

  // Natural rounded shoulder caps & upper back yoke
  for (const sx of [-0.19, 0.19]) {
    const deltoid = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 8), shirtMat);
    deltoid.scale.set(1.05, 0.92, 0.92);
    deltoid.position.set(sx, 0.48, 0);
    deltoid.castShadow = true;
    torso.add(deltoid);
  }

  // Shirt button placket, chest pocket & folded shirt collar
  const placket = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.47, 0.018), shirtTrimMat);
  placket.position.set(0, 0.25, 0.14);
  torso.add(placket);

  const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.105, 0.015), shirtTrimMat);
  pocket.position.set(-0.085, 0.35, 0.134);
  torso.add(pocket);

  const collarGeo = new THREE.TorusGeometry(0.085, 0.024, 6, 14, Math.PI * 1.55);
  const collar = new THREE.Mesh(collarGeo, shirtTrimMat);
  collar.rotation.x = Math.PI / 2;
  collar.rotation.z = Math.PI * 0.72;
  collar.position.set(0, 0.555, -0.005);
  torso.add(collar);

  // Detailed Canvas Travel Backpack + shoulder straps grouped for realistic detachable worn/placed behaviour
  const backpackRoot = new THREE.Group();
  torso.add(backpackRoot);

  const packGroup = new THREE.Group();
  packGroup.position.set(0, 0.28, -0.18);
  backpackRoot.add(packGroup);

  const packBodyGeo = createContouredLathe(
    [
      [0.12, -0.22],
      [0.18, -0.18],
      [0.185, 0.06],
      [0.165, 0.18],
      [0.11, 0.22],
    ],
    12,
    1.05,
    0.58,
  );
  const packBody = new THREE.Mesh(packBodyGeo, bagMat);
  packBody.castShadow = true;
  packGroup.add(packBody);

  const packFlap = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.11, 0.19), strapMat);
  packFlap.position.set(0, 0.175, -0.01);
  packFlap.rotation.x = 0.12;
  packGroup.add(packFlap);

  const frontPouch = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.15, 0.075), bagMat);
  frontPouch.position.set(0, -0.06, -0.105);
  packGroup.add(frontPouch);

  for (const bx of [-0.075, 0.075]) {
    const bStrap = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.28, 0.016), strapMat);
    bStrap.position.set(bx, 0.04, -0.112);
    packGroup.add(bStrap);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.032, 0.024), buckleMat);
    buckle.position.set(bx, 0.09, -0.118);
    packGroup.add(buckle);
  }

  // Contoured curved backpack straps wrapping naturally over Arif's shoulders
  for (const sx of [-0.125, 0.125]) {
    const strapCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx, 0.44, -0.12),
      new THREE.Vector3(sx * 1.08, 0.55, 0.02),
      new THREE.Vector3(sx * 0.96, 0.34, 0.145),
      new THREE.Vector3(sx * 1.12, 0.08, 0.1),
      new THREE.Vector3(sx, 0.08, -0.12),
    ]);
    const strap = new THREE.Mesh(new THREE.TubeGeometry(strapCurve, 14, 0.018, 6, false), strapMat);
    backpackRoot.add(strap);
  }

  // Sculpted Head with Light Trimmed Stubble & Layered Textured Hair Volume (matching Arif reference)
  const head = buildSculptedHead(skinMat, hairMat, { hasStubble: true });
  head.position.set(0, 0.56, 0.005);
  torso.add(head);

  const hairCrown = new THREE.Mesh(
    new THREE.SphereGeometry(0.122, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairMat,
  );
  hairCrown.scale.set(0.96, 1.06, 1.1);
  hairCrown.position.set(0, 0.228, -0.012);
  hairCrown.castShadow = true;
  head.add(hairCrown);

  // Layered curved hair locks across forehead & nape (no box fringe!)
  const lockGeo = createHairLockGeometry(0.108, 0.044, 0.024);
  for (let l = 0; l < 8; l++) {
    const lock = new THREE.Mesh(lockGeo, hairMat);
    const a = -0.82 + (l / 7) * 1.64;
    lock.position.set(Math.sin(a) * 0.082, 0.294, Math.cos(a) * 0.095);
    lock.rotation.set(-0.22, a, (l % 2 === 0 ? -0.14 : 0.1));
    head.add(lock);
  }

  // Articulated Arms (Upper Arm + Rolled Sleeve Cuff + Elbow Joint + Forearm + Sculpted Hand with Fingers)
  const makeArticulatedArm = (
    side: -1 | 1,
  ): {
    arm: THREE.Group;
    forearm: THREE.Group;
    handSocket: THREE.Group;
    fingerMeshes: THREE.Mesh[];
    thumb: THREE.Mesh;
  } => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.235, 0.48, 0);

    const upperGeo = createContouredLathe(
      [
        [0.044, -0.29],
        [0.052, -0.18],
        [0.06, -0.05],
        [0.054, 0.0],
      ],
      10,
      0.95,
      1.0,
    );
    const upper = new THREE.Mesh(upperGeo, shirtMat);
    upper.castShadow = true;
    arm.add(upper);

    // Rolled shirt cuff at elbow
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.05, 0.05, 10), shirtTrimMat);
    cuff.position.y = -0.26;
    arm.add(cuff);

    const forearm = new THREE.Group();
    forearm.position.set(0, -0.285, 0);
    arm.add(forearm);

    const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), skinMat);
    forearm.add(elbowJoint);

    const lowerGeo = createContouredLathe(
      [
        [0.031, -0.255],
        [0.038, -0.14],
        [0.045, -0.03],
        [0.04, 0.0],
      ],
      10,
      0.95,
      1.02,
    );
    const lower = new THREE.Mesh(lowerGeo, skinMat);
    lower.castShadow = true;
    forearm.add(lower);

    // Sculpted palm + articulated thumb & curlable fingers + exact palm grip socket
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), skinMat);
    palm.scale.set(0.75, 1.15, 0.95);
    palm.position.set(0, -0.285, 0.008);
    forearm.add(palm);

    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.032, 4, 5), skinMat);
    thumb.position.set(-side * 0.025, -0.285, 0.028);
    thumb.rotation.x = -0.6;
    forearm.add(thumb);

    const fingerMeshes: THREE.Mesh[] = [];
    for (let f = 0; f < 4; f++) {
      const offset = (f - 1.5) * 0.0135;
      const len = f === 1 || f === 2 ? 0.043 : 0.036;
      const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.0068, len, 4, 5), skinMat);
      finger.position.set(offset, -0.326, 0.016);
      finger.rotation.x = 0.24;
      forearm.add(finger);
      fingerMeshes.push(finger);
    }

    // Exact palm grip socket for hand-held props (umbrella handle in left hand)
    const handSocket = new THREE.Group();
    handSocket.position.set(0, -0.285, 0.016);
    forearm.add(handSocket);

    return { arm, forearm, handSocket, fingerMeshes, thumb };
  };

  const leftArmParts = makeArticulatedArm(-1);
  const rightArmParts = makeArticulatedArm(1);
  torso.add(leftArmParts.arm);
  torso.add(rightArmParts.arm);

  // Articulated Bengali Monsoon Umbrella attached cleanly to Arif's exact left-hand palm socket (right hand stays free for lantern)
  const umbrellaRig = createArticulatedUmbrella(textures);
  umbrellaRig.group.position.set(0, 0, 0);
  umbrellaRig.group.visible = false;
  umbrellaRig.group.userData.keepWithGLB = true;
  leftArmParts.handSocket.add(umbrellaRig.group);

  // Hurricane lantern attached cleanly to Arif's articulated right palm grip (no floating bail gap)
  const lanternRig = createHurricaneLantern(true, textures);
  lanternRig.group.position.set(0.008, -0.605, 0.036);
  lanternRig.group.scale.setScalar(0.92);
  lanternRig.group.userData.keepWithGLB = true;
  rightArmParts.forearm.add(lanternRig.group);

  // Articulated Legs (Thigh -> Knee Joint -> Calf/Shin -> Ankle -> Sculpted Worn Shoe)
  const makeArticulatedLeg = (side: -1 | 1): { leg: THREE.Group; shin: THREE.Group } => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.115, 0.82, 0);

    const thighGeo = createContouredLathe(
      [
        [0.056, -0.41],
        [0.064, -0.24],
        [0.076, -0.05],
        [0.082, 0.01],
      ],
      10,
      0.95,
      1.04,
    );
    const thigh = new THREE.Mesh(thighGeo, trouserMat);
    thigh.castShadow = true;
    thigh.receiveShadow = true;
    leg.add(thigh);

    const shin = new THREE.Group();
    shin.position.set(0, -0.41, 0);
    leg.add(shin);

    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.064, 8, 8), trouserMat);
    shin.add(knee);

    const calfGeo = createContouredLathe(
      [
        [0.042, -0.37],
        [0.050, -0.22],
        [0.058, -0.09],
        [0.062, 0.0],
      ],
      10,
      0.94,
      1.02,
    );
    const calf = new THREE.Mesh(calfGeo, trouserMat);
    calf.castShadow = true;
    shin.add(calf);

    // Sculpted weathered shoe (heel, upper vamp, rounded toe box, rubber sole)
    const footGroup = new THREE.Group();
    footGroup.position.set(0, -0.38, 0.03);
    shin.add(footGroup);

    const shoeUpper = new THREE.Mesh(
      createContouredLathe(
        [
          [0.048, -0.02],
          [0.056, 0.01],
          [0.05, 0.055],
          [0.042, 0.07],
        ],
        10,
        0.95,
        1.75,
      ),
      shoeMat,
    );
    shoeUpper.position.set(0, -0.02, 0.03);
    shoeUpper.castShadow = true;
    footGroup.add(shoeUpper);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.024, 0.23), soleMat);
    sole.position.set(0, -0.026, 0.032);
    footGroup.add(sole);

    return { leg, shin };
  };

  const leftLegParts = makeArticulatedLeg(-1);
  const rightLegParts = makeArticulatedLeg(1);
  bodyPivot.add(leftLegParts.leg);
  bodyPivot.add(rightLegParts.leg);

  // Parametric Context-Aware Wardrobe Controller (keeps Arif's face, hairstyle, skin & proportions 100% consistent)
  const OUTFIT_PALETTES: Record<
    ArifOutfitId,
    {
      shirt: number;
      trim: number;
      trouser: number;
      shoe: number;
      shirtRough: number;
      trouserRough: number;
      showCollar: boolean;
      showBelt: boolean;
      barefoot: boolean;
    }
  > = {
    arrival: {
      shirt: 0x8b7a62, // Weathered khaki/tan-olive collared shirt matching Arif reference
      trim: 0x6f5f4b,
      trouser: 0x44352b, // Dark espresso-brown textured trousers
      shoe: 0x4b392c, // Rugged dark brown leather boots
      shirtRough: 0.76,
      trouserRough: 0.8,
      showCollar: true,
      showBelt: true,
      barefoot: false,
    },
    indoor: {
      shirt: 0x7a7467, // Relaxed home cotton casual shirt
      trim: 0x60594d,
      trouser: 0x353b42,
      shoe: 0x362b22,
      shirtRough: 0.84,
      trouserRough: 0.86,
      showCollar: false,
      showBelt: false,
      barefoot: true,
    },
    sleeping: {
      shirt: 0x9aa4ae, // Soft cotton nightwear kurta/tee
      trim: 0x7f8a94,
      trouser: 0x2b3644,
      shoe: 0xa67754,
      shirtRough: 0.88,
      trouserRough: 0.88,
      showCollar: false,
      showBelt: false,
      barefoot: true,
    },
    morning: {
      shirt: 0x8d9782, // Fresh light sage-khaki morning cotton shirt
      trim: 0x6f7965,
      trouser: 0x42352c,
      shoe: 0x463529,
      shirtRough: 0.76,
      trouserRough: 0.78,
      showCollar: true,
      showBelt: true,
      barefoot: false,
    },
    exploration: {
      shirt: 0x5c5b48, // Practical rain-darkened olive-khaki exploration shirt
      trim: 0x454435,
      trouser: 0x3b2e25,
      shoe: 0x3f2f24,
      shirtRough: 0.68,
      trouserRough: 0.76,
      showCollar: true,
      showBelt: true,
      barefoot: false,
    },
  };

  const mudTint = new THREE.Color(0x2a2016);
  const tmpShirt = new THREE.Color();
  const tmpTrim = new THREE.Color();
  const tmpTrouser = new THREE.Color();
  const tmpShoe = new THREE.Color();

  const wardrobe: ArifWardrobeController = {
    currentOutfit: 'arrival',
    wetness: 0,
    dirtWear: 0,
    applyAppearance(outfit: ArifOutfitId, wetness: number, dirtWear: number) {
      const w = THREE.MathUtils.clamp(wetness, 0, 1);
      const d = THREE.MathUtils.clamp(dirtWear, 0, 1);
      wardrobe.currentOutfit = outfit;
      wardrobe.wetness = w;
      wardrobe.dirtWear = d;

      const p = OUTFIT_PALETTES[outfit] ?? OUTFIT_PALETTES.exploration;
      // Wet cloth becomes visibly darker and slightly more specular; dirt adds earthy mud dulling
      const wetDarken = 1 - w * 0.34;
      tmpShirt.setHex(p.shirt).multiplyScalar(wetDarken).lerp(mudTint, d * 0.24);
      tmpTrim.setHex(p.trim).multiplyScalar(wetDarken).lerp(mudTint, d * 0.22);
      tmpTrouser.setHex(p.trouser).multiplyScalar(1 - w * 0.3).lerp(mudTint, d * 0.42);
      tmpShoe.setHex(p.barefoot ? 0xa97a58 : p.shoe).lerp(mudTint, d * (p.barefoot ? 0.12 : 0.45));

      shirtMat.color.copy(tmpShirt);
      shirtMat.roughness = THREE.MathUtils.clamp(p.shirtRough - w * 0.34 + d * 0.14, 0.24, 0.94);
      shirtMat.metalness = 0.04 + w * 0.12;

      shirtTrimMat.color.copy(tmpTrim);
      shirtTrimMat.roughness = THREE.MathUtils.clamp(p.shirtRough + 0.06 - w * 0.28, 0.28, 0.95);

      trouserMat.color.copy(tmpTrouser);
      trouserMat.roughness = THREE.MathUtils.clamp(p.trouserRough - w * 0.32 + d * 0.18, 0.26, 0.95);
      trouserMat.metalness = 0.03 + w * 0.1;

      shoeMat.color.copy(tmpShoe);
      shoeMat.roughness = p.barefoot ? 0.62 : THREE.MathUtils.clamp(0.48 - w * 0.2 + d * 0.25, 0.22, 0.92);
      soleMat.color.setHex(p.barefoot ? 0x996d4d : 0x2b241d);

      collar.visible = p.showCollar;
      placket.visible = p.showCollar;
      pocket.visible = p.showCollar;
      beltGroup.visible = p.showBelt;
    },
  };
  wardrobe.applyAppearance('arrival', 0.08, 0.04);

  const rig: ArifRig = {
    root,
    bodyPivot,
    torso,
    head,
    leftArm: leftArmParts.arm,
    rightArm: rightArmParts.arm,
    leftForearm: leftArmParts.forearm,
    rightForearm: rightArmParts.forearm,
    leftLeg: leftLegParts.leg,
    rightLeg: rightLegParts.leg,
    leftShin: leftLegParts.shin,
    rightShin: rightLegParts.shin,
    leftHandSocket: leftArmParts.handSocket,
    setLeftHandGrip(gripAmount: number) {
      const g = THREE.MathUtils.clamp(gripAmount, 0, 1);
      for (let i = 0; i < leftArmParts.fingerMeshes.length; i++) {
        const fm = leftArmParts.fingerMeshes[i];
        fm.rotation.x = 0.25 + g * 1.18;
        fm.position.y = -0.326 + g * 0.024;
        fm.position.z = 0.016 + g * 0.012;
      }
      leftArmParts.thumb.rotation.x = -0.6 - g * 0.42;
      leftArmParts.thumb.rotation.z = g * 0.35;
    },
    setEmotionExpression(emotion: CharacterEmotionState, fearTier: FearTier) {
      const brows = (head.userData.brows as THREE.Mesh[] | undefined) || [];
      const fearWeight = fearTier === 'extreme' ? 1 : fearTier === 'high' ? 0.68 : fearTier === 'moderate' ? 0.32 : 0;
      const browTilt =
        emotion === 'fear' || fearWeight > 0.5
          ? 0.22 * Math.max(0.6, fearWeight)
          : emotion === 'sadness'
            ? 0.18
            : emotion === 'confusion'
              ? 0.12
              : 0;
      const browLift =
        emotion === 'fear' || fearTier === 'extreme'
          ? 0.0065
          : emotion === 'exhaustion'
            ? -0.003
            : 0;
      for (const brow of brows) {
        const side = (brow.userData.side as number) ?? 1;
        const baseZ = (brow.userData.baseRotZ as number) ?? Math.PI / 2;
        const baseY = (brow.userData.baseY as number) ?? 0.226;
        brow.rotation.z = baseZ + side * browTilt;
        brow.position.y = baseY + browLift;
      }
    },
    updateMouthOpen(amplitude: number) {
      const amp = THREE.MathUtils.clamp(amplitude, 0, 1);
      const mouth = head.userData.mouth as THREE.Mesh | undefined;
      if (mouth) {
        mouth.scale.set(1 + amp * 1.45, 1 + amp * 0.18, 1);
      }
      if (rig.mouthMorphs && rig.mouthMorphs.length > 0) {
        for (const binding of rig.mouthMorphs) {
          if (binding.mesh.morphTargetInfluences) {
            binding.mesh.morphTargetInfluences[binding.index] = amp * 0.85;
          }
        }
      }
    },
    lanternRig,
    umbrellaRig,
    backpackGroup: backpackRoot,
    wardrobe,
    setBackpackWorn(worn: boolean) {
      backpackRoot.visible = worn;
    },
    shadowPlane,
    mixer: null,
    actions: {},
    mouthMorphs: [],
  };

  // Automatic GLB swap hook when an externally rigged arif GLB is imported (V5.4 or legacy manifest)
  const assetMgr = AssetManager.getInstance();
  const arifAssetId = assetMgr.hasImportedAsset('arif_travel') ? 'arif_travel' : 'char_arif';
  assetMgr.attachImportedReplacement(arifAssetId, bodyPivot, {
    targetHeight: 1.75,
    onLoaded: (loaded) => {
      rig.mixer = loaded.mixer;
      rig.actions = loaded.actions;
      rig.mouthMorphs = loaded.mouthMorphs;
    },
  });

  return rig;
}

/**
 * Articulated traditional dark Bangladeshi monsoon umbrella:
 * Curved wooden handle, slender shaft, brass runner, 8-rib folding canopy dome,
 * and lightweight edge water-runoff drip streaks when open in rain.
 */
function createArticulatedUmbrella(textures: ProceduralTextureSet): UmbrellaRig {
  const group = new THREE.Group();

  const handleMat = new THREE.MeshStandardMaterial({ color: 0x3b2414, roughness: 0.56, metalness: 0.08 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x3a3f46, roughness: 0.34, metalness: 0.8 });
  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0x3a2027,
    envMapIntensity: 0.5,
    normalMap: textures.clothNormal,
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughness: 0.32, // wet waterproof cloth canopy sheen
    metalness: 0.14,
    side: THREE.DoubleSide,
  });

  // Curved wooden J-handle whose vertical grip section sits centered at local (0, 0, 0) inside Arif's palm
  const handleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.055, 0),
    new THREE.Vector3(0, -0.055, 0),
    new THREE.Vector3(0, -0.095, -0.038),
    new THREE.Vector3(0, -0.068, -0.072),
  ]);
  const handle = new THREE.Mesh(new THREE.TubeGeometry(handleCurve, 12, 0.0135, 7, false), handleMat);
  group.add(handle);

  // Main slender metal shaft extending 1.18m upward from palm so canopy rim clears Arif's hair by ~28cm
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.012, 1.16, 8), metalMat);
  shaft.position.y = 0.62;
  shaft.castShadow = true;
  group.add(shaft);

  // Sliding brass runner collar
  const runner = new THREE.Mesh(
    new THREE.CylinderGeometry(0.017, 0.017, 0.044, 8),
    new THREE.MeshStandardMaterial({ color: 0xa28852, roughness: 0.34, metalness: 0.84 }),
  );
  runner.position.y = 0.82;
  group.add(runner);

  // Collapsible canopy dome + 8 underside structural ribs (shallow realistic umbrella profile clears head cleanly!)
  const canopyPivot = new THREE.Group();
  canopyPivot.position.y = 1.18;
  group.add(canopyPivot);

  const domeRadius = 0.92;
  const phiLength = Math.PI * 0.30; // 45° => wide 0.55m rim radius with shallow 0.22m dome drop (never covers head!)
  const canopyGeo = new THREE.SphereGeometry(domeRadius, 18, 9, 0, Math.PI * 2, 0, phiLength);
  const canopyMesh = new THREE.Mesh(canopyGeo, canopyMat);
  // Shift down by exact domeRadius so the apex sits right at canopyPivot (y = 0) and rim sits at y = -0.228
  canopyMesh.position.y = -domeRadius;
  canopyMesh.castShadow = true;
  canopyMesh.receiveShadow = true;
  canopyPivot.add(canopyMesh);

  const ribs: THREE.Mesh[] = [];
  const rimR = Math.sin(phiLength) * domeRadius * 0.97;
  const rimDrop = (1 - Math.cos(phiLength)) * domeRadius * 0.97;
  const ribLen = Math.hypot(rimR, rimDrop);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, ribLen, 5), metalMat);
    const midX = Math.cos(a) * rimR * 0.5;
    const midZ = Math.sin(a) * rimR * 0.5;
    const midY = -rimDrop * 0.5 - 0.012;
    rib.position.set(midX, midY, midZ);
    // Align cylinder Y axis cleanly from apex (0, -0.01, 0) to rim point
    const dir = new THREE.Vector3(Math.cos(a) * rimR, -rimDrop, Math.sin(a) * rimR).normalize();
    rib.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    canopyPivot.add(rib);
    ribs.push(rib);
  }

  // Metal finial tip above canopy apex
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.065, 6), metalMat);
  tip.position.y = 0.032;
  canopyPivot.add(tip);

  // Lightweight canopy rim water runoff drips + subtle top-of-canopy rain impact ripples
  const dripCount = 14;
  const dripPositions = new Float32Array(dripCount * 6);
  const dripPhases = new Float32Array(dripCount);
  for (let i = 0; i < dripCount; i++) {
    dripPhases[i] = Math.random();
  }
  const dripGeo = new THREE.BufferGeometry();
  dripGeo.setAttribute('position', new THREE.BufferAttribute(dripPositions, 3));
  const dripMat = new THREE.LineBasicMaterial({
    color: 0xa6c4de,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
  });
  const dripLines = new THREE.LineSegments(dripGeo, dripMat);
  dripLines.frustumCulled = false;
  canopyPivot.add(dripLines);

  // Subtle top-of-canopy raindrop impact rings (4 tiny pooled rings on the upper dome)
  const topImpactGroup = new THREE.Group();
  const topImpacts: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; phase: number; angle: number; rad: number }> = [];
  const impactGeo = new THREE.RingGeometry(0.025, 0.042, 10);
  impactGeo.rotateX(-Math.PI / 2);
  for (let i = 0; i < 4; i++) {
    const imat = new THREE.MeshBasicMaterial({
      color: 0xc2d8eb,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const imesh = new THREE.Mesh(impactGeo, imat);
    topImpactGroup.add(imesh);
    topImpacts.push({
      mesh: imesh,
      mat: imat,
      phase: i * 0.25,
      angle: i * 1.6,
      rad: 0.14 + (i % 3) * 0.12,
    });
  }
  canopyPivot.add(topImpactGroup);

  const rig: UmbrellaRig = {
    group,
    canopyPivot,
    runner,
    canopyMesh,
    ribs,
    dripLines,
    dripPositions,
    dripPhases,
    openProgress: 0,
    setOpenAmount(t: number, rainIntensity: number, dt: number) {
      const clamped = THREE.MathUtils.clamp(t, 0, 1);
      rig.openProgress = clamped;
      // Hide cleanly when stowed so no closed cone hovers near Arif's shoulder/head
      group.visible = clamped > 0.05;
      const radial = 0.35 + clamped * 0.65;
      const vertical = 1.02 - clamped * 0.02;
      canopyPivot.scale.set(radial, vertical, radial);
      runner.position.y = 0.58 + clamped * 0.36;
      canopyMat.roughness = 0.44 - Math.min(1, rainIntensity) * 0.2;

      const showDrips = clamped > 0.78 && rainIntensity > 0.08;
      dripLines.visible = showDrips;
      topImpactGroup.visible = showDrips;
      if (showDrips) {
        const posAttr = dripLines.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < dripCount; i++) {
          dripPhases[i] = (dripPhases[i] + dt * (1.25 + rainIntensity * 1.45)) % 1;
          const p = dripPhases[i];
          const ang = (i / dripCount) * Math.PI * 2 + 0.18;
          const r = rimR + p * 0.045;
          const x = Math.cos(ang) * r;
          const z = Math.sin(ang) * r;
          const yTop = -rimDrop - p * 0.72;
          const idx = i * 6;
          dripPositions[idx] = x;
          dripPositions[idx + 1] = yTop;
          dripPositions[idx + 2] = z;
          dripPositions[idx + 3] = x;
          dripPositions[idx + 4] = yTop - 0.11;
          dripPositions[idx + 5] = z;
        }
        posAttr.needsUpdate = true;

        for (let i = 0; i < topImpacts.length; i++) {
          const imp = topImpacts[i];
          imp.phase += dt * (2.2 + rainIntensity * 1.8);
          if (imp.phase >= 1) {
            imp.phase -= 1;
            imp.angle = Math.random() * Math.PI * 2;
            imp.rad = 0.1 + Math.random() * 0.34;
          }
          const ySurf = -domeRadius + Math.sqrt(Math.max(0.01, domeRadius * domeRadius - imp.rad * imp.rad)) + 0.015;
          imp.mesh.position.set(Math.cos(imp.angle) * imp.rad, ySurf, Math.sin(imp.angle) * imp.rad);
          const sc = 0.45 + imp.phase * 1.45;
          imp.mesh.scale.set(sc, 1, sc);
          imp.mat.opacity = (1 - imp.phase) * 0.38 * Math.min(1, rainIntensity * 1.2);
        }
      }
    },
  };

  return rig;
}

/**
 * Standalone world Canvas Travel Backpack prop (visually identical to Arif's worn pack)
 * for resting beside Arif inside the boat or beside the bed in Dadi's house.
 */
export function createStandaloneBackpack(textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();
  const bagMat = new THREE.MeshStandardMaterial({
    color: 0x4b3422,
    normalMap: textures.clothNormal,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughness: 0.76,
  });
  const strapMat = new THREE.MeshStandardMaterial({ color: 0x221810, roughness: 0.84 });
  const buckleMat = new THREE.MeshStandardMaterial({ color: 0x8c7344, roughness: 0.35, metalness: 0.8 });

  const bodyGeo = createContouredLathe(
    [
      [0.12, 0.0],
      [0.18, 0.04],
      [0.185, 0.28],
      [0.165, 0.4],
      [0.11, 0.44],
    ],
    12,
    1.05,
    0.6,
  );
  const body = new THREE.Mesh(bodyGeo, bagMat);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  const flap = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.11, 0.19), strapMat);
  flap.position.set(0, 0.395, 0.01);
  flap.rotation.x = -0.12;
  group.add(flap);

  const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.15, 0.075), bagMat);
  pouch.position.set(0, 0.16, 0.105);
  group.add(pouch);

  for (const bx of [-0.075, 0.075]) {
    const bStrap = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.28, 0.016), strapMat);
    bStrap.position.set(bx, 0.26, 0.112);
    group.add(bStrap);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.032, 0.024), buckleMat);
    buckle.position.set(bx, 0.31, 0.118);
    group.add(buckle);
  }
  return group;
}

/**
 * Closed folded monsoon umbrella resting in a rustic clay corner stand near the house entrance.
 */
export function createClosedUmbrellaStand(textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();
  const clayMat = new THREE.MeshStandardMaterial({ color: 0x6f432b, roughness: 0.88 });
  const pot = new THREE.Mesh(
    createContouredLathe([[0.12, 0], [0.16, 0.14], [0.15, 0.38], [0.13, 0.48], [0.145, 0.52]], 12),
    clayMat,
  );
  pot.castShadow = true;
  group.add(pot);

  const closedUmbrella = new THREE.Group();
  closedUmbrella.position.set(0.02, 0.12, 0);
  closedUmbrella.rotation.z = -0.12;
  const wrapMat = new THREE.MeshStandardMaterial({
    color: 0x181f26,
    normalMap: textures.clothNormal,
    roughness: 0.56,
  });
  const handleMat = new THREE.MeshStandardMaterial({ color: 0x3b2414, roughness: 0.55 });
  const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.044, 0.72, 10), wrapMat);
  wrap.position.y = 0.36;
  wrap.castShadow = true;
  closedUmbrella.add(wrap);
  const jCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.72, 0),
    new THREE.Vector3(0, 0.84, 0),
    new THREE.Vector3(0.04, 0.87, 0),
    new THREE.Vector3(0.07, 0.83, 0),
  ]);
  closedUmbrella.add(new THREE.Mesh(new THREE.TubeGeometry(jCurve, 8, 0.012, 6, false), handleMat));
  group.add(closedUmbrella);
  group.userData.umbrellaMesh = closedUmbrella;
  return group;
}

/**
 * ELDERLY BOATMAN (মাঝি) — Completely reconstructed rural Bangladeshi boatman:
 * Weathered face with grey-streaked beard & tousled hair, slightly stooped shoulders,
 * faded cotton shirt with rolled sleeves, checkered blue lungi with natural drape folds,
 * draped red-checkered gamcha over his left shoulder, articulated arms & hands holding
 * a segmented bamboo punting pole, bare weathered feet grounded on the wooden pier.
 */
export function createBoatmanCharacter(textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 1.15),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.62,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  shadow.userData.keepWithGLB = true;
  group.add(shadow);

  const skinMat = new THREE.MeshStandardMaterial({
    color: 0x8c5d3c, // Sun-darkened weathered skin matching Boatman reference
    normalMap: textures.skinDetailNormal,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughness: 0.76,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x9fa3a8, roughness: 0.86 });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: 0xa28d71, // Sweat-weathered sand-beige short-sleeve cotton shirt
    normalMap: textures.clothNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.88,
  });
  const shirtTrimMat = new THREE.MeshStandardMaterial({ color: 0x867258, roughness: 0.9 });
  const lungiMat = new THREE.MeshStandardMaterial({
    map: textures.boatmanLungiTex,
    normalMap: textures.clothNormal,
    normalScale: new THREE.Vector2(0.6, 0.6),
    roughness: 0.88,
  });
  const gamchaMat = new THREE.MeshStandardMaterial({
    map: textures.gamchaCloth,
    normalMap: textures.clothNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.88,
    side: THREE.DoubleSide,
  });
  const sandalMat = new THREE.MeshStandardMaterial({ color: 0x3f2d21, roughness: 0.86 });

  // Weathered ankles, feet & dark brown flip-flop sandals (matching reference)
  for (const sx of [-0.09, 0.09]) {
    const ankle = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.038, 0.14, 8), skinMat);
    ankle.position.set(sx, 0.08, 0);
    group.add(ankle);

    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 6), skinMat);
    foot.scale.set(0.85, 0.45, 1.75);
    foot.position.set(sx, 0.032, 0.042);
    group.add(foot);

    const sandalSole = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.018, 0.21), sandalMat);
    sandalSole.position.set(sx, 0.012, 0.044);
    group.add(sandalSole);

    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.007, 5, 8, Math.PI), sandalMat);
    strap.position.set(sx, 0.026, 0.068);
    group.add(strap);
  }

  // Draped pleated traditional Bangladeshi Lungi (LatheGeometry with natural waist fold & hem)
  const lungiGeo = createContouredLathe(
    [
      [0.245, 0.09],
      [0.23, 0.25],
      [0.215, 0.52],
      [0.205, 0.78],
      [0.22, 0.88],
      [0.19, 0.94],
    ],
    16,
    1.04,
    0.86,
  );
  const lungi = new THREE.Mesh(lungiGeo, lungiMat);
  lungi.castShadow = true;
  lungi.receiveShadow = true;
  group.add(lungi);

  // Slightly stooped weathered torso
  const torso = new THREE.Group();
  torso.position.set(0, 0.92, 0);
  torso.rotation.x = 0.05;
  group.add(torso);

  const chestGeo = createContouredLathe(
    [
      [0.185, 0.0],
      [0.175, 0.14],
      [0.205, 0.34],
      [0.215, 0.46],
      [0.165, 0.53],
      [0.09, 0.56],
    ],
    14,
    1.06,
    0.72,
  );
  const chest = new THREE.Mesh(chestGeo, shirtMat);
  chest.castShadow = true;
  chest.receiveShadow = true;
  torso.add(chest);

  // Shirt half-placket, left chest pocket & weathered collar
  const placket = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.28, 0.016), shirtTrimMat);
  placket.position.set(0, 0.38, 0.144);
  torso.add(placket);
  const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.014), shirtTrimMat);
  pocket.position.set(0.08, 0.35, 0.138);
  torso.add(pocket);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.02, 6, 12, Math.PI * 1.5), shirtTrimMat);
  collar.rotation.x = Math.PI / 2;
  collar.rotation.z = Math.PI * 0.74;
  collar.position.set(0, 0.552, -0.005);
  torso.add(collar);

  // Draped Red-and-Cream Checkered Gamcha curving over Boatman's LEFT shoulder (matching reference!)
  const gamchaCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.14, 0.08, -0.14),
    new THREE.Vector3(-0.155, 0.38, -0.125),
    new THREE.Vector3(-0.15, 0.545, 0.01),
    new THREE.Vector3(-0.12, 0.37, 0.155),
    new THREE.Vector3(-0.09, 0.16, 0.158),
  ]);
  const gamchaMesh = new THREE.Mesh(new THREE.TubeGeometry(gamchaCurve, 16, 0.052, 6, false), gamchaMat);
  gamchaMesh.scale.set(1.38, 1.0, 0.52);
  gamchaMesh.castShadow = true;
  torso.add(gamchaMesh);

  // Sculpted weathered head with thick wavy silver-grey hair & full weathered beard
  const head = buildSculptedHead(skinMat, hairMat, { hasBeard: true, isElderly: true, beardMat: hairMat });
  head.position.set(0, 0.55, 0.01);
  torso.add(head);

  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.121, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6),
    hairMat,
  );
  hairCap.scale.set(0.97, 1.06, 1.08);
  hairCap.position.set(0, 0.23, -0.01);
  head.add(hairCap);

  // Wavy silver-grey hair locks across brow & temples matching Boatman reference
  const waveLockGeo = createHairLockGeometry(0.095, 0.044, 0.025);
  for (let i = 0; i < 6; i++) {
    const lock = new THREE.Mesh(waveLockGeo, hairMat);
    const a = -0.78 + (i / 5) * 1.56;
    lock.position.set(Math.sin(a) * 0.084, 0.295, Math.cos(a) * 0.095);
    lock.rotation.set(-0.26, a, (i % 2 === 0 ? -0.16 : 0.14));
    head.add(lock);
  }

  // Articulated arms: left hand gripping bamboo pole when standing; both hands gripping oar when rowing
  const makeBoatmanArm = (side: -1 | 1, holdingPole: boolean) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.22, 0.47, 0);

    const sleeve = new THREE.Mesh(
      createContouredLathe([[0.05, -0.22], [0.058, -0.06], [0.054, 0]], 9),
      shirtMat,
    );
    sleeve.castShadow = true;
    arm.add(sleeve);

    const forearm = new THREE.Group();
    forearm.position.set(0, -0.22, 0);
    forearm.rotation.x = holdingPole ? -0.95 : -0.28;
    forearm.rotation.z = holdingPole ? 0.22 : -side * 0.08;
    arm.add(forearm);

    const lower = new THREE.Mesh(
      createContouredLathe([[0.032, -0.26], [0.044, -0.02], [0.04, 0]], 9),
      skinMat,
    );
    lower.castShadow = true;
    forearm.add(lower);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 6), skinMat);
    hand.scale.set(0.82, 1.12, 0.95);
    hand.position.y = -0.285;
    forearm.add(hand);

    arm.rotation.x = holdingPole ? -0.35 : 0.08;
    arm.rotation.z = side * 0.14;
    return { arm, forearm };
  };

  const leftArmParts = makeBoatmanArm(-1, true);
  const rightArmParts = makeBoatmanArm(1, false);
  const leftArm = leftArmParts.arm;
  const rightArm = rightArmParts.arm;
  torso.add(leftArm);
  torso.add(rightArm);

  // Long segmented bamboo punting pole (visible when standing at the ghat)
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.034, 3.3, 8),
    new THREE.MeshStandardMaterial({
      map: textures.bambooCulm,
      normalMap: textures.bambooCulmNormal,
      roughness: 0.62,
    }),
  );
  pole.position.set(-0.42, 1.62, 0.10);
  pole.rotation.z = 0.06;
  pole.castShadow = true;
  group.add(pole);

  // Traditional Bangladeshi wooden oar (বৈঠা) aligned cleanly between both hands while seated & rowing
  const oarGroup = new THREE.Group();
  oarGroup.position.set(0.22, 0.78, 0.34);
  const oarWoodMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    normalMap: textures.woodNormal,
    color: 0x5c3e24,
    roughness: 0.72,
  });
  const oarShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.025, 2.45, 8), oarWoodMat);
  oarShaft.position.y = -0.78;
  oarShaft.castShadow = true;
  oarGroup.add(oarShaft);
  const oarBlade = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.68, 0.028), oarWoodMat);
  oarBlade.position.set(0, -1.88, 0);
  oarBlade.castShadow = true;
  oarGroup.add(oarBlade);
  const oarBladeTip = new THREE.Object3D();
  oarBladeTip.position.set(0, -2.18, 0);
  oarGroup.add(oarBladeTip);
  oarGroup.visible = false;
  group.add(oarGroup);

  group.userData.boatmanRig = {
    torso,
    head,
    leftArm,
    rightArm,
    lungi,
    pole,
    oarGroup,
    oarBladeTip,
    shadow,
    setSeatedRowing(seated: boolean, rowPhase = 0, lookAtArif = 0) {
      pole.visible = !seated;
      oarGroup.visible = seated;
      shadow.visible = !seated;
      if (seated) {
        lungi.scale.set(1.12, 0.56, 1.18);
        lungi.position.y = 0.16;
        torso.position.y = 0.52;
        const stroke = Math.sin(rowPhase);
        const dip = Math.cos(rowPhase);
        torso.rotation.x = 0.14 + stroke * 0.15;
        torso.rotation.y = -0.14 + stroke * 0.07;
        // Both hands reach across & grip the wooden oar shaft cleanly during the rowing stroke
        leftArm.rotation.set(-0.76 + stroke * 0.34, 0.34, -0.32);
        leftArmParts.forearm.rotation.set(-0.78, 0, 0.32);
        rightArm.rotation.set(-0.68 + stroke * 0.38, -0.14, 0.16);
        rightArmParts.forearm.rotation.set(-0.84, 0, -0.14);
        oarGroup.position.set(0.22, 0.78 + dip * 0.07, 0.36 + stroke * 0.15);
        oarGroup.rotation.set(-0.3 + stroke * 0.48, 0.12, -0.42 + dip * 0.16);
        head.rotation.y = THREE.MathUtils.lerp(head.rotation.y, lookAtArif, 0.12);
        head.rotation.x = 0.04 - stroke * 0.04;
      } else {
        lungi.scale.set(1, 1, 1);
        lungi.position.y = 0;
        torso.position.y = 0.92;
        torso.rotation.x = 0.05;
        torso.rotation.y = 0;
        leftArm.rotation.set(-0.35, 0, -0.14);
        leftArmParts.forearm.rotation.set(-0.95, 0, 0.22);
        rightArm.rotation.set(0.08, 0, 0.14);
        rightArmParts.forearm.rotation.set(-0.28, 0, -0.08);
        head.rotation.y = THREE.MathUtils.lerp(head.rotation.y, lookAtArif, 0.12);
        head.rotation.x = 0;
      }
    },
  };

  AssetManager.getInstance().attachImportedReplacement('char_boatman', group, { targetHeight: 1.72 });
  return group;
}

/**
 * GRANDMOTHER (দাদি) — Reconstructed elderly Bangladeshi woman in draped cotton saree
 * with crimson border, sculpted head with silver hair bun (খোঁপা), and articulated arms.
 */
export function createDadiCharacter(textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 1.15),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.62,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.022;
  shadow.userData.keepWithGLB = true;
  group.add(shadow);

  const sareeMat = new THREE.MeshStandardMaterial({
    map: textures.dadiSareeTex, // Charcoal-taupe handloom saree with broad oatmeal-beige hem matching Dadi reference
    normalMap: textures.clothNormal,
    normalScale: new THREE.Vector2(0.5, 0.5),
    roughness: 0.9,
    side: THREE.DoubleSide,
  });
  const borderMat = new THREE.MeshStandardMaterial({
    color: 0xa58e6d, // Broad warm oatmeal-beige woven saree border
    normalMap: textures.clothNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.88,
    side: THREE.DoubleSide,
  });
  const blouseMat = new THREE.MeshStandardMaterial({
    color: 0x4b3835, // Muted dark plum-brown cotton half-sleeve blouse
    normalMap: textures.clothNormal,
    roughness: 0.88,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0x9b6d4a,
    normalMap: textures.skinDetailNormal,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughness: 0.78,
  });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0xb6b8bc, roughness: 0.86 });
  const bangleMat = new THREE.MeshStandardMaterial({ color: 0xa6894b, roughness: 0.34, metalness: 0.78 });
  const sandalMat = new THREE.MeshStandardMaterial({ color: 0x3b2a20, roughness: 0.85 });

  // Feet & simple dark brown flat leather sandals
  for (const sx of [-0.075, 0.075]) {
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 6), skinMat);
    foot.scale.set(0.84, 0.42, 1.65);
    foot.position.set(sx, 0.026, 0.038);
    group.add(foot);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.084, 0.015, 0.19), sandalMat);
    sole.position.set(sx, 0.01, 0.04);
    group.add(sole);
  }

  // Draped saree lower skirt with pleated flare
  const skirtGeo = createContouredLathe(
    [
      [0.32, 0.04],
      [0.305, 0.14],
      [0.255, 0.44],
      [0.215, 0.72],
      [0.19, 0.94],
    ],
    16,
    1.04,
    0.92,
  );
  const skirt = new THREE.Mesh(skirtGeo, sareeMat);
  skirt.castShadow = true;
  skirt.receiveShadow = true;
  group.add(skirt);

  // Gently bowed elderly torso wrapped in blouse & diagonal saree pallu
  const torso = new THREE.Group();
  torso.position.set(0, 0.92, 0.01);
  torso.rotation.x = 0.07;
  group.add(torso);

  const bodice = new THREE.Mesh(
    createContouredLathe(
      [
        [0.185, 0],
        [0.192, 0.2],
        [0.184, 0.4],
        [0.145, 0.48],
        [0.085, 0.52],
      ],
      14,
      1.02,
      0.78,
    ),
    sareeMat,
  );
  bodice.castShadow = true;
  torso.add(bodice);

  // Broad diagonal oatmeal-beige saree border draped across chest (matching Dadi reference)
  const palluCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.15, 0.02, 0.135),
    new THREE.Vector3(0.02, 0.26, 0.158),
    new THREE.Vector3(-0.125, 0.47, 0.055),
    new THREE.Vector3(-0.14, 0.34, -0.14),
    new THREE.Vector3(-0.12, -0.02, -0.17),
  ]);
  const pallu = new THREE.Mesh(new THREE.TubeGeometry(palluCurve, 16, 0.055, 6, false), borderMat);
  pallu.scale.set(1.25, 1.0, 0.48);
  torso.add(pallu);

  const head = buildSculptedHead(skinMat, hairMat, { jawWidth: 0.92, isElderly: true });
  head.position.set(0, 0.51, 0.02);
  torso.add(head);

  const hairCrown = new THREE.Mesh(
    new THREE.SphereGeometry(0.118, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairMat,
  );
  hairCrown.scale.set(0.95, 1.05, 1.06);
  hairCrown.position.set(0, 0.224, -0.01);
  head.add(hairCrown);

  // Traditional modest saree ghomta (head drape) framing Dadi's silver-grey hair (matching reference!)
  const ghomtaHood = new THREE.Mesh(
    new THREE.SphereGeometry(0.134, 14, 10, -Math.PI * 0.15, Math.PI * 1.3, 0, Math.PI * 0.68),
    sareeMat,
  );
  ghomtaHood.scale.set(1.02, 1.08, 1.12);
  ghomtaHood.position.set(0, 0.224, -0.018);
  ghomtaHood.rotation.y = Math.PI * 0.5;
  ghomtaHood.castShadow = true;
  head.add(ghomtaHood);

  const ghomtaRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.128, 0.016, 6, 14, Math.PI * 1.15),
    borderMat,
  );
  ghomtaRim.position.set(0, 0.215, 0.048);
  ghomtaRim.rotation.z = -Math.PI * 0.075;
  head.add(ghomtaRim);

  // Draped ghomta cloth falling behind right shoulder into back saree fold
  const ghomtaBack = new THREE.Mesh(createHairLockGeometry(0.46, 0.24, 0.05), sareeMat);
  ghomtaBack.position.set(0.06, 0.22, -0.12);
  ghomtaBack.rotation.y = Math.PI;
  head.add(ghomtaBack);

  // Articulated arms with dark plum-brown half-sleeve blouse & thin brass/gold wrist bangles
  const dadiArms: THREE.Group[] = [];
  for (const s of [-1, 1] as const) {
    const arm = new THREE.Group();
    arm.position.set(s * 0.2, 0.43, 0.01);
    arm.rotation.set(-0.24, 0, s * 0.14);
    const upper = new THREE.Mesh(createContouredLathe([[0.044, -0.22], [0.052, 0]], 9), blouseMat);
    upper.castShadow = true;
    arm.add(upper);

    const cuffTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.045, 0.022, 9), borderMat);
    cuffTrim.position.y = -0.215;
    arm.add(cuffTrim);

    const forearm = new THREE.Group();
    forearm.position.y = -0.22;
    forearm.rotation.set(-0.46, 0, -s * 0.2);
    arm.add(forearm);
    const lower = new THREE.Mesh(createContouredLathe([[0.028, -0.21], [0.038, 0]], 8), skinMat);
    forearm.add(lower);
    const bangle = new THREE.Mesh(new THREE.TorusGeometry(0.031, 0.0045, 6, 12), bangleMat);
    bangle.rotation.x = Math.PI / 2;
    bangle.position.y = -0.175;
    forearm.add(bangle);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.032, 7, 6), skinMat);
    hand.position.y = -0.22;
    forearm.add(hand);

    torso.add(arm);
    dadiArms.push(arm);
  }

  group.userData.dadiRig = { torso, head, leftArm: dadiArms[0], rightArm: dadiArms[1] };

  AssetManager.getInstance().attachImportedReplacement('char_dadi', group, { targetHeight: 1.56 });
  return group;
}

/**
 * MAYA RAHMAN — Arif's beloved missing sister / childhood friend (1.65m):
 * Matched to realistic Maya reference: warm golden-tan skin, long wavy loose black hair flowing past shoulders,
 * muted forest-teal embroidered salwar kameez, draped sand-beige cotton dupatta down both shoulders with fringe,
 * dark taupe salwar trousers, brown slip-on juttis, and silver wrist bangle.
 */
export function createMayaCharacter(textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.05, 1.05),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.56,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  shadow.userData.keepWithGLB = true;
  group.add(shadow);

  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xa37552, // Warm golden-tan skin matching Maya reference
    normalMap: textures.skinDetailNormal,
    normalScale: new THREE.Vector2(0.24, 0.24),
    roughness: 0.64,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x101216,
    roughness: 0.56,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  const kameezMat = new THREE.MeshStandardMaterial({
    map: textures.mayaKameezTex, // Muted forest-teal embroidered cotton kameez
    normalMap: textures.clothNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.84,
  });
  const embroideryMat = new THREE.MeshStandardMaterial({ color: 0xb89c74, roughness: 0.86 });
  const dupattaMat = new THREE.MeshStandardMaterial({
    map: textures.mayaDupattaTex, // Warm sand-beige woven cotton dupatta
    normalMap: textures.clothNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.88,
    side: THREE.DoubleSide,
  });
  const salwarMat = new THREE.MeshStandardMaterial({
    color: 0x473e3a, // Dark taupe-brown salwar trousers
    normalMap: textures.clothNormal,
    roughness: 0.86,
  });
  const juttiMat = new THREE.MeshStandardMaterial({ color: 0x563e31, roughness: 0.72 });

  // Flowing long teal kameez skirt (mid-calf length with side slits look)
  const lower = new THREE.Mesh(
    createContouredLathe([[0.275, 0.32], [0.235, 0.62], [0.165, 0.94]], 16, 1.02, 0.86),
    kameezMat,
  );
  lower.castShadow = true;
  lower.receiveShadow = true;
  group.add(lower);

  // Dark taupe salwar trousers & brown slip-on juttis
  for (const sx of [-0.08, 0.08]) {
    const leg = new THREE.Mesh(
      createContouredLathe([[0.042, 0.06], [0.062, 0.2], [0.072, 0.36]], 10),
      salwarMat,
    );
    leg.position.set(sx, 0.0, 0);
    leg.castShadow = true;
    group.add(leg);
    const jutti = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 6), juttiMat);
    jutti.scale.set(0.84, 0.44, 1.72);
    jutti.position.set(sx, 0.022, 0.04);
    group.add(jutti);
  }

  const torso = new THREE.Group();
  torso.position.y = 0.92;
  group.add(torso);

  const chest = new THREE.Mesh(
    createContouredLathe([[0.155, 0], [0.176, 0.24], [0.166, 0.41], [0.082, 0.49]], 14, 1.0, 0.74),
    kameezMat,
  );
  chest.castShadow = true;
  torso.add(chest);

  // Fine sand-beige vertical embroidered neckline placket matching Maya reference
  const necklineTrim = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.22, 0.015), embroideryMat);
  necklineTrim.position.set(0, 0.34, 0.126);
  torso.add(necklineTrim);

  // Warm sand-beige woven dupatta draped neatly over BOTH shoulders hanging straight down front with tasseled ends
  for (const side of [-1, 1] as const) {
    const drapeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.115, 0.26, -0.11),
      new THREE.Vector3(side * 0.132, 0.465, 0.0),
      new THREE.Vector3(side * 0.11, 0.32, 0.145),
      new THREE.Vector3(side * 0.105, 0.06, 0.152),
      new THREE.Vector3(side * 0.108, -0.14, 0.145),
    ]);
    const drape = new THREE.Mesh(new THREE.TubeGeometry(drapeCurve, 16, 0.042, 6, false), dupattaMat);
    drape.scale.set(1.25, 1.0, 0.38);
    drape.castShadow = true;
    torso.add(drape);
  }

  // Articulated arms (3/4 teal sleeves with beige embroidered cuff trim + hands + silver wrist bangle)
  const leftArm = new THREE.Group();
  const rightArm = new THREE.Group();
  const bangleMat = new THREE.MeshStandardMaterial({ color: 0xc9ced6, roughness: 0.28, metalness: 0.85 });
  for (const [arm, side] of [
    [leftArm, -1],
    [rightArm, 1],
  ] as const) {
    arm.position.set(side * 0.19, 0.42, 0);
    arm.rotation.set(-0.08, 0, side * 0.1);
    const sleeve = new THREE.Mesh(createContouredLathe([[0.036, -0.29], [0.046, 0]], 9), kameezMat);
    sleeve.castShadow = true;
    arm.add(sleeve);
    const sleeveTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.037, 0.022, 9), embroideryMat);
    sleeveTrim.position.y = -0.285;
    arm.add(sleeveTrim);
    const forearm = new THREE.Mesh(createContouredLathe([[0.025, -0.45], [0.034, -0.29]], 9), skinMat);
    arm.add(forearm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.03, 7, 6), skinMat);
    hand.scale.set(0.8, 1.12, 0.9);
    hand.position.y = -0.47;
    arm.add(hand);
    if (side === -1) {
      const bangle = new THREE.Mesh(new THREE.TorusGeometry(0.031, 0.005, 6, 12), bangleMat);
      bangle.rotation.x = Math.PI / 2;
      bangle.position.y = -0.42;
      arm.add(bangle);
    }
    torso.add(arm);
  }

  const head = buildSculptedHead(skinMat, hairMat, { jawWidth: 0.85 });
  head.position.set(0, 0.49, 0);
  torso.add(head);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.119, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.65),
    hairMat,
  );
  hair.position.set(0, 0.226, -0.01);
  head.add(hair);

  // Long wavy loose black hair framing cheeks & cascading past shoulders (matching Maya reference!)
  const frontWaveGeo = createHairLockGeometry(0.42, 0.068, 0.042);
  const backWaveGeo = createHairLockGeometry(0.56, 0.095, 0.048);
  for (const side of [-1, 1]) {
    const frontLock = new THREE.Mesh(frontWaveGeo, hairMat);
    frontLock.position.set(side * 0.098, 0.245, 0.042);
    frontLock.rotation.set(0.04, side * 0.72, -side * 0.08);
    head.add(frontLock);

    const midLock = new THREE.Mesh(frontWaveGeo, hairMat);
    midLock.position.set(side * 0.104, 0.235, -0.025);
    midLock.rotation.set(0.08, side * 1.48, -side * 0.06);
    head.add(midLock);
  }
  for (let b = -2; b <= 2; b++) {
    const backLock = new THREE.Mesh(backWaveGeo, hairMat);
    backLock.position.set(b * 0.042, 0.23, -0.102);
    backLock.rotation.y = Math.PI + b * 0.22;
    head.add(backLock);
  }

  group.userData.mayaRig = { torso, head, leftArm, rightArm };

  const assetMgr = AssetManager.getInstance();
  assetMgr.attachImportedReplacement(assetMgr.hasImportedAsset('maya') ? 'maya' : 'char_maya', group, {
    targetHeight: 1.65,
  });
  return group;
}

/**
 * Helper: Builds a single complete Nishi visual form sub-rig:
 * - 'mimic': Almost human (~1.72m) eerie village silhouette in dark cotton saree, uncanny stillness
 * - 'stalker': Concept-matched (~1.98m) cadaverous grey skin, hollow pale dark-ringed eyes, wide eerie smile,
 *              wet clinging dark hair, soiled off-white/cream cotton saree, barefoot, elongated dark-nailed claws
 * - 'wraith': Concept-matched (~2.45m) gaunt emaciated silhouette, glowing hollow white eyes, gaping dark mouth,
 *             wild waist-length black hair, torn tattered cream saree with frayed hem, long clawed limbs
 */
function buildNishiFormSubRig(
  form: NishiForm,
  textures?: ProceduralTextureSet,
): NishiFormSubRig {
  const group = new THREE.Group();
  const isMimic = form === 'mimic';
  const isStalker = form === 'stalker';
  const isWraith = form === 'wraith';

  const clothMat = new THREE.MeshStandardMaterial({
    map: isMimic
      ? textures?.nishiMimicSareeTex ?? null
      : isStalker
        ? textures?.nishiStalkerSareeTex ?? null
        : textures?.nishiWraithSareeTex ?? null,
    color: isMimic ? 0xd2cbc0 : isStalker ? 0xd8d0c2 : 0xd0c6b8,
    normalMap: textures?.clothNormal ?? null,
    normalScale: new THREE.Vector2(isWraith ? 0.78 : 0.54, isWraith ? 0.78 : 0.54),
    roughness: isMimic ? 0.88 : isStalker ? 0.9 : 0.94,
    metalness: 0.03,
    side: THREE.DoubleSide,
  });
  const blouseMat = new THREE.MeshStandardMaterial({
    color: isMimic ? 0x412927 : isStalker ? 0x766c5f : 0x5c534a,
    normalMap: textures?.clothNormal ?? null,
    roughness: 0.9,
  });
  const borderMat = new THREE.MeshStandardMaterial({
    color: isMimic ? 0x5e342d : isStalker ? 0x522b28 : 0x482220,
    roughness: 0.9,
    side: THREE.DoubleSide,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: isMimic ? 0x9a9993 : isStalker ? 0x8c8a82 : 0x82807a,
    normalMap: textures?.skinDetailNormal ?? null,
    normalScale: new THREE.Vector2(isWraith ? 0.55 : 0.35, isWraith ? 0.55 : 0.35),
    emissive: isWraith ? 0x151a20 : isStalker ? 0x0a0d0e : 0x000000,
    emissiveIntensity: isWraith ? 0.2 : isStalker ? 0.08 : 0,
    roughness: isMimic ? 0.72 : 0.66,
    metalness: 0.03,
  });
  const socketMat = new THREE.MeshStandardMaterial({ color: 0x141112, roughness: 0.96 });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x07080a,
    roughness: isMimic ? 0.66 : isStalker ? 0.34 : 0.44,
    metalness: isStalker ? 0.14 : 0.06,
    side: THREE.DoubleSide,
  });
  const eyeMat = isMimic
    ? new THREE.MeshStandardMaterial({ color: 0xc2b292, emissive: 0x2a2216, emissiveIntensity: 0.28, roughness: 0.22 })
    : isStalker
      ? new THREE.MeshBasicMaterial({ color: 0xd9e1e2 })
      : new THREE.MeshBasicMaterial({ color: 0xf4faff });
  const clawMat = new THREE.MeshStandardMaterial({ color: 0x191514, roughness: 0.42, metalness: 0.14 });

  const hipY = isMimic ? 0.88 : isStalker ? 1.0 : 1.24;
  const torsoH = isMimic ? 0.52 : isStalker ? 0.62 : 0.82;

  // Barefoot articulated legs (Wraith exposes gaunt legs & clawed toes)
  const makeLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * (isWraith ? 0.115 : 0.095), hipY, 0);
    const calf = new THREE.Mesh(
      createContouredLathe(
        [
          [isWraith ? 0.024 : 0.034, -hipY + 0.04],
          [isWraith ? 0.035 : 0.046, -hipY * 0.45],
          [isWraith ? 0.046 : 0.058, 0],
        ],
        8,
      ),
      skinMat,
    );
    leg.add(calf);
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.044, 7, 6), skinMat);
    foot.scale.set(0.84, 0.42, 1.85);
    foot.position.set(0, -hipY + 0.02, 0.04);
    leg.add(foot);
    if (isWraith) {
      for (let t = -1; t <= 1; t++) {
        const toeClaw = new THREE.Mesh(new THREE.ConeGeometry(0.006, 0.045, 5), clawMat);
        toeClaw.rotation.x = Math.PI * 0.48;
        toeClaw.position.set(t * 0.015, -hipY + 0.014, 0.115);
        leg.add(toeClaw);
      }
    }
    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  group.add(leftLeg);
  group.add(rightLeg);

  const torso = new THREE.Group();
  torso.position.y = hipY;
  group.add(torso);

  // Draped Bengali cotton saree skirt (Mimic: dark floral charcoal; Stalker: soiled cream + subtle tears; Wraith: heavily shredded)
  const skirtBottomY = isMimic ? -hipY + 0.06 : isStalker ? -hipY + 0.1 : -hipY + 0.28;
  const skirtGeo = createContouredLathe(
    [
      [isWraith ? 0.28 : 0.31, skirtBottomY],
      [isWraith ? 0.24 : 0.27, skirtBottomY + 0.28],
      [isWraith ? 0.19 : 0.22, -0.25],
      [isWraith ? 0.155 : 0.185, 0.02],
    ],
    16,
    1.0,
    0.84,
  );
  const skirt = new THREE.Mesh(skirtGeo, clothMat);
  skirt.castShadow = true;
  skirt.receiveShadow = true;
  torso.add(skirt);

  if (isMimic) {
    const hemBand = new THREE.Mesh(
      createContouredLathe(
        [
          [0.316, skirtBottomY],
          [0.305, skirtBottomY + 0.09],
        ],
        16,
        1.0,
        0.84,
      ),
      borderMat,
    );
    torso.add(hemBand);
  } else if (isStalker) {
    // Worn maroon border + subtle hanging hem rips matching Stalker reference
    const hemBand = new THREE.Mesh(
      createContouredLathe(
        [
          [0.314, skirtBottomY + 0.02],
          [0.302, skirtBottomY + 0.1],
        ],
        16,
        1.0,
        0.84,
      ),
      borderMat,
    );
    torso.add(hemBand);
    const ripGeo = createHairLockGeometry(0.18, 0.09, 0.03);
    for (let s = 0; s < 6; s++) {
      const a = (s / 6) * Math.PI * 2 + 0.2;
      const rip = new THREE.Mesh(ripGeo, clothMat);
      rip.position.set(Math.cos(a) * 0.28, skirtBottomY + 0.04, Math.sin(a) * 0.24);
      rip.rotation.y = -a + Math.PI / 2;
      torso.add(rip);
    }
  } else {
    // Heavily shredded jagged strips revealing gaunt legs (matching Wraith reference)
    const tatterGeo = createHairLockGeometry(0.48, 0.125, 0.06);
    for (let s = 0; s < 12; s++) {
      const a = (s / 12) * Math.PI * 2;
      const tatter = new THREE.Mesh(tatterGeo, s % 3 === 0 ? borderMat : clothMat);
      tatter.position.set(Math.cos(a) * 0.25, skirtBottomY + 0.1, Math.sin(a) * 0.21);
      tatter.rotation.y = -a + Math.PI / 2;
      torso.add(tatter);
    }
  }

  // Upper torso / blouse + diagonal saree pallu drape (Wraith exposes sculpted emaciated ribcage & collarbones)
  const chestGeo = createContouredLathe(
    isWraith
      ? [
          [0.12, 0.04],
          [0.098, 0.24],
          [0.155, 0.5],
          [0.174, 0.69],
          [0.08, torsoH],
        ]
      : [
          [0.165, 0.0],
          [0.168, torsoH * 0.35],
          [0.188, torsoH * 0.72],
          [0.155, torsoH * 0.9],
          [0.082, torsoH],
        ],
    14,
    isWraith ? 0.95 : 1.0,
    isWraith ? 0.66 : 0.76,
  );
  const chest = new THREE.Mesh(chestGeo, isWraith ? skinMat : isMimic ? blouseMat : clothMat);
  chest.castShadow = true;
  torso.add(chest);

  // Emaciated rib & collarbone sculpting on Wraith form
  if (isWraith) {
    const boneMat = new THREE.MeshStandardMaterial({ color: 0x706e67, roughness: 0.72 });
    for (const side of [-1, 1]) {
      const collarBone = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.13, 4, 5), boneMat);
      collarBone.rotation.z = Math.PI / 2 + side * 0.18;
      collarBone.position.set(side * 0.075, torsoH - 0.09, 0.09);
      torso.add(collarBone);
      for (let r = 0; r < 3; r++) {
        const rib = new THREE.Mesh(new THREE.TorusGeometry(0.088 - r * 0.008, 0.008, 4, 8, Math.PI * 0.65), boneMat);
        rib.rotation.x = Math.PI / 2;
        rib.rotation.z = side > 0 ? -0.35 : Math.PI - 0.65;
        rib.position.set(side * 0.025, 0.32 + r * 0.075, 0.03);
        torso.add(rib);
      }
    }
  }

  // Diagonal saree pallu (আঁচল) draping across torso over left shoulder & trailing behind
  const palluCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.16, 0.04, 0.12),
    new THREE.Vector3(0.01, torsoH * 0.48, 0.155),
    new THREE.Vector3(-0.13, torsoH * 0.94, 0.05),
    new THREE.Vector3(-0.15, torsoH * 0.55, -0.145),
    new THREE.Vector3(-0.13, -0.34, -0.18),
  ]);
  const pallu = new THREE.Mesh(
    new THREE.TubeGeometry(palluCurve, 18, isWraith ? 0.068 : 0.062, 7, false),
    clothMat,
  );
  pallu.scale.set(1.25, 1.0, 0.52);
  pallu.castShadow = true;
  torso.add(pallu);

  const palluBorder = new THREE.Mesh(
    new THREE.TubeGeometry(palluCurve, 16, 0.024, 5, false),
    borderMat,
  );
  palluBorder.position.x = 0.028;
  palluBorder.scale.set(1.1, 1.0, 0.52);
  torso.add(palluBorder);

  // Sculpted Head with Form-Specific Horror Facial Anatomy
  const head = new THREE.Group();
  head.position.set(0, torsoH, isWraith ? 0.05 : 0.015);
  torso.add(head);

  const neckLen = isWraith ? 0.18 : isStalker ? 0.13 : 0.1;
  const neck = new THREE.Mesh(
    createContouredLathe(
      [
        [isWraith ? 0.042 : 0.054, 0],
        [isWraith ? 0.032 : 0.046, neckLen * 0.55],
        [isWraith ? 0.036 : 0.05, neckLen],
      ],
      10,
    ),
    skinMat,
  );
  head.add(neck);

  const faceBaseY = neckLen - 0.02;
  const faceGeo = createContouredLathe(
    [
      [0.002, faceBaseY],
      [isWraith ? 0.038 : 0.046, faceBaseY + 0.022],
      [isWraith ? 0.068 : 0.08, faceBaseY + 0.068],
      [isWraith ? 0.094 : 0.1, faceBaseY + 0.135],
      [isWraith ? 0.098 : 0.106, faceBaseY + 0.195],
      [0.072, faceBaseY + 0.245],
      [0.002, faceBaseY + 0.262],
    ],
    16,
    isWraith ? 0.84 : 0.9,
    0.98,
  );
  const face = new THREE.Mesh(faceGeo, skinMat);
  face.castShadow = true;
  head.add(face);

  // Nose bridge
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.048, 6), skinMat);
  nose.rotation.x = 0.22;
  nose.position.set(0, faceBaseY + 0.115, 0.1);
  head.add(nose);

  // Eyes + Dark Hollow Eye Sockets
  const eyes: THREE.Mesh[] = [];
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0a0909 });
  for (const side of [-1, 1]) {
    if (!isMimic) {
      const socket = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), socketMat);
      socket.scale.set(1.18, 0.9, 0.48);
      socket.position.set(side * 0.037, faceBaseY + 0.145, 0.085);
      head.add(socket);
    } else {
      // Subtle pale tired under-eye shadow on Mimic
      const rim = new THREE.Mesh(new THREE.SphereGeometry(0.018, 7, 5), socketMat);
      rim.scale.set(1.15, 0.72, 0.32);
      rim.position.set(side * 0.037, faceBaseY + 0.144, 0.09);
      head.add(rim);
    }
    const eye = new THREE.Mesh(new THREE.SphereGeometry(isWraith ? 0.0145 : 0.0125, 8, 6), eyeMat);
    eye.position.set(side * 0.037, faceBaseY + 0.145, 0.096);
    head.add(eye);
    eyes.push(eye);

    if (isMimic) {
      const pinpoint = new THREE.Mesh(new THREE.SphereGeometry(0.0048, 6, 5), pupilMat);
      pinpoint.position.set(side * 0.037, faceBaseY + 0.145, 0.106);
      head.add(pinpoint);
    }
  }

  if (!isMimic) {
    const hollowMat = new THREE.MeshStandardMaterial({color: isWraith ? 0x24252a : 0x4c4943, roughness: .95});
    for (const side of [-1, 1]) {
      const hollow = new THREE.Mesh(new THREE.SphereGeometry(0.021, 8, 6), hollowMat);
      hollow.scale.set(.75, 1.5, .25);
      hollow.position.set(side * .057, faceBaseY + .108, .075);
      hollow.rotation.z = side * .28;
      head.add(hollow);
      const crease = new THREE.Mesh(new THREE.CapsuleGeometry(.0032,.029,3,5),socketMat);
      crease.rotation.z = side * .32;
      crease.position.set(side*.043, faceBaseY+.182,.091);
      head.add(crease);
    }
  }

  // Mouth: Mimic = eerie neutral deadpan; Stalker = chilling wide predatory smile; Wraith = screaming gaping black maw with jagged teeth
  const expression = new THREE.Group();
  expression.name = 'nishi_expression';
  expression.position.set(0, faceBaseY + 0.068, 0.09);
  head.add(expression);
  const placeExpression = (mesh: THREE.Mesh) => {
    mesh.position.sub(expression.position);
    expression.add(mesh);
  };
  if (isStalker) {
    const smileCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.052, faceBaseY + 0.094, 0.083),
      new THREE.Vector3(-0.02, faceBaseY + 0.062, 0.096),
      new THREE.Vector3(0.02, faceBaseY + 0.062, 0.096),
      new THREE.Vector3(0.049, faceBaseY + 0.083, 0.084),
    ]);
    const smile = new THREE.Mesh(new THREE.TubeGeometry(smileCurve, 10, 0.009, 5, false), socketMat);
    placeExpression(smile);
    const teeth = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.008, 0.008),
      new THREE.MeshStandardMaterial({ color: 0xbcb6a6, roughness: 0.65 }),
    );
    teeth.position.set(0, faceBaseY + 0.068, 0.092);
    placeExpression(teeth);
  } else if (isWraith) {
    const maw = new THREE.Mesh(new THREE.SphereGeometry(0.032, 9, 8), socketMat);
    maw.scale.set(0.92, 1.5, 0.68);
    maw.position.set(0, faceBaseY + 0.062, 0.085);
    placeExpression(maw);
    const toothMat = new THREE.MeshStandardMaterial({ color: 0xcbc2ae, roughness: 0.55 });
    for (let t = -2; t <= 2; t++) {
      const upperTooth = new THREE.Mesh(new THREE.ConeGeometry(0.0038, 0.015, 4), toothMat);
      upperTooth.rotation.x = Math.PI;
      upperTooth.position.set(t * 0.009, faceBaseY + 0.088, 0.098);
      placeExpression(upperTooth);
      const lowerTooth = new THREE.Mesh(new THREE.ConeGeometry(0.0034, 0.013, 4), toothMat);
      lowerTooth.position.set(t * 0.0085, faceBaseY + 0.036, 0.097);
      placeExpression(lowerTooth);
    }
  } else {
    const lip = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.0042, 0.028, 4, 5),
      new THREE.MeshStandardMaterial({ color: 0x5c4743, roughness: 0.84 }),
    );
    lip.rotation.z = Math.PI / 2;
    lip.position.set(0, faceBaseY + 0.068, 0.095);
    placeExpression(lip);
  }

  // Hair Crown + Form-Specific Flowing Hair Strands
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.109, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairMat,
  );
  hairCap.position.set(0, faceBaseY + 0.175, -0.01);
  head.add(hairCap);

  const hairStrands: THREE.Mesh[] = [];
  const strandCount = isWraith ? 18 : isStalker ? 11 : 9;
  const backLen = isWraith ? 1.18 : isStalker ? 0.72 : 0.64;
  const sideLen = isWraith ? 0.96 : isStalker ? 0.48 : 0.54;
  const backGeo = createHairLockGeometry(backLen, isWraith ? 0.13 : 0.09, isWraith ? 0.12 : 0.04);
  const sideGeo = createHairLockGeometry(sideLen, isWraith ? 0.095 : 0.06, isWraith ? 0.09 : 0.035);
  for (let i = 0; i < strandCount; i++) {
    const frac = i / (strandCount - 1);
    const angle = Math.PI * 0.22 + frac * Math.PI * 1.56;
    const isSide = Math.sin(angle) !== 0 && Math.cos(angle) > -0.15;
    const strand = new THREE.Mesh(isSide ? sideGeo : backGeo, hairMat);
    strand.position.set(Math.sin(angle) * 0.102, faceBaseY + 0.2, Math.cos(angle) * 0.092);
    strand.rotation.y = angle;
    if (isWraith) {
      // Wild outward billowing tendrils matching Wraith reference!
      strand.rotation.z = Math.sin(angle) * 0.34;
    }
    head.add(strand);
    hairStrands.push(strand);
  }

  // Articulated Arms + Sculpted Fingers (Mimic) or Elongated Hooked Claws (Stalker & Wraith)
  const upperLen = isWraith ? 0.54 : isStalker ? 0.4 : 0.28;
  const lowerLen = isWraith ? 0.56 : isStalker ? 0.38 : 0.26;
  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * (isWraith ? 0.2 : 0.195), torsoH - 0.07, 0);

    const sleeve = new THREE.Mesh(
      createContouredLathe(
        [
          [isWraith ? 0.028 : 0.038, -upperLen * 0.66],
          [isWraith ? 0.036 : 0.046, 0],
        ],
        8,
      ),
      isMimic ? blouseMat : clothMat,
    );
    arm.add(sleeve);

    const upperSkin = new THREE.Mesh(
      createContouredLathe(
        [
          [isWraith ? 0.022 : 0.032, -upperLen],
          [isWraith ? 0.028 : 0.037, -upperLen * 0.62],
        ],
        8,
      ),
      skinMat,
    );
    arm.add(upperSkin);

    const lower = new THREE.Mesh(
      createContouredLathe(
        [
          [isWraith ? 0.017 : 0.025, -lowerLen],
          [isWraith ? 0.024 : 0.033, 0],
        ],
        8,
      ),
      skinMat,
    );
    lower.position.y = -upperLen;
    lower.rotation.x = isMimic ? -0.12 : -0.28;
    arm.add(lower);

    const handY = -upperLen - lowerLen * Math.cos(isMimic ? 0.12 : 0.28);
    const handZ = lowerLen * Math.sin(isMimic ? 0.12 : 0.28);
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.03, 7, 6), skinMat);
    palm.scale.set(0.75, 1.2, 0.85);
    palm.position.set(0, handY, handZ);
    arm.add(palm);

    if (isMimic) {
      for (let f = -1.5; f <= 1.5; f += 1) {
        const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.0055, 0.036, 3, 4), skinMat);
        finger.position.set(f * 0.012, handY - 0.036, handZ + 0.008);
        arm.add(finger);
      }
    } else {
      const clawLen = isWraith ? 0.18 : 0.125;
      for (let f = -1.5; f <= 1.5; f += 1) {
        const finger = new THREE.Mesh(
          createContouredLathe(
            [
              [0.0022, -clawLen],
              [0.0072, 0],
            ],
            5,
          ),
          isWraith ? clawMat : f === -0.5 || f === 0.5 ? clawMat : skinMat,
        );
        finger.position.set(f * 0.015, handY - 0.02, handZ + 0.016);
        finger.rotation.x = isWraith ? -0.62 : -0.45;
        finger.rotation.z = f * 0.14;
        arm.add(finger);
      }
    }

    return arm;
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  torso.add(leftArm);
  torso.add(rightArm);

  return {
    group,
    torso,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    eyes,
    hairStrands,
  };
}

/**
 * NISHI — V5.4 Three-Form Psychological Horror Entity:
 * Supports seamless controlled transformation between:
 *  1. MIMIC   — almost human deceptive silhouette (~1.72m)
 *  2. STALKER — eerie smiling cadaverous hunter in soiled cream saree (~1.98m, concept-matched)
 *  3. WRAITH  — emaciated tattered nightmare entity with glowing hollow eyes & claws (~2.45m, concept-matched)
 */
export function createNishiCharacter(textures?: ProceduralTextureSet): NishiRig {
  const root = new THREE.Group();

  const mimic = buildNishiFormSubRig('mimic', textures);
  const stalker = buildNishiFormSubRig('stalker', textures);
  const wraith = buildNishiFormSubRig('wraith', textures);

  mimic.group.visible = false;
  stalker.group.visible = true;
  wraith.group.visible = false;

  root.add(mimic.group);
  root.add(stalker.group);
  root.add(wraith.group);

  const forms: Record<NishiForm, NishiFormSubRig> = {
    mimic,
    stalker,
    wraith,
  };

  // Ambient shadow mist tendrils (strongest in Wraith form, subtle in Stalker, off in Mimic)
  const smokeGroup = new THREE.Group();
  smokeGroup.position.y = 1.25;
  const wispMat = new THREE.MeshBasicMaterial({
    map: textures?.mistPuff ?? null,
    color: 0x091119,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const wispGeo = new THREE.PlaneGeometry(1.15, 1.35);
  for (let i = 0; i < 6; i++) {
    const wisp = new THREE.Mesh(wispGeo, wispMat);
    const a = (i / 6) * Math.PI * 2;
    wisp.position.set(Math.cos(a) * 0.48, ((i % 3) - 1) * 0.44, Math.sin(a) * 0.48);
    wisp.rotation.y = a;
    smokeGroup.add(wisp);
  }
  smokeGroup.userData.keepWithGLB = true;
  root.add(smokeGroup);

  // Controlled Form-Transition Shadow Shroud Veil (conceals visual transition smoothly instead of snapping)
  const transitionVeil = new THREE.Group();
  transitionVeil.position.y = 1.2;
  transitionVeil.visible = false;
  const veilMat = new THREE.MeshBasicMaterial({
    map: textures?.mistPuff ?? null,
    color: 0x05090e,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const veilGeo = new THREE.PlaneGeometry(2.1, 2.7);
  for (let i = 0; i < 5; i++) {
    const card = new THREE.Mesh(veilGeo, veilMat);
    const a = (i / 5) * Math.PI;
    card.rotation.y = a;
    card.position.y = (i % 2 === 0 ? 0.15 : -0.1);
    transitionVeil.add(card);
  }
  transitionVeil.userData.keepWithGLB = true;
  root.add(transitionVeil);

  const rig: NishiRig = {
    root,
    torso: stalker.torso,
    head: stalker.head,
    leftArm: stalker.leftArm,
    rightArm: stalker.rightArm,
    leftLeg: stalker.leftLeg,
    rightLeg: stalker.rightLeg,
    smokeGroup,
    transitionVeil,
    eyes: stalker.eyes,
    hairStrands: stalker.hairStrands,
    activeForm: 'stalker',
    forms,
    setForm(form: NishiForm) {
      rig.activeForm = form;
      mimic.group.visible = form === 'mimic';
      stalker.group.visible = form === 'stalker';
      wraith.group.visible = form === 'wraith';
      const active = forms[form];
      rig.torso = active.torso;
      rig.head = active.head;
      rig.leftArm = active.leftArm;
      rig.rightArm = active.rightArm;
      rig.leftLeg = active.leftLeg;
      rig.rightLeg = active.rightLeg;
      rig.eyes = active.eyes;
      rig.hairStrands = active.hairStrands;
      // Scale shadow smoke subtly per form
      smokeGroup.visible = form !== 'mimic';
      wispMat.opacity = form === 'wraith' ? 0.48 : form === 'stalker' ? 0.24 : 0;
      smokeGroup.position.y = form === 'wraith' ? 1.42 : 1.1;
    },
    setTransitionVeil(intensity: number, timeSec: number) {
      const clamped = THREE.MathUtils.clamp(intensity, 0, 1);
      transitionVeil.visible = clamped > 0.02;
      veilMat.opacity = clamped * 0.88;
      const sc = 0.72 + clamped * 0.58;
      transitionVeil.scale.set(sc, 0.85 + clamped * 0.3, sc);
      transitionVeil.rotation.y = timeSec * 1.45;
    },
    mixer: null,
  };

  // Manifest-gated drop-in GLB hooks for each individual Nishi form
  const assetMgr = AssetManager.getInstance();
  assetMgr.attachImportedReplacement('nishi_mimic', mimic.group, { targetHeight: 1.72 });
  assetMgr.attachImportedReplacement('nishi_stalker', stalker.group, { targetHeight: 1.98 });
  assetMgr.attachImportedReplacement('nishi_wraith', wraith.group, {
    targetHeight: 2.45,
    onLoaded: (loaded) => {
      rig.mixer = loaded.mixer;
    },
  });

  return rig;
}

/**
 * AMBIENT RURAL BANGLADESHI VILLAGER (Prologue lived-in village only):
 * Supports male fisherman, shopkeeper, walker, female villager in draped cotton saree,
 * and elderly villager in faded panjabi/lungi with grey beard.
 */
export function createAmbientVillager(
  textures: ProceduralTextureSet,
  variant: 'fisherman' | 'shopkeeper' | 'villager' | 'female_villager' | 'elderly_villager' = 'villager',
): THREE.Group {
  const group = new THREE.Group();

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 0.95),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.48,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  group.add(shadow);

  const isFemale = variant === 'female_villager';
  const isElder = variant === 'elderly_villager';

  const skinColor = isFemale
    ? 0x9e6e4c
    : isElder
      ? 0x8d5e3e
      : variant === 'fisherman'
        ? 0x926242
        : 0x9a6a48;

  const shirtColor = isFemale
    ? 0x69332d // Deep maroon/terracotta short-sleeve blouse matching Female Villager reference
    : isElder
      ? 0xa59277 // Dusty pale sand-beige short-sleeve shirt matching Elderly Villager reference
      : variant === 'shopkeeper'
        ? 0xa49279
        : 0x9b866b; // Earthy tan-khaki mandarin-collar shirt matching Male Villager reference

  const skinMat = new THREE.MeshStandardMaterial({
    color: skinColor,
    normalMap: textures.skinDetailNormal,
    normalScale: new THREE.Vector2(isElder ? 0.36 : 0.26, isElder ? 0.36 : 0.26),
    roughness: isElder ? 0.78 : 0.72,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: isElder ? 0xc2c4c8 : variant === 'shopkeeper' ? 0x3b3f44 : 0x15171b,
    roughness: 0.82,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: shirtColor,
    normalMap: textures.clothNormal,
    normalScale: new THREE.Vector2(0.48, 0.48),
    roughness: 0.88,
  });
  const lowerMat = new THREE.MeshStandardMaterial({
    map: isFemale ? textures.femaleSareeTex : isElder ? textures.boatmanLungiTex : textures.lungiCloth,
    normalMap: textures.clothNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.88,
    side: THREE.DoubleSide,
  });
  const sandalMat = new THREE.MeshStandardMaterial({ color: 0x422f22, roughness: 0.86 });

  // Lower draped ochre-mustard saree skirt (female) or checkered village lungi
  const lungi = new THREE.Mesh(
    createContouredLathe(
      isFemale
        ? [
            [0.29, 0.04],
            [0.245, 0.36],
            [0.2, 0.72],
            [0.17, 0.9],
          ]
        : [
            [0.215, 0.08],
            [0.205, 0.36],
            [0.195, 0.74],
            [0.188, 0.9],
          ],
      14,
      1.02,
      0.86,
    ),
    lowerMat,
  );
  lungi.castShadow = true;
  group.add(lungi);

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.08, 0.14, 0);
  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.08, 0.14, 0);
  for (const leg of [leftLeg, rightLeg]) {
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.042, 7, 5), skinMat);
    foot.scale.set(0.84, 0.44, 1.65);
    foot.position.set(0, -0.105, 0.032);
    leg.add(foot);
    const sandal = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.015, 0.185), sandalMat);
    sandal.position.set(0, -0.125, 0.034);
    leg.add(sandal);
    group.add(leg);
  }

  // Torso (leaner & gently stooped for elderly villager)
  const torso = new THREE.Group();
  torso.position.y = isFemale ? 0.86 : 0.88;
  if (isElder) torso.rotation.x = 0.08;
  group.add(torso);

  const chest = new THREE.Mesh(
    createContouredLathe(
      [
        [isFemale ? 0.155 : isElder ? 0.158 : 0.172, 0.0],
        [isFemale ? 0.175 : isElder ? 0.18 : 0.196, 0.28],
        [isFemale ? 0.17 : isElder ? 0.185 : 0.202, 0.44],
        [0.145, 0.52],
        [0.08, 0.55],
      ],
      12,
      1.02,
      0.72,
    ),
    shirtMat,
  );
  chest.castShadow = true;
  torso.add(chest);

  if (isFemale) {
    // Diagonal ochre-mustard saree pallu with olive-charcoal border across maroon blouse (matching reference!)
    const palluCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.145, 0.02, 0.125),
      new THREE.Vector3(0.01, 0.26, 0.148),
      new THREE.Vector3(-0.12, 0.48, 0.03),
      new THREE.Vector3(-0.135, 0.16, -0.145),
    ]);
    const pallu = new THREE.Mesh(new THREE.TubeGeometry(palluCurve, 14, 0.052, 6, false), lowerMat);
    pallu.scale.set(1.22, 1.0, 0.48);
    torso.add(pallu);
  } else if (!isElder) {
    // Male Villager rust-red & cream gamcha draped around neck hanging down BOTH sides of chest (matching reference!)
    const gamchaMat = new THREE.MeshStandardMaterial({
      map: textures.gamchaCloth,
      normalMap: textures.clothNormal,
      roughness: 0.88,
      side: THREE.DoubleSide,
    });
    const neckGamchaCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.11, 0.14, 0.142),
      new THREE.Vector3(-0.115, 0.42, 0.122),
      new THREE.Vector3(-0.08, 0.535, -0.05),
      new THREE.Vector3(0.08, 0.535, -0.05),
      new THREE.Vector3(0.115, 0.42, 0.122),
      new THREE.Vector3(0.11, 0.14, 0.142),
    ]);
    const gamcha = new THREE.Mesh(new THREE.TubeGeometry(neckGamchaCurve, 18, 0.036, 6, false), gamchaMat);
    gamcha.scale.set(1.05, 1.0, 0.65);
    gamcha.castShadow = true;
    torso.add(gamcha);
  }

  const head = buildSculptedHead(skinMat, hairMat, {
    jawWidth: isFemale ? 0.86 : isElder ? 0.94 : 1.0,
    hasBeard: isElder || variant === 'shopkeeper',
    hasStubble: !isFemale && !isElder && variant !== 'shopkeeper',
    isElderly: isElder,
    beardMat: hairMat,
  });
  head.position.set(0, 0.54, 0.01);
  torso.add(head);

  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.116, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat,
  );
  hairCap.position.set(0, 0.226, -0.01);
  head.add(hairCap);

  if (isFemale) {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.064, 8, 7), hairMat);
    bun.position.set(0, 0.175, -0.122);
    head.add(bun);
    // Tiny nose pin detail matching Female Villager reference
    const nosePin = new THREE.Mesh(
      new THREE.SphereGeometry(0.004, 5, 4),
      new THREE.MeshStandardMaterial({ color: 0xd9c28a, roughness: 0.25, metalness: 0.85 }),
    );
    nosePin.position.set(-0.013, 0.165, 0.122);
    head.add(nosePin);
  }

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.2, 0.44, 0);
  const rightArm = new THREE.Group();
  rightArm.position.set(0.2, 0.44, 0);
  const darkBangleMat = new THREE.MeshStandardMaterial({ color: 0x3b2622, roughness: 0.42, metalness: 0.45 });
  for (const [arm, side] of [
    [leftArm, -1],
    [rightArm, 1],
  ] as const) {
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.036, 0.23, 7), shirtMat);
    upper.position.y = -0.11;
    arm.add(upper);
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.025, 0.24, 7), skinMat);
    lower.position.set(0, -0.32, 0.035);
    lower.rotation.x = -0.28;
    arm.add(lower);
    if (isFemale) {
      const bangle = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.004, 5, 10), darkBangleMat);
      bangle.rotation.x = Math.PI / 2;
      bangle.position.set(0, -0.39, 0.055);
      arm.add(bangle);
    }
    arm.rotation.z = side * 0.12;
    torso.add(arm);
  }

  if (variant === 'fisherman') {
    const basket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.12, 0.24, 10),
      new THREE.MeshStandardMaterial({ map: textures.wovenBambooWall, roughness: 0.9 }),
    );
    basket.position.set(0.32, 0.12, 0.16);
    basket.castShadow = true;
    group.add(basket);
  } else if (isElder) {
    const cane = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.012, 0.96, 6),
      new THREE.MeshStandardMaterial({ color: 0x4b3421, roughness: 0.8 }),
    );
    cane.position.set(0.24, 0.48, 0.18);
    cane.castShadow = true;
    group.add(cane);
  }

  if (isFemale) {
    group.scale.setScalar(0.94);
  } else if (isElder) {
    group.scale.setScalar(0.96);
  }

  group.userData.villagerRig = { torso, head, leftArm, rightArm, leftLeg, rightLeg };
  return group;
}

