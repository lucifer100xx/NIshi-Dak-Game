import * as THREE from 'three';
import {addGuideShelter} from '../assets/GuideShelters';
import {GUIDE_SHELTERS} from '../game/ShelterLayout';
import { batchStaticProp } from '../assets/StaticPropBatch';
import {
  buildDistantHorizon,
  buildFireflies,
  buildForegroundParallax,
  buildGroundDetails,
  buildInstancedBambooGrove,
  buildInstancedGrass,
  buildLocalizedMist,
  buildOrganicTerrain,
  buildWaterHyacinths,
  createFoliageAnimator,
} from '../assets/EnvironmentBuilder';
import {
  createBambooBridge,
  createBambooFence,
  createBananaTree,
  createBanyanTree,
  createBetelNutTree,
  createFishingNet,
  createHaystack,
  createHurricaneLantern,
  createKashfulClump,
  createPuddle,
  createWoodenBoat,
} from '../assets/ProceduralModels';
import {
  BoatWavePose,
  createWaterAccents,
  createWaterSurface,
  sampleBoatWavePose,
} from '../assets/WaterSurface';
import { LevelBuildResult, LevelBuilderDeps, LevelInteractable } from './LevelTypes';

/**
 * CHAPTER 3 — নিঃশব্দ পুকুর (The Silent Pond)
 * Eerie stillness by the childhood pond, impossible 3D water reflection horror event,
 * pondside Reflection Symbol Puzzle, Maya's bracelet & 1998 pond photo, and a tense escape
 * across the damaged bamboo walkway as Nishi rises from the mist.
 */
