import * as THREE from 'three';
import { createNishiCharacter } from '../assets/CharacterBuilder';
import {
  buildDistantHorizon,
  buildFireflies,
  buildForegroundParallax,
  buildGroundDetails,
  buildInstancedBambooGrove,
  buildInstancedGrass,
  buildLocalizedMist,
  buildOrganicTerrain,
  createFoliageAnimator,
} from '../assets/EnvironmentBuilder';
import {
  createBambooFence,
  createBananaTree,
  createBetelNutTree,
  createClayPots,
  createClayStove,
  createHangingClothes,
  createHurricaneLantern,
  createMosquitoNetBed,
  createPuddle,
  createTubeWell,
} from '../assets/ProceduralModels';
import { LevelBuildResult, LevelBuilderDeps, LevelInteractable } from './LevelTypes';

/**
 * CHAPTER 1 — প্রথম ডাক (The First Call)
 * Midnight inside Dadi's corrugated tin-roof rural home -> Collect Lantern, Matches, Kerosene ->
 * Read Diary -> Investigate rattling Window (shadow passes outside!) ->
 * Solve Clay-Pot Symbol Puzzle for Backyard Key -> Unlock Rear Wooden Door ->
 * Discover Wet Footprints in the muddy backyard -> Follow trail into the Bamboo Forest.
 */
