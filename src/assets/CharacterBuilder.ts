import * as THREE from 'three';
import { AssetManager } from './AssetManager';
import { createHurricaneLantern, LanternRig } from './ProceduralModels';
import { ProceduralTextureSet } from './ProceduralTextures';

import type { ArifOutfitId } from '../game/types';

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
  lanternRig: LanternRig;
  umbrellaRig: UmbrellaRig;
  backpackGroup: THREE.Group;
  wardrobe: ArifWardrobeController;
  setBackpackWorn: (worn: boolean) => void;
  shadowPlane: THREE.Mesh;
  // Optional GLB skeletal animation bindings when an external rigged arif.glb is imported
  mixer?: THREE.AnimationMixer | null;
  actions?: Record<string, THREE.AnimationAction>;
  activeAction?: string;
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
  eyes: THREE.Mesh[];
  hairStrands: THREE.Mesh[];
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

  // Subtle brow ridge, sculpted eyes (sclera + dark iris), and articulated eyelids for blinking
  const scleraMat = new THREE.MeshStandardMaterial({ color: 0xd6d2ca, roughness: 0.25 });
  const irisMat = new THREE.MeshStandardMaterial({ color: options.eyeColor ?? 0x161210, roughness: 0.15 });
  const eyelids: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), scleraMat);
    sclera.scale.set(1.15, 0.72, 0.65);
    sclera.position.set(side * 0.04, 0.205, 0.103);
    head.add(sclera);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.008, 7, 6), irisMat);
    iris.position.set(side * 0.04, 0.205, 0.111);
    head.add(iris);

    const eyelid = new THREE.Mesh(new THREE.SphereGeometry(0.0155, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.55), skinMat);
    eyelid.scale.set(1.18, 0.78, 0.72);
    eyelid.position.set(side * 0.04, 0.206, 0.104);
    eyelid.rotation.x = -0.78; // Open by default; rotates toward +0.18 when blinking
    head.add(eyelid);
    eyelids.push(eyelid);

    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.0055, 0.026, 4, 6), hairMat);
    brow.rotation.z = Math.PI / 2 + side * -0.09;
    brow.position.set(side * 0.041, 0.226, 0.11);
    head.add(brow);

    // Sculpted ear
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.024, 7, 6), skinMat);
    ear.scale.set(0.38, 1.05, 0.68);
    ear.position.set(side * 0.104, 0.195, -0.005);
    head.add(ear);
  }

  // Subtle mouth shadow crease (scales vertically with real-time spoken voice amplitude — stays closed during inner thoughts)
  const lipMat = new THREE.MeshStandardMaterial({ color: 0x5c362a, roughness: 0.75 });
  const mouth = new THREE.Mesh(new THREE.CapsuleGeometry(0.0045, 0.032, 4, 6), lipMat);
  mouth.rotation.z = Math.PI / 2;
  mouth.position.set(0, 0.132, 0.104);
  head.add(mouth);

  head.userData.eyelids = eyelids;
  head.userData.mouth = mouth;

  if (options.hasBeard) {
    const bMat = options.beardMat ?? hairMat;
    const beardGeo = createContouredLathe(
      [
        [0.002, 0.058],
        [0.056, 0.078],
        [0.088, 0.118],
        [0.094, 0.15],
        [0.068, 0.16],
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

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xb0805c, roughness: 0.58, metalness: 0.02 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.62, metalness: 0.06 });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: 0x33432c, // Dark olive-green rain-damp shirt
    normalMap: textures.clothNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.58,
    metalness: 0.04,
  });
  const shirtTrimMat = new THREE.MeshStandardMaterial({ color: 0x24301f, roughness: 0.68 });
  const trouserMat = new THREE.MeshStandardMaterial({
    color: 0x32261d, // Dark brown trousers
    normalMap: textures.clothNormal,
    normalScale: new THREE.Vector2(0.5, 0.5),
    roughness: 0.72,
    metalness: 0.03,
  });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x1a1512, roughness: 0.48, metalness: 0.08 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0x2b241d, roughness: 0.9 });
  const bagMat = new THREE.MeshStandardMaterial({
    color: 0x4b3422,
    normalMap: textures.clothNormal,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughness: 0.74,
  });
  const strapMat = new THREE.MeshStandardMaterial({ color: 0x221810, roughness: 0.82 });
  const buckleMat = new THREE.MeshStandardMaterial({ color: 0x8c7344, roughness: 0.35, metalness: 0.8 });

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

  // Sculpted Head + Layered Tousled Hair Volume
  const head = buildSculptedHead(skinMat, hairMat);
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
  const lockGeo = createHairLockGeometry(0.11, 0.046, 0.025);
  for (let l = 0; l < 7; l++) {
    const lock = new THREE.Mesh(lockGeo, hairMat);
    const a = -0.75 + (l / 6) * 1.5;
    lock.position.set(Math.sin(a) * 0.082, 0.295, Math.cos(a) * 0.095);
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
    for (let f = -1; f <= 1; f++) {
      const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.0075, 0.04, 4, 5), skinMat);
      finger.position.set(f * 0.016, -0.326, 0.016);
      finger.rotation.x = 0.25;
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

  // Hurricane lantern attached cleanly to Arif's articulated right hand
  const lanternRig = createHurricaneLantern(true, textures);
  lanternRig.group.position.set(0.01, -0.66, 0.04);
  lanternRig.group.scale.setScalar(0.92);
  lanternRig.group.userData.keepWithGLB = true;
  rightArmParts.forearm.add(lanternRig.group);

  // Articulated Legs (Thigh -> Knee Joint -> Calf/Shin -> Ankle -> Sculpted Worn Shoe)
  const makeArticulatedLeg = (side: -1 | 1): { leg: THREE.Group; shin: THREE.Group } => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.1, 0.82, 0);

    const thighGeo = createContouredLathe(
      [
        [0.064, -0.41],
        [0.072, -0.24],
        [0.088, -0.05],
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
        [0.048, -0.37],
        [0.056, -0.22],
        [0.068, -0.09],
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
      shirt: 0x415666, // muted slate-blue Dhaka travel button-down shirt
      trim: 0x2d3d4a,
      trouser: 0x352c24,
      shoe: 0x1b1512,
      shirtRough: 0.66,
      trouserRough: 0.74,
      showCollar: true,
      showBelt: true,
      barefoot: false,
    },
    indoor: {
      shirt: 0x7c7465, // comfortable soft home cotton T-shirt / casual shirt
      trim: 0x625a4e,
      trouser: 0x363b42,
      shoe: 0x2a241f,
      shirtRough: 0.82,
      trouserRough: 0.84,
      showCollar: false,
      showBelt: false,
      barefoot: true,
    },
    sleeping: {
      shirt: 0x9aa4ae, // simple soft cotton nightwear kurta/tee
      trim: 0x7f8a94,
      trouser: 0x2b3644, // comfortable dark cotton pyjama/lounge trouser
      shoe: 0xb0805c,
      shirtRough: 0.88,
      trouserRough: 0.88,
      showCollar: false,
      showBelt: false,
      barefoot: true,
    },
    morning: {
      shirt: 0x95a18c, // fresh light sage casual morning shirt
      trim: 0x76836e,
      trouser: 0x3a322a,
      shoe: 0x241d18,
      shirtRough: 0.72,
      trouserRough: 0.76,
      showCollar: true,
      showBelt: true,
      barefoot: false,
    },
    exploration: {
      shirt: 0x33432c, // practical dark olive-green rural exploration shirt
      trim: 0x24301f,
      trouser: 0x32261d,
      shoe: 0x1a1512,
      shirtRough: 0.62,
      trouserRough: 0.72,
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
  };

  // Automatic GLB swap hook when an externally rigged arif.glb is imported
  AssetManager.getInstance().attachImportedReplacement('char_arif', bodyPivot, {
    targetHeight: 1.76,
    onLoaded: (loaded) => {
      rig.mixer = loaded.mixer;
      rig.actions = loaded.actions;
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
    color: 0x161d24,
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

  // Main slender metal shaft extending 0.98m upward from palm so canopy clears Arif's hair by ~35cm
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.009, 0.96, 8), metalMat);
  shaft.position.y = 0.52;
  shaft.castShadow = true;
  group.add(shaft);

  // Sliding brass runner collar
  const runner = new THREE.Mesh(
    new THREE.CylinderGeometry(0.017, 0.017, 0.044, 8),
    new THREE.MeshStandardMaterial({ color: 0xa28852, roughness: 0.34, metalness: 0.84 }),
  );
  runner.position.y = 0.62;
  group.add(runner);

  // Collapsible canopy dome + 8 underside structural ribs (exact sphere geometry math prevents any clipping!)
  const canopyPivot = new THREE.Group();
  canopyPivot.position.y = 0.98;
  group.add(canopyPivot);

  const domeRadius = 0.66;
  const phiLength = Math.PI * 0.33; // ~59.4° => rim radius ~0.568m, dome drop ~0.325m
  const canopyGeo = new THREE.SphereGeometry(domeRadius, 18, 9, 0, Math.PI * 2, 0, phiLength);
  const canopyMesh = new THREE.Mesh(canopyGeo, canopyMat);
  // Shift down by exact domeRadius so the apex sits right at canopyPivot (y = 0) and rim sits at y = -0.325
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
    const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0032, ribLen, 5), metalMat);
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
      group.visible = clamped > 0.015;
      const radial = 0.12 + clamped * 0.88;
      const vertical = 1.42 - clamped * 0.42;
      canopyPivot.scale.set(radial, vertical, radial);
      runner.position.y = 0.38 + clamped * 0.4;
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

  const skinMat = new THREE.MeshStandardMaterial({ color: 0x916443, roughness: 0.72, metalness: 0.02 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x5c6066, roughness: 0.85 });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: 0x7a7160,
    normalMap: textures.clothNormal,
    normalScale: new THREE.Vector2(0.5, 0.5),
    roughness: 0.86,
  });
  const lungiMat = new THREE.MeshStandardMaterial({
    map: textures.lungiCloth,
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

  // Bare ankles & weathered feet
  for (const sx of [-0.09, 0.09]) {
    const ankle = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.038, 0.14, 8), skinMat);
    ankle.position.set(sx, 0.08, 0);
    group.add(ankle);

    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 6), skinMat);
    foot.scale.set(0.85, 0.45, 1.75);
    foot.position.set(sx, 0.024, 0.042);
    group.add(foot);
  }

  // Draped pleated traditional Bangladeshi Lungi (LatheGeometry with natural waist fold & hem)
  const lungiGeo = createContouredLathe(
    [
      [0.245, 0.09],
      [0.23, 0.25],
      [0.215, 0.52],
      [0.205, 0.78],
      [0.22, 0.88], // tucked waist knot roll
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

  // Slightly stooped elderly torso
  const torso = new THREE.Group();
  torso.position.set(0, 0.92, 0);
  torso.rotation.x = 0.06;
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

  // Draped Checkered Gamcha cloth curving naturally over his right shoulder & chest
  const gamchaCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.14, 0.08, -0.15),
    new THREE.Vector3(0.16, 0.38, -0.13),
    new THREE.Vector3(0.15, 0.54, 0.01),
    new THREE.Vector3(0.12, 0.36, 0.155),
    new THREE.Vector3(0.08, 0.06, 0.16),
  ]);
  const gamchaMesh = new THREE.Mesh(new THREE.TubeGeometry(gamchaCurve, 16, 0.048, 6, false), gamchaMat);
  gamchaMesh.scale.set(1.35, 1.0, 0.55);
  gamchaMesh.castShadow = true;
  torso.add(gamchaMesh);

  // Sculpted weathered head with grey-streaked beard & hair
  const head = buildSculptedHead(skinMat, hairMat, { hasBeard: true, beardMat: hairMat });
  head.position.set(0, 0.55, 0.01);
  torso.add(head);

  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.118, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat,
  );
  hairCap.scale.set(0.95, 1.04, 1.06);
  hairCap.position.set(0, 0.228, -0.01);
  head.add(hairCap);

  // Articulated arms: left hand gripping long bamboo punting pole, right hand relaxed
  const makeBoatmanArm = (side: -1 | 1, holdingPole: boolean) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.22, 0.47, 0);

    const sleeve = new THREE.Mesh(
      createContouredLathe([[0.048, -0.24], [0.056, -0.06], [0.052, 0]], 9),
      shirtMat,
    );
    sleeve.castShadow = true;
    arm.add(sleeve);

    const forearm = new THREE.Group();
    forearm.position.set(0, -0.24, 0);
    forearm.rotation.x = holdingPole ? -0.95 : -0.28;
    forearm.rotation.z = holdingPole ? 0.22 : -side * 0.08;
    arm.add(forearm);

    const lower = new THREE.Mesh(
      createContouredLathe([[0.032, -0.24], [0.044, -0.02], [0.04, 0]], 9),
      skinMat,
    );
    lower.castShadow = true;
    forearm.add(lower);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 6), skinMat);
    hand.scale.set(0.82, 1.12, 0.95);
    hand.position.y = -0.265;
    forearm.add(hand);

    arm.rotation.x = holdingPole ? -0.35 : 0.08;
    arm.rotation.z = side * 0.14;
    return arm;
  };

  const leftArmParts = makeBoatmanArm(-1, true);
  const rightArmParts = makeBoatmanArm(1, false);
  const leftArm = leftArmParts;
  const rightArm = rightArmParts;
  torso.add(leftArm);
  torso.add(rightArm);

  // Long segmented bamboo punting pole (visible when standing at the ghat)
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.034, 3.65, 8),
    new THREE.MeshStandardMaterial({
      map: textures.bambooCulm,
      normalMap: textures.bambooCulmNormal,
      roughness: 0.62,
    }),
  );
  pole.position.set(-0.32, 1.52, 0.24);
  pole.rotation.z = 0.1;
  pole.castShadow = true;
  group.add(pole);

  // Traditional Bangladeshi wooden oar (বৈঠা) held cleanly in both hands while seated & rowing
  const oarGroup = new THREE.Group();
  oarGroup.position.set(0.24, 0.88, 0.28);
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
        const dip = Math.cos(rowPhase); // +1 = blade deep in water pull; -1 = blade lifted on recovery
        // Torso leans forward into the catch and pulls smoothly back through the water
        torso.rotation.x = 0.16 + stroke * 0.16;
        torso.rotation.y = -0.14 + stroke * 0.08;
        // Both hands grip & sweep the oar shaft cleanly on the starboard gunwale side
        leftArm.rotation.set(-0.78 + stroke * 0.36, 0.24, -0.34);
        rightArm.rotation.set(-0.72 + stroke * 0.42, -0.18, 0.18);
        oarGroup.position.set(0.26, 0.8 + dip * 0.08, 0.34 + stroke * 0.16);
        oarGroup.rotation.set(-0.34 + stroke * 0.52, 0.14, -0.44 + dip * 0.18);
        head.rotation.y = THREE.MathUtils.lerp(head.rotation.y, lookAtArif, 0.12);
        head.rotation.x = 0.05 - stroke * 0.05;
      } else {
        lungi.scale.set(1, 1, 1);
        lungi.position.y = 0;
        torso.position.y = 0.92;
        torso.rotation.x = 0.06;
        torso.rotation.y = 0;
        leftArm.rotation.set(-0.35, 0, -0.14);
        rightArm.rotation.set(0.08, 0, 0.14);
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
    color: 0xcbc0ae,
    normalMap: textures.clothNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.88,
  });
  const borderMat = new THREE.MeshStandardMaterial({
    color: 0x6c2125,
    normalMap: textures.clothNormal,
    roughness: 0.84,
  });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xa47a5b, roughness: 0.74 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0xadb1b7, roughness: 0.82 });

  // Draped saree lower skirt with pleated flare
  const skirtGeo = createContouredLathe(
    [
      [0.33, 0.02],
      [0.31, 0.12],
      [0.26, 0.42],
      [0.22, 0.72],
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

  const hem = new THREE.Mesh(createContouredLathe([[0.336, 0.02], [0.318, 0.11]], 16, 1.04, 0.92), borderMat);
  group.add(hem);

  // Gently bowed torso wrapped in saree pallu
  const torso = new THREE.Group();
  torso.position.set(0, 0.92, 0.01);
  torso.rotation.x = 0.08;
  group.add(torso);

  const bodice = new THREE.Mesh(
    createContouredLathe(
      [
        [0.185, 0],
        [0.195, 0.2],
        [0.185, 0.4],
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

  // Curved saree pallu (আঁচল) draping diagonally across chest over left shoulder
  const palluCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.16, 0.04, 0.13),
    new THREE.Vector3(0.02, 0.25, 0.155),
    new THREE.Vector3(-0.13, 0.47, 0.05),
    new THREE.Vector3(-0.14, 0.34, -0.14),
    new THREE.Vector3(-0.12, -0.02, -0.17),
  ]);
  const pallu = new THREE.Mesh(new THREE.TubeGeometry(palluCurve, 16, 0.05, 6, false), borderMat);
  pallu.scale.set(1.2, 1.0, 0.5);
  torso.add(pallu);

  const head = buildSculptedHead(skinMat, hairMat, { jawWidth: 0.92 });
  head.position.set(0, 0.51, 0.02);
  torso.add(head);

  const hairCrown = new THREE.Mesh(
    new THREE.SphereGeometry(0.118, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairMat,
  );
  hairCrown.scale.set(0.95, 1.05, 1.06);
  hairCrown.position.set(0, 0.224, -0.01);
  head.add(hairCrown);

  // Traditional khopa (silver hair bun) at back of head
  const bun = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), hairMat);
  bun.scale.set(1.0, 0.88, 0.9);
  bun.position.set(0, 0.18, -0.125);
  head.add(bun);

  // Articulated arms resting warmly in front
  for (const s of [-1, 1] as const) {
    const arm = new THREE.Group();
    arm.position.set(s * 0.2, 0.43, 0.01);
    arm.rotation.set(-0.34, 0, s * 0.15);
    const upper = new THREE.Mesh(createContouredLathe([[0.044, -0.22], [0.05, 0]], 9), sareeMat);
    arm.add(upper);

    const forearm = new THREE.Group();
    forearm.position.y = -0.22;
    forearm.rotation.set(-0.62, 0, -s * 0.25);
    arm.add(forearm);
    const lower = new THREE.Mesh(createContouredLathe([[0.028, -0.2], [0.038, 0]], 8), skinMat);
    forearm.add(lower);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.032, 7, 6), skinMat);
    hand.position.y = -0.21;
    forearm.add(hand);

    torso.add(arm);
  }

  AssetManager.getInstance().attachImportedReplacement('char_dadi', group, { targetHeight: 1.56 });
  return group;
}

