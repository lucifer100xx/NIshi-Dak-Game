import * as THREE from 'three';
import { GLTFLoader, GLTF } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import type { ChapterId } from '../game/types';
import { withRequestDeadline } from '../shared/RequestDeadline';

export type AssetCategory =
  | 'characters'
  | 'enemies'
  | 'environment'
  | 'vegetation'
  | 'props'
  | 'textures'
  | 'animations';

export type AssetStatus = 'imported' | 'procedural_upgraded' | 'procedural_v54' | 'missing';

export interface AssetManifestEntry {
  id: string;
  category: AssetCategory;
  name: string;
  status: AssetStatus;
  recommendedFilename: string;
  targetHeight?: number;
  chapters?: ChapterId[];
  sockets?: {
    leftHand?: string;
    rightHand?: string;
    head?: string;
    spine?: string;
  };
  morphTargets?: string[];
  requiredAnimations?: string[];
  notes?: string;
}

export interface AssetManifest {
  version: string;
  description: string;
  directories: Record<string, string>;
  assets: AssetManifestEntry[];
}

interface V54ManifestFile {
  version: string;
  pipeline: string;
  notes?: string;
  directories: Record<string, string>;
  assets: Record<
    string,
    {
      id: string;
      category: string;
      path: string;
      status: AssetStatus;
      targetHeight?: number;
      chapters?: ChapterId[];
      sockets?: {
        leftHand?: string;
        rightHand?: string;
        head?: string;
        spine?: string;
      };
      morphTargets?: string[];
    }
  >;
}

export interface BoneSockets {
  leftHand: THREE.Object3D | null;
  rightHand: THREE.Object3D | null;
  head: THREE.Object3D | null;
  spine: THREE.Object3D | null;
}

export interface MorphTargetBinding {
  mesh: THREE.Mesh;
  index: number;
  name: string;
}

export interface LoadedGLBModel {
  scene: THREE.Object3D;
  animations: THREE.AnimationClip[];
  mixer: THREE.AnimationMixer | null;
  actions: Record<string, THREE.AnimationAction>;
  sockets: BoneSockets;
  mouthMorphs: MorphTargetBinding[];
}

/**
 * Centralized V5.4 3D Asset Manager for NISHI: The Midnight Call.
 * - Loads public/assets/nishi3d/manifests/v54-assets.json (and merges legacy public/assets/asset-manifest.json).
 * - Manifest-gated GLB loading: loads external GLB/GLTF models ONLY when marked `status: "imported"`
 *   so zero 404 console errors ever occur when external packs are absent.
 * - Supports SkeletonUtils cloning, bottom-center grounding & scale normalization, bone socket discovery,
 *   MouthOpen/jawOpen morph target binding, PBR matte material calibration (no plastic shine),
 *   and chapter-scoped preloading & disposal.
 */
export class AssetManager {
  private static instance: AssetManager | null = null;

  private gltfLoader: GLTFLoader;
  private manifest: AssetManifest | null = null;
  private manifestPromise: Promise<AssetManifest | null> | null = null;
  private manifestRetryAt = 0;
  private glbCache = new Map<string, GLTF>();
  private glbChapters = new Map<string, Set<ChapterId>>();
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
    if (Date.now() < this.manifestRetryAt) return null;

