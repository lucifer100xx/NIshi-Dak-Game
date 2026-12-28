import * as THREE from 'three';
import { batchStaticProp } from '../assets/StaticPropBatch';
import {
  createClosedUmbrellaStand,
  createNishiCharacter,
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
  createFoliageAnimator,
} from '../assets/EnvironmentBuilder';
import {
  createBambooFence,
  createBananaTree,
  createBedBeddingDetails,
  createBetelNutTree,
  createCeilingFan,
  createClayPots,
  createClayStove,
  createHangingClothes,
  createHurricaneLantern,
  createMosquitoNetBed,
  createPuddle,
  createTubeWell,
  createWovenMat,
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
  // Only explicitly audited, rigid props. No actor, animated foliage, imported model, gate or puzzle mesh.
  let batchesRemoved = 0;
  const addRigid = (prop: THREE.Group) => {
    group.add(prop);
    batchesRemoved += batchStaticProp(prop).merged;
  };

  collision.reset({ minX: -11.4, maxX: 34.5, minZ: -2.4, maxZ: 2.2 });

  // Materials with PBR normal & roughness maps (properly scaled repeats for large interior surfaces)
  const floorWoodMap = textures.woodPlank.clone();
  floorWoodMap.needsUpdate = true;
  floorWoodMap.repeat.set(6, 2);
  const floorWoodMat = new THREE.MeshStandardMaterial({
    map: floorWoodMap,
    normalMap: textures.woodNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    color: 0x3b2c20,
    roughness: 0.9,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    map: textures.wovenBambooWall,
    normalMap: textures.wovenBambooNormal,
    color: 0x5c5040,
    roughness: 0.94,
  });
  const tinMat = new THREE.MeshStandardMaterial({
    map: textures.corrugatedTin,
    normalMap: textures.corrugatedTinNormal,
    roughnessMap: textures.corrugatedTinRoughness,
    roughness: 0.68,
    metalness: 0.46,
  });
  const furnMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    normalMap: textures.woodNormal,
    color: 0x4f3520,
    roughness: 0.82,
  });

  // ===== HOUSE INTERIOR (x = -12 to +11) =====
  const houseFloor = new THREE.Mesh(new THREE.BoxGeometry(23, 0.25, 6.2), floorWoodMat);
  houseFloor.position.set(-0.5, -0.125, -0.2);
  houseFloor.receiveShadow = true;
  group.add(houseFloor);

  // Wooden ceiling beams & baseboard trim for authentic rural craftsmanship
  for (let bx = -10.5; bx <= 10.5; bx += 4.2) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 6.3), furnMat);
    beam.position.set(bx, 4.1, -0.2);
    group.add(beam);
  }
  const baseboard = new THREE.Mesh(new THREE.BoxGeometry(23, 0.18, 0.12), furnMat);
  baseboard.position.set(-0.5, 0.09, -2.96);
  group.add(baseboard);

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
  // Hinged wooden window shutters + wind-swaying woven cotton curtains
  const leftShutterPivot = new THREE.Group();
  leftShutterPivot.position.set(1.22, 2.05, -2.96);
  const shutterGeo = new THREE.BoxGeometry(1.25, 1.56, 0.06);
  const leftShutter = new THREE.Mesh(shutterGeo, furnMat);
  leftShutter.position.x = 0.62;
  leftShutterPivot.add(leftShutter);
  group.add(leftShutterPivot);

  const rightShutterPivot = new THREE.Group();
  rightShutterPivot.position.set(3.78, 2.05, -2.96);
  const rightShutter = new THREE.Mesh(shutterGeo, furnMat);
  rightShutter.position.x = -0.62;
  rightShutterPivot.add(rightShutter);
  group.add(rightShutterPivot);

  const curtainMat = new THREE.MeshStandardMaterial({
    color: 0xa69c88,
    normalMap: textures.clothNormal,
    roughness: 0.9,
    side: THREE.DoubleSide,
  });
  const leftCurtain = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 1.62, 3, 6), curtainMat);
  leftCurtain.position.set(1.42, 2.04, -2.88);
  group.add(leftCurtain);
  const rightCurtain = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 1.62, 3, 6), curtainMat);
  rightCurtain.position.set(3.58, 2.04, -2.88);
  group.add(rightCurtain);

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
  // 1. Arif's wooden bed with mosquito net (মশারি টানানো খাট) + folded kantha & bolster pillow (x = -9.5)
  const mosquitoBed = createMosquitoNetBed(textures);
  mosquitoBed.position.set(-9.5, 0, -1.75);
  group.add(mosquitoBed);
  const bedding = createBedBeddingDetails(textures);
  bedding.position.set(-9.5, 0, -1.75);
  addRigid(bedding);

  // Handwoven Bangladeshi Shital Pati floor mat (শীতল পাটি) & classic 3-blade ceiling fan
  const floorMat = createWovenMat(textures);
  floorMat.position.set(-3.3, 0.015, 0.35);
  floorMat.rotation.y = 0.06;
  addRigid(floorMat);

  const ceilingFan = createCeilingFan();
  ceilingFan.group.position.set(-2.5, 4.18, -0.35);
  group.add(ceilingFan.group);
  let fanSpinSpeed = 0;

  // Soft volumetric window moonlight beam entering through the barred wooden window (x = 2.5)
  const windowBeamMat = new THREE.MeshBasicMaterial({
    color: 0x8bb0d0,
    transparent: true,
    opacity: 0.11,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const windowBeam = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 3.6), windowBeamMat);
  windowBeam.position.set(2.5, 1.55, -1.65);
  windowBeam.rotation.x = -0.62;
  group.add(windowBeam);

  // Non-blocking furniture solid-back colliders (preserve 100% access to all 3 hiding spots & interactables!)
  collision.addCollider({
    id: 'ch1_table_solid',
    minX: -6.55,
    maxX: -5.05,
    minZ: -2.42,
    maxZ: -1.72,
    topY: 0.9,
    active: true,
  });
  collision.addCollider({
    id: 'ch1_shelf_solid',
    minX: -2.85,
    maxX: -1.55,
    minZ: -2.75,
    maxZ: -2.02,
    topY: 1.2,
    active: true,
  });
  collision.addCollider({
    id: 'ch1_trunk_solid',
    minX: 4.72,
    maxX: 6.08,
    minZ: -2.55,
    maxZ: -1.82,
    topY: 0.7,
    active: true,
  });

  // Authentic weathered Bengali wall calendar & framed family photo on the woven bamboo wall
  const calendarMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.64, 0.86),
    new THREE.MeshStandardMaterial({
      map: textures.bengaliCalendar,
      color: 0xa69b86,
      roughness: 0.94,
      metalness: 0.0,
    }),
  );
  calendarMesh.position.set(-6.9, 2.22, -2.95);
  group.add(calendarMesh);

  const familyPhotoFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.66, 0.84, 0.05),
    furnMat,
  );
  familyPhotoFrame.position.set(-3.8, 2.2, -2.96);
  group.add(familyPhotoFrame);
  const familyPhoto = new THREE.Mesh(
    new THREE.PlaneGeometry(0.56, 0.72),
    new THREE.MeshStandardMaterial({ map: textures.familyPhotoTex, color: 0xb8ad9c, roughness: 0.84 }),
  );
  familyPhoto.position.set(-3.8, 2.2, -2.92);
  group.add(familyPhoto);

  // 2. Wooden table with realistic top + 4 legs and Hurricane Lantern (x = -5.8)
  const tableTop = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.09, 0.96), furnMat);
  tableTop.position.set(-5.8, 0.78, -1.9);
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;
  group.add(tableTop);
  for (const lx of [-0.66, 0.66]) {
    for (const lz of [-0.38, 0.38]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.74, 0.08), furnMat);
      leg.position.set(-5.8 + lx, 0.37, -1.9 + lz);
      leg.castShadow = true;
      group.add(leg);
    }
  }
  const pickupLantern = createHurricaneLantern(true);
  pickupLantern.group.position.set(-5.8, 0.83, -1.85);
  pickupLantern.light.intensity = 1.85; // warm ember guides player's eye
  pickupLantern.light.distance = 7.2;
  group.add(pickupLantern.group);

  // 3. Wooden shelf with Matchbox (x = -2.2)
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.1, 0.65), furnMat);
  shelf.position.set(-2.2, 0.55, -2.35);
  shelf.castShadow = true;
  shelf.receiveShadow = true;
  group.add(shelf);
  const matchboxMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.08, 0.16),
    new THREE.MeshStandardMaterial({ color: 0xb57a3c, emissive: 0x3a2008, roughness: 0.7 }),
  );
  matchboxMesh.position.set(-2.2, 1.15, -2.25);
  group.add(matchboxMesh);

  // Stacked Bengali hardcover books & small brass bowl on shelf/table for lived-in warmth
  for (const [bx, by, bz, bw, bh, bd, col] of [
    [-1.82, 1.15, -2.42, 0.24, 0.05, 0.18, 0x5c2b26],
    [-1.81, 1.2, -2.41, 0.22, 0.045, 0.16, 0x2c4237],
    [-6.26, 0.85, -2.02, 0.26, 0.045, 0.19, 0x3b354a],
  ] as [number, number, number, number, number, number, number][]) {
    const book = new THREE.Mesh(
      new THREE.BoxGeometry(bw, bh, bd),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.84 }),
    );
    book.position.set(bx, by, bz);
    book.castShadow = true;
    group.add(book);
  }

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

  // V5.1 Residence Daily-Life Props:
  // a) Placed canvas backpack resting visibly beside Arif's wooden bed (hidden automatically whenever Arif wears it!)
  const homeBackpack = createStandaloneBackpack(textures);
  homeBackpack.position.set(-7.65, 0.02, -1.88);
  homeBackpack.rotation.y = 0.42;
  group.add(homeBackpack);

  // V5.2 Interactive Hiding Props & Spots (Chapter 1 — Wardrobe, Under Bed, Backyard Bamboo Thicket)
  const wardrobeGroup = new THREE.Group();
  wardrobeGroup.position.set(6.95, 0, -2.42);
  const wardBody = new THREE.Mesh(new THREE.BoxGeometry(1.38, 2.28, 0.72), furnMat);
  wardBody.position.y = 1.14;
  wardBody.castShadow = true;
  wardBody.receiveShadow = true;
  wardrobeGroup.add(wardBody);
  const wardCrown = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.12, 0.78), furnMat);
  wardCrown.position.y = 2.31;
  wardrobeGroup.add(wardCrown);
  const wardSlitMat = new THREE.MeshStandardMaterial({ color: 0x160f0a, roughness: 0.95 });
  const wardGap = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.98, 0.04), wardSlitMat);
  wardGap.position.set(0, 1.12, 0.36);
  wardrobeGroup.add(wardGap);
  for (const hx of [-0.14, 0.14]) {
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.014, 0.14, 6),
      new THREE.MeshStandardMaterial({ color: 0x9b824e, roughness: 0.35, metalness: 0.8 }),
    );
    handle.position.set(hx, 1.15, 0.38);
    wardrobeGroup.add(handle);
  }
  group.add(wardrobeGroup);

  collision.addHidingSpot({
    id: 'ch1_hide_bed',
    label: { bn: 'খাটের নিচে লুকাও', en: 'Hide Under the Wooden Bed' },
    type: 'enclosed',
    triggerX: -9.5,
    triggerZ: -0.9,
    triggerRadius: 1.9,
    hideX: -9.5,
    hideZ: -1.65,
    exitX: -9.2,
    exitZ: -0.35,
    peekDir: 1,
  });

  collision.addHidingSpot({
    id: 'ch1_hide_wardrobe',
    label: { bn: 'কাঠের আলমারির ভেতর লুকাও', en: 'Hide Inside Wooden Wardrobe' },
    type: 'enclosed',
    triggerX: 6.95,
    triggerZ: -1.35,
    triggerRadius: 1.9,
    hideX: 6.95,
    hideZ: -2.02,
    exitX: 6.95,
    exitZ: -0.85,
    peekDir: -1,
  });

  collision.addHidingSpot({
    id: 'ch1_hide_yard_bamboo',
    label: { bn: 'উঠানের বাঁশঝাড়ে লুকাও', en: 'Hide Behind Backyard Bamboo Thicket' },
    type: 'cover',
    triggerX: 23.4,
    triggerZ: -1.65,
    triggerRadius: 2.1,
    hideX: 23.4,
    hideZ: -2.05,
    exitX: 23.4,
    exitZ: -0.85,
    peekDir: 1,
  });

  // b) Wooden chair beside the writing table (optional sitting interaction)
  const chairGroup = new THREE.Group();
  chairGroup.position.set(-4.65, 0, -1.55);
  chairGroup.rotation.y = -0.35;
  const chairSeat = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.06, 0.54), furnMat);
  chairSeat.position.y = 0.48;
  chairSeat.castShadow = true;
  chairGroup.add(chairSeat);
  const chairBack = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.54, 0.06), furnMat);
  chairBack.position.set(0, 0.78, -0.24);
  chairBack.castShadow = true;
  chairGroup.add(chairBack);
  for (const cx of [-0.23, 0.23]) {
    for (const cz of [-0.22, 0.22]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.48, 0.055), furnMat);
      leg.position.set(cx, 0.24, cz);
      chairGroup.add(leg);
    }
  }
  group.add(chairGroup);

  // c) Clay water pitcher (কলসি) & steel glass on shelf for short refreshing drink interaction
  const pitcherMat = new THREE.MeshStandardMaterial({ color: 0x7c462b, roughness: 0.85 });
  const pitcher = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), pitcherMat);
  pitcher.scale.set(1, 1.15, 1);
  pitcher.position.set(-2.62, 1.24, -2.35);
  group.add(pitcher);
  const steelGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.034, 0.11, 10),
    new THREE.MeshStandardMaterial({ color: 0x9aa4ad, roughness: 0.28, metalness: 0.82 }),
  );
  steelGlass.position.set(-2.38, 1.15, -2.18);
  group.add(steelGlass);

  // d) Wall light switch & warm hanging overhead rural tungsten bulb
  const switchBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.2, 0.05),
    new THREE.MeshStandardMaterial({ color: 0xcec5b4, roughness: 0.6 }),
  );
  switchBox.position.set(-1.0, 1.48, -2.95);
  group.add(switchBox);
  const bulbCord = new THREE.Mesh(
    new THREE.CylinderGeometry(0.008, 0.008, 0.95, 6),
    new THREE.MeshStandardMaterial({ color: 0x181818, roughness: 0.8 }),
  );
  bulbCord.position.set(-2.5, 3.65, -0.35);
  group.add(bulbCord);
  const roomBulbMat = new THREE.MeshStandardMaterial({
    color: 0xffe4b0,
    emissive: 0xffb347,
    emissiveIntensity: 1.6,
    roughness: 0.25,
  });
  const roomBulb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), roomBulbMat);
  roomBulb.position.set(-2.5, 3.16, -0.35);
  group.add(roomBulb);
  const roomLampLight = new THREE.PointLight(0xffc97a, 3.2, 15, 1.4);
  roomLampLight.position.set(-2.5, 3.05, -0.35);
  group.add(roomLampLight);

  // e) Closed monsoon umbrella stored naturally in a clay corner stand near the rear entrance
  const umbrellaStand = createClosedUmbrellaStand(textures);
  umbrellaStand.position.set(9.85, 0, -2.25);
  group.add(umbrellaStand);

  // f) Indoor rustic wash corner (bucket + mug + privacy curtain on far-left wall for non-explicit wash transition)
  const washBucket = new THREE.Mesh(
    new THREE.CylinderGeometry(0.19, 0.15, 0.34, 12),
    new THREE.MeshStandardMaterial({ color: 0x4c6773, roughness: 0.42, metalness: 0.52 }),
  );
  washBucket.position.set(-11.2, 0.17, 1.45);
  group.add(washBucket);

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
  addRigid(yardFence);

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
  addRigid(yardStove);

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
  // Strictly outdoor grass (x >= 12.8) so zero foliage blades ever clip inside Dadi's house!
  const grass = buildInstancedGrass(scene, 12.8, 38, isLowGraphics ? 100 : 220, [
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

  // Interactables list for Chapter 1 (existing canonical puzzles + V5.1 residence daily-life & guided sleep)
  const interactables: LevelInteractable[] = [
    {
      id: 'ch1_bed_rest',
      position: new THREE.Vector3(-9.2, 0.8, -0.7),
      radius: 2.3,
      label: { bn: 'বিছানায় বিশ্রাম নাও / ঘুমাও', en: 'Rest / Sleep on Bed' },
      isAvailable: (f) => !f.unlockedBackDoor,
    },
    {
      id: 'ch1_wash_freshen',
      position: new THREE.Vector3(-10.8, 0.8, 1.1),
      radius: 2.0,
      label: { bn: 'হাত-মুখ ধুয়ে ফ্রেশ হও', en: 'Wash Up & Freshen Up' },
      isAvailable: (f) => !f.unlockedBackDoor,
    },
    {
      id: 'ch1_chair',
      position: new THREE.Vector3(-4.65, 0.8, -1.1),
      radius: 1.9,
      label: { bn: 'চেয়ারে বসো / ওঠো', en: 'Sit / Stand on Chair' },
      isAvailable: (f) => !f.unlockedBackDoor,
    },
    {
      id: 'ch1_light_switch',
      position: new THREE.Vector3(-1.0, 1.3, -2.0),
      radius: 1.9,
      label: { bn: 'ঘরের বাতির সুইচ দাও', en: 'Toggle Room Lamp Switch' },
      isAvailable: (f) => !f.unlockedBackDoor,
    },
    {
      id: 'ch1_drink_water',
      position: new THREE.Vector3(-2.6, 1.0, -1.7),
      radius: 1.8,
      label: { bn: 'কলসি থেকে পানি খাও', en: 'Drink Water from Clay Pitcher' },
      isAvailable: (f) => f.gotMatches && !f.unlockedBackDoor,
    },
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
      id: 'ch1_window_shutter',
      position: new THREE.Vector3(2.5, 1.2, -1.6),
      radius: 2.2,
      label: { bn: 'জানালার পাল্লা খোলো / বন্ধ করো', en: 'Open / Close Window Shutters' },
      isAvailable: (f) => f.checkedWindow || !f.lanternLit,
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

  group.userData.rigidBatchesRemoved = batchesRemoved;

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
    grassZones: [{ minX: 21, maxX: 35 }],
    waterZones: [{ minX: 15.1, maxX: 17.4 }],
    indoorZones: [{ minX: -12.4, maxX: 11.2 }],
    rainExclusionZones: [
      { minX: -12.6, maxX: 11.4, minZ: -3.7, maxZ: 3.8, roofY: 4.6 },
    ],
    roofDripZones: [
      { minX: 11.2, maxX: 11.8, z: -2.4, roofY: 4.1 },
      { minX: 11.2, maxX: 11.8, z: 1.9, roofY: 4.1 },
    ],
    foliage,
    dynamicObjects: {
      pickupLantern: pickupLantern.group,
      matchboxMesh,
      keroseneMesh,
      backDoorPivot,
      windowShadow: windowShadow.root,
      homeBackpack,
      umbrellaStand,
      roomLampLight,
    },
    update(dt, time, _playerPos, flags) {
      pickupLantern.group.visible = !flags.gotLantern;
      matchboxMesh.visible = !flags.gotMatches;
      keroseneMesh.visible = !flags.gotKerosene;

      // Room tungsten lamp & ceiling fan state (spins gently when power is on, coasts to halt after midnight outage)
      const lampIntensityTarget = flags.houseLampOn ? (flags.guidedSleepCompleted ? 1.85 : 3.4) : 0;
      roomLampLight.intensity = THREE.MathUtils.damp(roomLampLight.intensity, lampIntensityTarget, 8, dt);
      roomBulbMat.emissiveIntensity = flags.houseLampOn ? 1.5 : 0.05;
      const targetSpin = flags.houseLampOn ? 4.4 : 0;
      fanSpinSpeed = THREE.MathUtils.damp(fanSpinSpeed, targetSpin, 1.8, dt);
      ceilingFan.bladesPivot.rotation.y += fanSpinSpeed * dt;
      windowBeamMat.opacity = flags.houseWindowOpen || flags.checkedWindow ? 0.14 : 0.06;

      // Hinged window shutters open smoothly when toggled or during midnight window inspection
      const shuttersOpen = flags.houseWindowOpen || flags.checkedWindow;
      const targetShutter = shuttersOpen ? 1.25 : 0.08;
      leftShutterPivot.rotation.y = THREE.MathUtils.damp(leftShutterPivot.rotation.y, -targetShutter, 6, dt);
      rightShutterPivot.rotation.y = THREE.MathUtils.damp(rightShutterPivot.rotation.y, targetShutter, 6, dt);

      // Wind-driven curtains fluttering softly near open window
      const breeze = shuttersOpen ? 0.14 : 0.025;
      leftCurtain.rotation.x = Math.sin(time * 2.4) * breeze;
      leftCurtain.rotation.y = Math.cos(time * 1.9) * breeze * 0.7;
      rightCurtain.rotation.x = Math.sin(time * 2.6 + 0.8) * breeze;
      rightCurtain.rotation.y = -Math.cos(time * 2.1 + 0.4) * breeze * 0.7;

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
