import * as THREE from 'three';
import {addGuideShelter} from '../assets/GuideShelters';
import {GUIDE_SHELTERS} from '../game/ShelterLayout';
import { batchStaticProp } from '../assets/StaticPropBatch';
import { buildLocalizedMist, createFoliageAnimator } from '../assets/EnvironmentBuilder';
import {
  createHurricaneLantern,
  createPortraitFrame,
  createPuddle,
  createZamindarPillar,
} from '../assets/ProceduralModels';
import { createWaterSurface } from '../assets/WaterSurface';
import { LevelBuildResult, LevelBuilderDeps, LevelInteractable } from './LevelTypes';

/**
 * CHAPTER 5 — জমিদারবাড়ির অভিশাপ (The Cursed Zamindar Mansion)
 * Ruined colonial Bengali Zamindar mansion with cracked fluted pillars, leaking roof puddles,
 * damaged family portraits puzzle, psychological Looping Corridor anomaly, and the flooded
 * underground cellar holding Maya's Final Diary and the 1911 Zamindar Chronicle.
 */
export function buildChapter5Level(deps: LevelBuilderDeps): LevelBuildResult {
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
    { minX: -32, maxX: 102, minZ: -2.8, maxZ: 2.5 },
    (x) => {
      // Wooden stair descent into flooded underground chamber (x: 56 to 66)
      if (x >= 56 && x <= 66) {
        const t = (x - 56) / 10;
        return -t * 0.45;
      }
      if (x > 66 && x <= 93) return -0.45;
      if (x > 93) {
        const t = Math.min(1, (x - 93) / 4);
        return -0.45 + t * 0.45;
      }
      return 0;
    },
  );

  // Materials with PBR normal maps
  const stoneFloorMat = new THREE.MeshStandardMaterial({
    map: textures.stoneFloor,
    normalMap: textures.mudNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.62,
    metalness: 0.14,
  });
  const plasterMat = new THREE.MeshStandardMaterial({
    map: textures.mansionPlaster,
    bumpMap: textures.mansionPlasterBump,
    bumpScale: 0.1,
    roughness: 0.9,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    normalMap: textures.woodNormal,
    color: 0x3f2b1c,
    roughness: 0.82,
  });

  // Main upper hall stone floor (x = -36 to 58)
  const upperFloor = new THREE.Mesh(new THREE.PlaneGeometry(96, 12), stoneFloorMat);
  upperFloor.rotation.x = -Math.PI / 2;
  upperFloor.position.set(10, 0, -0.5);
  upperFloor.receiveShadow = true;
  group.add(upperFloor);

  // Flooded underground cellar floor (x = 64 to 98)
  const cellarFloor = new THREE.Mesh(new THREE.PlaneGeometry(38, 12), stoneFloorMat);
  cellarFloor.rotation.x = -Math.PI / 2;
  cellarFloor.position.set(81, -0.45, -0.5);
  cellarFloor.receiveShadow = true;
  group.add(cellarFloor);

  // V5.3 Shallow dark standing water in the flooded underground cellar
  const cellarWater = createWaterSurface(textures, {
    width: 31,
    depth: 10,
    centerX: 80,
    centerZ: -0.5,
    waterY: -0.4,
    style: 'cellar',
    quality: effQuality,
    waveAmplitude: 0.012,
    flowSpeed: 0.16,
    opacity: 0.88,
  });
  group.add(cellarWater.mesh);

  // Wooden stair steps descending from x = 56 to x = 66
  for (let s = 0; s < 10; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 5.4), woodMat);
    step.position.set(56.5 + s, -s * 0.045 - 0.04, 0);
    step.receiveShadow = true;
    group.add(step);
  }

  // Grand cracked back wall with tall arches & ruined ceiling beams
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(144, 6.2, 0.55), plasterMat);
  backWall.position.set(34, 3.0, -3.8);
  backWall.receiveShadow = true;
  group.add(backWall);

  // Broken ceiling slabs (leaving gaps where rain pours down onto puddles!)
  for (const [cx, cw] of [
    [-22, 20],
    [4, 18],
    [28, 22],
    [52, 16],
    [78, 28],
  ] as [number, number][]) {
    const ceiling = new THREE.Mesh(new THREE.BoxGeometry(cw, 0.35, 9.5), plasterMat);
    ceiling.position.set(cx, 5.9, -0.5);
    group.add(ceiling);
  }

  // Classical Zamindar pillars along corridor + foreground depth silhouettes
  for (let px = -30; px <= 96; px += 8) {
    const p = createZamindarPillar(textures, 5.5, px === 10 || px === 42 || px === 74);
    p.position.set(px, px > 64 && px < 94 ? -0.45 : 0, -3.15);
    addRigid(p);

    if (px % 16 === 0 && px < 92) {
      const fgPillar = createZamindarPillar(textures, 5.6, false);
      fgPillar.position.set(px + 2, 0, 4.3);
      addRigid(fgPillar);
    }
  }

  // Rain puddles beneath broken roof sections
  for (const [px, pz, rx, rz] of [
    [-11, 0.4, 2.0, 1.0],
    [15, -0.2, 2.2, 1.1],
    [41, 0.5, 1.9, 0.95],
  ] as [number, number, number, number][]) {
    const puddle = createPuddle(rx, rz);
    puddle.position.set(px, 0.018, pz);
    group.add(puddle);
  }

  // ===== SECTION 1: PORTRAIT GALLERY (x = -24 to 12) =====
  const kerosenePickup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.12, 0.4, 10),
    new THREE.MeshStandardMaterial({
      color: 0x7cb3cf,
      emissive: 0x1b3c4f,
      roughness: 0.25,
    }),
  );
  kerosenePickup.position.set(-20, 0.2, -1.8);
  group.add(kerosenePickup);

  const portraitFrames: THREE.Group[] = [];
  const portraitXs = [-11, -4, 3];
  portraitXs.forEach((px, idx) => {
    const frame = createPortraitFrame(textures.zamindarPortraits[idx % textures.zamindarPortraits.length]);
    frame.position.set(px, 2.55, -3.45);
    group.add(frame);
    portraitFrames.push(frame);
  });

  // Warm sconce lantern near portrait gallery
  const hallLantern = createHurricaneLantern(true);
  hallLantern.group.position.set(-4, 3.6, -2.9);
  hallLantern.light.intensity = 4.6;
  hallLantern.light.distance = 16;
  group.add(hallLantern.group);

  // V5.2 Colonial Mansion Wardrobe in Portrait Hall (x = 7.2)
  const mansionWardrobe = new THREE.Group();
  mansionWardrobe.position.set(7.2, 0, -2.85);
  const mwBody = new THREE.Mesh(new THREE.BoxGeometry(1.55, 2.55, 0.8), woodMat);
  mwBody.position.y = 1.275;
  mwBody.castShadow = true;
  mansionWardrobe.add(mwBody);
  const mwCrown = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.16, 0.88), woodMat);
  mwCrown.position.y = 2.6;
  mansionWardrobe.add(mwCrown);
  const mwGap = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 2.2, 0.04),
    new THREE.MeshStandardMaterial({ color: 0x0e0a08, roughness: 0.95 }),
  );
  mwGap.position.set(0, 1.25, 0.41);
  mansionWardrobe.add(mwGap);
  group.add(mansionWardrobe);
  collision.addHidingSpot({
    id: 'ch5_hide_wardrobe',
    label: { bn: 'পুরোনো কাঠের আলমারির ভেতর লুকাও', en: 'Hide Inside Colonial Wardrobe' },
    type: 'enclosed',
    triggerX: 7.2,
    triggerZ: -1.65,
    triggerRadius: 2.1,
    hideX: 7.2,
    hideZ: -2.35,
    exitX: 7.2,
    exitZ: -0.95,
    peekDir: -1,
  });

  // Heavy wooden inner corridor door at x = 12 (opens after mansion_portraits solved)
  const innerDoorPivot = new THREE.Group();
  innerDoorPivot.position.set(12, 0, -2.5);
  group.add(innerDoorPivot);
  const innerDoor = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.8, 5.0), woodMat);
  innerDoor.position.set(0, 1.9, 2.5);
  innerDoorPivot.add(innerDoor);

  collision.addCollider({
    id: 'mansion_portrait_door',
    minX: 11.6,
    maxX: 12.4,
    minZ: -3.2,
    maxZ: 3.2,
    topY: 4.5,
    active: true,
  });

  // ===== SECTION 2: THE LOOPING CORRIDOR (x = 14 to 54) =====
  // Hanging corridor lantern that turns eerie crimson during loop anomalies!
  const loopLantern = createHurricaneLantern(true);
  loopLantern.group.position.set(34, 3.8, -1.8);
  loopLantern.light.intensity = 4.2;
  loopLantern.light.distance = 16;
  group.add(loopLantern.group);

  // Anomaly Portrait / Cracked Mirror at x = 34 (flips upside down on loop >= 1!)
  const anomalyPortrait = createPortraitFrame(textures.zamindarPortraits[2]);
  anomalyPortrait.position.set(34, 2.45, -3.45);
  group.add(anomalyPortrait);

  const anomalyAura = new THREE.PointLight(0xb83030, 0, 9, 1.6);
  anomalyAura.position.set(34, 2.4, -2.4);
  group.add(anomalyAura);

  // Backward wet footprints that appear ONLY on loop >= 2!
  const backFpGroup = new THREE.Group();
  const fpMat = new THREE.MeshBasicMaterial({
    map: textures.footprintsDecal,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  for (let fx = 22; fx <= 44; fx += 3.2) {
    const fp = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.75), fpMat);
    fp.rotation.x = -Math.PI / 2;
    fp.rotation.z = Math.PI; // pointing backward!
    fp.position.set(fx, 0.025, 0.15);
    backFpGroup.add(fp);
  }
  backFpGroup.visible = false;
  group.add(backFpGroup);

  // V5.2 Interactive Hiding Alcoves behind heavy marble pillars/curtains inside the looping hall & cellar
  collision.addHidingSpot({
    id: 'ch5_hide_pillar_1',
    label: { bn: 'স্তম্ভের অন্ধকার আড়ালে লুকাও', en: 'Hide Behind Marble Pillar Alcove' },
    type: 'enclosed',
    triggerX: 25.5,
    triggerZ: -1.65,
    triggerRadius: 2.2,
    hideX: 25.5,
    hideZ: -2.42,
    exitX: 25.5,
    exitZ: -0.95,
    peekDir: 1,
  });
  collision.addHidingSpot({
    id: 'ch5_hide_pillar_2',
    label: { bn: 'বারান্দার স্তম্ভের আড়ালে লুকাও', en: 'Hide Behind Corridor Pillar' },
    type: 'enclosed',
    triggerX: 43.0,
    triggerZ: -1.65,
    triggerRadius: 2.2,
    hideX: 43.0,
    hideZ: -2.42,
    exitX: 43.0,
    exitZ: -0.95,
    peekDir: -1,
  });
  collision.addHidingSpot({
    id: 'ch5_hide_cellar_arch',
    label: { bn: 'পাতাল কক্ষের খিলানের আড়ালে লুকাও', en: 'Hide in Cellar Archway Shadow' },
    type: 'cover',
    triggerX: 71.5,
    triggerZ: -1.65,
    triggerRadius: 2.1,
    hideX: 71.5,
    hideZ: -2.35,
    exitX: 71.5,
    exitZ: -0.95,
    peekDir: 1,
  });

  // ===== SECTION 3: FLOODED UNDERGROUND CHAMBER (x = 66 to 98) =====
  // Stone Ritual Seal Altar (x = 76)
  const altar = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.15, 1.1), plasterMat);
  altar.position.set(76, 0.12, -2.0);
  group.add(altar);

  const cellarLantern = createHurricaneLantern(true);
  cellarLantern.group.position.set(76, 0.88, -1.9);
  cellarLantern.light.intensity = 4.4;
  cellarLantern.light.distance = 16;
  group.add(cellarLantern.group);

  // Sealed iron vault gate at x = 81 (opens once mansion_seal is solved)
  const vaultDoorPivot = new THREE.Group();
  vaultDoorPivot.position.set(81, -0.45, -2.4);
  group.add(vaultDoorPivot);
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x262d32, metalness: 0.78, roughness: 0.45 });
  for (let b = 0; b < 8; b++) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 3.6, 6), ironMat);
    bar.position.set(0, 1.8, 0.3 + b * 0.6);
    vaultDoorPivot.add(bar);
  }
  collision.addCollider({
    id: 'mansion_vault_gate',
    minX: 80.6,
    maxX: 81.4,
    minZ: -3.2,
    maxZ: 3.2,
    topY: 4,
    active: true,
  });

  // Maya's Final Diary (x = 85.5) & Secret Zamindar Chronicle (x = 90)
  const finalDiaryMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.07, 0.28),
    new THREE.MeshStandardMaterial({
      color: 0xd9c29c,
      emissive: 0x6b4b22,
      emissiveIntensity: 0.9,
      roughness: 0.7,
    }),
  );
  finalDiaryMesh.position.set(85.5, 0.35, -1.8);
  group.add(finalDiaryMesh);

  const diaryTable = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.75, 0.8), woodMat);
  diaryTable.position.set(85.5, -0.05, -1.8);
  group.add(diaryTable);

  const chronicleMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.09, 0.32),
    new THREE.MeshStandardMaterial({
      color: 0xa63a2a,
      emissive: 0x4d1810,
      emissiveIntensity: 0.85,
      roughness: 0.65,
    }),
  );
  chronicleMesh.position.set(90.0, 0.22, -1.75);
  group.add(chronicleMesh);

  const chestBox = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.65, 0.7), woodMat);
  chestBox.position.set(90.0, -0.14, -1.75);
  group.add(chestBox);

  // Storm exit archway lantern at x = 97.5
  const exitLantern = createHurricaneLantern(true);
  exitLantern.group.position.set(97.5, 2.3, -1.7);
  exitLantern.light.intensity = 6.2;
  exitLantern.light.distance = 18;
  group.add(exitLantern.group);

  // Low-lying eerie damp mist inside the looping corridor and flooded cellar
  const mistPlanes = buildLocalizedMist(scene, textures, [
    { x: 32, y: 1.0, z: -2.2, width: 18, height: 3.0, opacity: 0.28 },
    { x: 76, y: 0.65, z: -1.8, width: 16, height: 2.8, opacity: 0.36 },
    { x: 90, y: 0.65, z: -1.8, width: 14, height: 2.8, opacity: 0.32 },
  ]);
  const foliage = createFoliageAnimator(null, [], null, null, null, { mistPlanes });

  let keroseneTaken = false;

  const interactables: LevelInteractable[] = [
    {
      id: 'ch5_kerosene',
      position: new THREE.Vector3(-20, 0.5, -1.5),
      radius: 2.4,
      label: { bn: 'কেরোসিনের বোতল নাও', en: 'Pick up Kerosene Bottle' },
      isAvailable: () => !keroseneTaken,
    },
    {
      id: 'ch5_portraits',
      position: new THREE.Vector3(-4, 1.5, -2.0),
      radius: 3.1,
      label: { bn: 'জমিদারবাড়ির তৈলচিত্রগুলো পরীক্ষা করো', en: 'Examine Zamindar Portraits' },
      isAvailable: (f) => !f.solvedPortraitPuzzle,
    },
    {
      id: 'ch5_corridor_mirror',
      position: new THREE.Vector3(34, 1.6, -2.0),
      radius: 3.0,
      label: { bn: 'উল্টানো তৈলচিত্র ও বারান্দার বিভ্রম ভাঙো', en: 'Break the Looping Corridor Illusion' },
      isAvailable: (f) => f.solvedPortraitPuzzle && !f.brokeCorridorLoop && f.corridorLoopsCount >= 1,
    },
    {
      id: 'ch5_mansion_seal',
      position: new THREE.Vector3(76, 0.8, -1.5),
      radius: 2.8,
      label: { bn: 'শতবর্ষী শপথের তালা খোলো', en: 'Unlock the Century Oath Seal' },
      isAvailable: (f) => !f.solvedMansionSeal,
    },
    {
      id: 'ch5_maya_final_diary',
      position: new THREE.Vector3(85.5, 0.5, -1.3),
      radius: 2.6,
      label: { bn: 'মায়ার শেষ ডায়েরি পড়ো', en: "Take & Read Maya's Final Diary" },
      isAvailable: (f) => f.solvedMansionSeal && !f.foundMayaFinalDiary,
    },
    {
      id: 'ch5_zamindar_chronicle',
      position: new THREE.Vector3(90.0, 0.4, -1.3),
      radius: 2.6,
      label: { bn: 'জমিদারবাড়ির গোপন দলিল (১৩১৮) নাও', en: 'Take Secret Zamindar Chronicle (1911)' },
      isAvailable: (f) => f.solvedMansionSeal && !f.foundZamindarChronicle,
    },
    {
      id: 'ch5_storm_exit',
      position: new THREE.Vector3(97.5, 1.1, -0.5),
      radius: 3.3,
      label: { bn: 'ঝড়ের রাতে বটতলার দিকে বের হও', en: 'Step Into the Pre-Dawn Storm' },
      isAvailable: (f) => f.foundMayaFinalDiary && !f.escapedMansion,
    },
  ];

  // Additional visible, reachable shelters fill the gaps along the exploration route.
  for(const [i,x] of (GUIDE_SHELTERS.chapter5??[]).entries())addGuideShelter(group,collision,textures,'guide_Chapter5Mansion_'+i,x,'crate');

  group.userData.rigidBatchesRemoved = batchesRemoved;

  return {
    group,
    spawnPos: new THREE.Vector3(-29, 0, 0.2),
    cameraBounds: {
      minX: -26,
      maxX: 96,
      offsetY: 2.9,
      offsetZ: 9.2,
      lookOffsetY: 1.5,
    },
    weather: {
      rainIntensity: 0.42,
      windStrength: 0.75,
      fogColor: 0x08101a,
      fogDensity: 0.038,
      lightningEnabled: true,
      skyColor: 0x050910,
    },
    ambienceMode: 'mansion',
    interactables,
    safeZones: [
      { minX: -34, maxX: -22 },
      { minX: 93, maxX: 104 },
    ],
    woodZones: [{ minX: 56, maxX: 66 }],
    waterZones: [{ minX: 66, maxX: 93 }],
    indoorZones: [{ minX: -34, maxX: 96 }],
    rainExclusionZones: [
      { minX: -33, maxX: -12.4, minZ: -5.5, maxZ: 4.5, roofY: 6.1 },
      { minX: -5.5, maxX: 13.2, minZ: -5.5, maxZ: 4.5, roofY: 6.1 },
      { minX: 17.0, maxX: 39.2, minZ: -5.5, maxZ: 4.5, roofY: 6.1 },
      { minX: 44.0, maxX: 60.2, minZ: -5.5, maxZ: 4.5, roofY: 6.1 },
      { minX: 64.0, maxX: 93.0, minZ: -5.5, maxZ: 4.5, roofY: 6.1 },
    ],
    foliage,
    dynamicObjects: {
      kerosenePickup,
      finalDiaryMesh,
      chronicleMesh,
    },
    update(dt, time, _playerPos, flags) {
      if (!kerosenePickup.visible) keroseneTaken = true;
      finalDiaryMesh.visible = !flags.foundMayaFinalDiary;
      chronicleMesh.visible = !flags.foundZamindarChronicle;

      // Inner doors swing open once puzzles solved
      const portraitDoorTarget = flags.solvedPortraitPuzzle ? 1.55 : 0;
      innerDoorPivot.rotation.y = THREE.MathUtils.damp(innerDoorPivot.rotation.y, portraitDoorTarget, 5, dt);

      const vaultDoorTarget = flags.solvedMansionSeal ? 1.55 : 0;
      vaultDoorPivot.rotation.y = THREE.MathUtils.damp(vaultDoorPivot.rotation.y, vaultDoorTarget, 5, dt);

      // Dynamic Looping Corridor Visual Anomalies
      if (!flags.brokeCorridorLoop && flags.corridorLoopsCount >= 1) {
        anomalyPortrait.rotation.z = THREE.MathUtils.damp(anomalyPortrait.rotation.z, Math.PI, 4, dt);
        loopLantern.light.color.setHex(0xd44038);
        anomalyAura.intensity = 2.4 + Math.sin(time * 5.2) * 0.8;
      } else {
        anomalyPortrait.rotation.z = THREE.MathUtils.damp(anomalyPortrait.rotation.z, 0, 6, dt);
        loopLantern.light.color.setHex(0xffb65c);
        anomalyAura.intensity = 0;
      }
      backFpGroup.visible = !flags.brokeCorridorLoop && flags.corridorLoopsCount >= 2;

      hallLantern.light.intensity = 4.4 + Math.sin(time * 7) * 0.35;
      cellarLantern.light.intensity = 4.2 + Math.sin(time * 6.2) * 0.35;
      exitLantern.light.intensity = 6.0 + Math.sin(time * 5.5) * 0.4;
      cellarWater.update(time, 0.35, 0.25, scene.background instanceof THREE.Color ? scene.background : undefined);
    },
  };
}