    this.manifestPromise = (async () => {
      const mergedAssets: AssetManifestEntry[] = [];
      let directories: Record<string, string> = {};
      let version = '5.4.0';
      let available = false;
      // Both manifests are optional: bound the entire fetch and JSON read, in parallel.
      const [v54, legacy] = await Promise.all([
        withRequestDeadline(async (signal) => {
          const res = await fetch('/assets/nishi3d/manifests/v54-assets.json', { signal });
          return res.ok ? await res.json() as V54ManifestFile : null;
        }, 4000),
        withRequestDeadline(async (signal) => {
          const res = await fetch('/assets/asset-manifest.json', { signal });
          return res.ok ? await res.json() as AssetManifest : null;
        }, 4000),
      ]);

      // Primary V5.4 manifest under public/assets/nishi3d/manifests/
      try {
        if (v54 && typeof v54.assets === 'object' && v54.assets !== null) {
          available = true;
          version = v54.version || version;
          directories = { ...v54.directories };
          Object.values(v54.assets || {}).forEach((entry) => {
            mergedAssets.push({
              id: entry.id,
              category: (entry.category === 'character'
                ? 'characters'
                : entry.category === 'enemy'
                  ? 'enemies'
                  : entry.category === 'prop'
                    ? 'props'
                    : 'environment') as AssetCategory,
              name: entry.id,
              status: entry.status,
              recommendedFilename: entry.path,
              targetHeight: entry.targetHeight,
              chapters: entry.chapters,
              sockets: entry.sockets,
              morphTargets: entry.morphTargets,
            });
          });
        }
      } catch {
        // Fallback to legacy manifest below
      }

      // Merge legacy V5.3 manifest entries for backward compatibility
      try {
        if (legacy && Array.isArray(legacy.assets)) {
          available = true;
          directories = { ...legacy.directories, ...directories };
          for (const entry of legacy.assets || []) {
            if (!mergedAssets.some((a) => a.id === entry.id)) {
              mergedAssets.push(entry);
            }
          }
        }
      } catch {
        // Ignore if unavailable
      }

      if (!available) {
        // A transient offline failure must not permanently cache an empty manifest.
        this.manifestRetryAt = Date.now() + 5000;
        return null;
      }
      this.manifest = {
        version,
        description: 'NISHI V5.4 Hybrid Sculpted & Drop-in GLB Asset Manifest',
        directories,
        assets: mergedAssets,
      };
      return this.manifest;
    })().finally(() => { this.manifestPromise = null; });

