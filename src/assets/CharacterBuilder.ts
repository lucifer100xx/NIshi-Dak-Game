import * as THREE from 'three';
import { createHurricaneLantern, LanternRig } from './ProceduralModels';
import { ProceduralTextureSet } from './ProceduralTextures';

export interface ArifRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  lanternRig: LanternRig;
  shadowPlane: THREE.Mesh;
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
}

/**
 * Arif — 24yo Bangladeshi university student returning to his ancestral village.
 * Articulated human rig with olive shirt, brown trousers, backpack, and lantern hand socket.
 */
export function createArifCharacter(textures: ProceduralTextureSet): ArifRig {
  const root = new THREE.Group();

  // Contact shadow disc
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 1.15),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.6,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.025;
  root.add(shadowPlane);

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xb68664, roughness: 0.72 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x121316, roughness: 0.85 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0x3a4733, roughness: 0.86 }); // dark olive-green shirt
  const trouserMat = new THREE.MeshStandardMaterial({ color: 0x362b22, roughness: 0.88 }); // dark brown trousers
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x1d1916, roughness: 0.65 });
  const bagMat = new THREE.MeshStandardMaterial({ color: 0x523926, roughness: 0.82 });

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // Pelvis
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.2, 0.24), trouserMat);
  pelvis.position.y = 0.88;
  pelvis.castShadow = true;
  bodyPivot.add(pelvis);

  // Torso group
  const torso = new THREE.Group();
  torso.position.y = 0.96;
  bodyPivot.add(torso);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.56, 0.26), shirtMat);
  chest.position.y = 0.28;
  chest.castShadow = true;
  torso.add(chest);

  // Shirt collar
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.08, 10), shirtMat);
  collar.position.y = 0.56;
  torso.add(collar);

  // Small brown backpack
  const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.17), bagMat);
  backpack.position.set(0, 0.3, -0.19);
  backpack.castShadow = true;
  torso.add(backpack);
  const bagFlap = new THREE.Mesh(
    new THREE.BoxGeometry(0.33, 0.12, 0.18),
    new THREE.MeshStandardMaterial({ color: 0x3d2a1b, roughness: 0.9 }),
  );
  bagFlap.position.set(0, 0.46, -0.19);
  torso.add(bagFlap);

  // Head
  const head = new THREE.Group();
  head.position.y = 0.62;
  torso.add(head);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.1, 8), skinMat);
  neck.position.y = 0.03;
  head.add(neck);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 12), skinMat);
  skull.scale.set(0.92, 1.08, 0.98);
  skull.position.y = 0.18;
  skull.castShadow = true;
  head.add(skull);

  // Dark black hair cap
  const hairTop = new THREE.Mesh(new THREE.SphereGeometry(0.154, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
  hairTop.scale.set(0.95, 1.05, 1.04);
  hairTop.position.set(0, 0.2, -0.015);
  head.add(hairTop);

  // Subtle eyes & nose for clear facing read
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.055, 0.04), skinMat);
  nose.position.set(0, 0.17, 0.145);
  head.add(nose);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x141210 });
  for (const ex of [-0.048, 0.048]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 6), eyeMat);
    eye.position.set(ex, 0.2, 0.13);
    head.add(eye);
  }

  // Arms
  const makeArm = (side: -1 | 1): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.27, 0.51, 0);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.054, 0.3, 8), shirtMat);
    upper.position.y = -0.14;
    upper.castShadow = true;
    arm.add(upper);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.042, 0.28, 8), skinMat);
    forearm.position.set(0, -0.4, 0.04);
    forearm.rotation.x = -0.25;
    arm.add(forearm);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.046, 8, 8), skinMat);
    hand.position.set(0, -0.54, 0.08);
    arm.add(hand);
    return arm;
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  torso.add(leftArm);
  torso.add(rightArm);

  // Attach hurricane lantern to right hand
  const lanternRig = createHurricaneLantern(true);
  lanternRig.group.position.set(0.03, -0.88, 0.16);
  lanternRig.group.scale.setScalar(0.95);
  rightArm.add(lanternRig.group);

  // Legs
  const makeLeg = (side: -1 | 1): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.11, 0.84, 0);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.072, 0.44, 8), trouserMat);
    thigh.position.y = -0.22;
    thigh.castShadow = true;
    leg.add(thigh);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.056, 0.4, 8), trouserMat);
    shin.position.y = -0.61;
    shin.castShadow = true;
    leg.add(shin);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.23), shoeMat);
    shoe.position.set(0, -0.81, 0.04);
    leg.add(shoe);
    return leg;
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  bodyPivot.add(leftLeg);
  bodyPivot.add(rightLeg);

  return {
    root,
    bodyPivot,
    torso,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    lanternRig,
    shadowPlane,
  };
}

