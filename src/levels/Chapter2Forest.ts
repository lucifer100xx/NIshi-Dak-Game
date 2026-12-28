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
  createBananaTree,
  createBanyanTree,
  createForestGate,
  createHaystack,
  createHurricaneLantern,
  createKashfulClump,
  createTeaStall,
  createTinHouse,
  createVillageTree,
} from '../assets/ProceduralModels';
import { createWaterSurface } from '../assets/WaterSurface';
import { LevelBuildResult, LevelBuilderDeps, LevelInteractable } from './LevelTypes';

/**
 * CHAPTER 2 — বাঁশবনের ছায়া (Shadow of the Bamboo Forest)
 * Dense monsoon bamboo forest -> Three-Path Crossroads Puzzle (Wet Footprints vs Voice vs Broken Lantern) ->
 * Banyan Stealth Section with Hiding Alcoves & Rusted Gate Key -> Broken Forest Gate ->
 * Playable Cinematic Chase (jump over fallen bamboo logs!) -> Creaking Bamboo Bridge -> Safe Watch-Shed Sanctuary!
 */
export function buildChapter2Level(deps: LevelBuilderDeps): LevelBuildResult {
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
    { minX: -40, maxX: 110, minZ: -3.4, maxZ: 3.0 },
    (x) => {
      // Bamboo bridge over storm creek (x: 82 to 94)
      if (x >= 82 && x <= 94) {
        const t = (x - 82) / 12;
        return Math.sin(t * Math.PI) * 0.42 + 0.14;
      }
      return 0;
    },
  );

  // Sculpted organic muddy forest floor + storm creek embankments
  const mainGround = buildOrganicTerrain(textures, {
    width: 132,
    depth: 54,
    centerX: 16,
    centerZ: -4,
    pondSlopeLeftX: 82,
    wetness: 0.72,
    segmentsX: isLowGraphics ? 48 : 76,
    segmentsZ: isLowGraphics ? 18 : 28,
  });
  group.add(mainGround);

  const sanctuaryGround = buildOrganicTerrain(textures, {
    width: 40,
    depth: 54,
    centerX: 114,
    centerZ: -4,
    pondSlopeRightX: 94,
    wetness: 0.62,
    segmentsX: isLowGraphics ? 24 : 36,
    segmentsZ: isLowGraphics ? 16 : 24,
  });
  group.add(sanctuaryGround);

  // V5.3 Rushing dark storm creek under escape bridge (x = 88)
  const creek = createWaterSurface(textures, {
    width: 18,
    depth: 54,
    centerX: 88,
    centerZ: -4,
    waterY: -0.68,
    style: 'creek',
    quality: effQuality,
    waveAmplitude: 0.052,
    flowSpeed: 1.35,
  });
  group.add(creek.mesh);
  buildWaterHyacinths(scene, 88, -5, 10, 7, -0.67, isLowGraphics ? 10 : 20);
  for (const [kx, kz] of [
    [82.4, -3.6],
    [82.8, 3.2],
    [93.6, -3.8],
    [93.4, 3.1],
  ] as [number, number][]) {
    const clump = createKashfulClump(0.86);
    clump.position.set(kx, -0.18, kz);
    group.add(clump);
  }

  // Escape Bamboo Bridge (x = 88)
  const escapeBridge = createBambooBridge(textures, 13.0);
  escapeBridge.position.set(88, 0.18, 0);
  addRigid(escapeBridge);

  // Bridge side guardrails
  collision.addCollider({
    id: 'ch2_bridge_back',
    minX: 82,
    maxX: 94,
    minZ: -3.5,
    maxZ: -0.95,
    topY: 3,
    active: true,
  });
  collision.addCollider({
    id: 'ch2_bridge_front',
    minX: 82,
    maxX: 94,
    minZ: 0.95,
    maxZ: 3.5,
    topY: 3,
    active: true,
  });

  // ===== SECTION 1: FOOTPRINTS & CROSSROADS SIGNPOST (x = -36 to 4) =====
  const fpMat = new THREE.MeshBasicMaterial({
    map: textures.footprintsDecal,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  for (let fx = -34; fx <= 10; fx += 3.2) {
    const fp = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.8), fpMat);
    fp.rotation.x = -Math.PI / 2;
    fp.position.set(fx, 0.02, Math.sin(fx * 0.25) * 0.35);
    group.add(fp);
  }

  // Crossroads broken lantern clue at x = -1.5, z = 1.6
  const brokenLantern = createHurricaneLantern(true);
  brokenLantern.group.position.set(-1.5, 0.12, 1.5);
  brokenLantern.group.rotation.z = 1.25;
  brokenLantern.light.intensity = 1.8;
  brokenLantern.light.distance = 6;
  group.add(brokenLantern.group);

  // Crossroads wooden signpost & barrier until player chooses route at x = 2
  const signMat = new THREE.MeshStandardMaterial({ map: textures.woodPlank, roughness: 0.85 });
  const signPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.3, 7), signMat);
  signPost.position.set(0.5, 1.15, -2.5);
  group.add(signPost);
  for (const [ang, py] of [
    [0.2, 2.05],
    [-0.15, 1.75],
    [0.35, 1.45],
  ] as [number, number][]) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.2, 0.06), signMat);
    plank.position.set(0.5, py, -2.42);
    plank.rotation.z = ang;
    group.add(plank);
  }

  // Soft barrier at x = 3.5 until crossroads puzzle solved
  collision.addCollider({
    id: 'crossroads_fog_wall',
    minX: 3.4,
    maxX: 4.2,
    minZ: -4,
    maxZ: 4,
    topY: 4,
    active: true,
  });

  // ===== V5.2 INTERACTIVE HIDING SPOTS ACROSS ENTIRE BAMBOO FOREST (7 functional spots) =====
  // Hiding Spot 0 (Early Forest — before crossroads, so players have immediate cover!)
  const hayHideEarly = createHaystack(0.95);
  hayHideEarly.position.set(-14.5, 0, -2.65);
  group.add(hayHideEarly);
  collision.addHidingSpot({
    id: 'ch2_hide_early_hay',
    label: { bn: 'খড়ের গাদার আড়ালে লুকাও', en: 'Hide Inside Haystack' },
    type: 'enclosed',
    triggerX: -14.5,
    triggerZ: -1.7,
    triggerRadius: 2.2,
    hideX: -14.5,
    hideZ: -2.55,
    exitX: -14.5,
    exitZ: -0.95,
    peekDir: 1,
  });

  // Hiding Spot 1 (Post-Crossroads dense bamboo thicket cover at x = 8.5)
  const bushMat = new THREE.MeshStandardMaterial({ color: 0x16291c, roughness: 0.92 });
  const thicketPostCross = new THREE.Group();
  thicketPostCross.position.set(8.5, 0, -2.65);
  for (let i = 0; i < 6; i++) {
    const mound = new THREE.Mesh(new THREE.DodecahedronGeometry(0.62 + (i % 2) * 0.16, 1), bushMat);
    mound.scale.set(1.25, 0.95, 0.9);
    mound.position.set(-0.95 + i * 0.38, 0.52 + (i % 3) * 0.14, (i % 2 === 0 ? -0.18 : 0.18));
    mound.castShadow = true;
    thicketPostCross.add(mound);
  }
  group.add(thicketPostCross);
  collision.addHidingSpot({
    id: 'ch2_hide_cross_thicket',
    label: { bn: 'ঘন বাঁশঝোপে লুকাও', en: 'Hide in Dense Bamboo Thicket' },
    type: 'cover',
    triggerX: 8.5,
    triggerZ: -1.75,
    triggerRadius: 2.2,
    hideX: 8.5,
    hideZ: -2.55,
    exitX: 8.5,
    exitZ: -0.95,
    peekDir: 1,
  });

  // ===== SECTION 2: BANYAN STEALTH ZONE & HIDING ALCOVES (x = 12 to 54) =====
  // Hiding Spot 2: Dense haystack & bamboo alcove at x = 20, z = -2.4
  const hayHide1 = createHaystack(1.0);
  hayHide1.position.set(20, 0, -2.7);
  group.add(hayHide1);
  collision.addHidingSpot({
    id: 'ch2_hide_hay_1',
    label: { bn: 'খড়ের গাদায় লুকাও', en: 'Hide Inside Haystack' },
    type: 'enclosed',
    triggerX: 20.0,
    triggerZ: -1.75,
    triggerRadius: 2.3,
    hideX: 20.0,
    hideZ: -2.6,
    exitX: 20.0,
    exitZ: -0.9,
    peekDir: 1,
  });

  // Ancient Banyan Tree & Abandoned Forest Tea Stall (x = 34)
  const banyan = createBanyanTree(1.25);
  banyan.position.set(32, 0, -5.8);
  group.add(banyan);

  // Hiding Spot 3: Ancient Banyan Root Hollow (x = 31.8)
  collision.addHidingSpot({
    id: 'ch2_hide_banyan_roots',
    label: { bn: 'বটগাছের শিকড়ের কোটরে লুকাও', en: 'Hide in Banyan Root Hollow' },
    type: 'enclosed',
    triggerX: 31.8,
    triggerZ: -1.9,
    triggerRadius: 2.3,
    hideX: 31.8,
    hideZ: -2.75,
    exitX: 31.8,
    exitZ: -1.0,
    peekDir: 1,
  });

  const oldStall = createTeaStall(textures);
  oldStall.position.set(39.5, 0, -4.4);
  group.add(oldStall);

  // Hiding Spot 4: Behind abandoned tea stall / bamboo nook at x = 39.5, z = -2.3
  collision.addHidingSpot({
    id: 'ch2_hide_tea_stall',
    label: { bn: 'পরিত্যক্ত চায়ের দোকানের আড়ালে লুকাও', en: 'Hide Behind Abandoned Tea Stall' },
    type: 'enclosed',
    triggerX: 39.5,
    triggerZ: -1.8,
    triggerRadius: 2.4,
    hideX: 39.5,
    hideZ: -2.65,
    exitX: 39.5,
    exitZ: -0.9,
    peekDir: -1,
  });

  // Kerosene pickup near banyan roots (x = 26)
  const kerosenePickup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.12, 0.4, 10),
    new THREE.MeshStandardMaterial({
      color: 0x7cb3cf,
      emissive: 0x1b3c4f,
      roughness: 0.25,
    }),
  );
  kerosenePickup.position.set(26, 0.2, -1.7);
  group.add(kerosenePickup);

  // Rusted Forest Gate Key gleaming near the abandoned tea stall bench (x = 42.5)
  const gateKeyMesh = new THREE.Mesh(
    new THREE.TorusGeometry(0.11, 0.032, 6, 12),
    new THREE.MeshStandardMaterial({
      color: 0xd4a450,
      emissive: 0x5c3c10,
      metalness: 0.85,
      roughness: 0.25,
    }),
  );
  gateKeyMesh.position.set(42.5, 0.62, -2.2);
  group.add(gateKeyMesh);

  // Hiding Spot 5: Haystack right before the forest gate (x = 49.5)
  const hayHide3 = createHaystack(0.95);
  hayHide3.position.set(49.5, 0, -2.7);
  group.add(hayHide3);
  collision.addHidingSpot({
    id: 'ch2_hide_gate_hay',
    label: { bn: 'ফটকের পাশের খড়ের গাদায় লুকাও', en: 'Hide Inside Gate Haystack' },
    type: 'enclosed',
    triggerX: 49.5,
    triggerZ: -1.75,
    triggerRadius: 2.3,
    hideX: 49.5,
    hideZ: -2.6,
    exitX: 49.5,
    exitZ: -0.9,
    peekDir: 1,
  });

  // Hiding Spot 6: Storm-creek bamboo thicket cover along the upper trail (x = 67.5)
  const creekThicket = new THREE.Group();
  creekThicket.position.set(67.5, 0, -2.75);
  for (let i = 0; i < 5; i++) {
    const mound = new THREE.Mesh(new THREE.DodecahedronGeometry(0.58 + (i % 2) * 0.16, 1), bushMat);
    mound.scale.set(1.2, 0.9, 0.9);
    mound.position.set(-0.8 + i * 0.4, 0.48 + (i % 2) * 0.12, 0);
    creekThicket.add(mound);
  }
  group.add(creekThicket);
  collision.addHidingSpot({
    id: 'ch2_hide_creek_bush',
    label: { bn: 'খালের পাশের ঝোপে লুকাও', en: 'Hide in Creekside Thicket' },
    type: 'cover',
    triggerX: 67.5,
    triggerZ: -1.8,
    triggerRadius: 2.2,
    hideX: 67.5,
    hideZ: -2.65,
    exitX: 67.5,
    exitZ: -0.95,
    peekDir: 1,
  });

  // ===== SECTION 3: BROKEN FOREST GATE (x = 55) =====
  const gate = createForestGate(textures);
  gate.group.position.set(55, 0, 0);
  group.add(gate.group);

  collision.addCollider({
    id: 'forest_gate_collider',
    minX: 54.6,
    maxX: 55.4,
    minZ: -4,
    maxZ: 4,
    topY: 4,
    active: true,
  });

  // ===== SECTION 4: CINEMATIC CHASE OBSTACLES (x = 60 to 80) =====
  // Three fallen bamboo logs that Arif must JUMP over during the Nishi chase!
  const logMat = new THREE.MeshStandardMaterial({
    map: textures.bambooCulm,
    color: 0x5d6847,
    roughness: 0.72,
  });
  for (const [idx, lx] of [63.5, 71.0, 77.5].entries()) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 5.2, 8), logMat);
    log.rotation.x = Math.PI / 2;
    log.position.set(lx, 0.26, 0);
    log.castShadow = true;
    group.add(log);

    collision.addCollider({
      id: `chase_log_${idx}`,
      minX: lx - 0.3,
      maxX: lx + 0.3,
      minZ: -2.8,
      maxZ: 2.8,
      topY: 0.56,
      jumpable: true,
      active: true,
    });
  }

  // ===== SECTION 5: SAFE SANCTUARY WATCH-SHED (x = 102) =====
  const sanctuaryHouse = createTinHouse(textures, {
    width: 7.4,
    depth: 5.0,
    height: 3.1,
    hasVeranda: true,
    warmWindow: true,
    abandoned: false,
  });
  sanctuaryHouse.position.set(103.5, 0, -4.2);
  group.add(sanctuaryHouse);

  // Two bright warm sanctuary lanterns welcoming the player after the chase
  const sancLantern1 = createHurricaneLantern(true);
  sancLantern1.group.position.set(99.8, 2.25, -0.9);
  sancLantern1.light.intensity = 7.5;
  sancLantern1.light.distance = 22;
  group.add(sancLantern1.group);

  const sancLantern2 = createHurricaneLantern(true);
  sancLantern2.group.position.set(105.5, 2.25, -0.9);
  sancLantern2.light.intensity = 6.2;
  sancLantern2.light.distance = 18;
  group.add(sancLantern2.group);

  const sancTree = createVillageTree(1.1, textures);
  sancTree.position.set(108.5, 0, -7.2);
  group.add(sancTree);

  // Banana trees along forest edges
  for (const [bx, bz] of [
    [-26, -4.6],
    [-8, -5.0],
    [15, -4.8],
    [60, -4.6],
    [97, -4.5],
  ] as [number, number][]) {
    const b = createBananaTree(1.05, textures);
    b.position.set(bx, 0, bz);
    group.add(b);
  }

  // Massive dense instanced bamboo forest (background + parallax foreground silhouettes!)
  const bamSpots: Array<{ x: number; z: number; height?: number; lean?: number }> = [];
  const bgStep = isLowGraphics ? 2.4 : 1.35;
  for (let x = -42; x <= 112; x += bgStep) {
    if (x > 81 && x < 95) continue; // creek opening
    // Background wall of bamboo
    bamSpots.push({
      x: x + Math.sin(x * 1.3) * 0.4,
      z: -4.2 - (Math.abs(Math.sin(x * 0.7)) * 7.5),
      height: 8.5 + (Math.abs(x * 1.7) % 5),
      lean: Math.sin(x) * 0.14,
    });
    if (!isLowGraphics && Math.floor(x) % 2 === 0) {
      bamSpots.push({
        x: x + 0.5,
        z: -8.5 - (Math.abs(Math.cos(x)) * 6),
        height: 11 + (Math.abs(x) % 4),
      });
    }
    // Sparse foreground silhouette stalks (at z = +4.2 to +5.2) for cinematic INSIDE-style depth
    if (Math.abs(Math.sin(x * 0.43)) > 0.78 && x < 96) {
      bamSpots.push({
        x,
        z: 4.4 + (Math.abs(x) % 1.4),
        height: 8.2,
        lean: -0.09,
      });
    }
  }
  buildGroundDetails(scene, textures, -38, 106, isLowGraphics ? 36 : 80, isLowGraphics ? 60 : 140);
  buildDistantHorizon(scene, -48, 120, -25);
  const mistPlanes = buildLocalizedMist(scene, textures, [
    { x: -18, y: 1.25, z: -5.8, width: 18, height: 3.6, opacity: 0.34 },
    { x: 16, y: 1.3, z: -6.2, width: 18, height: 3.8, opacity: 0.36 },
    { x: 48, y: 1.25, z: -5.5, width: 18, height: 3.6, opacity: 0.34 },
    { x: 88, y: 1.0, z: -4.2, width: 16, height: 3.5, opacity: 0.4 },
  ]);
  const foregroundMeshes = buildForegroundParallax(scene, textures, -34, 96, isLowGraphics ? 7 : 15);

  const bamboo = buildInstancedBambooGrove(scene, textures, bamSpots);
  const grass = buildInstancedGrass(scene, -40, 108, isLowGraphics ? 160 : 380, [
    [-6.0, -2.5],
    [2.3, 4.4],
  ]);
  const fireflies = buildFireflies(scene, -38, 106, isLowGraphics ? 26 : 64);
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
      id: 'ch2_crossroads',
      position: new THREE.Vector3(0.8, 1.0, -0.4),
      radius: 3.1,
      label: { bn: 'তিন রাস্তার মোড় পরীক্ষা করো', en: 'Examine the Three-Path Crossroads' },
      isAvailable: (f) => f.forestPathChosen === 'none',
    },
    {
      id: 'ch2_broken_lantern',
      position: new THREE.Vector3(-1.5, 0.5, 1.3),
      radius: 2.4,
      label: { bn: 'ভাঙা লণ্ঠন ও ছবি পরীক্ষা করো', en: 'Inspect Broken Lantern & Photo' },
      isAvailable: (f) => !f.foundMayaPhoto,
    },
    {
      id: 'ch2_kerosene',
      position: new THREE.Vector3(26, 0.5, -1.2),
      radius: 2.3,
      label: { bn: 'কেরোসিনের বোতল নাও', en: 'Pick up Kerosene Bottle' },
      isAvailable: () => !keroseneTaken,
    },
    {
      id: 'ch2_gate_key',
      position: new THREE.Vector3(42.5, 0.7, -1.6),
      radius: 2.6,
      label: { bn: 'জংধরা ফটকের চাবি নাও', en: 'Take Rusted Gate Key' },
      isAvailable: (f) => !f.foundGateKey,
    },
    {
      id: 'ch2_forest_gate',
      position: new THREE.Vector3(53.8, 1.1, 0),
      radius: 2.7,
      label: { bn: 'বাঁশবনের ফটক খোলো', en: 'Unlock Bamboo Forest Gate' },
      isAvailable: (f) => !f.unlockedForestGate,
    },
    {
      id: 'ch2_sanctuary_door',
      position: new THREE.Vector3(102.5, 1.0, -0.6),
      radius: 3.4,
      label: { bn: 'নিরাপদ আশ্রয়ে প্রবেশ করো', en: 'Enter Safe Sanctuary Shed' },
      isAvailable: (f) => f.unlockedForestGate && !f.escapedForest,
    },
  ];

  // Additional visible, reachable shelters fill the gaps along the exploration route.
  for(const [i,x] of (GUIDE_SHELTERS.chapter2??[]).entries())addGuideShelter(group,collision,textures,'guide_Chapter2Forest_'+i,x);

  group.userData.rigidBatchesRemoved = batchesRemoved;

  return {
    group,
    spawnPos: new THREE.Vector3(-37.5, 0, 0),
    cameraBounds: {
      minX: -33,
      maxX: 102,
      offsetY: 3.1,
      offsetZ: 9.8,
      lookOffsetY: 1.5,
    },
    weather: {
      rainIntensity: 0.85,
      windStrength: 1.45,
      fogColor: 0x07131e,
      fogDensity: 0.038,
      lightningEnabled: true,
      skyColor: 0x050c14,
    },
    ambienceMode: 'forest',
    interactables,
    safeZones: [
      { minX: -42, maxX: -28 },
      { minX: 96, maxX: 112 },
    ],
    woodZones: [{ minX: 82, maxX: 94 }],
    foliage,
    dynamicObjects: {
      gateDoorPivot: gate.doorPivot,
      gateLockMesh: gate.lockMesh,
      gateKeyMesh,
      kerosenePickup,
    },
    update(dt, time, _playerPos, flags) {
      gateKeyMesh.visible = !flags.foundGateKey;
      gateKeyMesh.rotation.y = time * 1.8;

      if (!kerosenePickup.visible) keroseneTaken = true;

      gate.lockMesh.visible = !flags.unlockedForestGate;
      const targetGateAngle = flags.unlockedForestGate ? 1.55 : 0;
      gate.doorPivot.rotation.y = THREE.MathUtils.damp(gate.doorPivot.rotation.y, targetGateAngle, 5.0, dt);

      brokenLantern.light.intensity = 1.5 + Math.sin(time * 13) * 0.4;
      sancLantern1.light.intensity = 7.2 + Math.sin(time * 6.5) * 0.4;
      creek.update(time, 1.45, 0.85, scene.background instanceof THREE.Color ? scene.background : undefined);
    },
  };
}