/**
 * MAYA — Arif's missing sister in pale moonlit salwar kameez & draped orna (for flashbacks & endings).
 */
export function createMayaCharacter(textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xb68a6a, roughness: 0.58 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x0e1014, roughness: 0.55 });
  const kameezMat = new THREE.MeshStandardMaterial({
    color: 0x708394,
    normalMap: textures.clothNormal,
    roughness: 0.78,
  });
  const ornaMat = new THREE.MeshStandardMaterial({
    color: 0xc2b8a3,
    normalMap: textures.clothNormal,
    roughness: 0.85,
    side: THREE.DoubleSide,
  });

  const lower = new THREE.Mesh(
    createContouredLathe([[0.28, 0.16], [0.22, 0.55], [0.16, 0.94]], 14, 1.0, 0.85),
    kameezMat,
  );
  lower.castShadow = true;
  group.add(lower);

  for (const sx of [-0.075, 0.075]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.036, 0.26, 8), ornaMat);
    leg.position.set(sx, 0.13, 0);
    group.add(leg);
  }

  const torso = new THREE.Mesh(
    createContouredLathe([[0.155, 0.92], [0.175, 1.15], [0.165, 1.32], [0.08, 1.41]], 14, 1.0, 0.72),
    kameezMat,
  );
  torso.castShadow = true;
  group.add(torso);

  const ornaCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.14, 1.02, -0.12),
    new THREE.Vector3(-0.14, 1.38, 0.02),
    new THREE.Vector3(0, 1.24, 0.14),
    new THREE.Vector3(0.14, 1.38, 0.02),
    new THREE.Vector3(0.14, 0.98, -0.14),
  ]);
  const orna = new THREE.Mesh(new THREE.TubeGeometry(ornaCurve, 16, 0.04, 6, false), ornaMat);
  orna.scale.set(1.1, 1.0, 0.55);
  group.add(orna);

  const head = buildSculptedHead(skinMat, hairMat, { jawWidth: 0.86 });
  head.position.set(0, 1.4, 0);
  group.add(head);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.118, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.64),
    hairMat,
  );
  hair.position.set(0, 0.226, -0.01);
  head.add(hair);

  // Long dark braid hanging down back
  const braidCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.17, -0.11),
    new THREE.Vector3(0.02, -0.08, -0.14),
    new THREE.Vector3(-0.01, -0.34, -0.13),
  ]);
  const braid = new THREE.Mesh(new THREE.TubeGeometry(braidCurve, 12, 0.032, 7, false), hairMat);
  head.add(braid);

  AssetManager.getInstance().attachImportedReplacement('char_maya', group, { targetHeight: 1.62 });
  return group;
}

