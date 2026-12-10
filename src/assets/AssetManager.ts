import * as THREE from 'three';
import { GLTFLoader, GLTF } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

export type AssetCategory =
  | 'characters'
  | 'environment'
  | 'vegetation'
  | 'props'
  | 'textures'
  | 'animations';

export type AssetStatus = 'imported' | 'procedural_upgraded' | 'missing';

export interface AssetManifestEntry {
  id: string;
  category: AssetCategory;
  name: string;
  status: AssetStatus;
  recommendedFilename: string;
  requiredAnimations?: string[];
  notes?: string;
}

export interface AssetManifest {
  version: string;
  description: string;
  directories: Record<AssetCategory, string>;
  assets: AssetManifestEntry[];
}

export interface LoadedGLBModel {
  scene: THREE.Object3D;
  animations: THREE.AnimationClip[];
  mixer: THREE.AnimationMixer | null;
  actions: Record<string, THREE.AnimationAction>;
}

/**
 * Centralized 3D Asset Manager for NISHI: The Midnight Call.
 * - Loads public/assets/asset-manifest.json once on startup.
 * - Automatically loads and caches external GLB/GLTF models ONLY when marked
 *   `status: "imported"` in the manifest (preventing 404 console spam).
 * - Supports skinned character cloning via SkeletonUtils + AnimationMixer setup.
 * - Provides shared material/geometry caching and clean disposal.
 */
export class AssetManager {
  private static instance: AssetManager | null = null;

  private gltfLoader: GLTFLoader;
  private manifest: AssetManifest | null = null;
  private manifestPromise: Promise<AssetManifest | null> | null = null;
  private glbCache = new Map<string, GLTF>();
  private loadingPromises = new Map<string, Promise<GLTF | null>>();
  private sharedMaterials = new Map<string, THREE.Material>();
  private sharedGeometries = new Map<string, THREE.BufferGeometry>();

  private constructor() {
    THREE.Cache.enabled = true;
    this.gltfLoader = new GLTFLoader();
  }

  public static getInstance(): AssetManager {
    if (!AssetManager.instance) {
      AssetManager.instance = new AssetManager();
    }
    return AssetManager.instance;
  }

  public async loadManifest(): Promise<AssetManifest | null> {
    if (this.manifest) return this.manifest;
    if (this.manifestPromise) return this.manifestPromise;

    this.manifestPromise = fetch('/assets/asset-manifest.json')
      .then((res) => (res.ok ? (res.json() as Promise<AssetManifest>) : null))
      .then((data) => {
        this.manifest = data;
        return data;
      })
      .catch(() => null);

    return this.manifestPromise;
  }

  public getManifest(): AssetManifest | null {
    return this.manifest;
  }

  public getEntry(assetId: string): AssetManifestEntry | undefined {
    return this.manifest?.assets.find((a) => a.id === assetId);
  }

  /**
   * Checks whether an asset has a real imported GLB file ready in the manifest.
   */
  public hasImportedAsset(assetId: string): boolean {
    const entry = this.getEntry(assetId);
    return Boolean(entry && entry.status === 'imported' && entry.recommendedFilename);
  }