/**
 * Dadi — Elderly Bangladeshi Grandmother in traditional off-white cotton saree with crimson border
 */
export function createDadiCharacter(textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.1, 1.1),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  group.add(shadow);

  const sareeMat = new THREE.MeshStandardMaterial({ color: 0xc9beab, roughness: 0.9 });
  const borderMat = new THREE.MeshStandardMaterial({ color: 0x6b2226, roughness: 0.85 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xa67c5c, roughness: 0.78 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0xa6aab0, roughness: 0.9 });

  // Flowing saree skirt
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.34, 0.96, 12), sareeMat);
  skirt.position.y = 0.48;
  skirt.castShadow = true;
  group.add(skirt);

  // Crimson saree hem border
  const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.345, 0.1, 12), borderMat);
  hem.position.y = 0.08;
  group.add(hem);

  // Upper torso & draped pallu
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.21, 0.5, 10), sareeMat);
  torso.position.set(0, 1.18, 0.03);
  torso.rotation.x = 0.08; // gentle elderly stoop
  torso.castShadow = true;
  group.add(torso);

  const pallu = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.58, 0.3), borderMat);
  pallu.position.set(-0.14, 1.18, 0.04);
  pallu.rotation.z = -0.22;
  group.add(pallu);

  // Head & silver hair bun
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 12, 10), skinMat);
  head.position.set(0, 1.56, 0.06);
  group.add(head);

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.142, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), hairMat);
  hair.position.set(0, 1.58, 0.04);
  group.add(hair);

  const bun = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), hairMat);
  bun.position.set(0, 1.54, -0.1);
  group.add(bun);

  // Arms holding folded shawl
  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.042, 0.44, 8), sareeMat);
    arm.position.set(s * 0.22, 1.16, 0.08);
    arm.rotation.x = -0.4;
    arm.rotation.z = s * 0.18;
    group.add(arm);
  }

  return group;
}

/**
 * The Boatman (মাঝি) — Elderly village boatman in lungi & gamcha holding bamboo pole
 */
export function createBoatmanCharacter(textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();
  const lungiMat = new THREE.MeshStandardMaterial({ color: 0x2a3b4c, roughness: 0.9 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0x6f685a, roughness: 0.88 });
  const gamchaMat = new THREE.MeshStandardMaterial({ color: 0x7c2d28, roughness: 0.92 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0x9b6f4e, roughness: 0.78 });

  const lungi = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.25, 0.9, 10), lungiMat);
  lungi.position.y = 0.45;
  lungi.castShadow = true;
  group.add(lungi);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.52, 0.24), shirtMat);
  torso.position.y = 1.14;
  torso.castShadow = true;
  group.add(torso);

  // Gamcha towel draped over shoulder
  const gamcha = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.55, 0.28), gamchaMat);
  gamcha.position.set(0.16, 1.18, 0.01);
  group.add(gamcha);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 10, 10), skinMat);
  head.position.y = 1.56;
  group.add(head);

  // Long bamboo punting pole (লগি)
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.035, 3.6, 6),
    new THREE.MeshStandardMaterial({ map: textures.bambooCulm, roughness: 0.7 }),
  );
  pole.position.set(-0.34, 1.4, 0.2);
  pole.rotation.z = 0.14;
  group.add(pole);

  return group;
}