    return this.manifestPromise;
  }

  public getManifest(): AssetManifest | null {
    return this.manifest;
  }

  public getEntry(assetId: string): AssetManifestEntry | undefined {
    return this.manifest?.assets.find((a) => a.id === assetId);
  }

  public hasImportedAsset(assetId: string): boolean {
    const entry = this.getEntry(assetId);
    return Boolean(entry && entry.status === 'imported' && entry.recommendedFilename);
  }

  /**
   * Preloads only the imported GLBs tagged for the upcoming chapter.
   * Completes instantaneously when all entries are procedural_v54.
   */
  public async preloadChapterAssets(
    chapter: ChapterId,
    onProgress?: (loaded: number, total: number) => void,
  ): Promise<void> {
    const manifest = await this.loadManifest();
    if (!manifest) {
      onProgress?.(1, 1);
      return;
    }

    const candidates = manifest.assets.filter(
      (a) =>
        a.status === 'imported' &&
        Boolean(a.recommendedFilename) &&
        (!a.chapters || a.chapters.includes(chapter)),
    );

    if (candidates.length === 0) {
      onProgress?.(1, 1);
      return;
    }

    let done = 0;
    onProgress?.(0, candidates.length);
    await Promise.all(
      candidates.map(async (entry) => {
        await this.loadRawGLTF(entry.recommendedFilename, chapter);
        done++;
        onProgress?.(done, candidates.length);
      }),
    );
  }

  /**
   * Releases cached GLB assets that are no longer needed by the active chapter
   * to keep VRAM usage low on mid-range GPUs and mobile browsers.
   */
  public disposeUnusedChapterAssets(activeChapter: ChapterId): void {
    for (const [url, chapters] of this.glbChapters.entries()) {
      if (!chapters.has(activeChapter)) {
        const gltf = this.glbCache.get(url);
        if (gltf) {
          gltf.scene.traverse((obj) => {
            const mesh = obj as THREE.Mesh;
            if (mesh.isMesh) {
              mesh.geometry?.dispose();
              const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
              mats.forEach((m) => m?.dispose?.());
            }
          });
          this.glbCache.delete(url);
        }
        this.glbChapters.delete(url);
      }
    }
  }

  public findBoneSockets(
    root: THREE.Object3D,
    hint?: { leftHand?: string; rightHand?: string; head?: string; spine?: string },
  ): BoneSockets {
    const sockets: BoneSockets = { leftHand: null, rightHand: null, head: null, spine: null };
    root.traverse((node) => {
      const n = node.name.toLowerCase();
      if (!sockets.leftHand && ((hint?.leftHand && node.name === hint.leftHand) || n.includes('lefthand') || n.includes('hand_l') || n.includes('hand.l'))) {
        sockets.leftHand = node;
      }
      if (!sockets.rightHand && ((hint?.rightHand && node.name === hint.rightHand) || n.includes('righthand') || n.includes('hand_r') || n.includes('hand.r'))) {
        sockets.rightHand = node;
      }
      if (!sockets.head && ((hint?.head && node.name === hint.head) || n === 'head' || n.endsWith('head'))) {
        sockets.head = node;
      }
      if (!sockets.spine && ((hint?.spine && node.name === hint.spine) || n.includes('spine2') || n.includes('chest'))) {
        sockets.spine = node;
      }
    });
    return sockets;
  }

  public findMorphTargets(root: THREE.Object3D): MorphTargetBinding[] {
    const bindings: MorphTargetBinding[] = [];
    const mouthRegex = /(mouthopen|jawopen|viseme_aa|lipsopen|open_mouth)/i;
    root.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (mesh.isMesh && mesh.morphTargetDictionary && mesh.morphTargetInfluences) {
        for (const [name, index] of Object.entries(mesh.morphTargetDictionary)) {
          if (mouthRegex.test(name)) {
            bindings.push({ mesh, index, name });
          }
        }
      }
    });
    return bindings;
  }

  /**
   * Calibrates imported PBR character materials for natural skin/cotton lighting
   * (eliminating overly shiny plastic appearance under lantern & moonlight).
   */
  public calibrateCharacterMaterials(
    root: THREE.Object3D,
    castShadow = true,
    receiveShadow = true,
  ): void {
    root.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = castShadow;
      mesh.receiveShadow = receiveShadow;
      if (!mesh.material) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((raw) => {
        const mat = raw as THREE.MeshStandardMaterial;
        if (!('roughness' in mat)) return;
        const label = `${mesh.name} ${mat.name}`.toLowerCase();
        mat.envMapIntensity = 0.58;
        if (label.includes('skin') || label.includes('face') || label.includes('head')) {
          mat.roughness = THREE.MathUtils.clamp(mat.roughness, 0.52, 0.72);
          mat.metalness = Math.min(mat.metalness, 0.04);
        } else if (label.includes('cloth') || label.includes('saree') || label.includes('shirt') || label.includes('lungi') || label.includes('fabric')) {
          mat.roughness = THREE.MathUtils.clamp(mat.roughness, 0.74, 0.94);
          mat.metalness = Math.min(mat.metalness, 0.05);
        } else if (label.includes('hair')) {
          mat.roughness = THREE.MathUtils.clamp(mat.roughness, 0.45, 0.78);
          mat.metalness = Math.min(mat.metalness, 0.12);
        } else if (mat.roughness < 0.25 && mat.metalness < 0.4) {
          // Clamp plastic sheen on matte non-metallic props
          mat.roughness = 0.55;
        }
      });
    });
  }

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

    this.calibrateCharacterMaterials(clonedScene, castShadow, receiveShadow);

    // Normalize pivot to bottom-center & target height so drop-in GLBs match world scale & never float
    const box = new THREE.Box3().setFromObject(clonedScene);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const desiredHeight = options.targetHeight ?? entry.targetHeight;
    if (desiredHeight && size.y > 0.001) {
      const scale = desiredHeight / size.y;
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

    const sockets = this.findBoneSockets(clonedScene, entry.sockets);
    const mouthMorphs = this.findMorphTargets(clonedScene);

    return {
      scene: clonedScene,
      animations: gltf.animations || [],
      mixer,
      actions,
      sockets,
      mouthMorphs,
    };
  }

  private async loadRawGLTF(url: string, chapter?: ChapterId): Promise<GLTF | null> {
    if (chapter) {
      const set = this.glbChapters.get(url) ?? new Set<ChapterId>();
      set.add(chapter);
      this.glbChapters.set(url, set);
    }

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
    this.glbChapters.clear();
    this.loadingPromises.clear();
  }
}