  /**
   * Loads an imported GLB/GLTF model if available, returning a properly cloned instance
   * (supporting rigged SkinnedMesh characters and AnimationClips).
   * Returns null immediately without any network request if the asset is currently procedural.
   */
  public async tryInstantiateModel(
    assetId: string,
    options: { castShadow?: boolean; receiveShadow?: boolean; targetHeight?: number } = {},
  ): Promise<LoadedGLBModel | null> {
    await this.loadManifest();
    const entry = this.getEntry(assetId);
    if (!entry || entry.status !== 'imported' || !entry.recommendedFilename) {
      return null;
    }

    const gltf = await this.loadRawGLTF(entry.recommendedFilename);
    if (!gltf) return null;

    const clonedScene = SkeletonUtils.clone(gltf.scene);
    const castShadow = options.castShadow ?? true;
    const receiveShadow = options.receiveShadow ?? true;

    clonedScene.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = castShadow;
        mesh.receiveShadow = receiveShadow;
        if (mesh.material) {
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((mat) => {
            if ('envMapIntensity' in mat) {
              (mat as THREE.MeshStandardMaterial).envMapIntensity = 0.65;
            }
          });
        }
      }
    });

    // Normalize pivot to bottom-center & optional target height so drop-in GLBs match world scale
    const box = new THREE.Box3().setFromObject(clonedScene);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    if (options.targetHeight && size.y > 0.001) {
      const scale = options.targetHeight / size.y;
      clonedScene.scale.multiplyScalar(scale);
      box.setFromObject(clonedScene);
      box.getCenter(center);
    }

    clonedScene.position.set(-center.x, -box.min.y, -center.z);

    let mixer: THREE.AnimationMixer | null = null;
    const actions: Record<string, THREE.AnimationAction> = {};
    if (gltf.animations && gltf.animations.length > 0) {
      mixer = new THREE.AnimationMixer(clonedScene);
      gltf.animations.forEach((clip) => {
        const key = clip.name.toLowerCase();
        actions[key] = mixer!.clipAction(clip);
      });
    }

    return {
      scene: clonedScene,
      animations: gltf.animations || [],
      mixer,
      actions,
    };
  }

  private async loadRawGLTF(url: string): Promise<GLTF | null> {
    const cached = this.glbCache.get(url);
    if (cached) return cached;

    const existingPromise = this.loadingPromises.get(url);
    if (existingPromise) return existingPromise;

    const promise = new Promise<GLTF | null>((resolve) => {
      this.gltfLoader.load(
        url,
        (gltf) => {
          this.glbCache.set(url, gltf);
          this.loadingPromises.delete(url);
          resolve(gltf);
        },
        undefined,
        () => {
          this.loadingPromises.delete(url);
          resolve(null);
        },
      );
    });

    this.loadingPromises.set(url, promise);
    return promise;
  }

  /**
   * Helper to drop an imported GLB seamlessly into a procedural container Group
   * as soon as it finishes loading, hiding the procedural fallback meshes.
   */
  public attachImportedReplacement(
    assetId: string,
    targetGroup: THREE.Group,
    options: {
      targetHeight?: number;
      onLoaded?: (model: LoadedGLBModel) => void;
    } = {},
  ): void {
    if (!this.hasImportedAsset(assetId)) return;
    void this.tryInstantiateModel(assetId, {
      targetHeight: options.targetHeight,
      castShadow: true,
      receiveShadow: true,
    }).then((loaded) => {
      if (!loaded) return;
      targetGroup.children.forEach((child) => {
        if (!child.userData.keepWithGLB) {
          child.visible = false;
        }
      });
      loaded.scene.userData.isImportedGLB = true;
      targetGroup.add(loaded.scene);
      options.onLoaded?.(loaded);
    });
  }

  public getOrCreateMaterial<T extends THREE.Material>(key: string, factory: () => T): T {
    const existing = this.sharedMaterials.get(key);
    if (existing) return existing as T;
    const mat = factory();
    this.sharedMaterials.set(key, mat);
    return mat;
  }

  public getOrCreateGeometry<T extends THREE.BufferGeometry>(key: string, factory: () => T): T {
    const existing = this.sharedGeometries.get(key);
    if (existing) return existing as T;
    const geo = factory();
    this.sharedGeometries.set(key, geo);
    return geo;
  }

  public dispose(): void {
    this.sharedMaterials.forEach((m) => m.dispose());
    this.sharedMaterials.clear();
    this.sharedGeometries.forEach((g) => g.dispose());
    this.sharedGeometries.clear();
    this.glbCache.clear();
    this.loadingPromises.clear();
  }
}
