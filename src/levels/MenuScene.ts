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
  createHurricaneLantern,
  createPuddle,
  createTinHouse,
} from '../assets/ProceduralModels';
import { ProceduralTextureSet } from '../assets/ProceduralTextures';
import { LevelBuildResult } from './LevelTypes';

/**
 * Full-screen animated 3D Main Menu scene:
 * Muddy rural road through a midnight bamboo forest, glowing hurricane lantern
 * beside an abandoned corrugated tin house, rain puddles, fireflies, drifting mist,
 * and distant Nishi silhouette during lightning.
 */
export function buildMenuScene(
  scene: THREE.Scene,
  textures: ProceduralTextureSet,
  isLowGraphics: boolean,
): LevelBuildResult & {
  menuCameraPos: THREE.Vector3;
  menuCameraLook: THREE.Vector3;
  revealSilhouette: (alpha: number) => void;
} {
  const group = new THREE.Group();
  scene.add(group);

  // Sculpted organic muddy midnight road with grassy verges
  const ground = buildOrganicTerrain(textures, {
    width: 110,
    depth: 64,
    centerX: 0,
    centerZ: -6,
    wetness: 0.68,
    segmentsX: isLowGraphics ? 36 : 56,
    segmentsZ: isLowGraphics ? 18 : 28,
  });
  group.add(ground);

  // Reflecting rain puddles catching the warm hanging hurricane lantern
  const p1 = createPuddle(2.1, 1.05, textures);
  p1.position.set(0.2, 0.02, -0.4);
  group.add(p1);
  const p2 = createPuddle(1.6, 0.8, textures);
  p2.position.set(-3.8, 0.02, 0.8);
  group.add(p2);

  // Abandoned corrugated tin house on the right midground
  const house = createTinHouse(textures, {
    width: 6.8,
    depth: 4.8,
    height: 3.1,
    hasVeranda: true,
    warmWindow: false,
    abandoned: true,
    withGamcha: true,
  });
  house.position.set(4.6, 0, -4.4);
  house.rotation.y = -0.26;
  group.add(house);

  const fence = createBambooFence(textures, 5.2);
  fence.position.set(-6.8, 0, -3.4);
  fence.rotation.y = 0.14;
  group.add(fence);

  // Glowing hanging hurricane lantern on wooden post near the house
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    normalMap: textures.woodNormal,
    roughness: 0.85,
  });
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.085, 2.35, 8), woodMat);
  post.position.set(1.3, 1.175, -1.6);
  post.castShadow = true;
  group.add(post);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.68, 7), woodMat);
  arm.rotation.z = Math.PI / 2;
  arm.position.set(1.0, 2.25, -1.6);
  group.add(arm);

  const lantern = createHurricaneLantern(true, textures);
  lantern.group.position.set(0.74, 1.82, -1.6);
  lantern.light.intensity = 6.4;
  lantern.light.distance = 19;
  group.add(lantern.group);

  // Torn-leaf banana trees framing edges
  const b1 = createBananaTree(1.12, textures);
  b1.position.set(-4.6, 0, -2.6);
  group.add(b1);
  const b2 = createBananaTree(0.98, textures);
  b2.position.set(8.4, 0, -2.2);
  group.add(b2);

  // Ground stones, fallen leaves, distant moonlit skyline & localized mist
  buildGroundDetails(scene, textures, -18, 18, isLowGraphics ? 22 : 45, isLowGraphics ? 36 : 75);
  buildDistantHorizon(scene, -32, 32, -25);
  const mistPlanes = buildLocalizedMist(scene, textures, [
    { x: -3.5, y: 1.15, z: -6.8, width: 16, height: 3.4, opacity: 0.34 },
    { x: 5.0, y: 1.35, z: -9.5, width: 18, height: 3.6, opacity: 0.3 },
  ]);
  const foregroundMeshes = buildForegroundParallax(scene, textures, -14, 14, isLowGraphics ? 4 : 8);

  // Dense instanced bamboo forest flanking the muddy midnight road
  const bambooSpots: Array<{ x: number; z: number; height?: number; lean?: number }> = [];
  const bambooCount = isLowGraphics ? 70 : 140;
  for (let i = 0; i < bambooCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const x = -22 + ((i * 7.3) % 44);
    let z = side < 0 ? -5.5 - ((i * 3.1) % 14) : 3.2 + ((i * 2.7) % 6);
    if (Math.abs(x - 4.6) < 4.5 && z < -1.5 && z > -7.5) {
      z -= 5.2;
    }
    bambooSpots.push({
      x,
      z,
      height: 8 + (i % 6) * 1.1,
      lean: Math.sin(i * 2.1) * 0.14,
    });
  }
  const bamboo = buildInstancedBambooGrove(scene, textures, bambooSpots);
  const grass = buildInstancedGrass(scene, -22, 22, isLowGraphics ? 140 : 280, [
    [-8, -1.8],
    [1.6, 5.2],
  ]);
  const fireflies = buildFireflies(scene, -16, 16, isLowGraphics ? 24 : 52);
  const foliage = createFoliageAnimator(
    bamboo.culmMesh,
    bamboo.baseTransforms,
    grass,
    fireflies.points,
    fireflies.basePositions,
    { foregroundMeshes, mistPlanes },
  );

  // Distant Nishi silhouette down the muddy road (revealed subtly during lightning!)
  const nishi = createNishiCharacter(textures);
  nishi.root.position.set(-2.4, 0, -13.5);
  nishi.root.rotation.y = 0.22;
  nishi.root.visible = false;
  group.add(nishi.root);

  const menuCameraPos = new THREE.Vector3(-2.4, 2.1, 6.2);
  const menuCameraLook = new THREE.Vector3(1.2, 1.5, -4.5);
  let silhouetteTimer = 0;

  return {
    group,
    spawnPos: new THREE.Vector3(0, 0, 0),
    cameraBounds: { minX: -10, maxX: 10, offsetY: 2.2, offsetZ: 7, lookOffsetY: 1.5 },
    weather: {
      rainIntensity: 0.62,
      windStrength: 0.9,
      fogColor: 0x091522,
      fogDensity: 0.036,
      lightningEnabled: true,
      skyColor: 0x060e18,
    },
    ambienceMode: 'menu',
    interactables: [],
    safeZones: [],
    woodZones: [],
    foliage,
    menuCameraPos,
    menuCameraLook,
    revealSilhouette(alpha: number) {
      if (alpha > 0.25) {
        silhouetteTimer = 0.85;
      }
    },
    update(dt: number, time: number) {
      // Gentle cinematic camera breathing drift
      menuCameraPos.set(
        -2.2 + Math.sin(time * 0.16) * 1.1,
        2.05 + Math.sin(time * 0.28) * 0.12,
        6.4 + Math.cos(time * 0.14) * 0.55,
      );
      menuCameraLook.set(1.4 + Math.cos(time * 0.12) * 0.5, 1.55, -4.2);

      // Flicker hanging hurricane lantern & halo
      const flick = 1 + Math.sin(time * 7.5) * 0.08 + Math.sin(time * 16.3) * 0.04;
      lantern.light.intensity = 6.0 * flick;
      lantern.group.rotation.z = Math.sin(time * 1.6) * 0.055;
      if (lantern.haloSprite) {
        (lantern.haloSprite.material as THREE.SpriteMaterial).opacity = 0.45 * flick;
      }

      // Briefly show distant silhouette during lightning flashes
      if (silhouetteTimer > 0) {
        silhouetteTimer -= dt;
        nishi.root.visible = true;
        nishi.head.rotation.z = Math.sin(time * 8) * 0.14;
      } else {
        nishi.root.visible = false;
      }
    },
  };
}
