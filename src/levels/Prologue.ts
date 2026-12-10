import * as THREE from 'three';
import { createBoatmanCharacter, createDadiCharacter } from '../assets/CharacterBuilder';
import {
  buildFireflies,
  buildInstancedBambooGrove,
  buildInstancedGrass,
  buildWaterHyacinths,
  createFoliageAnimator,
} from '../assets/EnvironmentBuilder';
import {
  createBananaTree,
  createBanyanTree,
  createClayPots,
  createCoconutPalm,
  createHaystack,
  createHurricaneLantern,
  createTeaStall,
  createTinHouse,
  createTubeWell,
  createWoodenBoat,
  createBambooBridge,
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

  // Main muddy village terrain
  const groundMat = new THREE.MeshStandardMaterial({
    map: textures.mudRoad,
    bumpMap: textures.mudBump,
    bumpScale: 0.06,
    roughness: 0.84,
    metalness: 0.06,
  });

  // Left bank (-60 to 3.5) & Right bank (15.5 to 75) separated by the village pond channel
  const leftGround = new THREE.Mesh(new THREE.PlaneGeometry(70, 56), groundMat);
  leftGround.rotation.x = -Math.PI / 2;
  leftGround.position.set(-31.5, 0, -6);
  leftGround.receiveShadow = true;
  group.add(leftGround);

  const rightGround = new THREE.Mesh(new THREE.PlaneGeometry(66, 56), groundMat);
  rightGround.rotation.x = -Math.PI / 2;
  rightGround.position.set(48.5, 0, -6);
  rightGround.receiveShadow = true;
  group.add(rightGround);

  // Dark monsoon river on far left + village pond under the bamboo bridge
  const waterMat = new THREE.MeshStandardMaterial({
    map: textures.waterRipple,
    color: 0x162735,
    roughness: 0.2,
    metalness: 0.45,
  });
  const pondWater = new THREE.Mesh(new THREE.PlaneGeometry(24, 56), waterMat);
  pondWater.rotation.x = -Math.PI / 2;
  pondWater.position.set(9.5, -0.62, -6);
  group.add(pondWater);

  const riverWater = new THREE.Mesh(new THREE.PlaneGeometry(36, 60), waterMat);
  riverWater.rotation.x = -Math.PI / 2;
  riverWater.position.set(-54, -0.45, -4);
  group.add(riverWater);

  // Wooden landing pier on riverbank (x = -36 to -31)
  const pierMat = new THREE.MeshStandardMaterial({ map: textures.woodPlank, roughness: 0.85 });
  const pier = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.22, 3.2), pierMat);
  pier.position.set(-35, 0.02, 0);
  pier.receiveShadow = true;
  group.add(pier);

  // Country wooden boat gently bobbing beside pier
  const boat = createWoodenBoat(textures, true);
  boat.position.set(-39.5, -0.48, -1.2);
  boat.rotation.y = 0.2;
  group.add(boat);

  // Elderly Boatman standing near pier
  const boatman = createBoatmanCharacter(textures);
  boatman.position.set(-33.8, 0.12, -1.65);
  boatman.rotation.y = 0.55;
  group.add(boatman);

  // Rural Village Tea Stall (রহিমের চায়ের দোকান) & warm hanging bulb
  const teaStall = createTeaStall(textures);
  teaStall.position.set(-16, 0, -4.6);
  group.add(teaStall);
  const teaLight = new THREE.PointLight(0xffb65c, 3.4, 12, 1.7);
  teaLight.position.set(-16, 2.05, -3.5);
  group.add(teaLight);

  // Ancient Banyan Tree beside tea stall
  const banyan = createBanyanTree(1.05);
  banyan.position.set(-22.5, 0, -5.8);
  group.add(banyan);

  // Hand-operated Tube Well & Haystacks
  const tubeWell = createTubeWell();
  tubeWell.position.set(-8.5, 0, -2.9);
  group.add(tubeWell);

  const hay1 = createHaystack(1.05);
  hay1.position.set(-3.2, 0, -4.8);
  group.add(hay1);

  // Bamboo Bridge crossing the village pond (x = 9.5)
  const bridge = createBambooBridge(textures, 12.6);
  bridge.position.set(9.5, 0.18, 0);
  group.add(bridge);
  // Keep player on bridge width when crossing pond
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
  });
  dadiHouse.position.set(36, 0, -4.8);
  group.add(dadiHouse);

  // Dadi waiting on the warm veranda courtyard
  const dadi = createDadiCharacter(textures);
  dadi.position.set(35.2, 0.45, -1.6);
  dadi.rotation.y = -0.35;
  group.add(dadi);

  // Clay pots & glowing veranda hurricane lantern
  const pots = createClayPots();
  pots.position.set(39.4, 0, -2.5);
  group.add(pots);

  const verandaLantern = createHurricaneLantern(true);
  verandaLantern.group.position.set(33.4, 2.35, -0.95);
  verandaLantern.light.intensity = 5.4;
  verandaLantern.light.distance = 17;
  group.add(verandaLantern.group);

  // Tropical Bangladeshi flora: Banana trees & Coconut palms
  for (const [bx, bz, sc] of [
    [-28, -4.8, 1.05],
    [-11, -5.2, 0.92],
    [18.5, -4.4, 1.1],
    [27.5, -5.2, 0.95],
    [42.5, -4.2, 1.15],
  ] as [number, number, number][]) {
    const b = createBananaTree(sc);
    b.position.set(bx, 0, bz);
    group.add(b);
  }
  for (const [cx, cz, h] of [
    [-25, -9.5, 10.2],
    [-6, -9.8, 9.2],
    [16.5, -8.8, 10.8],
    [31, -10.5, 9.8],
    [43, -8.5, 11.2],
  ] as [number, number, number][]) {
    const palm = createCoconutPalm(h);
    palm.position.set(cx, 0, cz);
    group.add(palm);
  }

  // Background bamboo clusters & swaying roadside grass
  const bambooSpots: Array<{ x: number; z: number; height?: number }> = [];
  for (let x = -34; x <= 48; x += 2.2) {
    if (x > 3 && x < 16) continue; // pond opening
    bambooSpots.push({ x: x + Math.sin(x) * 0.6, z: -12.5 - (Math.abs(x) % 5), height: 8.5 + (Math.abs(x) % 4) });
    if (x > 20 || x < -14) {
      bambooSpots.push({ x: x + 0.8, z: -15.5, height: 10.2 });
    }
  }
  const bamboo = buildInstancedBambooGrove(scene, textures, bambooSpots);
  const grass = buildInstancedGrass(scene, -34, 44, isLowGraphics ? 140 : 320, [
    [-6.5, -2.5],
    [2.2, 4.2],
  ]);
  const fireflies = buildFireflies(scene, -32, 44, isLowGraphics ? 22 : 48);
  const foliage = createFoliageAnimator(
    bamboo.culmMesh,
    bamboo.baseTransforms,
    grass,
    fireflies.points,
    fireflies.basePositions,
  );

  // Subtle amber beacon ring for Dadi so the goal reads clearly from afar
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
      offsetY: 3.2,
      offsetZ: 10.2,
      lookOffsetY: 1.5,
    },
    weather: {
      rainIntensity: 0.38,
      windStrength: 0.55,
      fogColor: 0x162432,
      fogDensity: 0.025,
      lightningEnabled: false,
      skyColor: 0x182736, // cloudy late afternoon overcast monsoon sky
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
      boat.position.y = -0.48 + Math.sin(time * 1.4) * 0.05;
      boat.rotation.z = Math.sin(time * 1.1) * 0.03;
      verandaLantern.light.intensity = 5.0 + Math.sin(time * 7.2) * 0.35;
      dadi.position.y = 0.45 + Math.sin(time * 1.8) * 0.012;
      waterMat.map!.offset.x = time * 0.02;
    },
  };
}
