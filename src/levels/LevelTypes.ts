import * as THREE from 'three';
import { AnimatedFoliage } from '../assets/EnvironmentBuilder';
import { ProceduralTextureSet } from '../assets/ProceduralTextures';
import { CameraBounds } from '../game/CameraController';
import { CollisionSystem } from '../game/CollisionSystem';
import { WeatherConfig } from '../game/WeatherSystem';
import { LocalizedText, StoryFlags } from '../game/types';

export interface LevelInteractable {
  id: string;
  position: THREE.Vector3;
  radius: number;
  label: LocalizedText;
  isAvailable: (flags: StoryFlags, inventory: string[]) => boolean;
  markerMesh?: THREE.Object3D;
}

export type AmbienceMode =
  | 'menu'
  | 'village'
  | 'house'
  | 'forest'
  | 'pond'
  | 'mansion'
  | 'storm'
  | 'dawn'
  | 'silence';

export interface LevelBuildResult {
  group: THREE.Group;
  spawnPos: THREE.Vector3;
  cameraBounds: CameraBounds;
  weather: WeatherConfig;
  ambienceMode: AmbienceMode;
  interactables: LevelInteractable[];
  safeZones: Array<{ minX: number; maxX: number }>;
  woodZones: Array<{ minX: number; maxX: number }>;
  waterZones?: Array<{ minX: number; maxX: number }>;
  indoorZones?: Array<{ minX: number; maxX: number }>;
  foliage: AnimatedFoliage | null;
  update?: (dt: number, time: number, playerPos: THREE.Vector3, flags: StoryFlags) => void;
  dynamicObjects?: Record<string, THREE.Object3D>;
}

export interface LevelBuilderDeps {
  scene: THREE.Scene;
  textures: ProceduralTextureSet;
  collision: CollisionSystem;
  isLowGraphics: boolean;
}
