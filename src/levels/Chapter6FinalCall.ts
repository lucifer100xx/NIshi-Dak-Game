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
  buildWaterHyacinths,
  createFoliageAnimator,
} from '../assets/EnvironmentBuilder';
import {
  createBambooBridge,
  createBananaTree,
  createBanyanTree,
  createBetelNutTree,
  createCoconutPalm,
  createHurricaneLantern,
  createPuddle,
  createTinHouse,
  createVillageTree,
  createZamindarPillar,
} from '../assets/ProceduralModels';
import { createWaterSurface } from '../assets/WaterSurface';
import { LevelBuildResult, LevelBuilderDeps, LevelInteractable } from './LevelTypes';

/**
 * CHAPTER 6 — শেষ ডাক (The Final Call)
 * Extreme pre-dawn storm.
 * Phase 1: Mansion Courtyard Illusion Gauntlet (overlapping voices of Dadi, Maya & Nishi).
 * Phase 2: Climactic Flooded Village Escape & Broken Bamboo Bridge with jumpable storm obstacles.
 * Phase 3: The Ancient Banyan Tree Shrine — Final Confrontation & 3 Complete Endings,
 * including a full dynamic Golden Bengali Sunrise transformation for the Good/Secret Ending!
 */
export function buildChapter6Level(deps: LevelBuilderDeps): LevelBuildResult {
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
    { minX: -34, maxX: 104, minZ: -3.4, maxZ: 3.0 },
    (x) => {
      // Storm-battered Bamboo Bridge over rushing monsoon canal (x: 46 to 58)
      if (x >= 46 && x <= 58) {
        const t = (x - 46) / 12;
        return 0.16 + Math.sin(t * Math.PI) * 0.38;
      }
      return 0;
    },
  );

  // Sculpted storm-flooded organic terrain + rushing canal embankments
  const westGround = buildOrganicTerrain(textures, {
    width: 88,
    depth: 56,
    centerX: 2,
    centerZ: -4,
    pondSlopeLeftX: 46,
    wetness: 0.82,
    segmentsX: isLowGraphics ? 40 : 64,
    segmentsZ: isLowGraphics ? 18 : 28,
  });
  group.add(westGround);

  const eastGround = buildOrganicTerrain(textures, {
    width: 58,
    depth: 56,
    centerX: 87,
    centerZ: -4,
    pondSlopeRightX: 58,
    wetness: 0.78,
    segmentsX: isLowGraphics ? 30 : 48,
    segmentsZ: isLowGraphics ? 18 : 28,
  });
  group.add(eastGround);

  // V5.3 Rushing storm canal under the broken bamboo bridge (x = 52) — reflects sunrise during dawn endings!
  const canal = createWaterSurface(textures, {
    width: 18,
    depth: 56,
    centerX: 52,
    centerZ: -4,
    waterY: -0.65,
    style: 'creek',
    quality: effQuality,
    waveAmplitude: 0.074,
    flowSpeed: 1.75,
  });
  group.add(canal.mesh);
  buildWaterHyacinths(scene, 52, -6, 10, 8, -0.64, isLowGraphics ? 10 : 20);

  // Flooded road puddles
  for (const [px, pz, rx, rz] of [
    [-22, 0.4, 2.8, 1.3],
    [4, -0.3, 3.2, 1.5],
    [22, 0.5, 3.4, 1.4],
    [66, 0.3, 3.5, 1.5],
    [82, -0.2, 2.8, 1.2],
  ] as [number, number, number, number][]) {
    const p = createPuddle(rx, rz);
    p.position.set(px, 0.02, pz);
    group.add(p);
  }

  // ===== PHASE 1: RUINED MANSION COURTYARD & ILLUSION BARRIER (x = -34 to -6) =====
  for (const px of [-30, -24, -18, -12]) {
    const pillar = createZamindarPillar(textures, 5.2, px === -24 || px === -12);
    pillar.position.set(px, 0, -4.6);
    addRigid(pillar);
  }

  // Spectral mist monolith at x = -11 blocking progress until final_illusion is conquered
  const illusionBeacon = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.48, 1),
    new THREE.MeshBasicMaterial({
      color: 0x89c7de,
      transparent: true,
      opacity: 0.62,
      wireframe: true,
    }),
  );
  illusionBeacon.position.set(-11, 1.85, 0);
  group.add(illusionBeacon);

  const illusionLight = new THREE.PointLight(0x7ac3de, 3.5, 12, 1.6);
  illusionLight.position.set(-11, 1.9, 0);
  group.add(illusionLight);

  collision.addCollider({
    id: 'ch6_illusion_wall',
    minX: -9.8,
    maxX: -9.0,
    minZ: -4,
    maxZ: 4,
    topY: 4.5,
    active: true,
  });

  // ===== PHASE 2: CLIMACTIC THUNDERSTORM CHASE & BROKEN BRIDGE (x = 0 to 84) =====
  // V5.2 Interactive Hiding Spots in Chapter 6 (Courtyard Pillar, Storm Veranda, Banyan Root Cover)
  collision.addHidingSpot({
    id: 'ch6_hide_courtyard',
    label: { bn: 'প্রাঙ্গণের স্তম্ভের আড়ালে লুকাও', en: 'Hide Behind Courtyard Pillar' },
    type: 'cover',
    triggerX: -18.0,
    triggerZ: -1.75,
    triggerRadius: 2.2,
    hideX: -18.0,
    hideZ: -2.65,
    exitX: -18.0,
    exitZ: -0.95,
    peekDir: 1,
  });

  // Silhouette village houses along the storm road
  for (const hx of [8, 32, 72]) {
    const h = createTinHouse(textures, {
      width: 6.8,
      depth: 4.8,
      height: 3.0,
      hasVeranda: true,
      abandoned: true,
      warmWindow: hx === 32,
    });
    h.position.set(hx, 0, -6.2);
    group.add(h);
  }

  collision.addHidingSpot({
    id: 'ch6_hide_veranda',
    label: { bn: 'ঝড়ের ঘরের বারান্দায় লুকাও', en: 'Hide Beneath Storm House Veranda' },
    type: 'enclosed',
    triggerX: 32.0,
    triggerZ: -1.8,
    triggerRadius: 2.3,
    hideX: 32.0,
    hideZ: -2.7,
    exitX: 32.0,
    exitZ: -0.95,
    peekDir: 1,
  });

  collision.addHidingSpot({
    id: 'ch6_hide_banyan',
    label: { bn: 'বটতলার শিকড়ের আড়ালে লুকাও', en: 'Hide in Banyan Root Shelter' },
    type: 'cover',
    triggerX: 81.5,
    triggerZ: -1.8,
    triggerRadius: 2.3,
    hideX: 81.5,
    hideZ: -2.65,
    exitX: 81.5,
    exitZ: -0.95,
    peekDir: 1,
  });

  // Kerosene pickup before the storm bridge (x = 20)
  const kerosenePickup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.12, 0.4, 10),
    new THREE.MeshStandardMaterial({
      color: 0x7cb3cf,
      emissive: 0x1b3c4f,
      roughness: 0.25,
    }),
  );
  kerosenePickup.position.set(20, 0.2, -1.6);
  group.add(kerosenePickup);

  // Broken Storm Bridge (x = 46 to 58)
  const stormBridge = createBambooBridge(textures, 13.0, true);
  stormBridge.position.set(52, 0.18, 0);
  addRigid(stormBridge);

  collision.addCollider({
    id: 'ch6_bridge_back',
    minX: 46,
    maxX: 58,
    minZ: -3.5,
    maxZ: -0.95,
    topY: 3,
    active: true,
  });
  collision.addCollider({
    id: 'ch6_bridge_front',
    minX: 46,
    maxX: 58,
    minZ: 0.95,
    maxZ: 3.5,
    topY: 3,
    active: true,
  });

  // 4 Jumpable storm debris logs during the climactic chase
  const logMat = new THREE.MeshStandardMaterial({
    map: textures.bambooCulm,
    color: 0x4f5a3e,
    roughness: 0.74,
  });
  for (const [idx, lx] of [12.5, 27.0, 40.5, 67.5].entries()) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 5.2, 8), logMat);
    log.rotation.x = Math.PI / 2;
    log.position.set(lx, 0.26, 0);
    log.castShadow = true;
    group.add(log);
    collision.addCollider({
      id: `ch6_chase_log_${idx}`,
      minX: lx - 0.3,
      maxX: lx + 0.3,
      minZ: -2.8,
      maxZ: 2.8,
      topY: 0.56,
      jumpable: true,
      active: true,
    });
  }

  // ===== PHASE 3: ANCIENT BANYAN TREE SHRINE & DAWN HORIZON (x = 86 to 104) =====
  const colossalBanyan = createBanyanTree(1.75);
  colossalBanyan.position.set(96.5, 0, -4.6);
  group.add(colossalBanyan);

  // Buried stone memorial plaque beneath the banyan roots (x = 93.5)
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.brickPlaster,
    color: 0x676b6e,
    roughness: 0.9,
  });
  const shrineStone = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.5, 0.45), stoneMat);
  shrineStone.position.set(94.2, 0.75, -1.9);
  shrineStone.rotation.z = 0.04;
  group.add(shrineStone);

  // Twin warm lanterns hanging from the ancient banyan roots
  const banyanLantern1 = createHurricaneLantern(true);
  banyanLantern1.group.position.set(91.5, 2.35, -1.6);
  banyanLantern1.light.intensity = 5.5;
  banyanLantern1.light.distance = 20;
  group.add(banyanLantern1.group);

  const banyanLantern2 = createHurricaneLantern(true);
  banyanLantern2.group.position.set(97.5, 2.55, -1.5);
  banyanLantern2.light.intensity = 5.5;
  banyanLantern2.light.distance = 20;
  group.add(banyanLantern2.group);

  // Dynamic Sunrise Horizon Glow & Golden Dawn Directional Light (activates on Good/Secret Ending!)
  const dawnLight = new THREE.DirectionalLight(0xffb56b, 0);
  dawnLight.position.set(135, 16, -24);
  group.add(dawnLight);

  const dawnSunOrb = new THREE.Mesh(
    new THREE.SphereGeometry(5.5, 16, 12),
    new THREE.MeshBasicMaterial({
      color: 0xffc67a,
      transparent: true,
      opacity: 0,
      fog: false,
    }),
  );
  dawnSunOrb.position.set(128, 9.5, -30);
  group.add(dawnSunOrb);

  // Flora & storm-whipped silhouettes
  for (const [tx, tz, h] of [
    [-6, -7.2, 9.2],
    [18, -7.5, 9.6],
    [40, -7.0, 9.0],
    [62, -7.4, 9.4],
    [82, -6.8, 8.8],
  ] as [number, number, number][]) {
    const betel = createBetelNutTree(h);
    betel.position.set(tx, 0, tz);
    group.add(betel);
  }
  for (const [cx, cz] of [
    [24, -10.0],
    [64, -9.8],
    [86, -9.2],
  ] as [number, number][]) {
    const palm = createCoconutPalm(10.5);
    palm.position.set(cx, 0, cz);
    group.add(palm);
  }
  for (const [bx, bz] of [
    [15, -4.6],
    [38, -4.7],
    [77, -4.6],
  ] as [number, number][]) {
    const ban = createBananaTree(1.0);
    ban.position.set(bx, 0, bz);
    group.add(ban);
  }

  const bamSpots: Array<{ x: number; z: number; height?: number; lean?: number }> = [];
  for (let x = -34; x <= 104; x += isLowGraphics ? 3.5 : 2.1) {
    if (x > 45 && x < 59) continue;
    bamSpots.push({ x, z: -9.8 - Math.abs(Math.sin(x * 0.8)) * 5.0, height: 9 + (Math.abs(x) % 5) });
    if (Math.abs(Math.sin(x * 0.48)) > 0.83 && x < 86) {
      bamSpots.push({ x, z: 4.5, height: 7.8, lean: -0.1 });
    }
  }
  for (const [vx, vz, vs] of [
    [22, -8.5, 1.05],
    [82, -8.2, 1.1],
  ] as [number, number, number][]) {
    const vt = createVillageTree(vs, textures);
    vt.position.set(vx, 0, vz);
    group.add(vt);
  }
  buildPaddyField(scene, textures, 60, 88, -14, -8.5, isLowGraphics ? 60 : 130);
  buildGroundDetails(scene, textures, -32, 102, isLowGraphics ? 36 : 80, isLowGraphics ? 60 : 140);
  buildDistantHorizon(scene, -44, 118, -26);
  const mistPlanes = buildLocalizedMist(scene, textures, [
    { x: -16, y: 1.25, z: -5.8, width: 18, height: 3.6, opacity: 0.36 },
    { x: 20, y: 1.25, z: -6.5, width: 18, height: 3.6, opacity: 0.34 },
    { x: 52, y: 1.0, z: -4.2, width: 16, height: 3.5, opacity: 0.42 },
    { x: 92, y: 1.2, z: -6.0, width: 18, height: 3.6, opacity: 0.32 },
  ]);
  const foregroundMeshes = buildForegroundParallax(scene, textures, -30, 86, isLowGraphics ? 7 : 14);

  const bamboo = buildInstancedBambooGrove(scene, textures, bamSpots);
  const grass = buildInstancedGrass(scene, -34, 104, isLowGraphics ? 140 : 320, [
    [-3.6, -2.5],
    [2.5, 4.3],
  ]);
  const fireflies = buildFireflies(scene, -30, 102, isLowGraphics ? 24 : 60);
  const foliage = createFoliageAnimator(
    bamboo.culmMesh,
    bamboo.baseTransforms,
    grass,
    fireflies.points,
    fireflies.basePositions,
    { foregroundMeshes, mistPlanes },
  );

  let keroseneTaken = false;
  let dawnProgress = 0;
  const nightSky = new THREE.Color(0x04090e);
  const dawnSky = new THREE.Color(0x6d8aa3);
  const nightFog = new THREE.Color(0x071018);
  const dawnFog = new THREE.Color(0xdba770);

  const interactables: LevelInteractable[] = [
    {
      id: 'ch6_illusion_gate',
      position: new THREE.Vector3(-11, 1.3, 0),
      radius: 3.1,
      label: { bn: 'মিথ্যা ডাকের মায়া ভেদ করো', en: 'Confront the Midnight Illusion' },
      isAvailable: (f) => !f.passedFinalIllusion,
    },
    {
      id: 'ch6_kerosene',
      position: new THREE.Vector3(20, 0.5, -1.3),
      radius: 2.5,
      label: { bn: 'কেরোসিনের বোতল নাও', en: 'Pick up Kerosene Bottle' },
      isAvailable: () => !keroseneTaken,
    },
    {
      id: 'ch6_final_shrine',
      position: new THREE.Vector3(93.8, 1.2, -0.6),
      radius: 3.6,
      label: { bn: 'প্রাচীন বটতলায় শেষ মুখোমুখি', en: 'Face the Final Call Beneath the Banyan' },
      isAvailable: (f) => f.passedFinalIllusion && f.finalChoice === 'none',
    },
  ];

  // Additional visible, reachable shelters fill the gaps along the exploration route.
  for(const [i,x] of (GUIDE_SHELTERS.chapter6??[]).entries())addGuideShelter(group,collision,textures,'guide_Chapter6FinalCall_'+i,x);

  group.userData.rigidBatchesRemoved = batchesRemoved;

  return {
    group,
    spawnPos: new THREE.Vector3(-31, 0, 0.2),
    cameraBounds: {
      minX: -28,
      maxX: 95,
      offsetY: 3.15,
      offsetZ: 10.0,
      lookOffsetY: 1.55,
    },
    weather: {
      rainIntensity: 1.0,
      windStrength: 1.85,
      fogColor: 0x06101c,
      fogDensity: 0.037,
      lightningEnabled: true,
      skyColor: 0x040912,
    },
    ambienceMode: 'storm',
    interactables,
    safeZones: [
      { minX: -36, maxX: -22 },
      { minX: 88, maxX: 106 },
    ],
    woodZones: [{ minX: 46, maxX: 58 }],
    waterZones: [
      { minX: -25, maxX: -19 },
      { minX: 1, maxX: 8 },
      { minX: 18, maxX: 26 },
      { minX: 62, maxX: 70 },
    ],
    foliage,
    dynamicObjects: {
      kerosenePickup,
      illusionBeacon,
      dawnLight,
    },
    update(dt, time, _playerPos, flags) {
      if (!kerosenePickup.visible) keroseneTaken = true;

      illusionBeacon.visible = !flags.passedFinalIllusion;
      illusionBeacon.rotation.y = time * 1.8;
      illusionBeacon.rotation.x = time * 0.9;
      illusionLight.intensity = flags.passedFinalIllusion ? 0 : 3.2 + Math.sin(time * 5) * 0.9;

      banyanLantern1.light.intensity = 5.2 + Math.sin(time * 6) * 0.5;
      banyanLantern2.light.intensity = 5.4 + Math.cos(time * 5.5) * 0.5;

      // Golden Bengali Sunrise Transformation for Good / Secret Endings
      const isDawnEnding = flags.finalChoice === 'reject' || flags.finalChoice === 'truth';
      if (isDawnEnding) {
        dawnProgress = Math.min(1, dawnProgress + dt * 0.22);
        dawnLight.intensity = dawnProgress * 3.8;
        (dawnSunOrb.material as THREE.MeshBasicMaterial).opacity = dawnProgress * 0.9;
        dawnSunOrb.position.y = 6.5 + dawnProgress * 7.0;
        if (scene.background instanceof THREE.Color) {
          scene.background.lerpColors(nightSky, dawnSky, dawnProgress);
        }
        if (scene.fog instanceof THREE.FogExp2) {
          scene.fog.color.lerpColors(nightFog, dawnFog, dawnProgress);
          scene.fog.density = THREE.MathUtils.lerp(0.05, 0.022, dawnProgress);
        }
      }
      canal.update(
        time,
        isDawnEnding ? Math.max(0.25, 1.85 * (1 - dawnProgress)) : 1.85,
        isDawnEnding ? Math.max(0.05, 1.0 - dawnProgress) : 1.0,
        scene.background instanceof THREE.Color ? scene.background : undefined,
      );
    },
  };
}