/**
 * NISHI — Reconstructed unsettling Bengali folklore supernatural entity:
 * Unnaturally elongated gaunt ~2.55m figure draped in layered tattered wet shroud,
 * sculpted hollow-cheeked pale face, curved tapering wet hair locks (zero cones/boxes!),
 * elongated crooked arms with skeletal fingers, faint reflective eyes, and wispy mist tendrils.
 */
export function createNishiCharacter(textures?: ProceduralTextureSet): NishiRig {
  const root = new THREE.Group();

  const shroudMat = new THREE.MeshStandardMaterial({
    color: 0x090c11,
    normalMap: textures?.clothNormal ?? null,
    roughness: 0.78,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
  const paleSkinMat = new THREE.MeshStandardMaterial({
    color: 0x8d979f,
    emissive: 0x131d25,
    emissiveIntensity: 0.34,
    roughness: 0.48,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x050608,
    roughness: 0.36, // wet glossy dark hair
    metalness: 0.14,
    side: THREE.DoubleSide,
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xdff1ff });

  // Gaunt elongated legs hidden beneath tattered wet shroud
  const makeLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.125, 1.28, 0);
    const mesh = new THREE.Mesh(
      createContouredLathe([[0.028, -1.26], [0.042, -0.62], [0.054, 0]], 8),
      shroudMat,
    );
    leg.add(mesh);
    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  root.add(leftLeg);
  root.add(rightLeg);

  const torso = new THREE.Group();
  torso.position.y = 1.26;
  root.add(torso);

  // Tattered flowing wet shroud with organic jagged silhouette
  const gownGeo = createContouredLathe(
    [
      [0.44, -0.78],
      [0.34, -0.32],
      [0.22, 0.15],
      [0.14, 0.52],
      [0.23, 0.86],
      [0.12, 0.98],
    ],
    14,
    1.05,
    0.82,
  );
  const gown = new THREE.Mesh(gownGeo, shroudMat);
  gown.castShadow = true;
  torso.add(gown);

  // Hanging tattered cloth strips around hem
  const stripGeo = createHairLockGeometry(0.88, 0.16, 0.08);
  for (let s = 0; s < 8; s++) {
    const a = (s / 8) * Math.PI * 2;
    const strip = new THREE.Mesh(stripGeo, shroudMat);
    strip.position.set(Math.cos(a) * 0.28, -0.18, Math.sin(a) * 0.24);
    strip.rotation.y = -a + Math.PI / 2;
    torso.add(strip);
  }

  // Elongated crooked neck & hollow pale sculpted face
  const head = new THREE.Group();
  head.position.set(0, 1.0, 0.07);
  torso.add(head);

  const neck = new THREE.Mesh(createContouredLathe([[0.056, 0], [0.04, 0.12], [0.044, 0.22]], 8), paleSkinMat);
  head.add(neck);

  const face = new THREE.Mesh(
    createContouredLathe(
      [
        [0.002, 0.18],
        [0.048, 0.21],
        [0.088, 0.29],
        [0.105, 0.36],
        [0.098, 0.44],
        [0.002, 0.48],
      ],
      14,
      0.86,
      0.96,
    ),
    paleSkinMat,
  );
  head.add(face);

  // Flowing curved wet hair tendrils draping organically around skull & face (no cones or boxes!)
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.112, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6),
    hairMat,
  );
  hairCap.position.set(0, 0.38, -0.01);
  head.add(hairCap);

  const hairStrands: THREE.Mesh[] = [];
  const longLockGeo = createHairLockGeometry(0.95, 0.11, 0.07);
  const veilLockGeo = createHairLockGeometry(0.56, 0.068, 0.05);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const isFront = Math.cos(a) > 0.35;
    const strand = new THREE.Mesh(isFront ? veilLockGeo : longLockGeo, hairMat);
    strand.position.set(Math.sin(a) * 0.105, 0.41, Math.cos(a) * 0.1);
    strand.rotation.y = a;
    head.add(strand);
    hairStrands.push(strand);
  }

  // Pale faint reflective eyes peering through dark hair veil
  const eyes: THREE.Mesh[] = [];
  for (const ex of [-0.038, 0.038]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.015, 7, 6), eyeMat);
    eye.position.set(ex, 0.34, 0.095);
    head.add(eye);
    eyes.push(eye);
  }

  // Unnaturally long articulated gaunt arms + pale elongated clawed fingers
  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.24, 0.88, 0);

    const upper = new THREE.Mesh(createContouredLathe([[0.028, -0.58], [0.042, 0]], 8), shroudMat);
    arm.add(upper);

    const lower = new THREE.Mesh(createContouredLathe([[0.018, -0.62], [0.029, 0]], 8), paleSkinMat);
    lower.position.set(0, -0.58, 0);
    lower.rotation.x = -0.32;
    arm.add(lower);

    for (let f = -1; f <= 1; f++) {
      const finger = new THREE.Mesh(
        createContouredLathe([[0.003, -0.18], [0.0085, 0]], 6),
        paleSkinMat,
      );
      finger.position.set(f * 0.022, -1.16, 0.19);
      finger.rotation.x = -0.48;
      arm.add(finger);
    }
    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  torso.add(leftArm);
  torso.add(rightArm);

  // Soft wispy shadow mist cards (replaces solid spheres!)
  const smokeGroup = new THREE.Group();
  smokeGroup.position.y = 1.4;
  const wispMat = new THREE.MeshBasicMaterial({
    map: textures?.mistPuff ?? null,
    color: 0x0a131c,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const wispGeo = new THREE.PlaneGeometry(1.15, 1.35);
  for (let i = 0; i < 6; i++) {
    const wisp = new THREE.Mesh(wispGeo, wispMat);
    const a = (i / 6) * Math.PI * 2;
    wisp.position.set(Math.cos(a) * 0.5, ((i % 3) - 1) * 0.48, Math.sin(a) * 0.5);
    wisp.rotation.y = a;
    smokeGroup.add(wisp);
  }
  root.add(smokeGroup);

  const rig: NishiRig = {
    root,
    torso,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    smokeGroup,
    eyes,
    hairStrands,
    mixer: null,
  };

  AssetManager.getInstance().attachImportedReplacement('char_nishi', root, {
    targetHeight: 2.55,
    onLoaded: (loaded) => {
      rig.mixer = loaded.mixer;
    },
  });

  return rig;
}

/**
 * AMBIENT RURAL BANGLADESHI VILLAGER (Prologue lived-in village only):
 * Lightweight articulated villager in traditional cotton shirt/panjabi & lungi
 * for subtle everyday village presence (riverside fisherman, tea stall keeper, walker).
 */
export function createAmbientVillager(
  textures: ProceduralTextureSet,
  variant: 'fisherman' | 'shopkeeper' | 'villager' = 'villager',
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

  const skinColor = variant === 'fisherman' ? 0x8a5d3e : variant === 'shopkeeper' ? 0x9b6e4e : 0x956847;
  const shirtColor = variant === 'fisherman' ? 0x56645a : variant === 'shopkeeper' ? 0xc2b59b : 0x6f7f8c;
  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.74 });
  const hairMat = new THREE.MeshStandardMaterial({ color: variant === 'shopkeeper' ? 0x3b3f44 : 0x16181c, roughness: 0.8 });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: shirtColor,
    normalMap: textures.clothNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.86,
  });
  const lungiMat = new THREE.MeshStandardMaterial({
    map: textures.lungiCloth,
    normalMap: textures.clothNormal,
    color: variant === 'villager' ? 0xbec7d1 : 0xd0c8bc,
    roughness: 0.88,
  });

  // Lower draped lungi + bare feet/sandals
  const lungi = new THREE.Mesh(
    createContouredLathe(
      [
        [0.21, 0.08],
        [0.2, 0.36],
        [0.19, 0.74],
        [0.185, 0.9],
      ],
      12,
      1.02,
      0.84,
    ),
    lungiMat,
  );
  lungi.castShadow = true;
  group.add(lungi);

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.08, 0.14, 0);
  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.08, 0.14, 0);
  for (const leg of [leftLeg, rightLeg]) {
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.05, 0.17), skinMat);
    foot.position.set(0, -0.11, 0.03);
    leg.add(foot);
    group.add(leg);
  }

  // Torso
  const torso = new THREE.Group();
  torso.position.y = 0.88;
  group.add(torso);

  const chest = new THREE.Mesh(
    createContouredLathe(
      [
        [0.17, 0.0],
        [0.195, 0.28],
        [0.2, 0.44],
        [0.15, 0.52],
        [0.08, 0.55],
      ],
      12,
      1.04,
      0.72,
    ),
    shirtMat,
  );
  chest.castShadow = true;
  torso.add(chest);

  if (variant !== 'villager') {
    const gamchaMat = new THREE.MeshStandardMaterial({
      map: textures.gamchaCloth,
      roughness: 0.88,
      side: THREE.DoubleSide,
    });
    const gamcha = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.46, 0.25), gamchaMat);
    gamcha.position.set(variant === 'fisherman' ? -0.13 : 0.13, 0.34, 0);
    torso.add(gamcha);
  }

  const head = buildSculptedHead(skinMat, hairMat, {
    hasBeard: variant === 'shopkeeper',
    beardMat: hairMat,
  });
  head.position.set(0, 0.54, 0.01);
  torso.add(head);

  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.115, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat,
  );
  hairCap.position.set(0, 0.226, -0.01);
  head.add(hairCap);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.21, 0.44, 0);
  const rightArm = new THREE.Group();
  rightArm.position.set(0.21, 0.44, 0);
  for (const [arm, side] of [
    [leftArm, -1],
    [rightArm, 1],
  ] as const) {
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.038, 0.26, 7), shirtMat);
    upper.position.y = -0.12;
    arm.add(upper);
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.028, 0.24, 7), skinMat);
    lower.position.set(0, -0.34, 0.04);
    lower.rotation.x = -0.35;
    arm.add(lower);
    arm.rotation.z = side * 0.12;
    torso.add(arm);
  }

  // Optional subtle prop for fisherman (bamboo basket)
  if (variant === 'fisherman') {
    const basket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.12, 0.24, 10),
      new THREE.MeshStandardMaterial({ map: textures.wovenBambooWall, roughness: 0.9 }),
    );
    basket.position.set(0.32, 0.12, 0.16);
    basket.castShadow = true;
    group.add(basket);
  }

  group.userData.villagerRig = { torso, head, leftArm, rightArm, leftLeg, rightLeg };
  return group;
}