export function buildChapter1Level(deps: LevelBuilderDeps): LevelBuildResult {
  const { scene, textures, collision, isLowGraphics } = deps;
  const group = new THREE.Group();
  scene.add(group);

  collision.reset({ minX: -11.4, maxX: 34.5, minZ: -2.4, maxZ: 2.2 });

  // Materials with PBR normal & roughness maps
  const floorWoodMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    normalMap: textures.woodNormal,
    color: 0x4b3828,
    roughness: 0.85,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    map: textures.wovenBambooWall,
    normalMap: textures.wovenBambooNormal,
    color: 0x6f6250,
    roughness: 0.9,
  });
  const tinMat = new THREE.MeshStandardMaterial({
    map: textures.corrugatedTin,
    normalMap: textures.corrugatedTinNormal,
    roughnessMap: textures.corrugatedTinRoughness,
    roughness: 0.62,
    metalness: 0.52,
  });
  const furnMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    normalMap: textures.woodNormal,
    color: 0x5c3e26,
    roughness: 0.78,
  });

  // ===== HOUSE INTERIOR (x = -12 to +11) =====
  const houseFloor = new THREE.Mesh(new THREE.BoxGeometry(23, 0.25, 6.2), floorWoodMat);
  houseFloor.position.set(-0.5, -0.125, -0.2);
  houseFloor.receiveShadow = true;
  group.add(houseFloor);

  // Back wall with a real cut-out window opening around x = +2.5
  const backWallLeft = new THREE.Mesh(new THREE.BoxGeometry(13.2, 4.2, 0.25), wallMat);
  backWallLeft.position.set(-5.4, 2.1, -3.1);
  backWallLeft.receiveShadow = true;
  group.add(backWallLeft);

  const backWallRight = new THREE.Mesh(new THREE.BoxGeometry(7.2, 4.2, 0.25), wallMat);
  backWallRight.position.set(7.4, 2.1, -3.1);
  backWallRight.receiveShadow = true;
  group.add(backWallRight);

  const winBottom = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.25, 0.25), wallMat);
  winBottom.position.set(2.5, 0.625, -3.1);
  group.add(winBottom);
  const winTop = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.35, 0.25), wallMat);
  winTop.position.set(2.5, 3.525, -3.1);
  group.add(winTop);

  // Window wooden bars (so player can see Nishi's shadow glide past outside!)
  for (let i = -2; i <= 2; i++) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.65, 6), furnMat);
    bar.position.set(2.5 + i * 0.45, 2.05, -3.05);
    group.add(bar);
  }
  // Subtle moonlight rim outside window
  const windowMoon = new THREE.SpotLight(0x829cb0, 4.5, 12, Math.PI / 4, 0.6, 1.4);
  windowMoon.position.set(2.5, 3.4, -6.2);
  windowMoon.target.position.set(2.5, 0.6, 0.5);
  group.add(windowMoon);
  group.add(windowMoon.target);

  // Left end wall
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.2, 6.4), wallMat);
  leftWall.position.set(-12, 2.1, -0.2);
  group.add(leftWall);

  // Corrugated tin ceiling slope
  const roof = new THREE.Mesh(new THREE.BoxGeometry(24, 0.14, 7.6), tinMat);
  roof.position.set(-0.5, 4.35, -0.3);
  roof.rotation.x = 0.12;
  group.add(roof);

  // Right partition wall with Rear Wooden Door (x = 11.0)
  const rightWallTop = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.7, 6.4), wallMat);
  rightWallTop.position.set(11.0, 3.35, -0.2);
  group.add(rightWallTop);
  const rightWallBack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.5, 2.5), wallMat);
  rightWallBack.position.set(11.0, 1.25, -2.05);
  group.add(rightWallBack);
  const rightWallFront = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.5, 1.9), wallMat);
  rightWallFront.position.set(11.0, 1.25, 2.05);
  group.add(rightWallFront);

  // Swinging Rear Wooden Door (blocks exit until unlocked!)
  const backDoorPivot = new THREE.Group();
  backDoorPivot.position.set(11.0, 0, -0.8);
  group.add(backDoorPivot);
  const backDoorPanel = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.45, 1.85), furnMat);
  backDoorPanel.position.set(0, 1.225, 0.92);
  backDoorPivot.add(backDoorPanel);

  // Locked door collider (deactivated once unlocked)
  collision.addCollider({
    id: 'house_back_door',
    minX: 10.6,
    maxX: 11.4,
    minZ: -3.2,
    maxZ: 3.2,
    topY: 4,
    active: true,
  });

  // ===== INTERIOR PROPS & COLLECTIBLES =====
  // 1. Arif's wooden bed with mosquito net (মশারি টানানো খাট) (x = -9.5)
  const mosquitoBed = createMosquitoNetBed(textures);
  mosquitoBed.position.set(-9.5, 0, -1.75);
  group.add(mosquitoBed);

  // Authentic Bengali wall calendar & framed family photo on the woven bamboo wall
  const calendarMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.68, 0.92),
    new THREE.MeshStandardMaterial({ map: textures.bengaliCalendar, roughness: 0.85 }),
  );
  calendarMesh.position.set(-6.9, 2.25, -2.95);
  group.add(calendarMesh);

  const familyPhotoFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.66, 0.84, 0.05),
    furnMat,
  );
  familyPhotoFrame.position.set(-3.8, 2.2, -2.96);
  group.add(familyPhotoFrame);
  const familyPhoto = new THREE.Mesh(
    new THREE.PlaneGeometry(0.56, 0.72),
    new THREE.MeshStandardMaterial({ map: textures.familyPhotoTex, roughness: 0.72 }),
  );
  familyPhoto.position.set(-3.8, 2.2, -2.92);
  group.add(familyPhoto);

  // 2. Wooden table with Hurricane Lantern (x = -5.8)
  const table = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.82, 0.95), furnMat);
  table.position.set(-5.8, 0.41, -1.9);
  group.add(table);
  const pickupLantern = createHurricaneLantern(true);
  pickupLantern.group.position.set(-5.8, 0.82, -1.85);
  pickupLantern.light.intensity = 1.6; // faint glowing ember guides player's eye
  pickupLantern.light.distance = 6.5;
  group.add(pickupLantern.group);

  // 3. Wooden shelf with Matchbox (x = -2.2)
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.1, 0.65), furnMat);
  shelf.position.set(-2.2, 0.55, -2.35);
  group.add(shelf);
  const matchboxMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.08, 0.16),
    new THREE.MeshStandardMaterial({ color: 0xb57a3c, emissive: 0x3a2008, roughness: 0.7 }),
  );
  matchboxMesh.position.set(-2.2, 1.15, -2.25);
  group.add(matchboxMesh);

  // 4. Kerosene bottle near rustic clay stove (x = -0.2)
  const keroseneMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.11, 0.36, 10),
    new THREE.MeshStandardMaterial({
      color: 0x6ea2bd,
      emissive: 0x163142,
      roughness: 0.25,
      metalness: 0.15,
    }),
  );
  keroseneMesh.position.set(-0.2, 0.18, -2.2);
  group.add(keroseneMesh);

  // 5. Old wooden trunk with Dadi's Diary (x = 5.4)
  const trunk = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.62, 0.85), furnMat);
  trunk.position.set(5.4, 0.31, -2.1);
  group.add(trunk);
  const diaryMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.34, 0.07, 0.44),
    new THREE.MeshStandardMaterial({ color: 0x6e3124, emissive: 0x220c08, roughness: 0.8 }),
  );
  diaryMesh.position.set(5.4, 0.66, -2.05);
  group.add(diaryMesh);

  // 6. Terracotta Clay Pots hiding the Backyard Key (x = 8.4)
  const clayPots = createClayPots();
  clayPots.position.set(8.4, 0, -2.1);
  group.add(clayPots);

  // Soft interior fill lamp near bed so player isn't blind before lighting the lantern
  const faintMoonFill = new THREE.PointLight(0x6e8da6, 1.45, 11, 1.5);
  faintMoonFill.position.set(-6.5, 2.7, 0.4);
  group.add(faintMoonFill);

  // Window shadow figure (glides past outside the window when player inspects it!)
  const windowShadow = createNishiCharacter(textures);
  windowShadow.root.position.set(0.2, 0, -4.6);
  windowShadow.root.visible = false;
  group.add(windowShadow.root);

  // ===== BACKYARD COURTYARD & BAMBOO FOREST ENTRANCE (x = 11 to 38) =====
  const yardGround = buildOrganicTerrain(textures, {
    width: 44,
    depth: 48,
    centerX: 32,
    centerZ: -4,
    wetness: 0.65,
    segmentsX: isLowGraphics ? 28 : 44,
    segmentsZ: isLowGraphics ? 16 : 24,
  });
  group.add(yardGround);

  const yardFence = createBambooFence(textures, 5.5);
  yardFence.position.set(16.2, 0, -3.9);
  group.add(yardFence);

  // Wet barefoot footprints trail in the muddy backyard (x = 14 to 29)
  const fpMat = new THREE.MeshBasicMaterial({
    map: textures.footprintsDecal,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  for (let fx = 14.5; fx <= 29; fx += 2.6) {
    const fp = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.78), fpMat);
    fp.rotation.x = -Math.PI / 2;
    fp.position.set(fx, 0.02, Math.sin(fx * 0.4) * 0.35);
    group.add(fp);
  }

  // Backyard props: tube well, clay stove, clothesline, puddles, betel nut & banana trees
  const yardWell = createTubeWell();
  yardWell.position.set(18.5, 0, -3.1);
  group.add(yardWell);

  const yardStove = createClayStove();
  yardStove.position.set(13.2, 0, -2.6);
  group.add(yardStove);

  const yardClothes = createHangingClothes(textures);
  yardClothes.position.set(22.2, 0, -3.4);
  group.add(yardClothes);

  const yardPuddle = createPuddle(1.6, 0.9);
  yardPuddle.position.set(16.2, 0.018, 0.9);
  group.add(yardPuddle);

  const betel1 = createBetelNutTree(8.6);
  betel1.position.set(20.5, 0, -5.2);
  group.add(betel1);

  const b1 = createBananaTree(1.05);
  b1.position.set(14.5, 0, -4.5);
  group.add(b1);
  const b2 = createBananaTree(1.1);
  b2.position.set(25.5, 0, -4.4);
  group.add(b2);

  // Warning signboard at bamboo forest entrance
  const warnPost = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.8, 6), furnMat);
  warnPost.position.set(29.8, 0.9, -2.5);
  group.add(warnPost);
  const warnSign = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 0.68, 0.08),
    new THREE.MeshStandardMaterial({ map: textures.forestWarnSign, roughness: 0.7 }),
  );
  warnSign.position.set(29.8, 1.75, -2.42);
  group.add(warnSign);

  // Bamboo forest wall beginning at x = 24+
  const bamSpots: Array<{ x: number; z: number; height?: number }> = [];
  for (let i = 0; i < (isLowGraphics ? 55 : 110); i++) {
    const x = 14 + ((i * 2.9) % 28);
    const z = i % 3 === 0 ? 3.2 + (i % 4) : -4.8 - ((i * 1.9) % 10);
    bamSpots.push({ x, z, height: 8 + (i % 5) * 1.2 });
  }
  buildGroundDetails(scene, textures, 12.5, 36, isLowGraphics ? 20 : 42, isLowGraphics ? 36 : 75);
  buildDistantHorizon(scene, -16, 48, -25);
  const mistPlanes = buildLocalizedMist(scene, textures, [
    { x: 18, y: 1.15, z: -5.5, width: 15, height: 3.3, opacity: 0.34 },
    { x: 30, y: 1.25, z: -6.5, width: 16, height: 3.6, opacity: 0.36 },
  ]);
  const foregroundMeshes = buildForegroundParallax(scene, textures, 14, 36, isLowGraphics ? 4 : 8);

  const bamboo = buildInstancedBambooGrove(scene, textures, bamSpots);
  const grass = buildInstancedGrass(scene, 12, 38, isLowGraphics ? 100 : 220, [
    [-5.5, -2.2],
    [2.0, 4.5],
  ]);
  const fireflies = buildFireflies(scene, 13, 36, isLowGraphics ? 16 : 36);
  const foliage = createFoliageAnimator(
    bamboo.culmMesh,
    bamboo.baseTransforms,
    grass,
    fireflies.points,
    fireflies.basePositions,
    { foregroundMeshes, mistPlanes },
  );

  // Interactables list for Chapter 1
  const interactables: LevelInteractable[] = [
    {
      id: 'ch1_lantern',
      position: new THREE.Vector3(-5.8, 0.9, -1.2),
      radius: 2.2,
      label: { bn: 'হারিকেনটি নাও', en: 'Pick up Hurricane Lantern' },
      isAvailable: (f) => !f.gotLantern,
    },
    {
      id: 'ch1_matches',
      position: new THREE.Vector3(-2.2, 1.0, -1.4),
      radius: 2.2,
      label: { bn: 'দেশলাই নাও', en: 'Take Matchbox' },
      isAvailable: (f) => !f.gotMatches,
    },
    {
      id: 'ch1_kerosene',
      position: new THREE.Vector3(-0.2, 0.7, -1.4),
      radius: 2.2,
      label: { bn: 'কেরোসিন তেল নাও', en: 'Take Kerosene Bottle' },
      isAvailable: (f) => !f.gotKerosene,
    },
    {
      id: 'ch1_window',
      position: new THREE.Vector3(2.5, 1.2, -1.6),
      radius: 2.3,
      label: { bn: 'জানালা দিয়ে বাইরে তাকাও', en: 'Look Outside the Window' },
      isAvailable: (f) => f.lanternLit && !f.checkedWindow,
    },
    {
      id: 'ch1_diary',
      position: new THREE.Vector3(5.4, 0.8, -1.4),
      radius: 2.2,
      label: { bn: 'পুরোনো ডায়েরি পড়ো', en: 'Read Old Diary' },
      isAvailable: (f) => f.lanternLit,
    },
    {
      id: 'ch1_clay_pots',
      position: new THREE.Vector3(8.4, 0.7, -1.4),
      radius: 2.3,
      label: { bn: 'মাটির কলসের তালা পরীক্ষা করো', en: 'Inspect Clay Pot Seal' },
      isAvailable: (f) => f.lanternLit && !f.foundBackyardKey,
    },
    {
      id: 'ch1_back_door',
      position: new THREE.Vector3(10.3, 1.1, 0.1),
      radius: 2.4,
      label: { bn: 'পেছনের কাঠের দরজা খোলো', en: 'Unlock Backyard Door' },
      isAvailable: (f) => !f.unlockedBackDoor,
    },
    {
      id: 'ch1_footprints',
      position: new THREE.Vector3(16.8, 0.4, 0.1),
      radius: 2.6,
      label: { bn: 'কাদায় ভেজা পায়ের ছাপ দেখো', en: 'Inspect Wet Footprints' },
      isAvailable: (f) => f.unlockedBackDoor && !f.examinedFootprints,
    },
    {
      id: 'ch1_forest_gate',
      position: new THREE.Vector3(31.5, 1.0, 0.0),
      radius: 3.0,
      label: { bn: 'বাঁশবনের পথে প্রবেশ করো', en: 'Enter the Bamboo Forest' },
      isAvailable: (f) => f.examinedFootprints,
    },
  ];

  let windowShadowAnim = 0;

  return {
    group,
    spawnPos: new THREE.Vector3(-9.5, 0, -0.4),
    cameraBounds: {
      minX: -6.5,
      maxX: 29,
      offsetY: 2.8,
      offsetZ: 8.6,
      lookOffsetY: 1.45,
    },
    weather: {
      rainIntensity: 0.48,
      windStrength: 0.65,
      fogColor: 0x091320,
      fogDensity: 0.032,
      lightningEnabled: true,
      skyColor: 0x060d17,
    },
    ambienceMode: 'house',
    interactables,
    safeZones: [{ minX: -12, maxX: 10.8 }],
    woodZones: [{ minX: -12, maxX: 11 }],
    indoorZones: [{ minX: -12, maxX: 11 }],
    foliage,
    dynamicObjects: {
      pickupLantern: pickupLantern.group,
      matchboxMesh,
      keroseneMesh,
      backDoorPivot,
      windowShadow: windowShadow.root,
    },
    update(dt, _time, _playerPos, flags) {
      pickupLantern.group.visible = !flags.gotLantern;
      matchboxMesh.visible = !flags.gotMatches;
      keroseneMesh.visible = !flags.gotKerosene;

      // Smoothly swing open rear door once unlocked
      const targetDoorRot = flags.unlockedBackDoor ? -1.45 : 0;
      backDoorPivot.rotation.y = THREE.MathUtils.damp(backDoorPivot.rotation.y, targetDoorRot, 5.5, dt);

      // Animate window shadow passing outside right after window check
      if (flags.checkedWindow && windowShadowAnim < 2.2) {
        windowShadowAnim += dt;
        windowShadow.root.visible = windowShadowAnim < 2.0;
        windowShadow.root.position.x = 0.4 + windowShadowAnim * 2.4;
      } else {
        windowShadow.root.visible = false;
      }
    },
  };
}
