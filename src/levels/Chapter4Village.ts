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
  buildPaddyField,
  createFoliageAnimator,
} from '../assets/EnvironmentBuilder';
import {
  createAbandonedBicycle,
  createBambooFence,
  createBananaTree,
  createBetelNutTree,
  createClayStove,
  createCoconutPalm,
  createForestGate,
  createHangingClothes,
  createHaystack,
  createHurricaneLantern,
  createPuddle,
  createSchoolBuilding,
  createTeaStall,
  createTinHouse,
  createTubeWell,
  createVillageTree,
} from '../assets/ProceduralModels';
import { createWaterAccents, createWaterSurface } from '../assets/WaterSurface';
import { LevelBuildResult, LevelBuilderDeps, LevelInteractable } from './LevelTypes';

/**
 * CHAPTER 4 — হারিয়ে যাওয়া গ্রাম (The Forgotten Village)
 * Heavy monsoon downpour through abandoned rural Bangladesh houses, flooded muddy lanes,
 * a derelict Primary School holding the village's vanished records, a major stealth
 * sequence against Nishi, and the 4-Photograph Chronology Puzzle unlocking the Zamindar Mansion road.
 */
export function buildChapter4Level(deps: LevelBuilderDeps): LevelBuildResult {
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

  collision.reset({ minX: -36, maxX: 102, minZ: -3.4, maxZ: 3.2 }, () => 0);

  // Sculpted organic storm-flooded village lane & mossy ditches
  const ground = buildOrganicTerrain(textures, {
    width: 158,
    depth: 54,
    centerX: 32,
    centerZ: -4,
    wetness: 0.78,
    segmentsX: isLowGraphics ? 52 : 84,
    segmentsZ: isLowGraphics ? 18 : 28,
  });
  group.add(ground);

  // Rain-flooded lowland drainage ditch along the flooded paddy edge
  const villageDitch = createWaterSurface(textures, {
    width: 34,
    depth: 8,
    centerX: 19.5,
    centerZ: -11.2,
    waterY: -0.08,
    style: 'creek',
    quality: effQuality,
    waveAmplitude: 0.02,
    flowSpeed: 0.65,
  });
  group.add(villageDitch.mesh);

  // Animated raindrop ripple accents across the flooded village lane puddles
  const puddleRipples = createWaterAccents(textures, {
    xMin: -26,
    xMax: 86,
    zMin: -0.9,
    zMax: 1.0,
    waterY: 0.024,
    rippleCount: isLowGraphics ? 4 : 8,
    debrisCount: 0,
  });
  group.add(puddleRipples.group);

  // Large flooded water patches on the village lane
  for (const [px, pz, rx, rz] of [
    [-24, 0.3, 2.8, 1.3],
    [-6, -0.4, 3.2, 1.4],
    [16, 0.5, 3.6, 1.5],
    [36, -0.2, 3.0, 1.3],
    [66, 0.4, 3.8, 1.6],
    [84, -0.3, 2.6, 1.2],
  ] as [number, number, number, number][]) {
    const p = createPuddle(rx, rz);
    p.position.set(px, 0.02, pz);
    group.add(p);
  }

  // ===== ABANDONED VILLAGE HOUSES & RURAL PROPS =====
  const house1 = createTinHouse(textures, {
    width: 7.2,
    depth: 5.0,
    height: 3.1,
    hasVeranda: true,
    abandoned: true,
    withGamcha: true,
  });
  house1.position.set(-22, 0, -5.8);
  group.add(house1);

  const bicycle = createAbandonedBicycle();
  bicycle.position.set(-19.5, 0, -2.2);
  bicycle.rotation.y = 0.5;
  addRigid(bicycle);

  const stove = createClayStove();
  stove.position.set(-16.5, 0, -2.7);
  addRigid(stove);

  const house2 = createTinHouse(textures, {
    width: 6.8,
    depth: 4.8,
    height: 3.0,
    hasVeranda: true,
    abandoned: true,
    warmWindow: false,
  });
  house2.position.set(-4, 0, -5.9);
  house2.rotation.y = 0.04;
  group.add(house2);

  const clothes = createHangingClothes(textures);
  clothes.position.set(2.5, 0, -4.1);
  group.add(clothes);

  // Abandoned Tea Stall holding the Missing Villagers Ledger (x = 8.5)
  const teaStall = createTeaStall(textures);
  teaStall.position.set(8.5, 0, -4.5);
  group.add(teaStall);

  const recordsMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.07, 0.3),
    new THREE.MeshStandardMaterial({
      color: 0xb0936a,
      emissive: 0x3b2a14,
      emissiveIntensity: 0.6,
      roughness: 0.85,
    }),
  );
  recordsMesh.position.set(8.4, 1.02, -3.7);
  group.add(recordsMesh);

  // Broken Tube Well & Kerosene Bottle (x = 24)
  const tubeWell = createTubeWell();
  tubeWell.position.set(23.5, 0, -3.5);
  group.add(tubeWell);

  const kerosenePickup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.12, 0.4, 10),
    new THREE.MeshStandardMaterial({
      color: 0x7cb3cf,
      emissive: 0x1b3c4f,
      roughness: 0.25,
    }),
  );
  kerosenePickup.position.set(24.6, 0.2, -2.2);
  group.add(kerosenePickup);

  const house3 = createTinHouse(textures, {
    width: 7.0,
    depth: 4.8,
    height: 3.1,
    hasVeranda: true,
    abandoned: true,
  });
  house3.position.set(30, 0, -6.0);
  group.add(house3);

  // Bamboo fences dividing abandoned courtyards
  for (const fx of [-12, 18, 70]) {
    const f = createBambooFence(textures, 5.5);
    f.position.set(fx, 0, -3.7);
    addRigid(f);
  }

  // ===== ABANDONED PRIMARY SCHOOL (x = 50) =====
  const school = createSchoolBuilding(textures);
  school.position.set(50, 0, -6.4);
  addRigid(school);

  // Dim flickering emergency lantern on the school veranda
  const schoolLantern = createHurricaneLantern(true);
  schoolLantern.group.position.set(44.2, 2.55, -2.85);
  schoolLantern.light.intensity = 3.6;
  schoolLantern.light.distance = 14;
  group.add(schoolLantern.group);

  // School diary sheet gleaming on veranda step (x = 44.5)
  const schoolDiaryMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.03, 0.4),
    new THREE.MeshStandardMaterial({
      color: 0xe3d6b8,
      emissive: 0x52452b,
      emissiveIntensity: 0.7,
      roughness: 0.8,
    }),
  );
  schoolDiaryMesh.position.set(44.8, 0.52, -2.4);
  group.add(schoolDiaryMesh);

  // Brass school key (x = 53.5)
  const schoolKeyMesh = new THREE.Mesh(
    new THREE.TorusGeometry(0.11, 0.03, 6, 12),
    new THREE.MeshStandardMaterial({
      color: 0xd9aa4c,
      emissive: 0x5c3e0d,
      metalness: 0.88,
      roughness: 0.25,
    }),
  );
  schoolKeyMesh.position.set(53.5, 0.7, -2.35);
  group.add(schoolKeyMesh);

  // Classroom Evidence Trunk / Photo Sequence Board (x = 59.5)
  const woodMat = new THREE.MeshStandardMaterial({ map: textures.woodPlank, color: 0x453122, roughness: 0.84 });
  const photoBoard = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.15, 0.14), woodMat);
  photoBoard.position.set(59.5, 1.45, -2.75);
  group.add(photoBoard);

  const photoBoardGlow = new THREE.PointLight(0xffb866, 2.2, 7, 1.6);
  photoBoardGlow.position.set(59.5, 1.5, -2.1);
  group.add(photoBoardGlow);

  // Fourth dilapidated house before the mansion road gate (x = 76)
  const house4 = createTinHouse(textures, {
    width: 6.8,
    depth: 4.8,
    height: 3.0,
    hasVeranda: true,
    abandoned: true,
    withGamcha: true,
  });
  house4.position.set(76, 0, -6.0);
  group.add(house4);

  // ===== V5.2 MAJOR STEALTH INTERACTIVE HIDING SPOTS (5 Haystacks + School Veranda Pillar Alcove) =====
  for (const [idx, hx] of [-10, 14, 35, 65, 81].entries()) {
    const hay = createHaystack(0.95);
    hay.position.set(hx, 0, -2.55);
    group.add(hay);
    collision.addHidingSpot({
      id: `ch4_hide_hay_${idx}`,
      label: { bn: 'খড়ের গাদার ভেতর লুকাও', en: 'Hide Inside Haystack' },
      type: 'enclosed',
      triggerX: hx,
      triggerZ: -1.65,
      triggerRadius: 2.25,
      hideX: hx,
      hideZ: -2.55,
      exitX: hx,
      exitZ: -0.85,
      peekDir: idx % 2 === 0 ? 1 : -1,
    });
  }

  collision.addHidingSpot({
    id: 'ch4_hide_school_veranda',
    label: { bn: 'স্কুলের বারান্দার থামের আড়ালে লুকাও', en: 'Hide Behind School Veranda Pillar' },
    type: 'cover',
    triggerX: 48.5,
    triggerZ: -1.8,
    triggerRadius: 2.1,
    hideX: 48.5,
    hideZ: -2.65,
    exitX: 48.5,
    exitZ: -0.95,
    peekDir: 1,
  });

  // ===== OVERGROWN MANSION ROAD GATE (x = 87.5) =====
  const gate = createForestGate(textures);
  gate.group.position.set(87.5, 0, 0);
  group.add(gate.group);

  collision.addCollider({
    id: 'village_gate_collider',
    minX: 87.1,
    maxX: 87.9,
    minZ: -4,
    maxZ: 4,
    topY: 4,
    active: true,
  });

  // Distant lantern on the road toward the Zamindar Mansion (x = 96)
  const exitLantern = createHurricaneLantern(true);
  exitLantern.group.position.set(96, 2.2, -1.8);
  exitLantern.light.intensity = 6.2;
  exitLantern.light.distance = 18;
  group.add(exitLantern.group);

  // Trees & dense monsoon foliage
  for (const [tx, tz, h] of [
    [-30, -7.2, 9.4],
    [-14, -7.6, 8.8],
    [15, -7.4, 9.2],
    [38, -7.8, 9.8],
    [64, -7.2, 8.9],
    [90, -6.5, 9.4],
  ] as [number, number, number][]) {
    const betel = createBetelNutTree(h);
    betel.position.set(tx, 0, tz);
    group.add(betel);
  }
  for (const [cx, cz] of [
    [-28, -9.5],
    [22, -9.8],
    [68, -9.5],
    [94, -8.5],
  ] as [number, number][]) {
    const palm = createCoconutPalm(10.2);
    palm.position.set(cx, 0, cz);
    group.add(palm);
  }
  for (const [bx, bz] of [
    [-15, -4.6],
    [20, -4.7],
    [38, -4.8],
    [69, -4.6],
  ] as [number, number][]) {
    const ban = createBananaTree(1.0);
    ban.position.set(bx, 0, bz);
    group.add(ban);
  }

  const bamSpots: Array<{ x: number; z: number; height?: number; lean?: number }> = [];
  for (let x = -38; x <= 104; x += isLowGraphics ? 3.2 : 1.9) {
    bamSpots.push({ x, z: -10.5 - Math.abs(Math.sin(x * 0.7)) * 5.5, height: 9 + (Math.abs(x) % 5) });
    if (Math.abs(Math.sin(x * 0.45)) > 0.82 && x < 92) {
      bamSpots.push({ x, z: 4.5, height: 7.8, lean: -0.08 });
    }
  }
  for (const [vx, vz, vs] of [
    [-12, -8.5, 1.05],
    [22, -8.8, 1.1],
    [66, -8.4, 1.0],
  ] as [number, number, number][]) {
    const vt = createVillageTree(vs, textures);
    vt.position.set(vx, 0, vz);
    group.add(vt);
  }
  buildPaddyField(scene, textures, 12, 27, -14, -8.5, isLowGraphics ? 60 : 120);
  buildGroundDetails(scene, textures, -34, 98, isLowGraphics ? 36 : 80, isLowGraphics ? 60 : 140);
  buildDistantHorizon(scene, -46, 114, -26);
  const mistPlanes = buildLocalizedMist(scene, textures, [
    { x: -16, y: 1.25, z: -6.8, width: 18, height: 3.6, opacity: 0.34 },
    { x: 16, y: 1.3, z: -6.5, width: 18, height: 3.6, opacity: 0.34 },
    { x: 52, y: 1.3, z: -8.2, width: 20, height: 3.6, opacity: 0.32 },
    { x: 84, y: 1.2, z: -6.2, width: 18, height: 3.6, opacity: 0.36 },
  ]);
  const foregroundMeshes = buildForegroundParallax(scene, textures, -32, 92, isLowGraphics ? 7 : 15);

  const bamboo = buildInstancedBambooGrove(scene, textures, bamSpots);
  const grass = buildInstancedGrass(scene, -36, 102, isLowGraphics ? 140 : 320, [
    [-3.6, -2.5],
    [2.5, 4.3],
  ]);
  const fireflies = buildFireflies(scene, -32, 98, isLowGraphics ? 20 : 48);
  const foliage = createFoliageAnimator(
    bamboo.culmMesh,
    bamboo.baseTransforms,
    grass,
    fireflies.points,
    fireflies.basePositions,
    { foregroundMeshes, mistPlanes },
  );

  let keroseneTaken = false;

  const interactables: LevelInteractable[] = [
    {
      id: 'ch4_bicycle',
      position: new THREE.Vector3(-19.5, 0.9, -1.6),
      radius: 2.5,
      label: { bn: 'পরিত্যক্ত সাইকেল ও বাড়ি দেখো', en: 'Examine Abandoned Bicycle' },
      isAvailable: () => true,
    },
    {
      id: 'ch4_missing_records',
      position: new THREE.Vector3(8.5, 1.0, -2.2),
      radius: 2.8,
      label: { bn: 'নিখোঁজ গ্রামবাসীদের খাতা নাও', en: 'Take Missing Villagers Ledger' },
      isAvailable: (f) => !f.foundMissingRecords,
    },
    {
      id: 'ch4_kerosene',
      position: new THREE.Vector3(24.6, 0.5, -1.6),
      radius: 2.4,
      label: { bn: 'কেরোসিনের বোতল নাও', en: 'Pick up Kerosene Bottle' },
      isAvailable: () => !keroseneTaken,
    },
    {
      id: 'ch4_school_diary',
      position: new THREE.Vector3(44.8, 0.8, -1.8),
      radius: 2.6,
      label: { bn: 'মায়ার স্কুলের ডায়েরি পাতা নাও', en: "Take Maya's School Diary Page" },
      isAvailable: (f) => !f.foundSchoolDiary,
    },
    {
      id: 'ch4_school_key',
      position: new THREE.Vector3(53.5, 0.9, -1.8),
      radius: 2.6,
      label: { bn: 'বিদ্যালয়ের গুদামের চাবি নাও', en: 'Take School Storeroom Key' },
      isAvailable: (f) => !f.foundSchoolKey,
    },
    {
      id: 'ch4_photo_board',
      position: new THREE.Vector3(59.5, 1.3, -1.8),
      radius: 2.8,
      label: { bn: 'ছবির বোর্ড সাজাও (জমিদারবাড়ির নকশা)', en: 'Solve Photograph Timeline Board' },
      isAvailable: (f) => !f.solvedPhotoSequence,
    },
    {
      id: 'ch4_mansion_gate',
      position: new THREE.Vector3(86.3, 1.2, 0),
      radius: 2.8,
      label: { bn: 'জমিদারবাড়ির পথের ফটক খোলো', en: 'Unlock Road to Zamindar Mansion' },
      isAvailable: (f) => !f.foundMansionMap || !f.escapedVillage,
    },
    {
      id: 'ch4_exit_road',
      position: new THREE.Vector3(96, 1.2, -0.5),
      radius: 3.4,
      label: { bn: 'জমিদারবাড়ির দিকে এগিয়ে যাও', en: 'Head to the Zamindar Mansion' },
      isAvailable: (f) => f.foundMansionMap && f.solvedPhotoSequence && !f.escapedVillage,
    },
  ];

  // Additional visible, reachable shelters fill the gaps along the exploration route.
  for(const [i,x] of (GUIDE_SHELTERS.chapter4??[]).entries())addGuideShelter(group,collision,textures,'guide_Chapter4Village_'+i,x);

  group.userData.rigidBatchesRemoved = batchesRemoved;

  return {
    group,
    spawnPos: new THREE.Vector3(-33, 0, 0.2),
    cameraBounds: {
      minX: -30,
      maxX: 96,
      offsetY: 3.15,
      offsetZ: 10.0,
      lookOffsetY: 1.5,
    },
    weather: {
      rainIntensity: 1.0,
      windStrength: 1.35,
      fogColor: 0x07121e,
      fogDensity: 0.036,
      lightningEnabled: true,
      skyColor: 0x050b13,
    },
    ambienceMode: 'village',
    interactables,
    safeZones: [
      { minX: -38, maxX: -24 },
      { minX: 90, maxX: 104 },
    ],
    woodZones: [],
    waterZones: [
      { minX: -27, maxX: -21 },
      { minX: -9, maxX: -3 },
      { minX: 13, maxX: 20 },
      { minX: 33, maxX: 39 },
      { minX: 62, maxX: 70 },
    ],
    indoorZones: [{ minX: 43, maxX: 61 }],
    rainExclusionZones: [
      { minX: 42.4, maxX: 61.6, minZ: -9.5, maxZ: -2.2, roofY: 4.6 },
    ],
    foliage,
    dynamicObjects: {
      recordsMesh,
      schoolDiaryMesh,
      schoolKeyMesh,
      kerosenePickup,
      gateDoorPivot: gate.doorPivot,
      gateLockMesh: gate.lockMesh,
    },
    update(dt, time, _playerPos, flags) {
      recordsMesh.visible = !flags.foundMissingRecords;
      schoolDiaryMesh.visible = !flags.foundSchoolDiary;
      schoolKeyMesh.visible = !flags.foundSchoolKey;
      schoolKeyMesh.rotation.y = time * 1.8;
      if (!kerosenePickup.visible) keroseneTaken = true;

      const gateOpen = flags.solvedPhotoSequence && flags.foundMansionMap;
      gate.lockMesh.visible = !gateOpen;
      const targetAngle = gateOpen ? 1.55 : 0;
      gate.doorPivot.rotation.y = THREE.MathUtils.damp(gate.doorPivot.rotation.y, targetAngle, 5, dt);

      schoolLantern.light.intensity = 3.2 + Math.sin(time * 11) * 0.55;
      exitLantern.light.intensity = 6.0 + Math.sin(time * 6) * 0.4;
      villageDitch.update(time, 1.35, 1.0, scene.background instanceof THREE.Color ? scene.background : undefined);
      puddleRipples.update(dt, time, 0, 0);
    },
  };
}