/**
 * NISHI — Unnaturally tall, gaunt Bengali folklore entity with long dark hair,
 * pale partially veiled face, subtle reflective eyes, and dark shadow smoke wisps.
 */
export function createNishiCharacter(): NishiRig {
  const root = new THREE.Group();

  const shroudMat = new THREE.MeshStandardMaterial({
    color: 0x0b0e12,
    roughness: 0.94,
    metalness: 0.05,
  });
  const paleSkinMat = new THREE.MeshStandardMaterial({
    color: 0x8d959b,
    emissive: 0x181f26,
    emissiveIntensity: 0.35,
    roughness: 0.62,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x060708,
    roughness: 0.9,
  });
  const eyeMat = new THREE.MeshBasicMaterial({
    color: 0xdceeff,
  });

  // Unnaturally tall legs
  const makeLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.13, 1.24, 0);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.035, 1.24, 7), shroudMat);
    mesh.position.y = -0.62;
    leg.add(mesh);
    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  root.add(leftLeg);
  root.add(rightLeg);

  // Tattered long shroud torso
  const torso = new THREE.Group();
  torso.position.y = 1.22;
  root.add(torso);

  const gown = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.38, 1.45, 10, 1, true), shroudMat);
  gown.position.y = 0.12;
  gown.material.side = THREE.DoubleSide;
  torso.add(gown);

  const upperBody = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.14, 0.82, 8), shroudMat);
  upperBody.position.y = 0.56;
  torso.add(upperBody);

  // Distorted elongated neck & pale head
  const head = new THREE.Group();
  head.position.set(0, 1.02, 0.06);
  torso.add(head);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.062, 0.2, 7), paleSkinMat);
  neck.position.y = 0.08;
  head.add(neck);

  const face = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), paleSkinMat);
  face.scale.set(0.84, 1.26, 0.9);
  face.position.y = 0.28;
  head.add(face);

  // Long cascading dark hair shrouding face & back
  const hairBack = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.05, 9), hairMat);
  hairBack.position.set(0, -0.02, -0.08);
  hairBack.rotation.x = 0.12;
  head.add(hairBack);

  for (const sx of [-0.11, 0.11]) {
    const strand = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.65, 0.11), hairMat);
    strand.position.set(sx, 0.1, 0.04);
    head.add(strand);
  }

  // Subtle reflective eyes
  const eyes: THREE.Mesh[] = [];
  for (const ex of [-0.045, 0.045]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.017, 6, 6), eyeMat);
    eye.position.set(ex, 0.3, 0.125);
    head.add(eye);
    eyes.push(eye);
  }

  // Unnaturally long gaunt arms
  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.25, 0.88, 0);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.032, 0.56, 7), shroudMat);
    upper.position.y = -0.28;
    arm.add(upper);
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.02, 0.58, 7), paleSkinMat);
    lower.position.set(0, -0.82, 0.08);
    lower.rotation.x = -0.28;
    arm.add(lower);
    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  torso.add(leftArm);
  torso.add(rightArm);

  // Orbiting dark shadow wisps
  const smokeGroup = new THREE.Group();
  smokeGroup.position.y = 1.4;
  const wispMat = new THREE.MeshBasicMaterial({
    color: 0x050709,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  for (let i = 0; i < 8; i++) {
    const wisp = new THREE.Mesh(new THREE.SphereGeometry(0.18 + (i % 3) * 0.08, 6, 6), wispMat);
    const a = (i / 8) * Math.PI * 2;
    wisp.position.set(Math.cos(a) * 0.55, (i % 4 - 1.5) * 0.45, Math.sin(a) * 0.55);
    smokeGroup.add(wisp);
  }
  root.add(smokeGroup);

  return {
    root,
    torso,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    smokeGroup,
    eyes,
  };
}