export function buildChapter3Level(deps: LevelBuilderDeps): LevelBuildResult {
  const { scene, textures, collision, isLowGraphics, quality } = deps;
  const effQuality = quality ?? (isLowGraphics ? 'low' : 'high');
  const group = new THREE.Group();
  scene.add(group);
  // Only explicitly audited, rigid props. No actor, animated foliage, imported model, gate or puzzle mesh.
  let batchesRemoved = 0;
  const addRigid = (prop: THREE.Group) => {
    group.add(prop);
    batchesRemoved += batchStaticProp(prop).merged;
  };

  collision.reset(
    { minX: -34, maxX: 84, minZ: -2.8, maxZ: 2.6 },
    (x) => {
      // Damaged bamboo escape walkway over flooded marsh (x: 47 to 67)
      if (x >= 47 && x <= 67) {
        const t = (x - 47) / 20;
        return 0.16 + Math.sin(t * Math.PI) * 0.28;
      }
      return 0;
    },
  );

  // Sculpted organic pond embankment & far marsh trail
  const bankGround = buildOrganicTerrain(textures, {
    width: 92,
    depth: 12,
    centerX: 6,
    centerZ: 2.5,
    pondSlopeLeftX: 47,
    wetness: 0.68,
    segmentsX: isLowGraphics ? 36 : 56,
    segmentsZ: 12,
  });
  group.add(bankGround);

  const farBank = buildOrganicTerrain(textures, {
    width: 34,
    depth: 28,
    centerX: 81,
    centerZ: -2,
    pondSlopeRightX: 67,
    wetness: 0.65,
    segmentsX: isLowGraphics ? 20 : 32,
    segmentsZ: 16,
  });
  group.add(farBank);

  // V5.3 Mirror-like Silent Pond stretching behind the embankment (z = -20 to z = -2.2)
  const pondWater = createWaterSurface(textures, {
    width: 118,
    depth: 28,
    centerX: 22,
    centerZ: -14.8,
    waterY: -0.32,
    style: 'pond',
    quality: effQuality,
    waveAmplitude: 0.018,
    flowSpeed: 0.16,
    nearBankZ: -2.6,
    farBankZ: -17.5,
  });
  group.add(pondWater.mesh);

  // Flooded marsh water under the damaged bamboo escape walkway (x = 47 to 67)
  const marshWater = createWaterSurface(textures, {
    width: 24,
    depth: 24,
    centerX: 57,
    centerZ: 0,
    waterY: -0.45,
    style: 'pond',
    quality: effQuality,
    waveAmplitude: 0.022,
    flowSpeed: 0.22,
  });
  group.add(marshWater.mesh);

  const pondAccents = createWaterAccents(textures, {
    xMin: -22,
    xMax: 44,
    zMin: -11.5,
    zMax: -4.2,
    waterY: -0.32,
    rippleCount: isLowGraphics ? 3 : 6,
    debrisCount: isLowGraphics ? 4 : 10,
  });
  group.add(pondAccents.group);

  buildWaterHyacinths(scene, 14, -6.5, 58, 7.5, -0.31, isLowGraphics ? 18 : 42);
  for (const [kx, kz] of [
    [-20, -3.2],
    [-1, -3.0],
    [11, -3.1],
    [29, -3.0],
    [45.5, -3.2],
  ] as [number, number][]) {
    const clump = createKashfulClump(0.88);
    clump.position.set(kx, -0.14, kz);
    group.add(clump);
  }

  // Rain puddles along the muddy embankment
  for (const [px, pz, rx, rz] of [
    [-22, 0.7, 1.5, 0.85],
    [-2, 1.1, 1.8, 0.9],
    [13, -0.5, 1.6, 0.75],
    [29, 0.9, 1.7, 0.85],
    [71, 0.4, 1.5, 0.8],
  ] as [number, number, number, number][]) {
    const p = createPuddle(rx, rz);
    p.position.set(px, 0.018, pz);
    group.add(p);
  }

  // ===== ANCIENT BANYAN & CHILDHOOD ROPE SWING (x = -8) =====
  const banyan = createBanyanTree(1.3);
  banyan.position.set(-8.5, 0, -4.4);
  group.add(banyan);

  const swingPivot = new THREE.Group();
  swingPivot.position.set(-6.5, 4.1, -2.5);
  group.add(swingPivot);

  const ropeMat = new THREE.MeshStandardMaterial({ color: 0x4b3f2f, roughness: 0.95 });
  const plankMat = new THREE.MeshStandardMaterial({ map: textures.woodPlank, roughness: 0.85 });
  for (const sx of [-0.32, 0.32]) {
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 2.7, 5), ropeMat);
    rope.position.set(sx, -1.35, 0);
    swingPivot.add(rope);
  }
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.07, 0.28), plankMat);
  seat.position.set(0, -2.7, 0);
  swingPivot.add(seat);

  // ===== BROKEN BAMBOO DOCK (x = 4) =====
  const dock = createBambooBridge(textures, 5.4, true);
  dock.rotation.y = Math.PI / 2;
  dock.position.set(4.5, -0.05, -4.4);
  addRigid(dock);

  // Water-stained photo glowing faintly at the dock entrance
  const pondPhotoMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.02, 0.24),
    new THREE.MeshStandardMaterial({
      color: 0xd6cab4,
      emissive: 0x453b2c,
      emissiveIntensity: 0.65,
      roughness: 0.6,
    }),
  );
  pondPhotoMesh.position.set(4.5, 0.14, -1.75);
  pondPhotoMesh.rotation.y = 0.35;
  group.add(pondPhotoMesh);

  // ===== IMPOSSIBLE 3D WATER REFLECTION OF ARIF (z = -4.2) =====
  const reflectionGroup = new THREE.Group();
  reflectionGroup.position.set(-16, -0.34, -4.3);
  group.add(reflectionGroup);

  const refMat = new THREE.MeshBasicMaterial({
    color: 0x1e3848,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
  });
  const refTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.72, 8), refMat);
  refTorso.position.y = -0.75;
  reflectionGroup.add(refTorso);
  const refHead = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), refMat);
  refHead.position.y = -1.26;
  reflectionGroup.add(refHead);

  // Pale eerie eyes that ONLY light up when the reflection breaks reality!
  const refEyeMat = new THREE.MeshBasicMaterial({
    color: 0xcbe8f5,
    transparent: true,
    opacity: 0,
  });
  for (const ex of [-0.05, 0.05]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 6, 6), refEyeMat);
    eye.position.set(ex, -1.25, 0.14);
    reflectionGroup.add(eye);
  }

  // Second tall Nishi reflection rising behind Arif's reflection during horror beat
  const nishiRefGroup = new THREE.Group();
  nishiRefGroup.position.set(16.2, -0.34, -5.6);
  nishiRefGroup.visible = false;
  group.add(nishiRefGroup);
  const nishiRefBody = new THREE.Mesh(
    new THREE.ConeGeometry(0.45, 2.35, 8),
    new THREE.MeshBasicMaterial({
      color: 0x09131c,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    }),
  );
  nishiRefBody.rotation.x = Math.PI;
  nishiRefBody.position.y = -1.1;
  nishiRefGroup.add(nishiRefBody);

  // ===== ABANDONED FISHING BOAT (x = 18.5) =====
  const boat = createWoodenBoat(textures, true);
  boat.position.set(18.5, -0.34, -4.4);
  boat.rotation.y = 0.28;
  group.add(boat);

  const braceletMesh = new THREE.Mesh(
    new THREE.TorusGeometry(0.09, 0.025, 6, 12),
    new THREE.MeshStandardMaterial({
      color: 0x4ca674,
      emissive: 0x266342,
      emissiveIntensity: 0.9,
      roughness: 0.25,
      metalness: 0.3,
    }),
  );
  braceletMesh.position.set(18.2, 0.14, -2.0);
  braceletMesh.rotation.x = Math.PI / 2;
  group.add(braceletMesh);

  // Fishing net & Kerosene pickup (x = 26)
  const net = createFishingNet(textures);
  net.position.set(25.5, 0, -2.9);
  net.rotation.y = 0.35;
  group.add(net);

  const kerosenePickup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.12, 0.4, 10),
    new THREE.MeshStandardMaterial({
      color: 0x7cb3cf,
      emissive: 0x1b3c4f,
      roughness: 0.25,
    }),
  );
  kerosenePickup.position.set(26.4, 0.2, -1.65);
  group.add(kerosenePickup);

  // V5.2 Interactive Hiding Spots (Chapter 3 — Banyan Cover, Upturned Bank Boat, 2 Haystacks, Shrine Alcove)
  collision.addHidingSpot({
    id: 'ch3_hide_banyan',
    label: { bn: 'বটগাছের আড়ালে লুকাও', en: 'Hide Behind Ancient Banyan' },
    type: 'cover',
    triggerX: -8.5,
    triggerZ: -1.4,
    triggerRadius: 2.2,
    hideX: -8.5,
    hideZ: -2.25,
    exitX: -8.5,
    exitZ: -0.65,
    peekDir: 1,
  });

  // Upturned weathered fishing boat on the muddy bank (x = 13.5)
  const bankBoat = createWoodenBoat(textures, false);
  bankBoat.scale.setScalar(0.72);
  bankBoat.rotation.z = Math.PI - 0.16;
  bankBoat.rotation.y = 0.08;
  bankBoat.position.set(13.5, 0.42, -2.2);
  group.add(bankBoat);
  collision.addHidingSpot({
    id: 'ch3_hide_boat',
    label: { bn: 'উল্টানো নৌকার নিচে লুকাও', en: 'Hide Under Upturned Boat' },
    type: 'enclosed',
    triggerX: 13.5,
    triggerZ: -1.3,
    triggerRadius: 2.2,
    hideX: 13.5,
    hideZ: -2.1,
    exitX: 13.5,
    exitZ: -0.55,
    peekDir: 1,
  });

  // Interactive Haystacks & Shrine Alcove
  const hay1 = createHaystack(0.95);
  hay1.position.set(22.5, 0, -2.1);
  group.add(hay1);
  collision.addHidingSpot({
    id: 'ch3_hide_hay_1',
    label: { bn: 'পুকুরপাড়ের খড়ের গাদায় লুকাও', en: 'Hide Inside Pondside Haystack' },
    type: 'enclosed',
    triggerX: 22.5,
    triggerZ: -1.35,
    triggerRadius: 2.2,
    hideX: 22.5,
    hideZ: -2.15,
    exitX: 22.5,
    exitZ: -0.55,
    peekDir: 1,
  });

  collision.addHidingSpot({
    id: 'ch3_hide_shrine',
    label: { bn: 'পাথরের বেদির আড়ালে লুকাও', en: 'Hide Behind Stone Plinth' },
    type: 'cover',
    triggerX: 35.9,
    triggerZ: -1.4,
    triggerRadius: 2.0,
    hideX: 35.9,
    hideZ: -2.15,
    exitX: 35.9,
    exitZ: -0.6,
    peekDir: -1,
  });

  const hay2 = createHaystack(0.95);
  hay2.position.set(42.5, 0, -2.1);
  group.add(hay2);
  collision.addHidingSpot({
    id: 'ch3_hide_hay_2',
    label: { bn: 'খড়ের গাদায় লুকাও', en: 'Hide Inside Marsh Haystack' },
    type: 'enclosed',
    triggerX: 42.5,
    triggerZ: -1.35,
    triggerRadius: 2.2,
    hideX: 42.5,
    hideZ: -2.15,
    exitX: 42.5,
    exitZ: -0.55,
    peekDir: 1,
  });

  // ===== PONDSIDE REFLECTION PUZZLE SHRINE (x = 34.5) =====
  // Empty plinth on the bank, while a ghostly lantern symbol floats ONLY in the pond water!
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.brickPlaster,
    color: 0x5c6266,
    roughness: 0.92,
  });
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.35, 0.95), stoneMat);
  plinth.position.set(34.5, 0.675, -2.1);
  plinth.castShadow = true;
  group.add(plinth);

  const spectralLantern = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.32, 0),
    new THREE.MeshBasicMaterial({
      color: 0xffba5c,
      transparent: true,
      opacity: 0.55,
      wireframe: true,
    }),
  );
  spectralLantern.position.set(34.5, -0.25, -4.8);
  group.add(spectralLantern);

  const spectralGlow = new THREE.PointLight(0xffb454, 2.2, 8, 1.8);
  spectralGlow.position.set(34.5, 0.1, -4.6);
  group.add(spectralGlow);

  // Ritual bamboo barrier at x = 44 until pond_reflection is solved
  const barrierFence = createBambooFence(textures, 5.2);
  barrierFence.rotation.y = Math.PI / 2;
  barrierFence.position.set(45.5, 0, 0);
  group.add(barrierFence);

  collision.addCollider({
    id: 'pond_barrier',
    minX: 45.1,
    maxX: 45.9,
    minZ: -3.2,
    maxZ: 3.2,
    topY: 4,
    active: true,
  });

  // ===== DAMAGED BAMBOO ESCAPE WALKWAY (x = 47 to 67) =====
  const escapeWalkway = createBambooBridge(textures, 20.5, true);
  escapeWalkway.position.set(57, 0.15, 0);
  addRigid(escapeWalkway);

  // Guardrails on escape walkway
  collision.addCollider({
    id: 'ch3_walk_back',
    minX: 47,
    maxX: 67,
    minZ: -3.2,
    maxZ: -0.95,
    topY: 3,
    active: true,
  });
  collision.addCollider({
    id: 'ch3_walk_front',
    minX: 47,
    maxX: 67,
    minZ: 0.95,
    maxZ: 3.2,
    topY: 3,
    active: true,
  });

  // Two fallen bamboo beams across the walkway to jump over during the pond escape
  const beamMat = new THREE.MeshStandardMaterial({ map: textures.bambooCulm, roughness: 0.72 });
  for (const [idx, bx] of [53.5, 62.0].entries()) {
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 2.4, 7), beamMat);
    beam.rotation.x = Math.PI / 2;
    beam.position.set(bx, 0.42, 0);
    group.add(beam);
    collision.addCollider({
      id: `ch3_jump_beam_${idx}`,
      minX: bx - 0.28,
      maxX: bx + 0.28,
      minZ: -1.5,
      maxZ: 1.5,
      topY: 0.68,
      jumpable: true,
      active: true,
    });
  }

  // Distant village trailhead marker lantern at x = 76
  const exitPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.8, 7), plankMat);
  exitPost.position.set(76, 1.4, -2.0);
  group.add(exitPost);

  const exitLantern = createHurricaneLantern(true);
  exitLantern.group.position.set(76, 2.35, -1.65);
  exitLantern.light.intensity = 6.2;
  exitLantern.light.distance = 18;
  group.add(exitLantern.group);

  // Flora: Betel nut trees, banana trees, reeds & sparse bamboo
  for (const [tx, tz, h] of [
    [-28, -5.5, 8.8],
    [-19, -6.2, 9.4],
    [10, -14.5, 9.2],
    [28, -15.2, 8.6],
    [45, -14.2, 9.6],
    [72, -5.0, 9.0],
    [80, -4.6, 8.4],
  ] as [number, number, number][]) {
    const betel = createBetelNutTree(h);
    betel.position.set(tx, 0, tz);
    group.add(betel);
  }
  for (const [bx, bz] of [
    [-26, -3.6],
    [32, -3.5],
    [70, -3.4],
  ] as [number, number][]) {
    const ban = createBananaTree(1.0);
    ban.position.set(bx, 0, bz);
    group.add(ban);
  }

  const bamSpots: Array<{ x: number; z: number; height?: number; lean?: number }> = [];
  for (let x = -34; x <= 84; x += isLowGraphics ? 4.5 : 2.6) {
    if (x > -18 && x < 68) {
      // Far bank silhouette bamboo beyond the pond
      bamSpots.push({ x, z: -17.5 - Math.abs(Math.sin(x)) * 3.5, height: 9 + (Math.abs(x) % 4) });
    } else {
      bamSpots.push({ x, z: -5.2 - Math.abs(Math.sin(x)) * 4.0, height: 8.5 + (Math.abs(x) % 4) });
    }
    if (Math.abs(Math.sin(x * 0.5)) > 0.85 && x < 68) {
      bamSpots.push({ x, z: 4.2, height: 7.5, lean: -0.08 });
    }
  }
  buildGroundDetails(scene, textures, -32, 82, isLowGraphics ? 28 : 60, isLowGraphics ? 45 : 100);
  buildDistantHorizon(scene, -42, 96, -26);
  const mistPlanes = buildLocalizedMist(scene, textures, [
    { x: -12, y: 0.85, z: -6.5, width: 20, height: 3.2, opacity: 0.38 },
    { x: 14, y: 0.9, z: -7.5, width: 22, height: 3.4, opacity: 0.4 },
    { x: 38, y: 0.9, z: -6.8, width: 20, height: 3.4, opacity: 0.38 },
    { x: 58, y: 0.95, z: -4.2, width: 18, height: 3.5, opacity: 0.42 },
  ]);
  const foregroundMeshes = buildForegroundParallax(scene, textures, -30, 76, isLowGraphics ? 6 : 12);

  const bamboo = buildInstancedBambooGrove(scene, textures, bamSpots);
  const grass = buildInstancedGrass(scene, -34, 84, isLowGraphics ? 120 : 280, [
    [-2.5, -1.7],
    [2.1, 4.0],
  ]);
  const fireflies = buildFireflies(scene, -30, 80, isLowGraphics ? 24 : 58);
  const foliage = createFoliageAnimator(
    bamboo.culmMesh,
    bamboo.baseTransforms,
    grass,
    fireflies.points,
    fireflies.basePositions,
    { foregroundMeshes, mistPlanes },
  );

  let keroseneTaken = false;
  let frozenReflectionX = 14;
  const pondBoatPose: BoatWavePose = { y: -0.34, pitch: 0, roll: 0 };

  const interactables: LevelInteractable[] = [
    {
      id: 'ch3_swing',
      position: new THREE.Vector3(-6.5, 1.1, -1.8),
      radius: 2.6,
      label: { bn: 'শৈশবের দোলনা দেখো', en: 'Examine Childhood Rope Swing' },
      isAvailable: () => true,
    },
    {
      id: 'ch3_pond_photo',
      position: new THREE.Vector3(4.5, 0.6, -1.4),
      radius: 2.5,
      label: { bn: 'ভেজা ছবিটি তোলো', en: 'Pick up Water-Stained Photograph' },
      isAvailable: (f) => !f.foundPondPhoto,
    },
    {
      id: 'ch3_boat_bracelet',
      position: new THREE.Vector3(18.2, 0.7, -1.6),
      radius: 2.8,
      label: { bn: 'নৌকা ও মায়ার কাঁচের চুড়ি পরীক্ষা করো', en: "Inspect Boat & Take Maya's Bracelet" },
      isAvailable: (f) => !f.foundMayaBracelet,
    },
    {
      id: 'ch3_kerosene',
      position: new THREE.Vector3(26.4, 0.5, -1.3),
      radius: 2.4,
      label: { bn: 'কেরোসিনের বোতল নাও', en: 'Pick up Kerosene Bottle' },
      isAvailable: () => !keroseneTaken,
    },
    {
      id: 'ch3_reflection_shrine',
      position: new THREE.Vector3(34.5, 1.1, -1.5),
      radius: 2.8,
      label: { bn: 'পুকুরের প্রতিবিম্ব ও স্তম্ভ পরীক্ষা করো', en: 'Examine Pond Reflection Shrine' },
      isAvailable: (f) => !f.solvedReflectionPuzzle,
    },
    {
      id: 'ch3_village_exit',
      position: new THREE.Vector3(76, 1.2, -0.8),
      radius: 3.3,
      label: { bn: 'পুরোনো গ্রামের পথে এগিয়ে যাও', en: 'Enter the Forgotten Village' },
      isAvailable: (f) => f.solvedReflectionPuzzle && !f.escapedPond,
    },
  ];

  // Additional visible, reachable shelters fill the gaps along the exploration route.
  for(const [i,x] of (GUIDE_SHELTERS.chapter3??[]).entries())addGuideShelter(group,collision,textures,'guide_Chapter3Pond_'+i,x);

  group.userData.rigidBatchesRemoved = batchesRemoved;

  return {
    group,
    spawnPos: new THREE.Vector3(-31, 0, 0.2),
    cameraBounds: {
      minX: -28,
      maxX: 76,
      offsetY: 3.1,
      offsetZ: 9.8,
      lookOffsetY: 1.4,
    },
    weather: {
      rainIntensity: 0.22,
      windStrength: 0.55,
      fogColor: 0x081522,
      fogDensity: 0.039,
      lightningEnabled: false,
      skyColor: 0x060f19,
    },
    ambienceMode: 'pond',
    interactables,
    safeZones: [
      { minX: -36, maxX: -20 },
      { minX: 71, maxX: 86 },
    ],
    woodZones: [{ minX: 47, maxX: 67 }],
    waterZones: [
      { minX: 1, maxX: 8 },
      { minX: 15, maxX: 21 },
    ],
    foliage,
    dynamicObjects: {
      pondPhotoMesh,
      braceletMesh,
      kerosenePickup,
      barrierFence,
    },
    update(dt, time, playerPos, flags) {
      pondPhotoMesh.visible = !flags.foundPondPhoto;
      braceletMesh.visible = !flags.foundMayaBracelet;
      braceletMesh.rotation.z = time * 1.6;
      if (!kerosenePickup.visible) keroseneTaken = true;

      barrierFence.visible = !flags.solvedReflectionPuzzle;

      // Eerie pendulum sway on childhood swing & physical buoyancy on abandoned fishing boat
      swingPivot.rotation.z = Math.sin(time * 1.45) * 0.14;
      sampleBoatWavePose(18.5, -4.4, time, -0.34, 0.028, 0.2, 2.0, 0.78, pondBoatPose);
      boat.position.y = pondBoatPose.y;
      boat.rotation.z = pondBoatPose.pitch;
      boat.rotation.x = pondBoatPose.roll;

      // Water reflection horror behavior:
      if (!flags.reflectionHorrorTriggered) {
        frozenReflectionX = THREE.MathUtils.clamp(playerPos.x, -22, 36);
        reflectionGroup.position.x = THREE.MathUtils.damp(reflectionGroup.position.x, frozenReflectionX, 9, dt);
        reflectionGroup.rotation.y = 0;
        refEyeMat.opacity = 0;
        nishiRefGroup.visible = false;
      } else {
        // Reflection freezes in place and stares right at Arif while Nishi's shadow rises behind it!
        reflectionGroup.position.x = frozenReflectionX;
        reflectionGroup.rotation.y = Math.sin(time * 1.6) * 0.08;
        refEyeMat.opacity = 0.7 + Math.sin(time * 4) * 0.2;
        nishiRefGroup.visible = true;
        nishiRefGroup.position.x = frozenReflectionX + 1.1;
        nishiRefGroup.position.y = -0.32 + Math.sin(time * 1.9) * 0.06;
      }

      // Spectral lantern symbol floating ONLY in the pond water
      spectralLantern.rotation.y = time * 1.4;
      spectralLantern.position.y = -0.22 + Math.sin(time * 2.2) * 0.08;
      spectralGlow.intensity = 1.8 + Math.sin(time * 3.5) * 0.6;
      exitLantern.light.intensity = 6.0 + Math.sin(time * 5.8) * 0.4;

      const skyBg = scene.background instanceof THREE.Color ? scene.background : undefined;
      pondWater.update(time, 0.55, 0.22, skyBg);
      marshWater.update(time, 0.55, 0.22, skyBg);
      pondAccents.update(dt, time, 0.018, 0.16);
    },
  };
}
