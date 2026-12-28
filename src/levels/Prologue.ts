import * as THREE from 'three';
import {RIVER_SHORE_X,RIVER_LAND_WIDTH,RIVER_LAND_CENTER,RIVER_WATER_Y,BOAT_DOCK_X,BOAT_DRAFT_Y} from '../game/PrologueRiverLayout';
import { batchStaticProp } from '../assets/StaticPropBatch';
import { AssetManager } from '../assets/AssetManager';
import {
  createAmbientVillager,
  createBoatmanCharacter,
  createDadiCharacter,
  createStandaloneBackpack,
} from '../assets/CharacterBuilder';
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
  createFishingNet,
  createGhatSteps,
  createHangingClothes,
  createHaystack,
  createHurricaneLantern,
  createKashfulClump,
  createPuddle,
  createRestingVillageDog,
  createTeaStall,
  createTinHouse,
  createTubeWell,
  createVillageDuck,
  createVillageHen,
  createVillageTree,
  createWoodenBoat,
} from '../assets/ProceduralModels';
import {
  BoatWavePose,
  createBoatWakeSystem,
  createWaterAccents,
  createWaterSurface,
  sampleBoatWavePose,
  sampleWaterHeight,
} from '../assets/WaterSurface';
import { LevelBuildResult, LevelBuilderDeps, LevelInteractable } from './LevelTypes';

/**
 * PROLOGUE — ফিরে আসা (Returning Home) — V5.3 Living River & Bangladeshi Village Arrival
 * Warm hazy late-afternoon river journey aboard an authentic sculpted country wooden boat ->
 * Monsoon dusk settling in as we dock at the village ghat -> Subtle lived-in village road
 * with tea stall, banyan tree, bamboo bridge, ducks, hens, villagers -> Dadi's tin-roof house.
 */
