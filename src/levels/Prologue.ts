import * as THREE from 'three';
import { createBoatmanCharacter, createDadiCharacter } from '../assets/CharacterBuilder';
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
  createAbandonedBicycle,
  createBambooBridge,
  createBambooFence,
  createBananaTree,
  createBanyanTree,
  createBetelNutTree,
  createClayPots,
  createClayStove,
  createCoconutPalm,
  createHangingClothes,
  createHaystack,
  createHurricaneLantern,
  createPuddle,
  createTeaStall,
  createTinHouse,
  createTubeWell,
  createVillageTree,
  createWoodenBoat,
} from '../assets/ProceduralModels';
import { LevelBuildResult, LevelBuilderDeps, LevelInteractable } from './LevelTypes';

/**
 * PROLOGUE — ফিরে আসা (Returning Home)
 * River pier with Boatman -> Muddy village road -> Tea Stall & Banyan Tree ->
 * Bamboo Bridge over Water-Hyacinth Pond -> Grandmother Dadi's Tin-Roof House.
 */
export function buildPrologueLevel(deps: LevelBuilderDeps): LevelBuildResult {
  const { scene, textures, collision, isLowGraphics } = deps;
  const group = new THREE.Group();
  scene.add(group);

  collision.reset(
    { minX: -36, maxX: 46, minZ: -2.4, maxZ: 2.8 },
    (x) => {
      // Gentle rise over the bamboo bridge (x: 4 to 15)
      if (x >= 3.5 && x <= 15.5) {
        const t = (x - 3.5) / 12;
        return Math.sin(t * Math.PI) * 0.42 + 0.14;
      }
      return 0;
    },
  );

  // Sculpted organic multi-material village embankments (mud path + grassy verges + pond bank slopes)
  const leftGround = buildOrganicTerrain(textures, {
    width: 72,
    depth: 54,
    centerX: -32.5,
    centerZ: -6,
    pondSlopeLeftX: 3.5,
    wetness: 0.56,
    segmentsX: isLowGraphics ? 36 : 56,
    segmentsZ: isLowGraphics ? 18 : 28,
  });
  group.add(leftGround);

  const rightGround = buildOrganicTerrain(textures, {
    width: 68,
    depth: 54,
    centerX: 49.5,
    centerZ: -6,
    pondSlopeRightX: 15.5,
    wetness: 0.52,
    segmentsX: isLowGraphics ? 36 : 56,
    segmentsZ: isLowGraphics ? 18 : 28,
  });
  group.add(rightGround);

  // Dark moonlit river on far left + village pond under the bamboo bridge
  const waterMat = new THREE.MeshStandardMaterial({
    map: textures.waterRipple,
    normalMap: textures.waterNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    color: 0x102233,
    roughness: 0.14,
    metalness: 0.62,
  });
  const pondWater = new THREE.Mesh(new THREE.PlaneGeometry(24, 56), waterMat);
  pondWater.rotation.x = -Math.PI / 2;
  pondWater.position.set(9.5, -0.62, -6);
  pondWater.receiveShadow = true;
  group.add(pondWater);

  const riverWater = new THREE.Mesh(new THREE.PlaneGeometry(40, 62), waterMat);
  riverWater.rotation.x = -Math.PI / 2;
  riverWater.position.set(-54, -0.45, -4);
  riverWater.receiveShadow = true;
  group.add(riverWater);

  // Weathered wooden landing pier on riverbank (x = -36 to -31) with timber planks & river pilings
  const pierMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    normalMap: textures.woodNormal,
    roughness: 0.86,
  });
  const pierGroup = new THREE.Group();
  for (let p = 0; p < 12; p++) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.12, 3.1 + (p % 2) * 0.12), pierMat);
    plank.position.set(-37.8 + p * 0.54, 0.04, 0);
    plank.receiveShadow = true;
    plank.castShadow = true;
    pierGroup.add(plank);
  }
  for (const px of [-37.6, -35.2, -32.6]) {
    for (const pz of [-1.45, 1.45]) {
      const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.45, 7), pierMat);
      piling.position.set(px, -0.42, pz);
      piling.castShadow = true;
      pierGroup.add(piling);
    }
  }
  // Pier mooring post with warm welcoming river lantern
  const pierPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.35, 7), pierMat);
  pierPost.position.set(-35.4, 1.05, -1.55);
  pierPost.castShadow = true;
  pierGroup.add(pierPost);
  const pierLantern = createHurricaneLantern(true, textures);
  pierLantern.group.position.set(-35.4, 2.05, -1.3);
  pierLantern.light.intensity = 4.2;
  pierLantern.light.distance = 15;
  pierGroup.add(pierLantern.group);
  group.add(pierGroup);

  // Country wooden boat gently bobbing beside pier
  const boat = createWoodenBoat(textures, true);
  boat.position.set(-39.6, -0.46, -1.2);
  boat.rotation.y = 0.2;
  group.add(boat);

  // Elderly Boatman standing near pier
  const boatman = createBoatmanCharacter(textures);
  boatman.position.set(-33.8, 0.1, -1.65);
  boatman.rotation.y = 0.55;
  group.add(boatman);

  // Rural Village Tea Stall (রহিমের চায়ের দোকান) & warm hanging tungsten light
  const teaStall = createTeaStall(textures);
  teaStall.position.set(-16, 0, -4.6);
  group.add(teaStall);
  const teaLight = new THREE.PointLight(0xffb454, 4.2, 14, 1.6);
  teaLight.position.set(-16, 2.15, -3.4);
  group.add(teaLight);

  // Ancient Banyan Tree beside tea stall + Shady Village Mango/Neem Trees
  const banyan = createBanyanTree(1.08, textures);
  banyan.position.set(-22.5, 0, -5.8);
  group.add(banyan);

  const villageTree1 = createVillageTree(1.05, textures);
  villageTree1.position.set(27.5, 0, -7.8);
  group.add(villageTree1);

  const villageTree2 = createVillageTree(0.95, textures);
  villageTree2.position.set(-7.8, 0, -7.6);
  group.add(villageTree2);

  // Hand-operated Tube Well, Bamboo Fences & Haystack
  const tubeWell = createTubeWell(textures);
  tubeWell.position.set(-8.5, 0, -2.9);
  group.add(tubeWell);

  const hay1 = createHaystack(1.05, textures);
  hay1.position.set(-3.2, 0, -4.8);
  group.add(hay1);

  const fenceLeft = createBambooFence(textures, 5.4);
  fenceLeft.position.set(-26.5, 0, -3.5);
  group.add(fenceLeft);

  const fenceCourtyard = createBambooFence(textures, 6.2);
  fenceCourtyard.position.set(22.5, 0, -3.8);
  group.add(fenceCourtyard);

  // Bamboo Bridge crossing the village pond (x = 9.5)
  const bridge = createBambooBridge(textures, 12.6);
  bridge.position.set(9.5, 0.18, 0);
  group.add(bridge);
  collision.addCollider({
    id: 'pond_guard_back',
    minX: 3.5,
    maxX: 15.5,
    minZ: -3.2,
    maxZ: -0.9,
    topY: 3,
    active: true,
  });
  collision.addCollider({
    id: 'pond_guard_front',
    minX: 3.5,
    maxX: 15.5,
    minZ: 0.9,
    maxZ: 3.2,
    topY: 3,
    active: true,
  });

  // Water hyacinths floating in the pond
  buildWaterHyacinths(scene, 9.5, -5.5, 11, 8, -0.62, isLowGraphics ? 14 : 28);
  buildWaterHyacinths(scene, 9.5, 3.2, 9, 4, -0.62, isLowGraphics ? 8 : 16);

  // Distant village neighbor house in background
  const bgHouse = createTinHouse(textures, {
    width: 6.4,
    depth: 4.6,
    height: 2.9,
    hasVeranda: false,
    warmWindow: true,
    abandoned: false,
  });
  bgHouse.position.set(22, 0, -10.5);
  bgHouse.rotation.y = 0.25;
  group.add(bgHouse);

  // Grandmother Dadi's ancestral tin-roof house (x = 36)
  const dadiHouse = createTinHouse(textures, {
    width: 8.4,
    depth: 5.4,
    height: 3.3,
    hasVeranda: true,
    warmWindow: true,
    abandoned: false,
    withGamcha: true,
  });
  dadiHouse.position.set(36, 0, -4.8);
  group.add(dadiHouse);

  // Dadi waiting on the warm veranda courtyard
  const dadi = createDadiCharacter(textures);
  dadi.position.set(35.2, 0.45, -1.6);
  dadi.rotation.y = -0.35;
  group.add(dadi);

  // Clay pots, clay stove, hanging clothesline, bicycle & organic rain puddles
  const pots = createClayPots();
  pots.position.set(39.4, 0, -2.5);
  group.add(pots);

  const stove = createClayStove();
  stove.position.set(30.4, 0, -2.8);
  group.add(stove);

  const clothesline = createHangingClothes(textures);
  clothesline.position.set(26.2, 0, -3.6);
  group.add(clothesline);

  const bike = createAbandonedBicycle();
  bike.position.set(-12.6, 0, -3.2);
  bike.rotation.y = -0.3;
  group.add(bike);

  for (const [px, pz, rx, rz] of [
    [-24, 0.6, 1.4, 0.75],
    [-4, -0.4, 1.6, 0.85],
    [22, 0.8, 1.5, 0.8],
    [31, -0.5, 1.25, 0.7],
  ] as [number, number, number, number][]) {
    const p = createPuddle(rx, rz, textures);
    p.position.set(px, 0.018, pz);
    group.add(p);
  }

  const verandaLantern = createHurricaneLantern(true, textures);
  verandaLantern.group.position.set(33.4, 2.35, -0.95);
  verandaLantern.light.intensity = 5.6;
  verandaLantern.light.distance = 18;
  group.add(verandaLantern.group);

  // Tropical Bangladeshi flora: Banana trees, Betel Nut trees & Coconut palms
  for (const [bx, bz, sc] of [
    [-28, -4.8, 1.05],
    [-11, -5.2, 0.92],
    [18.5, -4.4, 1.1],
    [28.5, -5.2, 0.95],
    [42.5, -4.2, 1.15],
  ] as [number, number, number][]) {
    const b = createBananaTree(sc, textures);
    b.position.set(bx, 0, bz);
    group.add(b);
  }
  for (const [tx, tz, h] of [
    [-19, -7.0, 8.8],
    [-1, -7.2, 9.2],
    [24, -7.4, 8.6],
    [41, -7.2, 9.5],
  ] as [number, number, number][]) {
    const betel = createBetelNutTree(h, textures);
    betel.position.set(tx, 0, tz);
    group.add(betel);
  }
  for (const [cx, cz, h] of [
    [-25, -9.5, 10.2],
    [-6, -9.8, 9.2],
    [16.5, -8.8, 10.8],
    [31, -10.5, 9.8],
    [43, -8.5, 11.2],
  ] as [number, number, number][]) {
    const palm = createCoconutPalm(h, textures);
    palm.position.set(cx, 0, cz);
    group.add(palm);
  }

  // Rural paddy fields in the open lowland stretches behind the village road
  buildPaddyField(scene, textures, -14, 1, -12.5, -6.5, isLowGraphics ? 70 : 150);
  buildPaddyField(scene, textures, 17, 30, -14.5, -8.2, isLowGraphics ? 60 : 130);

  // Path-edge stones & fallen damp leaves for rich ground storytelling
  buildGroundDetails(scene, textures, -33, 44, isLowGraphics ? 30 : 65, isLowGraphics ? 50 : 110);

  // Distant moonlit Bangladeshi palm & village treeline skyline
  buildDistantHorizon(scene, -46, 56, -26);

  // Localized wispy ground mist over river, pond, bamboo edges & courtyard
  const mistPlanes = buildLocalizedMist(scene, textures, [
    { x: -38, y: 1.0, z: -3.5, width: 16, height: 3.4, opacity: 0.32 },
    { x: 9.5, y: 0.9, z: -4.2, width: 15, height: 3.2, opacity: 0.36 },
    { x: -18, y: 1.4, z: -8.5, width: 18, height: 3.6, opacity: 0.28 },
    { x: 26, y: 1.3, z: -8.0, width: 18, height: 3.5, opacity: 0.26 },
  ]);

  // Foreground parallax grass/bamboo silhouettes (auto-fade when Arif walks behind them)
  const foregroundMeshes = buildForegroundParallax(scene, textures, -30, 40, isLowGraphics ? 6 : 12);

  // Background bamboo clusters & swaying roadside grass
  const bambooSpots: Array<{ x: number; z: number; height?: number }> = [];
  for (let x = -34; x <= 48; x += 2.2) {
    if (x > 3 && x < 16) continue; // pond opening
    bambooSpots.push({
      x: x + Math.sin(x) * 0.6,
      z: -12.5 - (Math.abs(x) % 5),
      height: 8.5 + (Math.abs(x) % 4),
    });
    if (x > 20 || x < -14) {
      bambooSpots.push({ x: x + 0.8, z: -15.5, height: 10.2 });
    }
  }
  const bamboo = buildInstancedBambooGrove(scene, textures, bambooSpots);
  const grass = buildInstancedGrass(scene, -34, 44, isLowGraphics ? 140 : 320, [
    [-6.5, -2.3],
    [2.1, 4.2],
  ]);
  const fireflies = buildFireflies(scene, -32, 44, isLowGraphics ? 22 : 48);
  const foliage = createFoliageAnimator(
    bamboo.culmMesh,
    bamboo.baseTransforms,
    grass,
    fireflies.points,
    fireflies.basePositions,
    { foregroundMeshes, mistPlanes },
  );

  const interactables: LevelInteractable[] = [
    {
      id: 'prologue_boatman',
      position: new THREE.Vector3(-33.4, 1.0, -0.8),
      radius: 2.6,
      label: { bn: 'মাঝির সাথে কথা বলো', en: 'Speak with the Boatman' },
      isAvailable: (flags) => !flags.spokeToBoatman,
    },
    {
      id: 'prologue_teastall',
      position: new THREE.Vector3(-16, 1.0, -2.2),
      radius: 2.8,
      label: { bn: 'চায়ের দোকানের সাইনবোর্ড দেখো', en: 'Inspect the Tea Stall' },
      isAvailable: () => true,
    },
    {
      id: 'prologue_dadi',
      position: new THREE.Vector3(35.2, 1.0, -0.6),
      radius: 3.1,
      label: { bn: 'দাদির সাথে কথা বলো', en: 'Speak with Grandmother (Dadi)' },
      isAvailable: (flags) => !flags.spokeToDadi,
    },
  ];

  return {
    group,
    spawnPos: new THREE.Vector3(-31.5, 0, 0.3),
    cameraBounds: {
      minX: -28,
      maxX: 36,
      offsetY: 3.15,
      offsetZ: 10.0,
      lookOffsetY: 1.5,
    },
    weather: {
      rainIntensity: 0.36,
      windStrength: 0.58,
      fogColor: 0x102033,
      fogDensity: 0.021,
      lightningEnabled: false,
      skyColor: 0x0b1626, // deep moonlit Bengali monsoon twilight
    },
    ambienceMode: 'village',
    interactables,
    safeZones: [{ minX: -40, maxX: 50 }],
    woodZones: [
      { minX: -38, maxX: -31 },
      { minX: 3.5, maxX: 15.5 },
    ],
    foliage,
    update(_dt, time) {
      boat.position.y = -0.46 + Math.sin(time * 1.4) * 0.05;
      boat.rotation.z = Math.sin(time * 1.1) * 0.03;
      pierLantern.light.intensity = 4.0 + Math.sin(time * 6.4) * 0.3;
      teaLight.intensity = 4.0 + Math.sin(time * 9.5) * 0.25;
      verandaLantern.light.intensity = 5.4 + Math.sin(time * 7.2) * 0.38;
      dadi.position.y = 0.45 + Math.sin(time * 1.8) * 0.012;
      if (waterMat.map) waterMat.map.offset.x = time * 0.018;
      if (waterMat.normalMap) {
        waterMat.normalMap.offset.x = time * 0.024;
        waterMat.normalMap.offset.y = time * 0.01;
      }
    },
  };
}
