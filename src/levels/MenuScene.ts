import * as THREE from 'three';
import { createNishiCharacter } from '../assets/CharacterBuilder';
import {
  buildFireflies,
  buildInstancedBambooGrove,
  buildInstancedGrass,
  createFoliageAnimator,
} from '../assets/EnvironmentBuilder';
import {
  createBananaTree,
  createHurricaneLantern,
  createTinHouse,
} from '../assets/ProceduralModels';
import { ProceduralTextureSet } from '../assets/ProceduralTextures';
import { LevelBuildResult } from './LevelTypes';

/**
 * Full-screen animated 3D Main Menu scene:
 * Muddy rural road through a midnight bamboo forest, glowing hurricane lantern
 * beside an abandoned corrugated tin house, fireflies, rain, and distant Nishi silhouette during lightning.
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

  // Ground terrain extending far to horizon
  const groundMat = new THREE.MeshStandardMaterial({
    map: textures.mudRoad,
    bumpMap: textures.mudBump,
    bumpScale: 0.08,
    roughness: 0.78,
    metalness: 0.08,
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(140, 80), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // Abandoned corrugated tin house on the right midground
  const house = createTinHouse(textures, {
    width: 6.8,
    depth: 4.8,
    height: 3.1,
    hasVeranda: true,
    warmWindow: false,
    abandoned: true,
  });
  house.position.set(4.6, 0, -4.4);
  house.rotation.y = -0.26;
  group.add(house);

  // Glowing hanging hurricane lantern on wooden post near the house
  const post = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.08, 2.35, 7),
    new THREE.MeshStandardMaterial({ map: textures.woodPlank, roughness: 0.85 }),
  );
  post.position.set(1.3, 1.175, -1.6);
  group.add(post);
  const arm = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.04, 0.65, 6),
    new THREE.MeshStandardMaterial({ map: textures.woodPlank, roughness: 0.85 }),
  );
  arm.rotation.z = Math.PI / 2;
  arm.position.set(1.0, 2.25, -1.6);
  group.add(arm);

  const lantern = createHurricaneLantern(true);
  lantern.group.position.set(0.74, 1.82, -1.6);
  lantern.light.intensity = 6.2;
  lantern.light.distance = 18;
  group.add(lantern.group);

  // Banana trees framing edges
  const b1 = createBananaTree(1.1);
  b1.position.set(-4.5, 0, -2.5);
  group.add(b1);
  const b2 = createBananaTree(0.95);
  b2.position.set(8.2, 0, -2.2);
  group.add(b2);

  // Dense instanced bamboo forest flanking the muddy midnight road
  const bambooSpots: Array<{ x: number; z: number; height?: number; lean?: number }> = [];
  const bambooCount = isLowGraphics ? 75 : 150;
  for (let i = 0; i < bambooCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const x = -22 + ((i * 7.3) % 44);
    let z = side < 0 ? -5.5 - ((i * 3.1) % 14) : 2.8 + ((i * 2.7) % 6);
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
  const grass = buildInstancedGrass(scene, -24, 24, isLowGraphics ? 140 : 300, [
    [-8, -1.8],
    [1.6, 5.5],
  ]);
  const fireflies = buildFireflies(scene, -16, 16, isLowGraphics ? 24 : 52);
  const foliage = createFoliageAnimator(
    bamboo.culmMesh,
    bamboo.baseTransforms,
    grass,
    fireflies.points,
    fireflies.basePositions,
  );

  // Distant Nishi silhouette down the muddy road (revealed subtly during lightning!)
  const nishi = createNishiCharacter();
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
      rainIntensity: 0.65,
      windStrength: 0.9,
      fogColor: 0x09131d,
      fogDensity: 0.055,
      lightningEnabled: true,
      skyColor: 0x081019,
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
      menuCameraLook.set(
        1.4 + Math.cos(time * 0.12) * 0.5,
        1.55,
        -4.2,
      );

      // Flicker hanging hurricane lantern
      lantern.light.intensity = 5.8 + Math.sin(time * 7.5) * 0.45 + Math.sin(time * 16.3) * 0.22;
      lantern.group.rotation.z = Math.sin(time * 1.6) * 0.055;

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