export function buildPrologueLevel(deps: LevelBuilderDeps): LevelBuildResult {
  const { scene, textures, collision, isLowGraphics, quality } = deps;
  const effQuality = quality ?? (isLowGraphics ? 'low' : 'high');
  const group = new THREE.Group();
  scene.add(group);
  // Local per-prop batching keeps identical material/geometry appearance and
  // each prop's culling bounds. Do not batch any articulated actors/boats.
  let batchesRemoved = 0;
  const addRigid = (prop: THREE.Group, canBatch = true) => {
    group.add(prop);
    if (canBatch) batchesRemoved += batchStaticProp(prop).merged;
  };

  collision.reset(
    { minX: -36.6, maxX: 46, minZ: -2.4, maxZ: 2.8 },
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
    width: RIVER_LAND_WIDTH,
    depth: 54,
    centerX: RIVER_LAND_CENTER,
    centerZ: -6,
    pondSlopeLeftX: 3.5,
    pondSlopeRightX: RIVER_SHORE_X,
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

  // V5.3 Realistic Animated Bengali Monsoon River & Village Pond (physical wave shader + Fresnel sky reflection)
  const pondWater = createWaterSurface(textures, {
    width: 24,
    depth: 56,
    centerX: 9.5,
    centerZ: -6,
    waterY: -0.62,
    style: 'pond',
    quality: effQuality,
    waveAmplitude: 0.024,
    flowSpeed: 0.24,
    nearBankZ: 12,
    farBankZ: -12,
  });
  group.add(pondWater.mesh);

  const riverWater = createWaterSurface(textures, {
    width: 108,
    depth: 74,
    centerX: -86,
    centerZ: -6,
    waterY: RIVER_WATER_Y,
    style: 'river',
    quality: effQuality,
    waveAmplitude: 0.082,
    flowSpeed: 0.95,
    nearBankZ: 12.2,
    farBankZ: -14.0,
    shoreX: RIVER_SHORE_X,
  });
  group.add(riverWater.mesh);

  // Living river water accents: fish surface ripples & drifting monsoon leaves
  const riverAccents = createWaterAccents(textures, {
    xMin: -102,
    xMax: -40,
    zMin: -11.5,
    zMax: 6.5,
    waterY: -0.46,
    rippleCount: isLowGraphics ? 3 : 6,
    debrisCount: isLowGraphics ? 6 : 14,
  });
  group.add(riverAccents.group);

  // Sculpted far riverbank embankment (mud + grass + reed line + fishing nets + village silhouettes)
  const farBankGeo = new THREE.PlaneGeometry(108, 24, isLowGraphics ? 24 : 44, 6);
  farBankGeo.rotateX(-Math.PI / 2);
  const fPos = farBankGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < fPos.count; i++) {
    const fx = fPos.getX(i);
    const fz = fPos.getZ(i);
    // Gently slope from waterline (z = +12 local -> world -12) up to raised grassy bank (z = -12 local -> world -36)
    const bankSlope = THREE.MathUtils.clamp((11.5 - fz) / 9.5, 0, 1);
    const undulation = Math.sin(fx * 0.14) * 0.24 + Math.cos(fx * 0.31 + fz * 0.2) * 0.12;
    fPos.setY(i, -0.56 + bankSlope * 0.92 + undulation * bankSlope);
  }
  farBankGeo.computeVertexNormals();
  const farBank = new THREE.Mesh(
    farBankGeo,
    new THREE.MeshStandardMaterial({
      map: textures.grassGround,
      normalMap: textures.mudNormal,
      color: 0x3b4936,
      roughness: 0.94,
    }),
  );
  farBank.position.set(-84, 0, -24);
  farBank.receiveShadow = true;
  group.add(farBank);

  // Subtle near foreground riverbank along z = +11.5..+22 (kept low so camera sightlines stay 100% clear)
  const nearBankGeo = new THREE.PlaneGeometry(86, 12, isLowGraphics ? 16 : 28, 4);
  nearBankGeo.rotateX(-Math.PI / 2);
  const nPos = nearBankGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < nPos.count; i++) {
    const nx = nPos.getX(i);
    const nz = nPos.getZ(i);
    const rise = THREE.MathUtils.clamp((nz + 5.5) / 6.5, 0, 1);
    nPos.setY(i, -0.58 + rise * 0.66 + Math.sin(nx * 0.19) * 0.12 * rise);
  }
  nearBankGeo.computeVertexNormals();
  const nearBank = new THREE.Mesh(
    nearBankGeo,
    new THREE.MeshStandardMaterial({
      map: textures.mudRoad,
      color: 0x3a372a,
      roughness: 0.95,
    }),
  );
  nearBank.position.set(-78, 0, 15.8);
  group.add(nearBank);

  // Authentic Bengali Kashful (কাশফুল) white river-bank reed plumes framing both banks & ghat
  const kashfulClumps: THREE.Group[] = [];
  for (const [kx, ky, kz, sc] of [
    [-98, -0.22, -13.6, 1.15],
    [-90, -0.18, -13.9, 1.05],
    [-81, -0.16, -13.4, 1.2],
    [-73, -0.2, -13.8, 0.98],
    [-65, -0.18, -13.2, 1.12],
    [-56, -0.16, -13.5, 1.04],
    [-47, -0.2, -12.9, 1.16],
    [-41, -0.18, -11.4, 0.96],
    // Subtle low foreground edge framing (x < -46, well below camera eye height)
    [-92, -0.32, 11.4, 0.85],
    [-76, -0.34, 11.8, 0.9],
    [-60, -0.32, 11.2, 0.82],
    [-48, -0.34, 10.9, 0.86],
    // Pond bank kashful
    [4.4, -0.25, -4.4, 0.82],
    [14.8, -0.22, -4.8, 0.88],
  ] as [number, number, number, number][]) {
    const clump = createKashfulClump(sc);
    clump.position.set(kx, ky, kz);
    addRigid(clump);
    kashfulClumps.push(clump);
  }

  // Far riverbank village huts, banana clusters, fishing net & moored country boats
  for (const [hx, hz, rot] of [
    [-86, -16.8, 0.16],
    [-67, -15.6, -0.12],
    [-50, -15.0, 0.22],
  ] as [number, number, number][]) {
    const distantHut = createTinHouse(textures, {
      width: 5.4,
      depth: 4.0,
      height: 2.6,
      hasVeranda: false,
      warmWindow: true,
      abandoned: false,
    });
    distantHut.position.set(hx, -0.15, hz);
    distantHut.rotation.y = rot;
    addRigid(distantHut, !AssetManager.getInstance().hasImportedAsset('env_tin_house'));
  }

  const shoreNet = createFishingNet(textures);
  shoreNet.position.set(-55.6, -0.26, -12.2);
  shoreNet.rotation.y = 0.32;
  addRigid(shoreNet);

  // Two idle moored wooden country boats along the riverbank & near the village ghat
  const mooredBoats: Array<{ mesh: THREE.Group; baseX: number; baseZ: number; baseRotY: number }> = [];
  for (const [bx, bz, ry] of [
    [-74.5, -11.6, 0.34],
    [-41.4, -4.4, -0.28],
  ] as [number, number, number][]) {
    const mb = createWoodenBoat(textures, false, true);
    mb.scale.setScalar(0.86);
    mb.position.set(bx, -0.46, bz);
    mb.rotation.y = ry;
    group.add(mb);
    mooredBoats.push({ mesh: mb, baseX: bx, baseZ: bz, baseRotY: ry });
  }

  // V5.4 Two distant silhouetted river fishing boats drifting slowly near the far monsoon horizon
  const distantFishingBoats: Array<{ mesh: THREE.Group; minX: number; maxX: number; z: number; speed: number }> = [];
  for (const [startX, z, speed] of [
    [-98, -10.8, 0.52],
    [-64, -9.6, -0.42],
  ] as [number, number, number][]) {
    const fb = createWoodenBoat(textures, false, false);
    fb.scale.setScalar(0.62);
    fb.position.set(startX, -0.46, z);
    fb.rotation.y = speed > 0 ? 0.04 : Math.PI - 0.04;
    group.add(fb);
    distantFishingBoats.push({ mesh: fb, minX: -112, maxX: -48, z, speed });
  }

  for (const [px, pz, h] of [
    [-96, -16.2, 10.0],
    [-82, -15.2, 10.6],
    [-70, -16.4, 9.2],
    [-58, -14.8, 10.4],
    [-46, -14.0, 9.6],
  ] as [number, number, number][]) {
    const palm = createCoconutPalm(h, textures);
    palm.position.set(px, -0.15, pz);
    addRigid(palm);
  }

  for (const [tx, tz, sc] of [
    [-90, -14.8, 1.08],
    [-74, -14.4, 0.96],
    [-61, -14.0, 1.12],
    [-44, -13.6, 0.94],
  ] as [number, number, number][]) {
    const shoreTree = createVillageTree(sc, textures);
    shoreTree.position.set(tx, -0.16, tz);
    addRigid(shoreTree);
  }

  for (const [bx, bz, sc] of [
    [-79, -14.6, 0.98],
    [-53, -14.2, 1.04],
  ] as [number, number, number][]) {
    const shoreBanana = createBananaTree(sc, textures);
    shoreBanana.position.set(bx, -0.18, bz);
    addRigid(shoreBanana);
  }

  // Lightweight animated river birds gliding across the hazy late-afternoon sky
  const birdFlock = new THREE.Group();
  const birdMat = new THREE.MeshBasicMaterial({ color: 0x1a212b, side: THREE.DoubleSide });
  const birdEntries: Array<{ grp: THREE.Group; leftW: THREE.Mesh; rightW: THREE.Mesh; speed: number; phase: number }> = [];
  const birdCount = isLowGraphics ? 6 : 11;
  for (let i = 0; i < birdCount; i++) {
    const bGrp = new THREE.Group();
    const wingGeo = new THREE.PlaneGeometry(0.44, 0.12);
    const leftW = new THREE.Mesh(wingGeo, birdMat);
    leftW.position.x = -0.22;
    const rightW = new THREE.Mesh(wingGeo, birdMat);
    rightW.position.x = 0.22;
    bGrp.add(leftW, rightW);
    bGrp.position.set(-100 + i * 7.2, 6.8 + (i % 3) * 1.45, -13.5 - (i % 4) * 2.4);
    birdFlock.add(bGrp);
    birdEntries.push({
      grp: bGrp,
      leftW,
      rightW,
      speed: 2.15 + (i % 3) * 0.45,
      phase: i * 1.15,
    });
  }
  group.add(birdFlock);

  // Weathered wooden landing pier + brick ghat steps leading into the river (x = -38 to -31)
  const ghatSteps = createGhatSteps(textures);
  ghatSteps.position.set(-36.4, 0.04, -2.55);
  addRigid(ghatSteps);

  const pierMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    normalMap: textures.woodNormal,
    roughness: 0.86,
  });
  const pierGroup = new THREE.Group();
  for (let p = 0; p < 12; p++) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.12, 3.15), pierMat);
    plank.position.set(-37.8 + p * 0.54, 0.10, 0);
    plank.receiveShadow = true;
    plank.castShadow = true;
    pierGroup.add(plank);
  }
  for (const px of [-37.6, -35.2, -32.6]) {
    for (const pz of [-1.45, 1.45]) {
      const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.3, 7), pierMat);
      piling.position.set(px, -0.55, pz);
      piling.castShadow = true;
      pierGroup.add(piling);
    }
  }
  // Pier mooring post with warm welcoming river lantern
  const pierPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.35, 7), pierMat);
  pierPost.position.set(-35.4, 1.335, -1.55);
  pierPost.castShadow = true;
  pierGroup.add(pierPost);
  const pierLantern = createHurricaneLantern(true, textures);
  pierLantern.group.position.set(-35.4, 2.25, -1.3);
  pierLantern.light.intensity = 4.2;
  pierLantern.light.distance = 15;
  pierGroup.add(pierLantern.group);
  group.add(pierGroup);

  // Hero Bangladeshi country wooden boat (sculpted hull, interior ribs, floorboards, canopy, no duplicate idle oar)
  const boat = createWoodenBoat(textures, true, false);
  boat.position.set(BOAT_DOCK_X, BOAT_DRAFT_Y, -0.45);
  boat.rotation.y = 0.08;
  group.add(boat);

  // Exact bow bench seat anchor node so Arif moves 1:1 with wave buoyancy pitch/roll/heave
  const seatAnchorNode = new THREE.Object3D();
  seatAnchorNode.position.set(1.02, 0.5, 0.0);
  boat.add(seatAnchorNode);
  boat.userData.seatAnchorNode = seatAnchorNode;

  // V5.3 Dynamic trailing V-wake + oar-entry splash droplet burst system
  const boatWake = createBoatWakeSystem(textures);
  group.add(boatWake.group);

  // Standalone travel backpack resting beside Arif inside the boat (hidden once Arif picks it up!)
  const boatBackpack = createStandaloneBackpack(textures);
  boatBackpack.position.set(0.55, 0.16, 0.34);
  boatBackpack.rotation.y = -0.45;
  boatBackpack.visible = false;
  boat.add(boatBackpack);

  // Elderly Boatman (seated rowing inside boat during opening journey, standing at pier afterward)
  const boatman = createBoatmanCharacter(textures);
  boatman.position.set(-33.8, 0.1, -1.65);
  boatman.rotation.y = 0.55;
  group.add(boatman);

  // Shared controller state on boat.userData so GameEngine drives the 6-shot river journey cleanly
  const journeyState = {
    active: false,
    boatX: BOAT_DOCK_X,
    boatZ: -0.45,
    speed: 0,
    rowPhase: 0,
    boatmanLookAtArif: 0,
    showBoatBackpack: false,
    splashPulse: 0,
  };
  boat.userData.journeyState = journeyState;

  // Rural Village Tea Stall (রহিমের চায়ের দোকান) & warm hanging tungsten light
  const teaStall = createTeaStall(textures);
  teaStall.position.set(-16, 0, -4.6);
  addRigid(teaStall);
  const teaLight = new THREE.PointLight(0xffb454, 4.2, 14, 1.6);
  teaLight.position.set(-16, 2.15, -3.4);
  group.add(teaLight);

  // Subtle lived-in Prologue villagers & animals (strictly Prologue only — absent during midnight horror chapters)
  const fisherman = createAmbientVillager(textures, 'fisherman');
  fisherman.position.set(-54.2, -0.22, -12.6);
  fisherman.rotation.y = 0.25;
  group.add(fisherman);

  const shopkeeper = createAmbientVillager(textures, 'shopkeeper');
  shopkeeper.position.set(-15.7, 0.04, -5.05);
  shopkeeper.rotation.y = 0.08;
  group.add(shopkeeper);

  const walkingVillager = createAmbientVillager(textures, 'villager');
  walkingVillager.position.set(-22.0, 0.02, -5.2);
  walkingVillager.rotation.y = Math.PI / 2;
  group.add(walkingVillager);

  // V5.4 Authentic rural Bangladeshi female villager near the tube well & elderly villager beneath the banyan
  const femaleVillager = createAmbientVillager(textures, 'female_villager');
  femaleVillager.position.set(-9.6, 0.02, -3.45);
  femaleVillager.rotation.y = 0.65;
  group.add(femaleVillager);

  const elderlyVillager = createAmbientVillager(textures, 'elderly_villager');
  elderlyVillager.position.set(-20.2, 0.02, -4.15);
  elderlyVillager.rotation.y = 0.28;
  group.add(elderlyVillager);

  const villageDog = createRestingVillageDog();
  villageDog.position.set(-13.4, 0.02, -2.85);
  villageDog.rotation.y = -0.5;
  group.add(villageDog);

  const ducks: Array<{ mesh: THREE.Group; cx: number; cz: number; rx: number; rz: number; speed: number; phase: number; waterY: number }> = [];
  for (const [cx, cz, rx, rz, speed, phase, waterY] of [
    [9.4, -3.8, 2.2, 1.1, 0.42, 0.0, -0.62],
    [11.2, -4.5, 1.9, 0.9, 0.38, 2.1, -0.62],
    [-46.5, -10.2, 2.4, 0.8, 0.35, 4.0, -0.46],
  ] as [number, number, number, number, number, number, number][]) {
    const duck = createVillageDuck();
    duck.position.set(cx, waterY + 0.02, cz);
    group.add(duck);
    ducks.push({ mesh: duck, cx, cz, rx, rz, speed, phase, waterY });
  }

  const hens: Array<{ mesh: THREE.Group; baseX: number; baseZ: number; phase: number }> = [];
  for (const [hx, hz, phase] of [
    [29.2, -2.5, 0.4],
    [30.9, -1.9, 2.3],
  ] as [number, number, number][]) {
    const hen = createVillageHen();
    hen.position.set(hx, 0.01, hz);
    group.add(hen);
    hens.push({ mesh: hen, baseX: hx, baseZ: hz, phase });
  }

  // Ancient Banyan Tree beside tea stall + Shady Village Mango/Neem Trees
  const banyan = createBanyanTree(1.08, textures);
  banyan.position.set(-22.5, 0, -5.8);
  addRigid(banyan);

  const villageTree1 = createVillageTree(1.05, textures);
  villageTree1.position.set(27.5, 0, -7.8);
  addRigid(villageTree1);

  const villageTree2 = createVillageTree(0.95, textures);
  villageTree2.position.set(-7.8, 0, -7.6);
  addRigid(villageTree2);

  // Hand-operated Tube Well, Bamboo Fences & Haystack
  const tubeWell = createTubeWell(textures);
  tubeWell.position.set(-8.5, 0, -2.9);
  addRigid(tubeWell);

  const hay1 = createHaystack(1.05, textures);
  hay1.position.set(-3.2, 0, -4.8);
  addRigid(hay1);

  const fenceLeft = createBambooFence(textures, 5.4);
  fenceLeft.position.set(-26.5, 0, -3.5);
  addRigid(fenceLeft);

  const fenceCourtyard = createBambooFence(textures, 6.2);
  fenceCourtyard.position.set(22.5, 0, -3.8);
  addRigid(fenceCourtyard);

  // Bamboo Bridge crossing the village pond (x = 9.5)
  const bridge = createBambooBridge(textures, 12.6);
  bridge.position.set(9.5, 0.18, 0);
  addRigid(bridge);
  collision.addCollider({
    id: 'pond_guard_back',
    minX: 3.5,
    maxX: 15.5,
    minZ: -3.2,
    maxZ: -1.35,
    topY: 3,
    active: true,
  });
  collision.addCollider({
    id: 'pond_guard_front',
    minX: 3.5,
    maxX: 15.5,
    minZ: 1.35,
    maxZ: 3.2,
    topY: 3,
    active: true,
  });

  // Water hyacinths floating in the pond & along river bank
  buildWaterHyacinths(scene, 9.5, -5.5, 11, 8, -0.61, isLowGraphics ? 14 : 28);
  buildWaterHyacinths(scene, 9.5, 3.2, 9, 4, -0.61, isLowGraphics ? 8 : 16);
  buildWaterHyacinths(scene, -56, -10.8, 30, 5.5, -0.44, isLowGraphics ? 10 : 22);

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
  addRigid(bgHouse, !AssetManager.getInstance().hasImportedAsset('env_tin_house'));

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
  addRigid(dadiHouse, !AssetManager.getInstance().hasImportedAsset('env_tin_house'));

  // Dadi waiting on the warm veranda courtyard
  const dadi = createDadiCharacter(textures);
  dadi.position.set(35.2, 0.45, -1.6);
  dadi.rotation.y = -0.35;
  group.add(dadi);

  // Clay pots, clay stove, hanging clothesline, bicycle & organic rain puddles
  const pots = createClayPots();
  pots.position.set(39.4, 0, -2.5);
  addRigid(pots);

  const stove = createClayStove();
  stove.position.set(30.4, 0, -2.8);
  addRigid(stove);

  const clothesline = createHangingClothes(textures);
  clothesline.position.set(26.2, 0, -3.6);
  group.add(clothesline);

  const bike = createAbandonedBicycle();
  bike.position.set(-12.6, 0, -3.2);
  bike.rotation.y = -0.3;
  addRigid(bike);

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
    addRigid(b);
  }
  for (const [tx, tz, h] of [
    [-19, -7.0, 8.8],
    [-1, -7.2, 9.2],
    [24, -7.4, 8.6],
    [41, -7.2, 9.5],
  ] as [number, number, number][]) {
    const betel = createBetelNutTree(h, textures);
    betel.position.set(tx, 0, tz);
    addRigid(betel);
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
    addRigid(palm);
  }

  // Rural paddy fields in the open lowland stretches behind the village road
  buildPaddyField(scene, textures, -14, 1, -12.5, -6.5, isLowGraphics ? 70 : 150);
  buildPaddyField(scene, textures, 17, 30, -14.5, -8.2, isLowGraphics ? 60 : 130);

  // Path-edge stones & fallen damp leaves for rich ground storytelling
  buildGroundDetails(scene, textures, -33, 44, isLowGraphics ? 30 : 65, isLowGraphics ? 50 : 110);

  // Distant Bangladeshi palm & village treeline skyline (extended across river)
  buildDistantHorizon(scene, -116, 56, -27);

  // Localized wispy ground mist over river, pond, bamboo edges & courtyard
  const mistPlanes = buildLocalizedMist(scene, textures, [
    { x: -86, y: 0.95, z: -6.8, width: 24, height: 3.2, opacity: 0.28 },
    { x: -60, y: 0.95, z: -5.5, width: 22, height: 3.1, opacity: 0.32 },
    { x: -38, y: 1.0, z: -3.5, width: 16, height: 3.3, opacity: 0.3 },
    { x: 9.5, y: 0.9, z: -4.2, width: 15, height: 3.2, opacity: 0.34 },
    { x: -18, y: 1.4, z: -8.5, width: 18, height: 3.6, opacity: 0.26 },
    { x: 26, y: 1.3, z: -8.0, width: 18, height: 3.5, opacity: 0.24 },
  ]);

  // Foreground parallax grass/bamboo silhouettes (auto-fade when Arif walks behind them)
  const foregroundMeshes = buildForegroundParallax(scene, textures, -30, 40, isLowGraphics ? 3 : 6);

  // Background bamboo clusters (extended along river shoreline too!) & swaying roadside grass
  const bambooSpots: Array<{ x: number; z: number; height?: number }> = [];
  for (let x = -102; x <= 48; x += 2.6) {
    if (x > 3 && x < 16) continue; // pond opening
    const zBase = x < -36 ? -15.8 : -12.5;
    bambooSpots.push({
      x: x + Math.sin(x) * 0.6,
      z: zBase - (Math.abs(x) % 5),
      height: 8.5 + (Math.abs(x) % 4),
    });
    if (x > 20 || x < -14) {
      bambooSpots.push({ x: x + 0.8, z: zBase - 3.0, height: 10.2 });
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

  // Pre-allocated scratch helpers (zero per-frame heap allocations)
  const boatPose: BoatWavePose = { y: BOAT_DRAFT_Y, pitch: 0, roll: 0 };
  const mooredPose: BoatWavePose = { y: -0.46, pitch: 0, roll: 0 };
  const oarTipWorld = new THREE.Vector3();
  let lastHandledSplashPulse = 0;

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
      label: { bn: 'রহিম চাচার সাথে কথা বলো (চায়ের দোকান)', en: 'Talk to Rahim Uncle (Tea Stall)' },
      isAvailable: () => true,
    },
    {
      id: 'prologue_dadi',
      position: new THREE.Vector3(35.2, 1.0, -0.6),
      radius: 3.1,
      label: { bn: 'দাদির সাথে কথা বলো', en: 'Speak with Grandmother (Dadi)' },
      isAvailable: (flags) => !flags.spokeToDadi,
    },
    {
      id: 'prologue_villager_elder',
      position: new THREE.Vector3(-20.2, 1.0, -2.2),
      radius: 2.7,
      label: { bn: 'বৃদ্ধ গ্রামবাসীর সাথে কথা বলো', en: 'Speak with Elderly Villager' },
      isAvailable: (flags) => flags.boatArrivalCompleted,
    },
    {
      id: 'prologue_villager_female',
      position: new THREE.Vector3(-9.6, 1.0, -2.0),
      radius: 2.7,
      label: { bn: 'গ্রাম্য মহিলার সাথে কথা বলো', en: 'Speak with Village Woman' },
      isAvailable: (flags) => flags.boatArrivalCompleted,
    },
    {
      id: 'prologue_villager_male',
      position: new THREE.Vector3(-22.0, 1.0, -2.3),
      radius: 2.8,
      label: { bn: 'পথচারী গ্রামবাসীর সাথে কথা বলো', en: 'Speak with Villager' },
      isAvailable: (flags) => flags.boatArrivalCompleted,
    },
  ];
  const maleVillagerInteractable = interactables[interactables.length - 1];

  group.userData.rigidBatchesRemoved = batchesRemoved;
  const landBox=new THREE.Box3().setFromObject(leftGround,true);
  const waterBox=new THREE.Box3().setFromObject(riverWater.mesh,true);
  group.userData.riverCoverage={landMinX:landBox.min.x,waterMinX:waterBox.min.x,waterMaxX:waterBox.max.x,waterY:RIVER_WATER_Y};
  return {
    group,
    spawnPos: new THREE.Vector3(-34.2, 0, 0.2),
    cameraBounds: {
      minX: -32,
      maxX: 36,
      offsetY: 2.55,
      offsetZ: 11.0,
      lookOffsetY: 1.35,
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
      { minX: -38.5, maxX: -31 },
      { minX: 3.5, maxX: 15.5 },
    ],
    grassZones: [
      { minX: -29, maxX: -21 },
      { minX: 17, maxX: 25 },
    ],
    concreteZones: [{ minX: 32, maxX: 40 }],
    waterZones: [
      { minX: -25.2, maxX: -22.8 },
      { minX: -5.2, maxX: -2.8 },
    ],
    // Covered veranda & tea stall awning shelter zones so umbrella folds smoothly under roofs!
    indoorZones: [{ minX: 31.8, maxX: 40.2 }],
    rainExclusionZones: [
      { minX: 31.6, maxX: 40.4, minZ: -7.6, maxZ: -0.6, roofY: 3.8 },
      { minX: -18.8, maxX: -13.2, minZ: -6.8, maxZ: -2.4, roofY: 3.2 },
    ],
    roofDripZones: [
      { minX: 31.8, maxX: 40.2, z: -0.7, roofY: 2.9 },
      { minX: -18.5, maxX: -13.5, z: -2.5, roofY: 2.5 },
    ],
    foliage,
    dynamicObjects: {
      riverBoat: boat,
      boatman,
      boatBackpack,
      dadi,
      verandaLantern: verandaLantern.group,
      riverWaterMesh: riverWater.mesh,
      pondWaterMesh: pondWater.mesh,
    },
    update(dt, time, playerPos) {
      // Update realistic animated river & pond water shaders + accents
      const skyBg = scene.background instanceof THREE.Color ? scene.background : undefined;
      const activeRain = journeyState.active ? 0.05 : 0.36;
      const activeWind = journeyState.active ? 0.35 : 0.58;
      riverWater.update(time, activeWind, activeRain, skyBg);
      pondWater.update(time, activeWind, activeRain, skyBg);
      riverAccents.update(dt, time, 0.082, 0.95);

      // Gentle breeze sway on Kashful white reed plumes
      for (let i = 0; i < kashfulClumps.length; i++) {
        kashfulClumps[i].rotation.z = Math.sin(time * 1.45 + i * 0.9) * 0.055;
      }

      // Animate gliding river birds across the hazy sky
      for (const b of birdEntries) {
        b.grp.position.x += b.speed * dt;
        if (b.grp.position.x > 10) b.grp.position.x = -108;
        const flap = Math.sin(time * 5.2 + b.phase) * 0.42;
        b.leftW.rotation.z = flap;
        b.rightW.rotation.z = -flap;
        b.grp.position.y += Math.sin(time * 1.4 + b.phase) * 0.004;
      }

      // Moored background boats gently bob on the same wave function
      for (let i = 0; i < mooredBoats.length; i++) {
        const mb = mooredBoats[i];
        sampleBoatWavePose(mb.baseX, mb.baseZ, time + i * 1.1, -0.46, 0.068, 0.95, 1.8, 0.72, mooredPose);
        mb.mesh.position.y = mooredPose.y;
        mb.mesh.rotation.z = mooredPose.pitch * 0.85;
        mb.mesh.rotation.x = mooredPose.roll * 0.85;
      }

      // Distant horizon fishing boats glide calmly along the river
      for (let i = 0; i < distantFishingBoats.length; i++) {
        const fb = distantFishingBoats[i];
        fb.mesh.position.x += fb.speed * dt;
        if (fb.speed > 0 && fb.mesh.position.x > fb.maxX) fb.mesh.position.x = fb.minX;
        if (fb.speed < 0 && fb.mesh.position.x < fb.minX) fb.mesh.position.x = fb.maxX;
        sampleBoatWavePose(fb.mesh.position.x, fb.z, time + i * 2.1, -0.46, 0.055, 0.95, 1.4, 0.6, mooredPose);
        fb.mesh.position.y = mooredPose.y;
        fb.mesh.rotation.z = mooredPose.pitch * 0.6;
      }

      // Boat buoyancy, trailing wake, oar splash bursts & Boatman animation
      const boatmanRig = boatman.userData.boatmanRig as
        | {
            oarBladeTip?: THREE.Object3D;
            setSeatedRowing: (seated: boolean, rowPhase?: number, lookAtArif?: number) => void;
          }
        | undefined;

      if (journeyState.active) {
        const driftZ = journeyState.boatZ + Math.sin(time * 0.65) * 0.09;
        sampleBoatWavePose(journeyState.boatX, driftZ, time, BOAT_DRAFT_Y, 0.082, 0.95, 2.2, 0.85, boatPose);
        boat.position.set(journeyState.boatX, boatPose.y, driftZ);
        boat.rotation.y = 0.02 + Math.sin(time * 0.6) * 0.015;
        // Combine wave buoyancy pitch/roll with gentle rhythmic rowing heave
        const rowHeave = Math.sin(journeyState.rowPhase) * 0.016;
        boat.rotation.z = boatPose.pitch + rowHeave;
        boat.rotation.x = boatPose.roll + Math.cos(journeyState.rowPhase) * 0.012;
        boat.updateMatrixWorld(true);
        boatBackpack.visible = journeyState.showBoatBackpack;

        // Seat boatman clearly on stern thwart facing forward (+X), visible behind canopy
        boatman.position.set(boat.position.x - 1.62, boat.position.y + 0.24, boat.position.z - 0.02);
        boatman.rotation.y = Math.PI / 2;
        boatman.rotation.z = boat.rotation.z * 0.6;
        boatmanRig?.setSeatedRowing(true, journeyState.rowPhase, journeyState.boatmanLookAtArif);

        // Trigger physical oar-blade splash burst when GameEngine signals oar dip
        if (journeyState.splashPulse !== lastHandledSplashPulse) {
          lastHandledSplashPulse = journeyState.splashPulse;
          if (boatmanRig?.oarBladeTip) {
            boatman.updateMatrixWorld(true);
            boatmanRig.oarBladeTip.getWorldPosition(oarTipWorld);
            boatWake.triggerOarSplash(oarTipWorld.x, -0.44, oarTipWorld.z);
          } else {
            boatWake.triggerOarSplash(boat.position.x - 1.15, -0.44, boat.position.z + 0.85);
          }
        }
        boatWake.update(dt, time, boat.position.x, boat.position.z, journeyState.speed, -0.46, 0.082, 0.95);
      } else {
        sampleBoatWavePose(BOAT_DOCK_X, -0.65, time, BOAT_DRAFT_Y, 0.068, 0.95, 2.2, 0.85, boatPose);
        boat.position.set(BOAT_DOCK_X, boatPose.y, -0.65);
        boat.rotation.y = 0.14;
        boat.rotation.z = boatPose.pitch;
        boat.rotation.x = boatPose.roll;
        boatBackpack.visible = false;
        boatWake.update(dt, time, -39.8, -0.65, 0, -0.46, 0.068, 0.95);

        // Boatman standing naturally at the pier gazing toward Arif when nearby
        boatman.position.set(-33.8, 0.1, -1.65);
        boatman.rotation.set(0, 0.55, 0);
        const lookBoatman =
          Math.abs(playerPos.x - -33.8) < 8
            ? THREE.MathUtils.clamp((playerPos.x - -33.8) * 0.12, -0.45, 0.45)
            : Math.sin(time * 0.5) * 0.12;
        boatmanRig?.setSeatedRowing(false, 0, lookBoatman);
      }

      // Subtle lived-in village NPC & wildlife animation (Prologue only)
      const fishRig = fisherman.userData.villagerRig as
        | { torso: THREE.Group; leftArm: THREE.Group; rightArm: THREE.Group; head: THREE.Group }
        | undefined;
      if (fishRig) {
        fishRig.torso.rotation.x = 0.22 + Math.sin(time * 1.4) * 0.06;
        fishRig.leftArm.rotation.x = -0.48 + Math.sin(time * 2.1) * 0.18;
        fishRig.rightArm.rotation.x = -0.42 + Math.cos(time * 2.1) * 0.16;
      }

      const shopRig = shopkeeper.userData.villagerRig as
        | { head: THREE.Group; rightArm: THREE.Group }
        | undefined;
      if (shopRig) {
        shopRig.rightArm.rotation.x = -0.45 + Math.sin(time * 2.4) * 0.14;
        const lookShop = Math.abs(playerPos.x - -15.7) < 8 ? THREE.MathUtils.clamp((playerPos.x - -15.7) * 0.1, -0.5, 0.5) : Math.sin(time * 0.55) * 0.25;
        shopRig.head.rotation.y = THREE.MathUtils.damp(shopRig.head.rotation.y, lookShop, 4, dt);
      }

      const femRig = femaleVillager.userData.villagerRig as { head: THREE.Group; rightArm: THREE.Group; torso: THREE.Group } | undefined;
      if (femRig) {
        femRig.rightArm.rotation.x = -0.35 + Math.sin(time * 2.5) * 0.14;
        femRig.head.rotation.y = Math.sin(time * 0.55) * 0.18;
        femRig.torso.position.y = 0.86 + Math.sin(time * 1.8) * 0.008;
      }
      const elderRig = elderlyVillager.userData.villagerRig as { head: THREE.Group; torso: THREE.Group } | undefined;
      if (elderRig) {
        const lookElder = Math.abs(playerPos.x - -20.2) < 9 ? THREE.MathUtils.clamp((playerPos.x - -20.2) * 0.1, -0.45, 0.45) : Math.sin(time * 0.32) * 0.16;
        elderRig.head.rotation.y = THREE.MathUtils.damp(elderRig.head.rotation.y, lookElder, 2.4, dt);
        elderRig.torso.rotation.x = 0.08 + Math.sin(time * 1.1) * 0.015;
      }
      const dadiRig = dadi.userData.dadiRig as { head: THREE.Group; torso: THREE.Group } | undefined;
      if (dadiRig) {
        const lookDadi = Math.abs(playerPos.x - 16.5) < 10 ? THREE.MathUtils.clamp((playerPos.x - 16.5) * 0.1, -0.48, 0.48) : Math.sin(time * 0.4) * 0.12;
        dadiRig.head.rotation.y = THREE.MathUtils.damp(dadiRig.head.rotation.y, lookDadi, 2.8, dt);
        dadiRig.torso.rotation.x = 0.07 + Math.sin(time * 1.25) * 0.016;
      }

      // Calm distant villager strolling slowly along the far background verge (-26 to -4)
      const walkCycle = time * 0.16;
      const walkPhase = (Math.sin(walkCycle) + 1) * 0.5;
      const prevVX = walkingVillager.position.x;
      const nextVX = THREE.MathUtils.lerp(-26.5, -5.0, walkPhase);
      walkingVillager.position.x = nextVX;
      maleVillagerInteractable.position.x = nextVX;
      const vDir = nextVX >= prevVX ? 1 : -1;
      walkingVillager.rotation.y = vDir > 0 ? Math.PI / 2 : -Math.PI / 2;
      const walkRig = walkingVillager.userData.villagerRig as
        | { leftArm: THREE.Group; rightArm: THREE.Group; leftLeg: THREE.Group; rightLeg: THREE.Group }
        | undefined;
      if (walkRig) {
        const sw = Math.sin(time * 4.2) * 0.34;
        walkRig.leftArm.rotation.x = sw;
        walkRig.rightArm.rotation.x = -sw;
        walkRig.leftLeg.rotation.x = -sw * 0.6;
        walkRig.rightLeg.rotation.x = sw * 0.6;
      }

      // Village ducks gliding calmly on the pond & river edge
      for (const d of ducks) {
        const a = time * d.speed + d.phase;
        const nx = d.cx + Math.cos(a) * d.rx;
        const nz = d.cz + Math.sin(a) * d.rz;
        const dx = -Math.sin(a) * d.rx;
        const dz = Math.cos(a) * d.rz;
        const wy = sampleWaterHeight(nx, nz, time, 0.025, 0.3);
        d.mesh.position.set(nx, d.waterY + 0.02 + wy, nz);
        d.mesh.rotation.y = Math.atan2(dx, dz);
        d.mesh.rotation.x = Math.sin(time * 2.6 + d.phase) * 0.06;
      }

      // Village hens pecking gently near Dadi's courtyard
      for (const h of hens) {
        const peck = Math.max(0, Math.sin(time * 2.3 + h.phase) - 0.55) * 1.4;
        h.mesh.position.x = h.baseX + Math.sin(time * 0.45 + h.phase) * 0.55;
        h.mesh.position.z = h.baseZ + Math.cos(time * 0.38 + h.phase) * 0.35;
        h.mesh.rotation.y = Math.cos(time * 0.45 + h.phase) > 0 ? 0.5 : -1.8;
        h.mesh.rotation.x = peck * 0.5;
      }

      // Resting village dog breathing gently near tea stall
      villageDog.scale.y = 1 + Math.sin(time * 1.9) * 0.03;

      // Natural subtle village NPC routine for Dadi waiting on veranda
      dadi.position.y = 0.45 + Math.sin(time * 1.8) * 0.012;
      dadi.rotation.y =
        Math.abs(playerPos.x - 35.2) < 9
          ? THREE.MathUtils.damp(dadi.rotation.y, Math.atan2(playerPos.x - 35.2, playerPos.z - -1.6), 3.5, dt)
          : -0.35 + Math.sin(time * 0.42) * 0.12;

      pierLantern.light.intensity = 4.0 + Math.sin(time * 6.4) * 0.3;
      teaLight.intensity = 4.0 + Math.sin(time * 9.5) * 0.25;
      verandaLantern.light.intensity = 5.4 + Math.sin(time * 7.2) * 0.38;
    },
  };
}
