import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { AssetManager } from '../assets/AssetManager';
import { createArifCharacter, createNishiCharacter } from '../assets/CharacterBuilder';
import { setSharedFoliageTextures } from '../assets/EnvironmentBuilder';
import { setSharedModelTextures } from '../assets/ProceduralModels';
import { createProceduralTextures, ProceduralTextureSet } from '../assets/ProceduralTextures';
import { buildChapter1Level } from '../levels/Chapter1House';
import { buildChapter2Level } from '../levels/Chapter2Forest';
import { buildChapter3Level } from '../levels/Chapter3Pond';
import { buildChapter4Level } from '../levels/Chapter4Village';
import { buildChapter5Level } from '../levels/Chapter5Mansion';
import { buildChapter6Level } from '../levels/Chapter6FinalCall';
import { LevelBuildResult } from '../levels/LevelTypes';
import { buildMenuScene } from '../levels/MenuScene';
import { buildPrologueLevel } from '../levels/Prologue';
import { AudioManager } from './AudioManager';
import { CameraController } from './CameraController';
import { CollisionSystem } from './CollisionSystem';
import { EnemyAI } from './EnemyAI';
import { FearSystem } from './FearSystem';
import { HorrorDirector } from './HorrorDirector';
import { ACHIEVEMENTS, ALL_CHAPTERS, ITEM_CATALOG } from './i18n';
import { InputManager } from './InputManager';
import { LanternSystem } from './LanternSystem';
import { PlayerController } from './PlayerController';
import { createDefaultFlags, createInitialSave, SaveManager } from './SaveManager';
import {
  AchievementId,
  ActivePuzzle,
  ActiveVoiceEncounter,
  ChapterId,
  CutsceneData,
  DialogueLine,
  EndingInfo,
  GameSettings,
  GameState,
  HUDSnapshot,
  InteractableHint,
  JournalEntry,
  LocalizedText,
  SaveData,
  StoryFlags,
  SubtitleHistoryEntry,
} from './types';
import { WeatherSystem } from './WeatherSystem';
import { VoiceAudioEngine } from '../voice/VoiceAudioEngine';

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class GameEngine {
  private container: HTMLElement;
  private onHUDUpdate: (snapshot: HUDSnapshot) => void;
  private onOpenInventory: () => void;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer | null = null;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private scene: THREE.Scene;
  private cameraCtrl: CameraController;
  private textures: ProceduralTextureSet | null = null;

  // Lights & Atmospheric Sky Dome
  private hemiLight: THREE.HemisphereLight;
  private moonLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private skyDome: THREE.Mesh | null = null;
  private skyUniforms: {
    uZenithColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uMoonDir: { value: THREE.Vector3 };
    uLightning: { value: number };
    uTime: { value: number };
  } | null = null;
  private adaptiveLowQuality = false;

  // Core systems
  public input: InputManager;
  public audio: AudioManager;
  public voiceEngine: VoiceAudioEngine;
  private collision: CollisionSystem;
  private lantern: LanternSystem;
  private fear: FearSystem;
  private weather: WeatherSystem;
  private horrorDirector: HorrorDirector;
  private player: PlayerController | null = null;
  private enemy: EnemyAI | null = null;

  // Scene state
  private currentLevel: LevelBuildResult | null = null;
  private menuSceneObj: ReturnType<typeof buildMenuScene> | null = null;

  // Game & Story state
  public settings: GameSettings;
  private gameState: GameState = 'MENU';
  private chapter: ChapterId = 'prologue';
  private nightmareMode = false;
  private checkpointId = 'prologue_start';
  private flags: StoryFlags = createDefaultFlags();
  private inventoryIds: string[] = ['grandmother_letter'];
  private unlockedChapters: ChapterId[] = ['prologue'];
  private clues: LocalizedText[] = [];
  private journal: JournalEntry[] = [];

  // Active overlays / events
  private dialogueQueue: DialogueLine[] = [];
  private activeDialogue: DialogueLine | null = null;
  private dialogueTimer = 0;
  private dialogueAudioDriven = false;
  private dialogueToken = 0;
  private subtitleHistory: SubtitleHistoryEntry[] = [];
  private voiceEncounter: ActiveVoiceEncounter | null = null;
  private activePuzzle: ActivePuzzle | null = null;
  private activeCutscene: CutsceneData | null = null;
  private onCutsceneEnd: (() => void) | null = null;
  private notification: LocalizedText | null = null;
  private notificationTimer = 0;
  private horrorFlashText: LocalizedText | null = null;
  private horrorFlashTimer = 0;
  private nearbyInteractable: InteractableHint | null = null;
  private nearbyInteractableX: number | null = null;
  private chapterSummary: HUDSnapshot['chapterSummary'] = null;
  private endingInfo: EndingInfo | null = null;
  private webglError: string | null = null;

  // Trigger deduplication & tracked story timeouts (prevents stale callbacks on chapter switch!)
  private triggeredEvents = new Set<string>();
  private storyTimeouts = new Set<number>();
  private readonly _zeroVec = new THREE.Vector3();

  // Loop management
  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private elapsed = 0;
  private hudSyncTimer = 0;
  private lowFpsTimer = 0;
  private fpsLowWarning = false;

  private onResizeBound: () => void;
  private onVisibilityBound: () => void;

  constructor(
    container: HTMLElement,
    settings: GameSettings,
    onHUDUpdate: (snapshot: HUDSnapshot) => void,
    onOpenInventory: () => void,
  ) {
    this.container = container;
    this.settings = { ...settings };
    this.onHUDUpdate = onHUDUpdate;
    this.onOpenInventory = onOpenInventory;

    this.isSoftwareGl = detectSoftwareWebGL();
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x081019);

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.cameraCtrl = new CameraController(w / h);

    this.input = new InputManager();
    this.input.touchSensitivity = settings.touchSensitivity;
    this.audio = new AudioManager();
    this.voiceEngine = new VoiceAudioEngine(this.audio);
    void this.voiceEngine.loadManifest();
    this.collision = new CollisionSystem();
    this.lantern = new LanternSystem();
    this.fear = new FearSystem();
    this.weather = new WeatherSystem();
    this.horrorDirector = new HorrorDirector();

    // Calibrated cool moonlight vs dark earth fill (contrasts warmly with amber lanterns)
    this.hemiLight = new THREE.HemisphereLight(0x4b6e8e, 0x101913, 0.72);
    this.moonLight = new THREE.DirectionalLight(0x82a7cf, 1.15);
    this.moonLight.position.set(-14, 24, 14);
    this.rimLight = new THREE.DirectionalLight(0x527ba3, 0.5);
    this.rimLight.position.set(16, 11, -18);

    void AssetManager.getInstance().loadManifest();

    this.onResizeBound = this.handleResize.bind(this);
    this.onVisibilityBound = this.handleVisibilityChange.bind(this);

    this.initRenderer();
  }

  private scheduleStoryTimeout(fn: () => void, ms: number): void {
    const id = window.setTimeout(() => {
      this.storyTimeouts.delete(id);
      if (!this.disposed) fn();
    }, ms);
    this.storyTimeouts.add(id);
  }

  private clearStoryTimeouts(): void {
    this.storyTimeouts.forEach((id) => window.clearTimeout(id));
    this.storyTimeouts.clear();
  }

  private initRenderer(): void {
    try {
      const w = Math.max(1, this.container.clientWidth);
      const h = Math.max(1, this.container.clientHeight);

      const effQuality = this.resolveEffectiveQuality();
      this.renderer = new THREE.WebGLRenderer({
        antialias: !this.isSoftwareGl && effQuality !== 'low',
        powerPreference: 'high-performance',
      });
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.05 * this.settings.brightness;
      this.renderer.setSize(w, h);
      this.applyPixelRatio();

      this.renderer.shadowMap.enabled = !this.isSoftwareGl && effQuality !== 'low';
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      const canvas = this.renderer.domElement;
      canvas.style.display = 'block';
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      this.container.innerHTML = '';
      this.container.appendChild(canvas);

      canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        this.webglError = 'WebGL graphics context was interrupted. Click Reload to restore.';
        this.emitHUD();
      });
      canvas.addEventListener('webglcontextrestored', () => {
        this.webglError = null;
        this.emitHUD();
      });

      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();

      if (!this.isSoftwareGl) {
        this.setupPostProcessing(w, h);
      }

      const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
      this.textures = createProceduralTextures(maxAniso);
      setSharedFoliageTextures(this.textures);
      setSharedModelTextures(this.textures);

      const existing = SaveManager.loadGame();
      if (existing) {
        this.unlockedChapters = existing.unlockedChapters;
      }

      this.loadMenuScene();

      window.addEventListener('resize', this.onResizeBound);
      document.addEventListener('visibilitychange', this.onVisibilityBound);

      this.lastTime = performance.now();
      this.tick();
    } catch (err) {
      this.webglError =
        err instanceof Error
          ? `Unable to initialize 3D WebGL renderer: ${err.message}`
          : 'Unable to initialize 3D WebGL renderer on this device.';
      this.emitHUD();
    }
  }

  private resolveEffectiveQuality(): 'low' | 'medium' | 'high' {
    if (this.isSoftwareGl || this.adaptiveLowQuality) return 'low';
    if (this.settings.graphics !== 'auto') return this.settings.graphics;
    const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    const cores = navigator.hardwareConcurrency || 4;
    if (isTouch && cores <= 4) return 'medium';
    if (cores >= 6 && !isTouch) return 'high';
    return 'medium';
  }

  private setupPostProcessing(w: number, h: number): void {
    if (!this.renderer || this.isSoftwareGl) return;
    try {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.cameraCtrl.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2))),
        0.28,
        0.42,
        0.86,
      );
      this.bloomPass.enabled = this.resolveEffectiveQuality() !== 'low';
      this.composer.addPass(this.bloomPass);
    } catch {
      this.composer = null;
      this.bloomPass = null;
    }
  }

  private applyPixelRatio(): void {
    if (!this.renderer) return;
    const effQuality = this.resolveEffectiveQuality();
    const baseDpr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    const qualityMult = effQuality === 'low' ? 0.78 : effQuality === 'medium' ? 0.92 : 1.0;
    const pr = Math.max(0.5, baseDpr * this.settings.resolutionScale * qualityMult);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : pr);
  }

  public updateSettings(next: GameSettings): void {
    const prevGraphics = this.settings.graphics;
    this.settings = { ...next };
    if (next.graphics !== 'low') {
      this.adaptiveLowQuality = false;
    }
    SaveManager.saveSettings(this.settings);
    this.input.touchSensitivity = next.touchSensitivity;
    this.audio.applySettings(next);

    const effQuality = this.resolveEffectiveQuality();
    if (this.renderer) {
      this.renderer.toneMappingExposure = 1.05 * next.brightness;
      this.applyPixelRatio();
      this.renderer.shadowMap.enabled = !this.isSoftwareGl && effQuality !== 'low';
    }
    if (this.bloomPass) {
      this.bloomPass.enabled = !this.isSoftwareGl && effQuality !== 'low';
    }
    if (prevGraphics !== next.graphics && this.gameState === 'MENU') {
      this.loadMenuScene();
    }
    this.emitHUD();
  }

  private clearScene(): void {
    this.clearStoryTimeouts();
    this.voiceEngine.stopAll();
    this.dialogueToken++;
    this.dialogueAudioDriven = false;
    while (this.scene.children.length > 0) {
      const child = this.scene.children[0];
      this.scene.remove(child);
      child.traverse((obj) => {
        const anyObj = obj as THREE.Mesh | THREE.Points | THREE.LineSegments | THREE.Sprite;
        if (
          (anyObj as THREE.Mesh).isMesh ||
          (anyObj as THREE.Points).isPoints ||
          (anyObj as THREE.LineSegments).isLineSegments ||
          (anyObj as THREE.Sprite).isSprite
        ) {
          if ('geometry' in anyObj && anyObj.geometry) {
            anyObj.geometry.dispose();
          }
          const mats = Array.isArray(anyObj.material) ? anyObj.material : [anyObj.material];
          mats.forEach((m) => {
            if (m && typeof m.dispose === 'function') {
              m.dispose();
            }
          });
        }
      });
    }
    this.skyDome = null;
    this.skyUniforms = null;
    this.currentLevel = null;
    this.menuSceneObj = null;
    this.player = null;
    this.enemy = null;
  }

  private buildCinematicSkyDome(): void {
    const uniforms = {
      uZenithColor: { value: new THREE.Color(0x050b14) },
      uHorizonColor: { value: new THREE.Color(0x132236) },
      uMoonDir: { value: new THREE.Vector3(-0.36, 0.34, -0.87).normalize() },
      uLightning: { value: 0.0 },
      uTime: { value: 0.0 },
    };
    this.skyUniforms = uniforms;

    const skyMat = new THREE.ShaderMaterial({
      uniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: `
        varying vec3 vLocalDir;
        void main() {
          vLocalDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uZenithColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uMoonDir;
        uniform float uLightning;
        uniform float uTime;
        varying vec3 vLocalDir;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash(i);
          float b = hash(i + vec2(1.0, 0.0));
          float c = hash(i + vec2(0.0, 1.0));
          float d = hash(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        void main() {
          vec3 dir = normalize(vLocalDir);
          float h = clamp(dir.y * 1.45, 0.0, 1.0);
          vec3 col = mix(uHorizonColor, uZenithColor, pow(h, 0.65));

          // Soft monsoon cloud bands drifting slowly overhead
          if (dir.y > 0.02) {
            vec2 uv = dir.xz / (dir.y + 0.35) * 1.8 + vec2(uTime * 0.014, uTime * 0.005);
            float c1 = noise(uv);
            float c2 = noise(uv * 2.3 - vec2(uTime * 0.022, 0.0));
            float cloud = smoothstep(0.42, 0.85, c1 * 0.65 + c2 * 0.35) * smoothstep(0.02, 0.25, dir.y);
            col = mix(col, uHorizonColor * 1.45 + vec3(0.05, 0.08, 0.12), cloud * 0.34);
          }

          // Moon disc & atmospheric pale silver-blue halo
          float moonCos = max(dot(dir, uMoonDir), 0.0);
          float halo = pow(moonCos, 16.0) * 0.32 + pow(moonCos, 160.0) * 0.55;
          float disc = smoothstep(0.9984, 0.9993, moonCos);
          col += vec3(0.46, 0.62, 0.82) * halo;
          col += vec3(0.88, 0.93, 1.0) * disc * 0.95;

          // Subtle storm lightning sky sheet flash
          col += vec3(0.45, 0.60, 0.80) * uLightning * 0.32;

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    const skyGeo = new THREE.SphereGeometry(165, 28, 18);
    this.skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.skyDome.frustumCulled = false;
    this.skyDome.renderOrder = -10;
    this.scene.add(this.skyDome);
  }

  private syncSkyToWeather(): void {
    if (!this.skyUniforms) return;
    const baseSky = new THREE.Color(this.weather.config.skyColor);
    const baseFog = new THREE.Color(this.weather.config.fogColor);
    // Deepen zenith and keep horizon rich moonlit indigo-slate
    this.skyUniforms.uZenithColor.value.copy(baseSky).multiplyScalar(0.55);
    this.skyUniforms.uHorizonColor.value.copy(baseFog).lerp(new THREE.Color(0x1f3652), 0.22);
  }

  private addSceneBaseRig(): void {
    const quality = this.resolveEffectiveQuality();
    const isLow = quality === 'low';
    this.buildCinematicSkyDome();

    this.scene.add(this.hemiLight);
    this.moonLight.castShadow = !this.isSoftwareGl && !isLow;
    if (this.moonLight.castShadow) {
      this.moonLight.shadow.mapSize.set(quality === 'high' ? 2048 : 1024, quality === 'high' ? 2048 : 1024);
      this.moonLight.shadow.camera.near = 2;
      this.moonLight.shadow.camera.far = 70;
      const d = 22;
      this.moonLight.shadow.camera.left = -d;
      this.moonLight.shadow.camera.right = d;
      this.moonLight.shadow.camera.top = d;
      this.moonLight.shadow.camera.bottom = -d;
      this.moonLight.shadow.bias = -0.0004;
      this.moonLight.shadow.normalBias = 0.022;
    }
    this.scene.add(this.moonLight);
    this.scene.add(this.moonLight.target);
    this.scene.add(this.rimLight);
    this.weather.attachToScene(this.scene, quality, this.textures);
  }

  public loadMenuScene(): void {
    if (!this.textures) return;
    this.clearScene();
    const isLow = this.resolveEffectiveQuality() === 'low';
    this.addSceneBaseRig();

    this.hemiLight.intensity = 0.68;
    this.moonLight.intensity = 1.05;

    const menuObj = buildMenuScene(this.scene, this.textures, isLow);
    this.menuSceneObj = menuObj;
    this.currentLevel = menuObj;
    this.weather.setConfig(this.scene, menuObj.weather);
    this.syncSkyToWeather();
    this.cameraCtrl.camera.position.copy(menuObj.menuCameraPos);
    this.cameraCtrl.camera.lookAt(menuObj.menuCameraLook);

    this.gameState = 'MENU';
    this.activeDialogue = null;
    this.dialogueQueue = [];
    this.voiceEncounter = null;
    this.activePuzzle = null;
    this.activeCutscene = null;
    this.chapterSummary = null;
    this.endingInfo = null;
    this.horrorFlashText = null;
    this.audio.setAmbienceMode('menu');

    if (this.renderer && !this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.cameraCtrl.camera);
    }
    this.emitHUD();
  }

  public startNewGame(nightmareMode = false): void {
    this.audio.init(this.settings);
    const initial = createInitialSave('prologue', nightmareMode);
    const old = SaveManager.loadGame();
    if (old) {
      initial.unlockedChapters = Array.from(new Set([...old.unlockedChapters, 'prologue']));
    }
    const profile = SaveManager.loadProfile();
    profile.totalPlaySessions += 1;
    SaveManager.saveProfile(profile);
    SaveManager.saveGame(initial);
    this.loadFromSave(initial, true);
  }

  public continueGame(): void {
    this.audio.init(this.settings);
    const saved = SaveManager.loadGame();
    if (saved) {
      this.loadFromSave(saved, false);
    } else {
      this.startNewGame(false);
    }
  }

  public startChapter(chapterId: ChapterId, nightmareMode = false): void {
    this.audio.init(this.settings);
    const fresh = createInitialSave(chapterId, nightmareMode);
    const existing = SaveManager.loadGame();
    if (existing) {
      fresh.unlockedChapters = Array.from(new Set([...existing.unlockedChapters, chapterId]));
    }
    SaveManager.saveGame(fresh);
    this.loadFromSave(fresh, chapterId === 'prologue');
  }

  public retryCheckpoint(): void {
    const saved = SaveManager.loadGame();
    if (saved && saved.chapter === this.chapter) {
      this.loadFromSave(saved, false);
    } else {
      this.startChapter(this.chapter, this.nightmareMode);
    }
  }

  public restartChapter(): void {
    this.startChapter(this.chapter, this.nightmareMode);
  }

  public pauseGame(): void {
    if (this.gameState === 'PLAYING') {
      this.gameState = 'PAUSED';
      this.input.clearAll();
      this.voiceEngine.pause();
      this.emitHUD();
    }
  }

  public resumeGame(): void {
    if (this.gameState === 'PAUSED') {
      this.gameState = 'PLAYING';
      this.voiceEngine.resume();
      this.emitHUD();
    }
  }

  public skipDialogue(): void {
    if (!this.activeDialogue) return;
    this.dialogueToken++;
    this.dialogueAudioDriven = false;
    this.voiceEngine.stopMain();
    this.advanceDialogue();
  }

  public skipCutscene(): void {
    if (this.gameState === 'CUTSCENE' && this.activeCutscene) {
      this.voiceEngine.stopMain();
      const cb = this.onCutsceneEnd;
      this.activeCutscene = null;
      this.onCutsceneEnd = null;
      if (cb) cb();
      else {
        this.gameState = 'PLAYING';
        this.emitHUD();
      }
    }
  }

  public useInventoryItem(itemId: string): void {
    if (itemId === 'kerosene') {
      const idx = this.inventoryIds.indexOf('kerosene');
      if (idx !== -1) {
        this.inventoryIds.splice(idx, 1);
        this.lantern.addFuel(55);
        this.flags.usedKeroseneCount += 1;
        this.audio.playPickup();
        this.showNotification({
          bn: 'হারিকেনে কেরোসিন তেল ভরা হয়েছে (+৫৫%)।',
          en: 'Refilled Hurricane Lantern with kerosene (+55%).',
        });
        if (this.flags.usedKeroseneCount >= 2) {
          this.grantAchievement('keeper_of_flame');
        }
        this.emitHUD();
      }
    }
  }

  public closePuzzle(): void {
    if (this.activePuzzle) {
      this.activePuzzle = null;
      this.emitHUD();
    }
  }

  private grantAchievement(id: AchievementId): void {
    if (SaveManager.unlockAchievement(id)) {
      const def = ACHIEVEMENTS.find((a) => a.id === id);
      if (def) {
        this.showNotification({
          bn: `অর্জন আনলক হয়েছে: ${def.title.bn}`,
          en: `Achievement Unlocked: ${def.title.en}`,
        });
      }
    }
  }

  private checkCollectibleAchievements(): void {
    if (this.flags.foundMayaPhoto && this.flags.foundMayaBracelet && this.flags.foundMayaFinalDiary) {
      this.grantAchievement('forgotten_memories');
    }
  }

  private loadFromSave(save: SaveData, playOpeningCutscene: boolean): void {
    if (!this.textures) return;
    this.clearScene();
    const isLow = this.resolveEffectiveQuality() === 'low';
    this.addSceneBaseRig();

    this.chapter = save.chapter;
    this.nightmareMode = save.nightmareMode;
    this.checkpointId = save.checkpointId;
    this.flags = { ...save.flags };
    this.inventoryIds = [...save.inventory];
    this.unlockedChapters = Array.from(new Set([...save.unlockedChapters, save.chapter]));
    this.triggeredEvents.clear();
    this.dialogueQueue = [];
    this.activeDialogue = null;
    this.voiceEncounter = null;
    this.activePuzzle = null;
    this.chapterSummary = null;
    this.endingInfo = null;
    this.horrorFlashText = null;
    this.rebuildCluesAndJournal();
    this.voiceEngine.preloadChapter(this.chapter);

    const deps = {
      scene: this.scene,
      textures: this.textures,
      collision: this.collision,
      isLowGraphics: isLow,
    };

    switch (this.chapter) {
      case 'prologue':
        this.currentLevel = buildPrologueLevel(deps);
        this.hemiLight.intensity = 1.05;
        this.moonLight.intensity = 1.3;
        break;
      case 'chapter1':
        this.currentLevel = buildChapter1Level(deps);
        this.hemiLight.intensity = 0.52;
        this.moonLight.intensity = 0.85;
        if (this.flags.unlockedBackDoor) this.collision.setColliderActive('house_back_door', false);
        break;
      case 'chapter2':
        this.currentLevel = buildChapter2Level(deps);
        this.hemiLight.intensity = 0.56;
        this.moonLight.intensity = 0.92;
        if (this.flags.forestPathChosen !== 'none') this.collision.setColliderActive('crossroads_fog_wall', false);
        if (this.flags.unlockedForestGate) this.collision.setColliderActive('forest_gate_collider', false);
        break;
      case 'chapter3':
        this.currentLevel = buildChapter3Level(deps);
        this.hemiLight.intensity = 0.58;
        this.moonLight.intensity = 0.96;
        if (this.flags.solvedReflectionPuzzle) this.collision.setColliderActive('pond_barrier', false);
        break;
      case 'chapter4':
        this.currentLevel = buildChapter4Level(deps);
        this.hemiLight.intensity = 0.52;
        this.moonLight.intensity = 0.86;
        if (this.flags.solvedPhotoSequence && this.flags.foundMansionMap) {
          this.collision.setColliderActive('village_gate_collider', false);
        }
        break;
      case 'chapter5':
        this.currentLevel = buildChapter5Level(deps);
        this.hemiLight.intensity = 0.46;
        this.moonLight.intensity = 0.78;
        if (this.flags.solvedPortraitPuzzle) this.collision.setColliderActive('mansion_portrait_door', false);
        if (this.flags.solvedMansionSeal) this.collision.setColliderActive('mansion_vault_gate', false);
        break;
      case 'chapter6':
        this.currentLevel = buildChapter6Level(deps);
        this.hemiLight.intensity = 0.5;
        this.moonLight.intensity = 0.88;
        if (this.flags.passedFinalIllusion) this.collision.setColliderActive('ch6_illusion_wall', false);
        break;
    }

    this.weather.setConfig(this.scene, this.currentLevel.weather);
    this.syncSkyToWeather();
    this.cameraCtrl.setBounds(this.currentLevel.cameraBounds);
    this.audio.setAmbienceMode(this.currentLevel.ambienceMode);
    this.horrorDirector.resetForChapter(this.scene, this.chapter, this.nightmareMode);

    // Spawn Arif
    const arifRig = createArifCharacter(this.textures);
    this.scene.add(arifRig.root);
    this.player = new PlayerController(arifRig);
    const spawnX = save.checkpointId.endsWith('_start') ? this.currentLevel.spawnPos.x : save.playerX;
    const spawnZ = save.checkpointId.endsWith('_start') ? this.currentLevel.spawnPos.z : save.playerZ;
    const groundY = this.collision.getGroundHeight(spawnX, spawnZ, 0.5);
    this.player.teleport(spawnX, groundY, spawnZ, 1);
    this.player.stamina = save.stamina ?? 100;
    this.cameraCtrl.snapTo(spawnX, groundY, spawnZ);

    // Configure lantern & fear
    this.lantern.configure(
      this.inventoryIds.includes('lantern') || this.flags.gotLantern,
      save.lanternOn,
      save.lanternFuel,
    );
    this.fear.reset(save.fear);

    // Spawn Nishi enemy rig configured per chapter
    const nishiRig = createNishiCharacter(this.textures);
    this.scene.add(nishiRig.root);
    this.enemy = new EnemyAI(nishiRig);
    this.configureEnemyForChapter(spawnX);

    if (this.renderer && !this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.cameraCtrl.camera);
    }

    this.playChapterIntro(save, playOpeningCutscene);
  }

  private configureEnemyForChapter(spawnX: number): void {
    if (!this.enemy) return;
    if (this.chapter === 'chapter2') {
      this.enemy.configure({
        active: true,
        state: this.flags.unlockedForestGate ? 'CHASING' : 'OBSERVING',
        x: this.flags.unlockedForestGate ? spawnX - 11 : 18,
        z: this.flags.unlockedForestGate ? 0 : -6.2,
        patrolMinX: -12,
        patrolMaxX: 95,
        forcedChase: this.flags.unlockedForestGate,
      });
    } else if (this.chapter === 'chapter3') {
      this.enemy.configure({
        active: this.flags.solvedReflectionPuzzle,
        state: this.flags.solvedReflectionPuzzle ? 'CHASING' : 'DORMANT',
        x: this.flags.solvedReflectionPuzzle ? spawnX - 10 : 38,
        z: this.flags.solvedReflectionPuzzle ? 0 : -6.5,
        patrolMinX: 16,
        patrolMaxX: 70,
        forcedChase: this.flags.solvedReflectionPuzzle,
      });
    } else if (this.chapter === 'chapter4') {
      this.enemy.configure({
        active: true,
        state: 'STALKING',
        x: Math.max(spawnX + 18, 4),
        z: -5.4,
        patrolMinX: -18,
        patrolMaxX: 88,
        forcedChase: false,
      });
    } else if (this.chapter === 'chapter5') {
      this.enemy.configure({
        active: this.flags.solvedPortraitPuzzle,
        state: this.flags.solvedPortraitPuzzle ? 'OBSERVING' : 'DORMANT',
        x: 42,
        z: -2.4,
        patrolMinX: 14,
        patrolMaxX: 86,
        forcedChase: false,
      });
    } else if (this.chapter === 'chapter6') {
      this.enemy.configure({
        active: this.flags.passedFinalIllusion,
        state: this.flags.passedFinalIllusion ? 'CHASING' : 'OBSERVING',
        x: this.flags.passedFinalIllusion ? spawnX - 11 : -4,
        z: this.flags.passedFinalIllusion ? 0 : -5.5,
        patrolMinX: -12,
        patrolMaxX: 86,
        forcedChase: this.flags.passedFinalIllusion,
      });
    } else {
      this.enemy.configure({ active: false, state: 'DORMANT', x: 0, z: -15 });
    }
  }

  private playChapterIntro(save: SaveData, playOpeningCutscene: boolean): void {
    if (playOpeningCutscene && this.chapter === 'prologue') {
      this.startCutscene(
        {
          id: 'prologue_intro',
          lines: [
            { bn: '“কিছু ডাক কখনো উত্তর দিতে নেই...”', en: '"Some calls must never be answered..."' },
            {
              bn: 'সাত বছর পর দাদির চিঠি পেয়ে আরিফ ফিরে এসেছে তার পৈতৃক গ্রামে।',
              en: 'Seven years later, a desperate letter from his grandmother draws Arif back to his ancestral village.',
            },
          ],
          duration: 6.0,
          elapsed: 0,
        },
        () => {
          this.gameState = 'PLAYING';
          this.queueDialogue([
            {
              speaker: { bn: 'আরিফ', en: 'Arif' },
              text: {
                bn: 'সন্ধ্যা হয়ে আসছে... বৃষ্টিটাও বাড়ছে। আগে মাঝির কাছ থেকে খোঁজ নিয়ে দাদির বাড়ি যাই।',
                en: 'Dusk is falling... and the rain is picking up. Let me speak with the boatman and head to Dadi’s house.',
              },
              duration: 4.5,
            },
          ]);
          this.emitHUD();
        },
      );
      return;
    }

    this.gameState = 'PLAYING';

    if (this.chapter === 'chapter1' && !this.flags.gotLantern) {
      this.queueDialogue([
        {
          speaker: { bn: 'অজানা কণ্ঠ (বাইরে থেকে)', en: 'Familiar Voice (Outside)' },
          text: { bn: '“আরিফ... দরজাটা খোল...”', en: '"Arif... open the door..."' },
          duration: 4.2,
          isWhisper: true,
          category: 'nishi_imitation',
          pan: 0.75,
        },
        {
          speaker: { bn: 'আরিফ', en: 'Arif' },
          text: {
            bn: 'ওটা কি মায়ার গলা?! না... দাদি বলেছিলেন রাতে উত্তর না দিতে। আগে টেবিল থেকে হারিকেনটা জ্বালাই।',
            en: 'Was that Maya’s voice?! No... Dadi warned me never to answer at night. First, let me light the hurricane lantern.',
          },
          duration: 4.8,
        },
      ]);
    } else if (this.chapter === 'chapter2' && save.checkpointId === 'chapter2_start') {
      this.queueDialogue([
        {
          speaker: { bn: 'আরিফ', en: 'Arif' },
          text: {
            bn: 'কাদায় ভেজা পায়ের ছাপগুলো এই বাঁশবনের ভেতর ঢুকেছে... [C] চেপে লুকানো ও [F] চেপে হারিকেন নেভানো যায়।',
            en: 'The wet footprints lead deep into this bamboo forest... Use [C] inside cover and [F] to hide your flame.',
          },
          duration: 5.0,
        },
      ]);
    } else if (this.chapter === 'chapter3' && save.checkpointId === 'chapter3_start') {
      this.queueDialogue([
        {
          speaker: { bn: 'আরিফ', en: 'Arif' },
          text: {
            bn: 'শৈশবের সেই পরিত্যক্ত পুকুরপাড়... বাতাস একদম থেমে গেছে। পানির দিকে তাকালে কেমন অদ্ভুত লাগছে।',
            en: 'Our abandoned childhood pond... the wind has gone completely dead. Something feels wrong about the water.',
          },
          duration: 5.0,
        },
      ]);
    } else if (this.chapter === 'chapter4' && save.checkpointId === 'chapter4_start') {
      this.queueDialogue([
        {
          speaker: { bn: 'আরিফ', en: 'Arif' },
          text: {
            bn: 'পুরোনো শিমুলতলী গ্রাম... বহু বছর আগেই সবাই চলে গেছে। ও আশেপাশেই ওত পেতে আছে—খড়ের গাদায় লুকিয়ে প্রাথমিক বিদ্যালয় পর্যন্ত পৌঁছাতে হবে।',
            en: 'Old Shimultoli village... abandoned for years. It is stalking these lanes—use the haystacks for cover and reach the Primary School.',
          },
          duration: 5.4,
        },
      ]);
    } else if (this.chapter === 'chapter5' && save.checkpointId === 'chapter5_start') {
      this.queueDialogue([
        {
          speaker: { bn: 'আরিফ', en: 'Arif' },
          text: {
            bn: 'জমিদারবাড়ির ধ্বংসস্তূপ... মায়া শেষবার এখানেই এসেছিল। এই দেয়ালগুলোর ভেতরেই শতবর্ষী অভিশাপের সত্য লুকানো।',
            en: 'The ruined Zamindar Mansion... this is where Maya came last. Somewhere inside these cracked halls lies the century-old truth.',
          },
          duration: 5.2,
        },
      ]);
    } else if (this.chapter === 'chapter6' && save.checkpointId === 'chapter6_start') {
      this.queueDialogue([
        {
          speaker: { bn: 'আরিফ', en: 'Arif' },
          text: {
            bn: 'ভোর হতে আর বেশি সময় নেই—ঝড়টা ভয়ংকর হয়ে উঠেছে। আমাকে প্রাচীন বটতলায় পৌঁছাতেই হবে, এই অভিশাপ আজই শেষ করব।',
            en: 'Dawn is nearly here—the storm is tearing the village apart. I must reach the Ancient Banyan Tree and end this curse tonight.',
          },
          duration: 5.4,
        },
      ]);
    }
    this.emitHUD();
  }

  private startCutscene(data: CutsceneData, onEnd: () => void): void {
    this.gameState = 'CUTSCENE';
    this.activeCutscene = data;
    this.onCutsceneEnd = onEnd;
    this.input.clearAll();
    this.voiceEngine.stopMain();
    this.playCutsceneNarration(data);
    this.emitHUD();
  }

  private playCutsceneNarration(data: CutsceneData): void {
    const cutsceneId = data.id;
    const playLineAt = (idx: number) => {
      if (this.gameState !== 'CUTSCENE' || !this.activeCutscene || this.activeCutscene.id !== cutsceneId) {
        return;
      }
      const line = data.lines[idx];
      if (!line) return;
      void this.voiceEngine.play({
        textBn: line.bn,
        priority: 'cinematic',
        onStart: (_entry, durationSec) => {
          if (this.activeCutscene && this.activeCutscene.id === cutsceneId) {
            this.activeCutscene.duration = Math.max(
              this.activeCutscene.duration,
              this.activeCutscene.elapsed + durationSec + 0.8,
            );
          }
        },
        onEnded: () => {
          playLineAt(idx + 1);
        },
      });
    };
    playLineAt(0);
  }

  private saveCheckpoint(checkpointId: string): void {
    if (!this.player) return;
    this.checkpointId = checkpointId;
    const data: SaveData = {
      version: 2,
      timestamp: Date.now(),
      chapter: this.chapter,
      checkpointId,
      playerX: this.player.position.x,
      playerZ: this.player.position.z,
      lanternFuel: this.lantern.fuel,
      lanternOn: this.lantern.isOn,
      fear: this.fear.value,
      stamina: this.player.stamina,
      nightmareMode: this.nightmareMode,
      inventory: [...this.inventoryIds],
      clues: this.clues.map((c) => c.en),
      unlockedChapters: [...this.unlockedChapters],
      flags: { ...this.flags },
    };
    SaveManager.saveGame(data);
    this.showNotification({ bn: 'চেকপয়েন্ট সংরক্ষিত হয়েছে', en: 'Checkpoint Saved' });
  }

  private addItem(itemId: string): void {
    if (!this.inventoryIds.includes(itemId)) {
      this.inventoryIds.push(itemId);
    }
    this.audio.playPickup();
    const item = ITEM_CATALOG[itemId];
    if (item) {
      if (item.category === 'photograph') SaveManager.recordCollectible(itemId, 'photo');
      if (item.category === 'diary') SaveManager.recordCollectible(itemId, 'diary');
      this.showNotification({
        bn: `সংগৃহীত: ${item.name.bn}`,
        en: `Collected: ${item.name.en}`,
      });
    }
    this.checkCollectibleAchievements();
  }

  private rebuildCluesAndJournal(): void {
    const list: LocalizedText[] = [];
    const journal: JournalEntry[] = [];

    list.push({
      bn: 'দাদির সতর্কতা: রাতে কেউ নাম ধরে ডাকলে কখনো উত্তর দেবে না।',
      en: "Dadi's Warning: Never answer a voice calling your name in the night.",
    });
    journal.push({
      id: 'j_prologue',
      chapter: 'prologue',
      title: { bn: 'গ্রামে ফেরা', en: 'Returning to the Village' },
      body: {
        bn: 'সাত বছর পর দাদির চিঠি পেয়ে গ্রামে ফিরেছি। বুড়ো মাঝি আর দাদি—দুজনের চোখেই অদ্ভুত ভয়। রাতে নাকি আবার মায়ার গলার মতো ডাক শোনা যাচ্ছে।',
        en: 'Returned after seven years because of Dadi’s letter. Both the old boatman and Dadi are terrified—something has begun mimicking Maya’s voice again at night.',
      },
    });

    if (this.flags.readDiary) {
      list.push({
        bn: 'ডায়েরির সূত্র: নিশি ভেজা কাদায় পায়ের ছাপ ফেলে না। চাবির প্রতীক—চাঁদ, বাঁশপাতা, বৃষ্টি।',
        en: 'Diary Clue: Nishi leaves no wet footprints in mud. Key symbols — Moon, Bamboo, Rain.',
      });
      journal.push({
        id: 'j_ch1',
        chapter: 'chapter1',
        title: { bn: 'দাদির ডায়েরি ও নিশির নিয়ম', en: "Dadi's Diary & The Rule of Nishi" },
        body: {
          bn: 'মধ্যরাতে দরজার বাইরে থেকে চেনা কণ্ঠে ডাক এলো। দাদির ডায়েরিতে স্পষ্ট লেখা: নিশি কেবল পরিচিত কণ্ঠ নকল করে, কিন্তু ভেজা কাদায় পায়ের ছাপ ফেলতে পারে না।',
          en: 'At midnight a familiar voice begged outside. Dadi’s diary makes one rule clear: Nishi imitates loved voices, yet leaves no physical wet footprints in mud.',
        },
      });
    }
    if (this.flags.foundMayaPhoto) {
      list.push({
        bn: 'মায়ার ছবি: “ডাক শুনলে তাকিও না, শুধু কাদার ছাপ দেখো।”',
        en: 'Maya’s Photo: "Do not look when called—follow only the tracks in the mud."',
      });
      journal.push({
        id: 'j_ch2',
        chapter: 'chapter2',
        title: { bn: 'বাঁশবনের সতর্কতা', en: 'Warning in the Bamboo Forest' },
        body: {
          bn: 'ভাঙা লণ্ঠনের পাশে মায়ার শৈশবের ছবি পেলাম। ও নিজেই আমার জন্য চিহ্ন রেখে গেছে—যাতে আমি ভুল ডাকের ফাঁদে না পড়ি।',
          en: 'Found Maya’s childhood photograph beside a broken lantern. She left clues deliberately so I would not fall for Nishi’s calls.',
        },
      });
    }
    if (this.flags.foundMayaBracelet || this.flags.foundPondPhoto) {
      list.push({
        bn: 'নিঃশব্দ পুকুর: যা তীরে নেই কিন্তু পানির প্রতিবিম্বে ভাসে, সেটাই নিশির চিহ্ন। মায়ার চুড়ি পুরোনো গ্রামের দিকে ইঙ্গিত করে।',
        en: 'Silent Pond: What exists only in the reflection marks Nishi. Maya’s glass bangle points toward the Forgotten Village.',
      });
      journal.push({
        id: 'j_ch3',
        chapter: 'chapter3',
        title: { bn: 'পুকুরের অদ্ভুত প্রতিবিম্ব', en: 'The Impossible Reflection' },
        body: {
          bn: 'পুকুরের জলে আমার নিজের ছায়া থেমে গিয়ে আমার দিকে তাকিয়ে রইল। ভাঙা নৌকায় মায়ার সেই সবুজ কাঁচের চুড়ি পেলাম—ও পরিত্যক্ত গ্রামের দিকে গেছে।',
          en: 'My own reflection stopped moving and stared back at me from the dark pond. Inside the rotting boat lay Maya’s green glass bangle—she headed for the old village.',
        },
      });
    }
    if (this.flags.foundMissingRecords || this.flags.foundSchoolDiary) {
      list.push({
        bn: 'নিখোঁজ খাতা: ১৯৮৪–২০১৯ পর্যন্ত ১৭ জন গ্রামবাসী রাতের ডাকে হারিয়েছে। ছবির ক্রম—বন্যার রাত → বটতলা → ভাঙা ঘাট → জমিদারবাড়ি।',
        en: 'Vanished Ledger: 17 villagers lost to midnight calls. Timeline — Flood Night → Banyan → Silent Dock → Zamindar Mansion.',
      });
      journal.push({
        id: 'j_ch4',
        chapter: 'chapter4',
        title: { bn: '১৭ জন নিখোঁজ ও প্রাথমিক বিদ্যালয়', en: 'Seventeen Vanished & The Old School' },
        body: {
          bn: 'শিমুলতলী প্রাথমিক বিদ্যালয়ের নথিতে ১৭ জন নিখোঁজের নাম। মায়া জমিদারবাড়ির পুরোনো ইতিহাস খুঁজে বের করতে গিয়েছিল—সেই মানচিত্র এখন আমার হাতে।',
          en: 'The village ledger records 17 people claimed by midnight voices. Maya traced the origin to the ruined Zamindar Mansion; her red-ink map is now in my hands.',
        },
      });
    }
    if (this.flags.foundMayaFinalDiary || this.flags.foundZamindarChronicle) {
      list.push({
        bn: 'শতবর্ষী সত্য: ১৩১৮ বঙ্গাব্দে বটতলায় একাকী ত্যাগ করা মেয়েটির নাম মুছে ফেলা হয়েছিল। মায়া আরিফকে বাঁচাতে ডাক নিজের ওপর নিয়েছিল।',
        en: 'The Buried Truth: In 1911 a betrayed girl was abandoned under the banyan tree. Maya took the curse upon herself to shield Arif.',
      });
      journal.push({
        id: 'j_ch5',
        chapter: 'chapter5',
        title: { bn: 'জমিদারবাড়ির ভূগর্ভস্থ সত্য', en: 'Truth in the Flooded Cellar' },
        body: {
          bn: 'মায়া মারা যায়নি, ও আমাকে বাঁচাতে নিজের জীবন বাজি রেখেছিল। শত বছর আগে গ্রামবাসীদের নীরব অপরাধই এই নিশির জন্ম দিয়েছে। ভোরের আগে বটতলায় গিয়ে সত্যটা বলতেই হবে।',
          en: 'Maya stepped into the dark to protect me. A century-old betrayal buried beneath the banyan tree birthed Nishi’s sorrow. Before dawn, I will face her at the banyan.',
        },
      });
    }

    this.clues = list;
    this.journal = journal;
  }

  private showNotification(msg: LocalizedText): void {
    this.notification = msg;
    this.notificationTimer = 3.5;
    this.emitHUD();
  }

  private showHorrorFlash(msg: LocalizedText): void {
    this.horrorFlashText = msg;
    this.horrorFlashTimer = 3.2;
    this.emitHUD();
  }

  private recordSubtitleHistory(speaker: LocalizedText, text: LocalizedText, isWhisper?: boolean): void {
    this.subtitleHistory.push({
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      speaker,
      text,
      timestamp: Date.now(),
      isWhisper,
    });
    if (this.subtitleHistory.length > 20) {
      this.subtitleHistory.shift();
    }
  }

  private triggerSpatialNishiVoice(textBn: string, pan = 0, isWhisper = true, priority: 'cinematic' | 'story' | 'ambient' = 'cinematic'): void {
    this.audio.playNishiVoice(textBn, pan, this.settings.voiceVolume);
    void this.voiceEngine.play({
      textBn,
      pan,
      isWhisper,
      priority,
    });
  }

  private queueDialogue(lines: DialogueLine[]): void {
    this.dialogueQueue.push(...lines);
    if (!this.activeDialogue) {
      this.advanceDialogue();
    }
  }

  private advanceDialogue(): void {
    const token = ++this.dialogueToken;
    this.dialogueAudioDriven = false;

    if (this.dialogueQueue.length === 0) {
      this.activeDialogue = null;
      this.dialogueTimer = 0;
      this.emitHUD();
      return;
    }

    const next = this.dialogueQueue.shift()!;
    this.activeDialogue = { ...next, audioSynced: false };
    this.dialogueTimer = next.duration ?? 4.4;
    this.recordSubtitleHistory(next.speaker, next.text, next.isWhisper);

    if (next.isWhisper) {
      this.audio.playNishiVoice(next.text.bn, next.pan ?? 0, this.settings.voiceVolume);
    }

    // Play prerecorded Gemini Bengali voice and synchronize subtitle completion to real audio `onended`!
    void this.voiceEngine
      .play({
        id: next.id,
        textBn: next.text.bn,
        pan: next.pan,
        worldPos: next.worldPos,
        isWhisper: next.isWhisper,
        priority: next.isWhisper ? 'cinematic' : 'story',
        onStart: (_entry, durationSec) => {
          if (this.dialogueToken !== token || !this.activeDialogue) return;
          this.dialogueAudioDriven = true;
          this.activeDialogue.audioSynced = true;
          // Safety ceiling slightly above actual clip length in case browser suspends onended
          this.dialogueTimer = Math.max(durationSec + 1.2, 2.5);
          this.emitHUD();
        },
        onEnded: () => {
          if (this.dialogueToken !== token) return;
          this.scheduleStoryTimeout(() => {
            if (this.dialogueToken === token && this.gameState === 'PLAYING') {
              this.advanceDialogue();
            }
          }, 350);
        },
      })
      .then((started) => {
        if (!started && this.dialogueToken === token) {
          this.dialogueAudioDriven = false;
        }
      });

    this.emitHUD();
  }

  public resolveVoiceChoice(action: 'answer' | 'ignore' | 'investigate' | 'hide' | 'follow'): void {
    if (!this.voiceEncounter) return;
    const enc = this.voiceEncounter;
    this.voiceEncounter = null;
    this.voiceEngine.stopMain();

    // Handle genuine/memory echo voices vs Nishi trap imitations!
    if (!enc.isTrap && (action === 'answer' || action === 'investigate')) {
      this.flags.trustedGenuineVoices += 1;
      this.fear.calm(14);
      this.lantern.addFuel(15);
      this.showNotification({
        bn: 'এটি নিশির ফাঁদ ছিল না—স্মৃতির সত্যিকারের সুর তোমাকে শক্তি দিয়েছে।',
        en: 'Not a trap—a genuine memory steadies your resolve (+15% Lantern).',
      });
      this.queueDialogue([
        {
          speaker: { bn: 'মায়ার স্মৃতি (সত্য)', en: "Maya's Memory (Genuine)" },
          text: {
            bn: '“ভয় পাস না আরিফ... বটতলার নিচে যে সত্য চাপা আছে, সেটা ভোরের আগে বের করিস।”',
            en: '"Do not be afraid, Arif... uncover what they buried beneath the banyan tree before dawn."',
          },
          duration: 4.6,
        },
      ]);
      this.emitHUD();
      return;
    }

    if (action === 'answer' || action === 'follow') {
      this.flags.answeredNishiCount += 1;
      this.fear.addSpike(this.nightmareMode ? 34 : 26);
      this.audio.playStinger();
      this.cameraCtrl.addShake(0.65);
      this.weather.triggerLightning(this.settings.reducedFlashing);
      this.audio.playThunder();
      this.player?.triggerLookBehind();
      this.player?.triggerStumble();

      if (this.enemy && this.enemy.active && this.player) {
        this.enemy.alertTo(this.player.position.x, this.player.position.z, this.nightmareMode);
      }

      this.queueDialogue([
        {
          speaker: { bn: 'নিশি', en: 'Nishi' },
          text: {
            bn: '“তুমি উত্তর দিয়েছ আরিফ... এবার আমি আসছি...”',
            en: '"You answered me, Arif... now I am coming..."',
          },
          duration: 4.2,
          isWhisper: true,
          category: 'nishi_imitation',
          pan: enc.direction === 'left' ? -0.8 : 0.8,
        },
      ]);
    } else if (action === 'ignore' || action === 'hide') {
      this.flags.ignoredNishiCount += 1;
      this.fear.calm(10);
      this.showNotification({
        bn: 'তুমি ডাকের উত্তর দাওনি। অন্ধকারে কণ্ঠটি মিলিয়ে গেল...',
        en: 'You stayed silent. The voice fades back into the dark...',
      });
      this.queueDialogue([
        {
          speaker: { bn: 'আরিফ', en: 'Arif' },
          text: {
            bn: 'দাদির কথা ঠিক... নকল কণ্ঠে সাড়া না দিলে ও কাছে আসতে পারে না।',
            en: 'Dadi was right... if I do not answer an imitation, it cannot claim me.',
          },
          duration: 3.8,
        },
      ]);
    } else if (action === 'investigate') {
      this.fear.addSpike(8);
      this.queueDialogue([
        {
          speaker: { bn: 'আরিফ', en: 'Arif' },
          text: {
            bn: 'সরাসরি উত্তর দেব না। আগে চারপাশের প্রমাণ আর পায়ের ছাপ পরীক্ষা করে নিই।',
            en: 'I will not answer blindly. Let me inspect my surroundings and verify the clues first.',
          },
          duration: 4.0,
        },
      ]);
    }

    this.emitHUD();
  }

  public solvePuzzle(puzzleId: ActivePuzzle['id'], choice: string): { success: boolean; feedback: LocalizedText } {
    // 1. Ch 1 Clay Pot Symbol Seal
    if (puzzleId === 'clay_pot_key') {
      if (choice === 'moon-bamboo-rain') {
        this.flags.foundBackyardKey = true;
        this.addItem('backyard_key');
        this.activePuzzle = null;
        this.fear.calm(8);
        this.queueDialogue([
          {
            speaker: { bn: 'আরিফ', en: 'Arif' },
            text: {
              bn: 'পেয়ে গেছি! মাটির কলসের ভেতরে পেছনের দরজার লোহার চাবি। এখন পেছনের দরজা খোলা যাবে।',
              en: 'Found it! The rusted iron key to the backyard door was hidden inside the clay pot.',
            },
            duration: 4.0,
          },
        ]);
        this.emitHUD();
        return {
          success: true,
          feedback: { bn: 'সঠিক প্রতীক মিলেছে! চাবি পাওয়া গেছে।', en: 'Correct symbols aligned! Key acquired.' },
        };
      }
      this.fear.addSpike(5);
      return {
        success: false,
        feedback: {
          bn: 'চিহ্নগুলো মেলেনি। দাদির ডায়েরিতে লেখা তিন প্রতীকের ক্রম মনে করো।',
          en: 'The seal did not budge. Recall the three symbols in Dadi’s diary.',
        },
      };
    }

    // 2. Ch 2 Forest Crossroads
    if (puzzleId === 'forest_crossroads') {
      if (choice === 'footprints') {
        this.flags.forestPathChosen = 'footprints';
        this.collision.setColliderActive('crossroads_fog_wall', false);
        this.activePuzzle = null;
        this.fear.calm(12);
        this.audio.playPickup();
        this.saveCheckpoint('chapter2_past_crossroads');
        this.queueDialogue([
          {
            speaker: { bn: 'আরিফ', en: 'Arif' },
            text: {
              bn: 'নিশি কাদায় পায়ের ছাপ ফেলে না—এই ভেজা ছাপগুলোই সঠিক পথ! কুয়াশা সরে যাচ্ছে...',
              en: 'Nishi leaves no footprints in mud—these wet tracks are the true path! The thicket opens ahead...',
            },
            duration: 4.5,
          },
        ]);
        this.enemy?.configure({
          active: true,
          state: 'STALKING',
          x: 34,
          z: -5.5,
          patrolMinX: 12,
          patrolMaxX: 54,
        });
        this.emitHUD();
        return { success: true, feedback: { bn: 'সঠিক পথ নির্বাচন করেছ!', en: 'You chose the true path!' } };
      } else if (choice === 'voice') {
        this.flags.answeredNishiCount += 1;
        this.fear.addSpike(26);
        this.audio.playStinger();
        this.cameraCtrl.addShake(0.6);
        this.weather.triggerLightning(this.settings.reducedFlashing);
        this.triggerSpatialNishiVoice('ভুল পথ বেছে নিয়েছ আরিফ...', -0.7, true, 'cinematic');
        return {
          success: false,
          feedback: {
            bn: 'সেটা নিশির ফাঁদ ছিল! কুয়াশায় পথ বন্ধ হয়ে গেছে। ডায়েরির প্রমাণ মনে করো।',
            en: 'That voice was Nishi’s trap! The mist closes in. Trust the physical evidence from the diary.',
          },
        };
      } else {
        if (!this.flags.foundMayaPhoto) {
          this.flags.foundMayaPhoto = true;
          this.addItem('maya_photo');
          this.lantern.addFuel(30);
          this.rebuildCluesAndJournal();
        }
        return {
          success: false,
          feedback: {
            bn: 'ভাঙা লণ্ঠনের পাশে মায়ার ছবি ও তেল পাওয়া গেছে, কিন্তু সামনে বাঁশঝাড় বন্ধ। ছবিটির লেখা পড়ে সঠিক পথ বেছে নাও।',
            en: 'You found Maya’s photo & extra kerosene by the broken lantern, but the path ahead is blocked. Choose the true trail.',
          },
        };
      }
    }

    // 3. Ch 2 Gate Lock
    if (puzzleId === 'gate_lock' && choice === 'unlock') {
      this.flags.unlockedForestGate = true;
      this.flags.chaseStarted = true;
      this.collision.setColliderActive('forest_gate_collider', false);
      this.activePuzzle = null;
      this.audio.playDoorCreak();
      this.audio.playThunder();
      this.audio.playStinger();
      this.weather.triggerLightning(this.settings.reducedFlashing);
      this.cameraCtrl.addShake(0.8);
      this.saveCheckpoint('chapter2_chase_start');
      if (this.enemy && this.player) this.enemy.startChase(this.player.position.x - 10.5);
      this.queueDialogue([
        {
          speaker: { bn: 'নিশি', en: 'Nishi' },
          text: { bn: '“পালাবি কোথায় আরিফ?!”', en: '"Where will you run, Arif?!"' },
          duration: 3.4,
          isWhisper: true,
          pan: -0.9,
        },
        {
          speaker: { bn: 'আরিফ', en: 'Arif' },
          text: {
            bn: 'ও পেছনে আসছে! দৌড়াও [Shift + D], বাঁশের গুঁড়ি টপকে [Space] সাঁকো পার হয়ে আলোর ঘরে পৌঁছাও!',
            en: 'It’s right behind me! SPRINT [Shift + D], JUMP [Space] over fallen bamboo, and cross the bridge to the lit shed!',
          },
          duration: 5.5,
        },
      ]);
      this.emitHUD();
      return { success: true, feedback: { bn: 'ফটক খুলেছে—দৌড়াও!', en: 'Gate unlocked—RUN!' } };
    }

    // 4. Ch 3 Pond Reflection Symbol Puzzle
    if (puzzleId === 'pond_reflection') {
      if (choice === 'lantern_reflection') {
        this.flags.solvedReflectionPuzzle = true;
        this.collision.setColliderActive('pond_barrier', false);
        this.activePuzzle = null;
        this.audio.playDoorCreak();
        this.audio.playStinger();
        this.weather.triggerLightning(this.settings.reducedFlashing);
        this.cameraCtrl.addShake(0.65);
        this.saveCheckpoint('chapter3_pond_escape');
        if (this.enemy && this.player) {
          this.enemy.startChase(this.player.position.x - 10.0);
        }
        this.queueDialogue([
          {
            speaker: { bn: 'আরিফ', en: 'Arif' },
            text: {
              bn: 'তীরে লণ্ঠন নেই, ওটা শুধু জলের প্রতিবিম্বে ভাসছে! বেড়া সরে গেছে—কিন্তু কুয়াশা থেকে ও উঠে আসছে! ভাঙা বাঁশের সাঁকো দিয়ে দৌড়াও!',
              en: 'There is no lantern on the bank—only in the water! The barrier fell, and Nishi is rising from the mist! Run across the damaged bamboo walkway!',
            },
            duration: 5.4,
          },
        ]);
        this.emitHUD();
        return { success: true, feedback: { bn: 'প্রতিবিম্বের ধাঁধা সমাধান হয়েছে—দৌড়াও!', en: 'Reflection solved—RUN!' } };
      }
      this.fear.addSpike(10);
      return {
        success: false,
        feedback: {
          bn: 'সেটি তো তীরেই বাস্তবে আছে! পানিতে তাকাও—কোন প্রতীকটি তীরে নেই, শুধু জলে ভাসছে?',
          en: 'That object actually stands on the bank! Look at the pond water—which symbol exists ONLY in the reflection?',
        },
      };
    }

    // 5. Ch 4 Photograph Chronology Board
    if (puzzleId === 'photo_sequence') {
      if (choice === 'flood-banyan-dock-mansion') {
        this.flags.solvedPhotoSequence = true;
        this.flags.foundMansionMap = true;
        this.addItem('mansion_map');
        this.collision.setColliderActive('village_gate_collider', false);
        this.activePuzzle = null;
        this.rebuildCluesAndJournal();
        this.saveCheckpoint('chapter4_has_map');
        this.queueDialogue([
          {
            speaker: { bn: 'আরিফ', en: 'Arif' },
            text: {
              bn: 'ছবিগুলোর পেছনে লুকানো জমিদারবাড়ির লাল কালির নকশা পেলাম! গ্রামের শেষ ফটক এখন খোলা যাবে—সাবধানে এগোই।',
              en: 'Hidden behind the timeline photos was Maya’s red-ink map to the Zamindar Mansion! Now to reach the village exit gate.',
            },
            duration: 5.0,
          },
        ]);
        this.emitHUD();
        return { success: true, feedback: { bn: 'সঠিক ক্রম! জমিদারবাড়ির নকশা পাওয়া গেছে।', en: 'Timeline matched! Mansion Map acquired.' } };
      }
      this.fear.addSpike(6);
      return {
        success: false,
        feedback: {
          bn: 'ছবির ক্রম ঠিক হয়নি। স্কুলের ডায়েরি পাতায় মায়ার লেখা ক্রম দেখো।',
          en: 'Wrong chronological order. Check Maya’s School Diary page in your Journal.',
        },
      };
    }

    // 6. Ch 5 Zamindar Portraits Puzzle
    if (puzzleId === 'mansion_portraits') {
      if (choice === '1911-silence-banyan') {
        this.flags.solvedPortraitPuzzle = true;
        this.collision.setColliderActive('mansion_portrait_door', false);
        this.activePuzzle = null;
        this.audio.playDoorCreak();
        this.saveCheckpoint('chapter5_corridor');
        this.enemy?.configure({
          active: true,
          state: 'OBSERVING',
          x: 42,
          z: -2.5,
          patrolMinX: 16,
          patrolMaxX: 86,
        });
        this.queueDialogue([
          {
            speaker: { bn: 'আরিফ', en: 'Arif' },
            text: {
              bn: 'তৈলচিত্রগুলোর আড়ালে লুকানো দরজার তালা খুলেছে। সামনের লম্বা বারান্দাটা কেমন অদ্ভুত নিস্তব্ধ...',
              en: 'The hidden latch behind the portraits clicked open. The long inner corridor ahead feels unnaturally quiet...',
            },
            duration: 4.5,
          },
        ]);
        this.emitHUD();
        return { success: true, feedback: { bn: 'ভেতরের বারান্দার দরজা খুলে গেছে।', en: 'Inner corridor door unlocked.' } };
      }
      this.fear.addSpike(6);
      return {
        success: false,
        feedback: {
          bn: 'তৈলচিত্রের সাল ও প্রতীক মেলেনি। তিনটি ফ্রেমের দিকে মন দাও (১৩১৮ বঙ্গাব্দ / নীরবতা / বটতলা)।',
          en: 'The inscriptions do not align. Check the three portrait plaques carefully.',
        },
      };
    }

    // 7. Ch 5 Century Oath Seal
    if (puzzleId === 'mansion_seal') {
      if (choice === 'silence-shadow-storm') {
        this.flags.solvedMansionSeal = true;
        this.collision.setColliderActive('mansion_vault_gate', false);
        this.activePuzzle = null;
        this.audio.playDoorCreak();
        this.audio.playThunder();
        this.saveCheckpoint('chapter5_vault_open');
        this.queueDialogue([
          {
            speaker: { bn: 'আরিফ', en: 'Arif' },
            text: {
              bn: 'লোহার ফটক খুলেছে! ভেতরে টেবিলের ওপর মায়ার শেষ ডায়েরি আর পুরোনো সিন্দুকটা দেখতে পাচ্ছি!',
              en: 'The iron vault gate swung open! I can see Maya’s final diary and the century-old chest inside!',
            },
            duration: 4.6,
          },
        ]);
        this.emitHUD();
        return { success: true, feedback: { bn: 'শতবর্ষী সিন্দুকের পথ খুলেছে!', en: 'Underground vault opened!' } };
      }
      this.fear.addSpike(8);
      return {
        success: false,
        feedback: {
          bn: 'তালা খুলল না। জমিদারবাড়ির তিন শপথ মনে করো—নীরবতা, ছায়া ও ঝড়।',
          en: 'The vault lock held firm. Align the three oaths: Silence, Shadow, Storm.',
        },
      };
    }

    // 8. Ch 6 Phase 1: Final Illusion Voice Gauntlet
    if (puzzleId === 'final_illusion') {
      if (choice === 'reject_imitations') {
        this.flags.passedFinalIllusion = true;
        this.collision.setColliderActive('ch6_illusion_wall', false);
        this.activePuzzle = null;
        this.audio.playThunder();
        this.audio.playStinger();
        this.weather.triggerLightning(this.settings.reducedFlashing);
        this.cameraCtrl.addShake(0.85);
        this.saveCheckpoint('chapter6_storm_escape');
        if (this.enemy && this.player) {
          this.enemy.startChase(this.player.position.x - 10.5);
        }
        this.queueDialogue([
          {
            speaker: { bn: 'নিশি', en: 'Nishi' },
            text: { bn: '“তুই আমার ডাক থামাতে পারবি না আরিফ!!”', en: '"You cannot silence my call, Arif!!"' },
            duration: 3.6,
            isWhisper: true,
            pan: -0.8,
          },
          {
            speaker: { bn: 'আরিফ', en: 'Arif' },
            text: {
              bn: 'মায়া ভেঙে গেছে! এখন দৌড়াও—ভাঙা সাঁকো আর ঝড়ের ডাল টপকে প্রাচীন বটতলায় পৌঁছাও!',
              en: 'The illusion shattered! SPRINT through the storm, jump the debris, and reach the Ancient Banyan Tree!',
            },
            duration: 5.5,
          },
        ]);
        this.emitHUD();
        return { success: true, feedback: { bn: 'বিভ্রম ভেঙেছে—বটতলার দিকে দৌড়াও!', en: 'Illusion broken—RUN to the Banyan Tree!' } };
      }
      this.flags.answeredNishiCount += 1;
      this.fear.addSpike(22);
      this.audio.playStinger();
      return {
        success: false,
        feedback: {
          bn: 'ওরা কেউ মানুষ নয়! ওরা সবাই নিশির নকল কণ্ঠ। মায়ার শেষ ডায়েরির সত্যটা মনে করো।',
          en: 'None of those pleading voices are real! Remember Maya’s final diary and reject the imitations.',
        },
      };
    }

    // 9. Ch 6 Phase 3: Final Confrontation Decision -> 3 Complete Endings!
    if (puzzleId === 'final_decision') {
      this.activePuzzle = null;
      this.flags.completedFinalEscape = true;
      this.enemy?.configure({ active: false, state: 'DORMANT', x: 0, z: -20 });
      SaveManager.recordChapterComplete('chapter6');

      if (this.flags.answeredNishiCount === 0) {
        this.grantAchievement('never_answer');
      }

      if (choice === 'truth' && this.hasCompleteEvidence()) {
        this.flags.finalChoice = 'truth';
        this.triggerEnding({
          type: 'secret',
          dawnScene: true,
          title: { bn: 'ভুলে যাওয়া সত্য (গোপন পরিণতি)', en: 'The Forgotten Truth (Secret Ending)' },
          description: {
            bn: 'আরিফ বটতলার নিচে চাপা পড়া শতবর্ষী নাম ও মায়ার ত্যাগের সত্য সবার সামনে উচ্চারণ করে। নিশির ভয়াল রূপ মিলিয়ে যায় এক ক্লান্ত, পরিত্যক্ত মেয়ের ছায়ায়—অবশেষে সে স্বীকৃতি পেয়ে মুক্তি পায়।',
            en: 'Arif speaks aloud the century-old name buried beneath the banyan tree and reveals Maya’s selfless sacrifice. Nishi’s monstrous form dissolves into a weary, forgotten girl who finally finds peace after a hundred years of silence.',
          },
          epilogue: {
            bn: 'সোনালি রোদ আর ভোরের পাখির ডাকে শিমুলতলী গ্রাম জেগে ওঠে। কুয়াশার ওপারে মায়ার হারানো কাঁচের চুড়ি সূর্যের আলোয় ঝিকমিক করে—রাতের অভিশাপ চিরতরে ভেঙে গেছে। (নাইটমেয়ার মোড আনলক হয়েছে)',
            en: 'Golden sunlight and morning birdsong sweep across Shimultoli village. Beyond the lifting mist, Maya’s legacy endures in peace—the midnight curse is broken forever. (Nightmare Mode Unlocked)',
          },
        });
        this.grantAchievement('complete_truth');
        return { success: true, feedback: { bn: 'সম্পূর্ণ সত্য উন্মোচিত হয়েছে।', en: 'The Forgotten Truth unveiled.' } };
      }

      if (choice === 'reject') {
        this.flags.finalChoice = 'reject';
        this.triggerEnding({
          type: 'good',
          dawnScene: true,
          title: { bn: 'নতুন ভোর (ভালো পরিণতি)', en: 'A New Dawn (Good Ending)' },
          description: {
            bn: 'আরিফ শেষবারের মতো নিশির মিথ্যা ডাক প্রত্যাখ্যান করে হারিকেন উঁচু করে ধরে। ঝড় থেমে যায়, পূর্ব দিগন্তে বাংলার সোনালি সূর্যোদয় ফুটে ওঠে—নিশি সূর্যের আলোয় কুয়াশা হয়ে মিলিয়ে যায়।',
            en: 'Standing firm beneath the ancient banyan, Arif rejects Nishi’s final deceptive call and raises his hurricane lantern. The thunderstorm breaks into a warm golden Bengali sunrise as Nishi fades into the morning mist.',
          },
          epilogue: {
            bn: 'বৃষ্টি থেমেছে, ধানখেতে ভোরের আলো আর পাখির ডাক। আরিফ বেঁচে ফিরেছে—কিন্তু মায়ার পুরো সত্য জানতে চাইলে সব প্রমাণ সংগ্রহ করে আবার বটতলায় ফিরে এসো। (নাইটমেয়ার মোড আনলক হয়েছে)',
            en: 'Rain gives way to golden paddy fields and dawn birdsong. Arif survives the night—collect every hidden clue to unlock the Secret Ending. (Nightmare Mode Unlocked)',
          },
        });
        this.grantAchievement('new_dawn');
        return { success: true, feedback: { bn: 'নতুন ভোর উদিত হয়েছে।', en: 'A New Dawn breaks.' } };
      }

      // Bad Ending: Follow Nishi's Illusion
      this.flags.finalChoice = 'follow';
      this.lantern.configure(true, false, 0);
      this.audio.setAmbienceMode('silence');
      this.triggerSpatialNishiVoice('আরিফ... আয়... এবার আমরা একসাথে ডাকব...', 0, true, 'cinematic');
      this.triggerEnding({
        type: 'bad',
        dawnScene: false,
        title: { bn: 'আরেকটি হারানো প্রাণ (অন্ধকার পরিণতি)', en: 'Another Lost Soul (Bad Ending)' },
        description: {
          bn: 'মায়ার নকল কণ্ঠের টানে আরিফ অন্ধকারের দিকে পা বাড়ায়। হাতের হারিকেন নিভে যায়, ঘন কুয়াশা তাকে গ্রাস করে নেয়।',
          en: 'Drawn by the desperate imitation of Maya’s voice, Arif steps willingly into the dark. His hurricane lantern snuffs out as the cold mist swallows him whole.',
        },
        epilogue: {
          bn: 'পরের শ্রাবণের রাতে গ্রামবাসীরা বটতলার দিক থেকে নতুন এক পরিচিত কণ্ঠ শুনতে পায়: “দরজাটা খোল... আমি আরিফ...”',
          en: 'On the next monsoon night, villagers hear a new familiar voice drifting from the banyan tree: "Open the door... it’s Arif..."',
        },
      });
      return { success: true, feedback: { bn: 'অন্ধকার তোমাকে গ্রাস করেছে...', en: 'Darkness claims another voice...' } };
    }

    return { success: false, feedback: { bn: 'চেষ্টা চালিয়ে যাও।', en: 'Keep searching.' } };
  }

  private hasCompleteEvidence(): boolean {
    return (
      this.flags.foundMayaPhoto &&
      this.flags.foundMayaBracelet &&
      this.flags.foundMissingRecords &&
      this.flags.foundMayaFinalDiary &&
      this.flags.foundZamindarChronicle
    );
  }

  private triggerEnding(ending: EndingInfo): void {
    SaveManager.recordEnding(ending.type);
    this.fear.reset(0);
    if (ending.dawnScene) {
      this.audio.setAmbienceMode('dawn');
      this.weather.setConfig(this.scene, {
        rainIntensity: 0,
        windStrength: 0.25,
        fogColor: 0xdba770,
        fogDensity: 0.02,
        lightningEnabled: false,
        skyColor: 0x6d8aa3,
      });
      this.hemiLight.intensity = 1.4;
      this.moonLight.color.setHex(0xffd093);
      this.moonLight.intensity = 1.65;
    }

    // Play a brief atmospheric sunrise/darkness cutscene before showing the Ending Summary
    this.startCutscene(
      {
        id: `ending_${ending.type}`,
        isDawn: Boolean(ending.dawnScene),
        lines: [ending.title, ending.description],
        duration: 6.5,
        elapsed: 0,
      },
      () => {
        this.endingInfo = ending;
        this.chapterSummary = {
          chapter: 'chapter6',
          answeredCalls: this.flags.answeredNishiCount,
          ignoredCalls: this.flags.ignoredNishiCount,
          cluesFound: this.clues.length,
          nextChapter: null,
        };
        this.gameState = 'ENDING';
        this.input.clearAll();
        this.emitHUD();
      },
    );
  }

  private completeChapter(current: ChapterId, next: ChapterId): void {
    this.unlockedChapters = Array.from(new Set([...this.unlockedChapters, current, next]));
    SaveManager.recordChapterComplete(current);
    this.saveCheckpoint(`${current}_complete`);
    this.chapterSummary = {
      chapter: current,
      answeredCalls: this.flags.answeredNishiCount,
      ignoredCalls: this.flags.ignoredNishiCount,
      cluesFound: this.clues.length,
      nextChapter: next,
    };
    this.gameState = 'CHAPTER_COMPLETE';
    this.input.clearAll();
    this.emitHUD();
  }

  private handleInteract(id: string): void {
    this.player?.triggerInteractAnim();

    switch (id) {
      // ===== PROLOGUE =====
      case 'prologue_boatman': {
        this.flags.spokeToBoatman = true;
        this.queueDialogue([
          {
            speaker: { bn: 'বুড়ো মাঝি', en: 'Old Boatman' },
            text: {
              bn: '“বহুদিন পর এলে বাবু। সূর্য ডোবার আগেই দাদির বাড়ি পৌঁছে যেও—শ্রাবণের রাতে এই গ্রামে বাঁশবনের দিক থেকে ডাক আসে।”',
              en: '"Returning after so long, young man. Reach your grandmother’s house before nightfall—on Shravan nights, voices call from the bamboo grove."',
            },
            duration: 5.2,
          },
        ]);
        this.saveCheckpoint('prologue_after_boatman');
        break;
      }

      case 'prologue_teastall': {
        this.queueDialogue([
          {
            speaker: { bn: 'আরিফ', en: 'Arif' },
            text: {
              bn: 'রহিম চাচার চায়ের দোকান... আগে সন্ধ্যায় কত ভিড় থাকত। আজ পুরো গ্রাম কেমন থমথমে।',
              en: 'Rahim uncle’s tea stall... it used to bustle at dusk. Tonight the entire village feels eerily empty.',
            },
            duration: 4.5,
          },
        ]);
        break;
      }

      case 'prologue_dadi': {
        this.flags.spokeToDadi = true;
        this.unlockedChapters = Array.from(new Set([...this.unlockedChapters, 'prologue', 'chapter1']));
        SaveManager.recordChapterComplete('prologue');
        this.audio.playPickup();

        this.queueDialogue([
          {
            speaker: { bn: 'দাদি', en: 'Grandmother (Dadi)' },
            text: {
              bn: '“আরিফ ভাই, তুই এসেছিস! এই হারিকেনটা তোর কাছে রাখ। আর একটা কথা কখনো ভুলিস না—”',
              en: '"Arif, my dear, you came! Keep this hurricane lantern close. And never forget one thing—"',
            },
            duration: 4.0,
          },
          {
            speaker: { bn: 'দাদি', en: 'Grandmother (Dadi)' },
            text: {
              bn: '“রাতে কেউ নাম ধরে ডাকলে উত্তর দিবি না।”',
              en: '"If anyone calls your name in the night, do not answer."',
            },
            duration: 4.2,
          },
        ]);

        this.scheduleStoryTimeout(() => {
          if (this.chapter !== 'prologue' || this.gameState !== 'PLAYING') return;
          this.startCutscene(
            {
              id: 'title_card_to_ch1',
              lines: [
                {
                  bn: 'রাত গভীর হলো। বৃষ্টির শব্দে গ্রাম ডুবে গেছে।',
                  en: 'Midnight fell. The village drowned beneath monsoon rain.',
                },
              ],
              titleCard: {
                main: 'NISHI',
                sub: 'THE MIDNIGHT CALL',
                bengali: 'নিশি — নিশির ডাক',
              },
              duration: 5.5,
              elapsed: 0,
            },
            () => {
              this.startChapter('chapter1', this.nightmareMode);
            },
          );
        }, 7000);
        break;
      }

      // ===== CHAPTER 1 =====
      case 'ch1_lantern':
        this.flags.gotLantern = true;
        this.addItem('lantern');
        this.lantern.configure(true, false, 70);
        this.tryLightLanternIfReady();
        break;
      case 'ch1_matches':
        this.flags.gotMatches = true;
        this.addItem('matches');
        this.tryLightLanternIfReady();
        break;
      case 'ch1_kerosene':
        this.flags.gotKerosene = true;
        this.addItem('kerosene');
        this.lantern.addFuel(35);
        this.tryLightLanternIfReady();
        break;
      case 'ch1_window':
        this.flags.checkedWindow = true;
        this.weather.triggerLightning(this.settings.reducedFlashing);
        this.audio.playThunder();
        this.audio.playStinger();
        this.cameraCtrl.addShake(0.5);
        this.fear.addSpike(18);
        this.queueDialogue([
          {
            speaker: { bn: 'আরিফ', en: 'Arif' },
            text: {
              bn: 'ওটা কী ছিল?! জানালার বাইরে এক লম্বা কালো ছায়া সরে গেল! ওটা মানুষ ছিল না...',
              en: 'What was that?! A tall dark figure just glided past the window! That was not human...',
            },
            duration: 4.5,
          },
        ]);
        break;
      case 'ch1_diary':
        this.flags.readDiary = true;
        if (!this.inventoryIds.includes('old_diary')) this.addItem('old_diary');
        this.rebuildCluesAndJournal();
        this.queueDialogue([
          {
            speaker: { bn: 'দাদির ডায়েরি', en: "Dadi's Diary" },
            text: {
              bn: '“নিশি ভেজা কাদায় পায়ের ছাপ ফেলে না। পেছনের দরজার চাবি মাটির কলসে—প্রতীক: চাঁদ, বাঁশপাতা, বৃষ্টি।”',
              en: '"Nishi leaves no wet footprints in mud. Backyard key hidden by the clay pots—symbols: Moon, Bamboo, Rain."',
            },
            duration: 5.5,
          },
        ]);
        break;
      case 'ch1_clay_pots':
        this.activePuzzle = {
          id: 'clay_pot_key',
          title: { bn: 'মাটির কলসের গোপন চিহ্ন', en: 'Clay Pot Symbol Seal' },
          subtitle: {
            bn: 'দাদির ডায়েরি অনুযায়ী সঠিক তিনটি প্রতীক সাজিয়ে চাবিটি বের করো।',
            en: 'Align the three folklore symbols from Dadi’s diary to open the hidden compartment.',
          },
          hints: [
            { bn: 'দাদির পুরোনো ডায়েরিটি [Tab] চেপে আবার পড়ে দেখো।', en: 'Check Dadi’s Old Diary in your Journal ([Tab]).' },
            { bn: 'প্রথম প্রতীকটি রাতের আকাশের, দ্বিতীয়টি বনের গাছ, তৃতীয়টি শ্রাবণের আবহাওয়া।', en: 'First is the night sky, second is the village grove, third falls from the monsoon clouds.' },
            { bn: 'সঠিক ক্রম: চাঁদ → বাঁশপাতা → বৃষ্টি।', en: 'Direct sequence: Moon → Bamboo → Rain.' },
          ],
        };
        break;
      case 'ch1_back_door':
        if (!this.flags.foundBackyardKey) {
          this.audio.playDoorCreak();
          this.queueDialogue([
            {
              speaker: { bn: 'আরিফ', en: 'Arif' },
              text: {
                bn: 'পেছনের দরজাটা তালাবদ্ধ। ডায়েরি পড়ে মাটির কলসের কাছে চাবিটা খুঁজতে হবে।',
                en: 'The rear door is locked. I should read the diary and search the clay pots for the key.',
              },
              duration: 4.2,
            },
          ]);
        } else {
          this.flags.unlockedBackDoor = true;
          this.collision.setColliderActive('house_back_door', false);
          this.audio.playDoorCreak();
          this.audio.setAmbienceMode('village');
          this.saveCheckpoint('chapter1_backyard');
          this.queueDialogue([
            {
              speaker: { bn: 'আরিফ', en: 'Arif' },
              text: {
                bn: 'দরজা খুলেছে। বাইরে কাদার ওপর কিছু দেখা যাচ্ছে...',
                en: 'The door is open. Wait—there is something pressed into the wet mud outside...',
              },
              duration: 4.0,
            },
          ]);
        }
        break;
      case 'ch1_footprints':
        this.flags.examinedFootprints = true;
        this.rebuildCluesAndJournal();
        this.weather.triggerLightning(this.settings.reducedFlashing);
        this.audio.playThunder();
        this.queueDialogue([
          {
            speaker: { bn: 'আরিফ', en: 'Arif' },
            text: {
              bn: 'খালি পায়ের ভেজা ছাপ! মায়ার ছাপ? ছাপগুলো সোজা বাঁশবনের ভেতর চলে গেছে। আমাকে যেতেই হবে।',
              en: 'Fresh bare footprints in the mud! Could it really be Maya? They lead straight into the bamboo forest.',
            },
            duration: 4.8,
          },
        ]);
        break;
      case 'ch1_forest_gate':
        this.grantAchievement('first_call');
        this.completeChapter('chapter1', 'chapter2');
        break;

      // ===== CHAPTER 2 =====
      case 'ch2_broken_lantern':
        this.flags.foundMayaPhoto = true;
        this.addItem('maya_photo');
        this.lantern.addFuel(35);
        this.rebuildCluesAndJournal();
        this.queueDialogue([
          {
            speaker: { bn: 'আরিফ', en: 'Arif' },
            text: {
              bn: 'এটা মায়ার ছোটবেলার ছবি! পেছনে লেখা— “ডাক শুনলে তাকিও না, শুধু কাদার ছাপ দেখো।”',
              en: 'It’s Maya’s childhood photo! Written on the back: "Do not look when called—follow only the footprints in the mud."',
            },
            duration: 5.0,
          },
        ]);
        break;
      case 'ch2_crossroads':
        this.triggerSpatialNishiVoice('আরিফ... এদিকে আয়... আমি মায়া...', 0.7, true, 'cinematic');
        this.activePuzzle = {
          id: 'forest_crossroads',
          title: { bn: 'বাঁশবনের তিন রাস্তার ধাঁধা', en: 'The Three-Path Crossroads' },
          subtitle: {
            bn: 'ঘন কুয়াশায় তিনটি পথ ভাগ হয়েছে। পূর্বের প্রমাণ ব্যবহার করে সঠিক পথ বেছে নাও।',
            en: 'Three trails split into the dense fog. Use your physical clues to choose the real trail.',
          },
          hints: [
            { bn: 'ডায়েরিতে নিশির দুর্বলতা সম্পর্কে কী লেখা ছিল মনে করো।', en: 'Recall what Dadi’s diary said about what Nishi cannot leave behind.' },
            { bn: 'কণ্ঠস্বর নকল করা যায়, কিন্তু ভেজা কাদায় পায়ের ছাপ নকল করা যায় না।', en: 'Voices can be mimicked, but wet footprints in mud cannot.' },
            { bn: 'সরাসরি নির্দেশ: “ভেজা পায়ের ছাপের পথ” বেছে নাও।', en: 'Direct guidance: Choose the "Wet Footprints" trail.' },
          ],
        };
        break;
      case 'ch2_kerosene':
      case 'ch3_kerosene':
      case 'ch4_kerosene':
      case 'ch5_kerosene':
      case 'ch6_kerosene': {
        const kMesh = this.currentLevel?.dynamicObjects?.kerosenePickup;
        if (kMesh) kMesh.visible = false;
        this.addItem('kerosene');
        this.lantern.addFuel(35);
        this.showNotification({
          bn: 'কেরোসিন সংগ্রহ হয়েছে (+৩৫% হারিকেন ও ব্যাগে অতিরিক্ত তেল)।',
          en: 'Collected Kerosene (+35% Lantern & extra bottle stored in bag).',
        });
        break;
      }
      case 'ch2_gate_key':
        this.flags.foundGateKey = true;
        this.addItem('forest_gate_key');
        this.saveCheckpoint('chapter2_has_gate_key');
        this.queueDialogue([
          {
            speaker: { bn: 'আরিফ', en: 'Arif' },
            text: {
              bn: 'বাঁশবনের ফটকের চাবি পেয়েছি! এখন সামনে ফটকটা খুলতে হবে—খুব সাবধানে, ও আশেপাশেই আছে।',
              en: 'Got the rusted gate key! Now to reach the forest gate ahead—carefully, it’s still prowling nearby.',
            },
            duration: 4.5,
          },
        ]);
        break;
      case 'ch2_forest_gate':
        if (!this.flags.foundGateKey) {
          this.audio.playDoorCreak();
          this.queueDialogue([
            {
              speaker: { bn: 'আরিফ', en: 'Arif' },
              text: {
                bn: 'ফটকে ভারী তালা লাগানো। বটতলার পরিত্যক্ত চায়ের দোকানের পাশে চাবিটা খুঁজতে হবে।',
                en: 'The bamboo gate is padlocked shut. I should search near the abandoned tea stall by the banyan tree.',
              },
              duration: 4.5,
            },
          ]);
        } else {
          this.activePuzzle = {
            id: 'gate_lock',
            title: { bn: 'জংধরা ফটকের তালা', en: 'Rusted Bamboo Gate Lock' },
            subtitle: {
              bn: 'তালা খুলতেই প্রচণ্ড শব্দ হবে—দৌড়ে বাঁশের সাঁকো পার হওয়ার জন্য প্রস্তুত থেকো!',
              en: 'Breaking open this rusted lock will alert Nishi. Be ready to sprint and jump over obstacles!',
            },
            hints: [
              { bn: 'ডানদিকে দৌড়ানোর জন্য প্রস্তুত হও।', en: 'Prepare to sprint immediately to the right.' },
              { bn: 'পথে তিনটি পড়ে থাকা বাঁশের গুঁড়ি আছে—সময়মতো লাফ দিও।', en: 'Three fallen bamboo logs lie ahead—time your jumps.' },
              { bn: 'Shift চেপে দৌড়াও ও Space চেপে লাফ দিয়ে সাঁকো পার হও।', en: 'Hold Shift to sprint and press Space to jump over the logs.' },
            ],
          };
        }
        break;
      case 'ch2_sanctuary_door':
        this.flags.escapedForest = true;
        this.grantAchievement('into_darkness');
        this.completeChapter('chapter2', 'chapter3');
        break;

      // ===== CHAPTER 3 — THE SILENT POND =====
      case 'ch3_swing':
        this.audio.playDoorCreak();
        this.queueDialogue([
          {
            speaker: { bn: 'আরিফ', en: 'Arif' },
            text: {
              bn: 'ছোটবেলায় এই দোলনায় মায়াকে দোল দিতাম... বাতাস নেই, তবুও দোলনাটা দুলছে কেন?',
              en: 'I used to push Maya on this rope swing when we were children... There is no wind, so why is it still swinging?',
            },
            duration: 4.8,
          },
        ]);
        break;
      case 'ch3_pond_photo':
        this.flags.foundPondPhoto = true;
        this.addItem('pond_photo');
        this.rebuildCluesAndJournal();
        this.queueDialogue([
          {
            speaker: { bn: 'আরিফ', en: 'Arif' },
            text: {
              bn: '১৯৯৮ সালের পুকুরঘাটের ছবি! মায়ার পাশে জলের ভেতর আরেকটা লম্বা ছায়া দেখা যাচ্ছে—লেখা আছে: “যা তীরে নেই কিন্তু জলে ভাসে, সেটাই নিশির চিহ্ন।”',
              en: 'Our 1998 pond photograph! There is an extra tall reflection beside Maya—written on the back: "What exists only in the water reflection is the mark of Nishi."',
            },
            duration: 5.5,
          },
        ]);
        break;
      case 'ch3_boat_bracelet':
        this.flags.foundMayaBracelet = true;
        this.flags.inspectedPondBoat = true;
        this.addItem('maya_bracelet');
        this.rebuildCluesAndJournal();
        this.saveCheckpoint('chapter3_has_bracelet');
        this.queueDialogue([
          {
            speaker: { bn: 'আরিফ', en: 'Arif' },
            text: {
              bn: 'মায়ার সবুজ কাঁচের চুড়ি! এর সাথে বাঁধা চিরকুটে লেখা—ওরা সবাই পুরোনো শিমুলতলী গ্রামে হারিয়ে গেছে।',
              en: 'Maya’s green glass bracelet! A note tied to it says everyone vanished into the old forgotten village.',
            },
            duration: 5.0,
          },
        ]);
        break;
      case 'ch3_reflection_shrine':
        this.activePuzzle = {
          id: 'pond_reflection',
          title: { bn: 'নিঃশব্দ পুকুরের প্রতিবিম্ব ধাঁধা', en: 'The Pond Reflection Puzzle' },
          subtitle: {
            bn: 'তীরের বাস্তব বস্তু এবং পুকুরের পানির প্রতিবিম্ব মিলিয়ে দেখো। কোন প্রতীকটি তীরে নেই, কিন্তু জলে ভাসছে?',
            en: 'Compare the shoreline with the dark pond surface. Which symbol exists ONLY in the water reflection?',
          },
          hints: [
            { bn: 'পুকুরঘাটের ছবিতে লেখা সতর্কতাটি মনে করো।', en: 'Recall the clue on the back of the 1998 Pond Photograph.' },
            { bn: 'বটগাছ আর নৌকা তীরেই আছে—কিন্তু এই খালি স্তম্ভের সামনে পানির দিকে তাকাও।', en: 'The Banyan and Boat exist on the bank—look into the water directly behind this empty stone plinth.' },
            { bn: 'সঠিক উত্তর: “ভাসমান হারিকেন (প্রতিবিম্ব)” বেছে নাও।', en: 'Direct answer: Select "Floating Lantern (Reflection Only)".' },
          ],
        };
        break;
      case 'ch3_village_exit':
        this.flags.escapedPond = true;
        this.completeChapter('chapter3', 'chapter4');
        break;

      // ===== CHAPTER 4 — THE FORGOTTEN VILLAGE =====
      case 'ch4_bicycle':
        this.queueDialogue([
          {
            speaker: { bn: 'আরিফ', en: 'Arif' },
            text: {
              bn: 'জং ধরা সাইকেল, দড়িতে ঝোলানো গামছা—মনে হয় এক রাতেই সবাই সবকিছু ফেলে গ্রাম ছেড়ে পালিয়েছে।',
              en: 'A rusted bicycle, a gamcha still hanging on the line—as if the entire village fled in the middle of a single night.',
            },
            duration: 4.8,
          },
        ]);
        break;
      case 'ch4_missing_records':
        this.flags.foundMissingRecords = true;
        this.addItem('missing_records');
        this.rebuildCluesAndJournal();
        this.saveCheckpoint('chapter4_found_records');
        this.queueDialogue([
          {
            speaker: { bn: 'আরিফ', en: 'Arif' },
            text: {
              bn: 'নিখোঁজ গ্রামবাসীদের খাতা! ১৯৮৪ থেকে ১৭ জন মানুষ রাতের ডাকে হারিয়ে গেছে... শেষ নামটা মায়া খাতুন—ও জমিদারবাড়ির নথি খুঁজছিল।',
              en: 'The Missing Villagers Ledger! 17 villagers vanished answering midnight calls... entry #17 is Maya Khatun—she went searching for Zamindar Mansion records.',
            },
            duration: 5.5,
          },
        ]);
        break;
      case 'ch4_school_diary':
        this.flags.foundSchoolDiary = true;
        this.addItem('school_diary');
        this.rebuildCluesAndJournal();
        this.queueDialogue([
          {
            speaker: { bn: 'মায়ার ডায়েরি পাতা', en: "Maya's Diary Page" },
            text: {
              bn: '“ছবিগুলো ক্রম অনুযায়ী সাজালেই সত্য বেরোবে—প্রথমে বন্যার রাত, তারপর বটতলা, তারপর ভাঙা ঘাট, শেষে জমিদারবাড়ি।”',
              en: '"Arrange the photographs in order to reveal the map—Flood Night → Banyan Tree → Silent Dock → Zamindar Mansion."',
            },
            duration: 5.4,
          },
        ]);
        break;
      case 'ch4_school_key':
        this.flags.foundSchoolKey = true;
        this.addItem('school_key');
        this.queueDialogue([
          {
            speaker: { bn: 'আরিফ', en: 'Arif' },
            text: {
              bn: 'বিদ্যালয়ের গুদামের পিতলের চাবি পেলাম। এখন পাশের ছবির বোর্ডটা খোলা যাবে।',
              en: 'Got the brass storeroom key. Now I can unlock the photograph evidence board just ahead.',
            },
            duration: 4.2,
          },
        ]);
        break;
      case 'ch4_photo_board':
        this.activePuzzle = {
          id: 'photo_sequence',
          title: { bn: 'নিখোঁজ গ্রামের ছবির ক্রম', en: 'Village Photograph Timeline' },
          subtitle: {
            bn: 'চারটি পুরোনো ছবি সঠিক সময়ের ক্রম অনুযায়ী সাজিয়ে জমিদারবাড়ির নকশা বের করো।',
            en: 'Place the four historical photographs in true chronological order to reveal the Mansion Map.',
          },
          hints: [
            { bn: 'বিদ্যালয়ের বারান্দায় পাওয়া মায়ার ডায়েরির পাতাটি পড়ো।', en: 'Read Maya’s School Diary Page in your Journal ([Tab]).' },
            { bn: 'ঘটনাটি শুরু হয়েছিল এক বন্যার রাতে, আর শেষ হয়েছে জমিদারবাড়িতে।', en: 'It began on Flood Night and ended at the Zamindar Mansion.' },
            { bn: 'সঠিক ক্রম: বন্যার রাত → বটতলা → ভাঙা ঘাট → জমিদারবাড়ি।', en: 'Direct order: Flood Night → Banyan Tree → Silent Dock → Zamindar Mansion.' },
          ],
        };
        break;
      case 'ch4_mansion_gate':
        if (!this.flags.solvedPhotoSequence) {
          this.audio.playDoorCreak();
          this.queueDialogue([
            {
              speaker: { bn: 'আরিফ', en: 'Arif' },
              text: {
                bn: 'ফটকটা তালাবদ্ধ। আগে প্রাথমিক বিদ্যালয়ের ছবির বোর্ড সমাধান করে জমিদারবাড়ির নকশা নিতে হবে।',
                en: 'The gate is locked. I need to solve the school photograph board and find the Mansion Map first.',
              },
              duration: 4.5,
            },
          ]);
        } else {
          this.collision.setColliderActive('village_gate_collider', false);
          this.audio.playDoorCreak();
          this.showNotification({
            bn: 'জমিদারবাড়ির পথের ফটক খোলা হয়েছে।',
            en: 'Unlocked the road to the Zamindar Mansion.',
          });
        }
        break;
      case 'ch4_exit_road':
        this.flags.escapedVillage = true;
        this.completeChapter('chapter4', 'chapter5');
        break;

      // ===== CHAPTER 5 — THE CURSED ZAMINDAR MANSION =====
      case 'ch5_portraits':
        this.activePuzzle = {
          id: 'mansion_portraits',
          title: { bn: 'জমিদারবাড়ির তিন তৈলচিত্র', en: 'The Three Zamindar Portraits' },
          subtitle: {
            bn: 'দেয়ালের তিন তৈলচিত্রের গোপন ফলক মিলিয়ে ভেতরের বারান্দার দরজা খোলো।',
            en: 'Align the hidden historical inscriptions beneath the three ruined oil portraits.',
          },
          hints: [
            { bn: 'তিনটি ছবির নিচে অস্পষ্ট বাংলা সাল, শপথ আর স্থানের চিহ্ন আছে।', en: 'The three portraits mark a year, an oath, and a sacred village tree.' },
            { bn: 'অভিশাপটি শুরু হয়েছিল ১৩১৮ বঙ্গাব্দে (১৯১১), নীরবতার শপথ আর বটতলাকে ঘিরে।', en: 'The curse began in 1911 (1318 BS) with an oath of Silence beneath the Banyan.' },
            { bn: 'সঠিক উত্তর: “১৩১৮ বঙ্গাব্দ · নীরবতা · বটতলা”।', en: 'Direct answer: "1911 (1318 BS) · Silence · Banyan".' },
          ],
        };
        break;
      case 'ch5_corridor_mirror':
        this.flags.brokeCorridorLoop = true;
        this.audio.playStinger();
        this.audio.playThunder();
        this.cameraCtrl.addShake(0.6);
        this.fear.calm(15);
        this.saveCheckpoint('chapter5_past_loop');
        this.queueDialogue([
          {
            speaker: { bn: 'আরিফ', en: 'Arif' },
            text: {
              bn: 'উল্টানো তৈলচিত্রটা সরাতেই বিভ্রম ভেঙে গেল! সামনের কাঠের সিঁড়িটা এখন দেখা যাচ্ছে—ভূগর্ভস্থ কক্ষে নামতে হবে।',
              en: 'Pulling down the inverted portrait shattered the corridor loop! The wooden stairs down to the flooded cellar are real now.',
            },
            duration: 5.0,
          },
        ]);
        break;
      case 'ch5_mansion_seal':
        this.activePuzzle = {
          id: 'mansion_seal',
          title: { bn: 'শতবর্ষী শপথের তালা', en: 'The Century Oath Seal' },
          subtitle: {
            bn: 'জমিদারবাড়ির ভূগর্ভস্থ সিন্দুক খুলতে শতবর্ষী শপথের তিনটি প্রতীক সাজাও।',
            en: 'Align the three symbols of the 1911 Zamindar oath to unseal the underground vault.',
          },
          hints: [
            { bn: 'প্রতীকগুলো অভিশাপের তিনটি রূপ—শব্দহীনতা, অন্ধকার আর শ্রাবণের রাত।', en: 'The three seals represent soundlessness, darkness, and the monsoon night.' },
            { bn: 'ক্রমটি হলো: নীরবতা, তারপর ছায়া, শেষে ঝড়।', en: 'Think of the order: Silence, then Shadow, then Storm.' },
            { bn: 'সরাসরি উত্তর: নীরবতা → ছায়া → ঝড়।', en: 'Direct sequence: Silence → Shadow → Storm.' },
          ],
        };
        break;
      case 'ch5_maya_final_diary':
        this.flags.foundMayaFinalDiary = true;
        this.addItem('maya_final_diary');
        this.rebuildCluesAndJournal();
        this.saveCheckpoint('chapter5_found_truth');
        this.queueDialogue([
          {
            speaker: { bn: 'মায়ার শেষ ডায়েরি', en: "Maya's Final Diary" },
            text: {
              bn: '“একশ বছর আগে নিশিকে বটতলায় একাকী ত্যাগ করা হয়েছিল... আমি তোকে বাঁচাতে ওর ডাক নিজের ওপর নিয়েছি আরিফ। ভোরের আগে সত্যটা বলিস।”',
              en: '"A century ago Nishi was abandoned beneath the banyan tree... I took her call onto myself to protect you, Arif. Speak the truth before dawn."',
            },
            duration: 6.2,
          },
        ]);
        break;
      case 'ch5_zamindar_chronicle':
        this.flags.foundZamindarChronicle = true;
        this.addItem('zamindar_chronicle');
        this.rebuildCluesAndJournal();
        this.queueDialogue([
          {
            speaker: { bn: 'আরিফ', en: 'Arif' },
            text: {
              bn: '১৩১৮ বঙ্গাব্দের আসল দলিল! গ্রামবাসীরা যে অপরাধ একশ বছর লুকিয়ে রেখেছিল, তার সমস্ত প্রমাণ এখন আমার হাতে।',
              en: 'The original 1911 Zamindar Chronicle! Every piece of proof behind the village’s buried crime is now in my hands.',
            },
            duration: 5.2,
          },
        ]);
        break;
      case 'ch5_storm_exit':
        this.flags.escapedMansion = true;
        this.completeChapter('chapter5', 'chapter6');
        break;

      // ===== CHAPTER 6 — THE FINAL CALL =====
      case 'ch6_illusion_gate':
        this.triggerSpatialNishiVoice('আরিফ... আমি মায়া... বাড়ি ফিরে আয়, বাবা...', 0, true, 'cinematic');
        this.activePuzzle = {
          id: 'final_illusion',
          title: { bn: 'নিশির চূড়ান্ত বিভ্রম', en: "Nishi's Final Voice Illusion" },
          subtitle: {
            bn: 'ঝড়ের ভেতর দাদি, মায়া আর নিজের কণ্ঠ একসাথে ডাকছে। সত্যিকারের প্রমাণ ধরে এই মায়া ভেদ করো।',
            en: 'Voices of Dadi, Maya, and your own fear overlap in the storm. See through the deception.',
          },
          hints: [
            { bn: 'দাদি ঘরের ভেতর নিরাপদে আছেন, আর মায়ার শেষ চিঠি তুমি নিজেই পড়েছ।', en: 'Dadi is back at the house, and you read Maya’s own final letter.' },
            { bn: 'কোনো কণ্ঠেই উত্তর দেওয়া যাবে না—সবগুলোই নিশির শেষ ফাঁদ।', en: 'Do not answer any of the pleading voices—they are all Nishi’s final illusion.' },
            { bn: 'সঠিক পথ: “সব নকল ডাক প্রত্যাখ্যান করে সামনে এগোও”।', en: 'Direct choice: "Reject all imitations and push into the storm".' },
          ],
        };
        break;
      case 'ch6_final_shrine':
        this.activePuzzle = {
          id: 'final_decision',
          title: { bn: 'শেষ ডাক — প্রাচীন বটতলা', en: 'The Final Call — Beneath the Ancient Banyan' },
          subtitle: {
            bn: 'পূর্ব আকাশে ভোরের প্রথম আভা। ঝড়ের মাঝে নিশি শেষবারের মতো তোমার নাম ধরে ডাকছে। তোমার সিদ্ধান্তই নির্ধারণ করবে এই রাতের পরিণতি।',
            en: 'The first light of dawn nears the horizon. Beneath the ancient banyan, Nishi calls your name one final time. Choose your ending.',
          },
          hints: [
            { bn: 'নকল ডাক অনুসরণ করলে অন্ধকার তোমাকে গ্রাস করবে।', en: 'Following the imitation will surrender Arif to the dark.' },
            { bn: 'ডাক প্রত্যাখ্যান করলে ভোর আসবে; আর সমস্ত প্রমাণ থাকলে শতবর্ষী সত্য উন্মোচন করতে পারবে।', en: 'Rejecting the call brings A New Dawn; full evidence unlocks The Forgotten Truth.' },
            { bn: 'সব প্রমাণ থাকলে তৃতীয় বিকল্প “শতবর্ষী সত্য প্রকাশ করো” বেছে নাও।', en: 'If you collected all evidence, choose "Speak the Buried Truth" for the Secret Ending.' },
          ],
          data: {
            canUnlockSecret: this.hasCompleteEvidence(),
          },
        };
        break;
    }

    this.emitHUD();
  }

  private tryLightLanternIfReady(): void {
    if (this.flags.gotLantern && this.flags.gotMatches && !this.flags.lanternLit) {
      this.flags.lanternLit = true;
      this.lantern.configure(true, true, Math.max(75, this.lantern.fuel));
      this.player?.triggerLanternAnim();
      this.audio.playLanternToggle(true);
      this.showNotification({
        bn: 'হারিকেন জ্বালানো হয়েছে! [F] চেপে জ্বালানো বা নেভানো যাবে।',
        en: 'Hurricane Lantern lit! Press [F] anytime to toggle.',
      });

      this.scheduleStoryTimeout(() => {
        if (this.chapter !== 'chapter1' || this.gameState !== 'PLAYING') return;
        if (this.triggeredEvents.has('ch1_voice_1')) return;
        this.triggeredEvents.add('ch1_voice_1');
        this.triggerSpatialNishiVoice('“আরিফ... আমি মায়া... বৃষ্টিতে ভিজছি, দরজাটা খুলে দে...”', 0.8, true, 'cinematic');
        this.voiceEncounter = {
          id: 'ch1_maya_door',
          caller: { bn: 'দরজার বাইরে থেকে চেনা কণ্ঠ', en: 'Familiar Voice at the Door' },
          line: {
            bn: '“আরিফ... আমি মায়া... বৃষ্টিতে ভিজছি, দরজাটা খুলে দে...”',
            en: '"Arif... it’s Maya... I’m freezing in the rain, please open the door..."',
          },
          clueNote: {
            bn: 'সংকেত: কণ্ঠে হালকা প্রতিধ্বনি আছে, অথচ বৃষ্টিতে কোনো পায়ের শব্দ নেই।',
            en: 'Subtle Cue: A hollow echo lingers in the voice, with no footsteps on the veranda.',
          },
          direction: 'right',
          category: 'nishi_imitation',
          isTrap: true,
          choices: [
            { id: 'c1', label: { bn: 'উত্তর দাও (“মায়া, আমি আসছি!”)', en: 'Answer ("Maya, I’m coming!")' }, action: 'answer' },
            { id: 'c2', label: { bn: 'চুপ থাকো (দাদির কথা মনে রাখো)', en: 'Stay Silent (Remember Dadi’s warning)' }, action: 'ignore' },
            { id: 'c3', label: { bn: 'আগে জানালা দিয়ে বাইরে দেখো', en: 'Investigate the Window First' }, action: 'investigate' },
          ],
        };
        this.emitHUD();
      }, 1600);
    }
  }

  private checkStoryTriggers(): void {
    if (!this.player) return;
    const px = this.player.position.x;

    // Chapter 2 mid-forest whisper & sanctuary completion
    if (this.chapter === 'chapter2') {
      if (px > -18 && !this.triggeredEvents.has('ch2_voice_behind')) {
        this.triggeredEvents.add('ch2_voice_behind');
        this.audio.setAmbienceMode('silence');
        this.player.triggerLookBehind();
        this.triggerSpatialNishiVoice('“আমার গলা চিনতে পারছিস না? একবার পেছনে তাকিয়ে দেখ...”', -0.85, true, 'cinematic');
        this.voiceEncounter = {
          id: 'ch2_voice_1',
          caller: { bn: 'পেছনের বাঁশঝাড় থেকে ফিসফিসানি', en: 'Whisper from Behind the Bamboo' },
          line: {
            bn: '“আমার গলা চিনতে পারছিস না? একবার পেছনে তাকিয়ে দেখ...”',
            en: '"Don’t you recognize my voice? Look behind you, just once..."',
          },
          clueNote: {
            bn: 'সংকেত: চারপাশের ঝিঁঝিঁ পোকা হঠাৎ চুপ হয়ে গেছে।',
            en: 'Subtle Cue: Every forest cricket went dead silent the moment it spoke.',
          },
          direction: 'behind',
          category: 'nishi_imitation',
          isTrap: true,
          choices: [
            { id: 'v1', label: { bn: 'পেছনে ঘুরে উত্তর দাও', en: 'Turn Back and Answer' }, action: 'answer' },
            { id: 'v2', label: { bn: 'উত্তর না দিয়ে চুপচাপ সামনে হাঁটো', en: 'Ignore and Keep Moving' }, action: 'ignore' },
          ],
        };
        this.scheduleStoryTimeout(() => {
          if (this.chapter === 'chapter2') this.audio.setAmbienceMode('forest');
        }, 5500);
        this.emitHUD();
      }
      if (px > 100.5 && this.flags.unlockedForestGate && !this.flags.escapedForest) {
        this.handleInteract('ch2_sanctuary_door');
      }
    }

    // Chapter 3: Signature Water Reflection Horror Moment at x > 11 & Pond Voice Encounter
    if (this.chapter === 'chapter3') {
      if (px > 11 && !this.flags.reflectionHorrorTriggered) {
        this.flags.reflectionHorrorTriggered = true;
        this.audio.playStinger();
        this.cameraCtrl.addShake(0.45);
        this.fear.addSpike(18);
        this.cameraCtrl.triggerCinematicFocus(
          new THREE.Vector3(px + 1.5, 2.4, 5.2),
          new THREE.Vector3(px + 0.5, -0.4, -4.4),
          2.2,
        );
        this.showHorrorFlash({
          bn: 'পুকুরের পানিতে তোমার প্রতিবিম্ব হাঁটা থামিয়ে তোমার দিকে তাকিয়ে আছে...',
          en: 'Your reflection in the pond stopped moving—and turned to stare at you...',
        });
        this.queueDialogue([
          {
            speaker: { bn: 'আরিফ', en: 'Arif' },
            text: {
              bn: 'পানির প্রতিবিম্বটা নড়ছে না... আর ওর পেছনে আরেকটা লম্বা ছায়া দাঁড়িয়ে আছে!!',
              en: 'My reflection stopped walking... and a second tall shadow just rose behind it!!',
            },
            duration: 4.5,
          },
        ]);
      }

      if (px > 23 && !this.triggeredEvents.has('ch3_memory_voice')) {
        this.triggeredEvents.add('ch3_memory_voice');
        this.triggerSpatialNishiVoice('“ওটা আমি না, আরিফ... হারিকেনটা নিভিয়ো না, ও জলের ভেতর থেকে দেখছে।”', 0.75, true, 'cinematic');
        this.voiceEncounter = {
          id: 'ch3_maya_echo',
          caller: { bn: 'পুকুরপাড়ে মৃদু কণ্ঠ', en: 'Soft Voice by the Pond' },
          line: {
            bn: '“ওটা আমি না, আরিফ... হারিকেনটা নিভিয়ো না, ও জলের ভেতর থেকে দেখছে।”',
            en: '"That is not me, Arif... do not put out the flame, it is watching from the water."',
          },
          clueNote: {
            bn: 'সংকেত: কণ্ঠে কোনো প্রতিধ্বনি নেই—বরং তোমাকে সাবধান করছে (সত্য স্মৃতি)।',
            en: 'Subtle Cue: Warm, clear, and warning you to keep your light—a genuine memory echo.',
          },
          direction: 'right',
          category: 'memory_echo',
          isTrap: false,
          choices: [
            { id: 'm1', label: { bn: 'স্মৃতির সতর্কতা বিশ্বাস করো', en: 'Trust the Memory Echo' }, action: 'investigate' },
            { id: 'm2', label: { bn: 'নীরব থেকে এগিয়ে যাও', en: 'Stay Silent and Move On' }, action: 'ignore' },
          ],
        };
        this.emitHUD();
      }

      if (px > 75 && this.flags.solvedReflectionPuzzle && !this.flags.escapedPond) {
        this.handleInteract('ch3_village_exit');
      }
    }

    // Chapter 4: Abandoned village trap call at x > 28
    if (this.chapter === 'chapter4') {
      if (px > 28 && !this.triggeredEvents.has('ch4_trap_voice')) {
        this.triggeredEvents.add('ch4_trap_voice');
        this.audio.playSchoolBell(0.6);
        this.triggerSpatialNishiVoice('“হারিকেনটা নিভিয়ে ফেল... আমি ভয় পাচ্ছি... তুই আমাকে ফেলে চলে গেলি কেন?”', 0.65, true, 'cinematic');
        this.voiceEncounter = {
          id: 'ch4_voice_lantern',
          caller: { bn: 'অন্ধকার ঘর থেকে কণ্ঠ', en: 'Voice from an Empty House' },
          line: {
            bn: '“হারিকেনটা নিভিয়ে ফেল... আমি ভয় পাচ্ছি... তুই আমাকে ফেলে চলে গেলি কেন?”',
            en: '"Put out the lantern... I am afraid... why did you leave me behind?"',
          },
          clueNote: {
            bn: 'সংকেত: বিদ্যালয়ের ঘণ্টা নিজে থেকেই বেজে উঠেছে এবং কণ্ঠটি তোমার আলো নিভিয়ে দিতে চাইছে।',
            en: 'Subtle Cue: The rusted school bell tolled by itself, and the voice wants you in the dark.',
          },
          direction: 'right',
          category: 'nishi_imitation',
          isTrap: true,
          choices: [
            { id: 'v4a', label: { bn: 'ডাকে সাড়া দাও', en: 'Answer the Voice' }, action: 'answer' },
            { id: 'v4b', label: { bn: 'চুপচাপ খড়ের গাদায় লুকাও', en: 'Stay Silent & Keep Cover' }, action: 'hide' },
          ],
        };
        this.emitHUD();
      }
    }

    // Chapter 5: Psychological Looping Corridor (x > 48 loops back to x = 24 until mirror anomaly broken!)
    if (this.chapter === 'chapter5' && this.flags.solvedPortraitPuzzle && !this.flags.brokeCorridorLoop) {
      if (px > 48.5) {
        this.flags.corridorLoopsCount += 1;
        this.player.teleport(24.5, this.player.position.y, this.player.position.z, 1);
        this.cameraCtrl.snapTo(24.5, this.player.position.y, this.player.position.z);
        this.weather.triggerLightning(this.settings.reducedFlashing);
        this.audio.playThunder();
        this.lantern.triggerMalfunction(1.8);
        this.fear.addSpike(12);

        if (this.flags.corridorLoopsCount === 1) {
          this.showHorrorFlash({
            bn: 'তুমি একই বারান্দায় ফিরে এসেছ... দেয়ালের তৈলচিত্রটা উল্টে গেছে!',
            en: 'You are back in the same corridor... the portrait on the wall is now upside down!',
          });
          this.queueDialogue([
            {
              speaker: { bn: 'আরিফ', en: 'Arif' },
              text: {
                bn: 'এ কী! আমি তো সোজা হাঁটছিলাম—আবার একই জায়গায় এলাম কী করে?! মাঝখানের লাল আলো আর উল্টানো ছবিটা পরীক্ষা করতে হবে।',
                en: 'Wait—I walked straight ahead, how am I back here?! Something changed under that crimson lantern—inspect the inverted portrait!',
              },
              duration: 5.0,
            },
          ]);
        } else {
          this.showHorrorFlash({
            bn: 'কাদায় উল্টো পায়ের ছাপ... মাঝখানের উল্টানো তৈলচিত্রটা ভেঙে বিভ্রম ভাঙো!',
            en: 'Backward footprints line the floor... inspect the inverted portrait at the center to break the loop!',
          });
        }
        this.emitHUD();
      }
    }

    // Chapter 6: Mid-chase checkpoint at x > 32 & auto-confrontation trigger at banyan tree
    if (this.chapter === 'chapter6') {
      if (px > 32 && this.flags.passedFinalIllusion && !this.triggeredEvents.has('ch6_mid_cp')) {
        this.triggeredEvents.add('ch6_mid_cp');
        this.saveCheckpoint('chapter6_bridge_approach');
      }
      if (px > 91.5 && this.flags.passedFinalIllusion && this.flags.finalChoice === 'none' && !this.activePuzzle) {
        this.handleInteract('ch6_final_shrine');
      }
    }
  }

  private getCurrentObjective(): LocalizedText {
    if (this.chapter === 'prologue') {
      if (!this.flags.spokeToBoatman) {
        return { bn: 'নদীর ঘাটে বুড়ো মাঝির সাথে কথা বলো।', en: 'Speak with the old boatman at the pier.' };
      }
      return { bn: 'বাঁশের সাঁকো পার হয়ে দাদির বাড়িতে পৌঁছাও।', en: 'Cross the bamboo bridge and reach Grandmother’s house.' };
    }
    if (this.chapter === 'chapter1') {
      if (!this.flags.gotLantern) return { bn: 'টেবিল থেকে হারিকেনটি খুঁজে নাও।', en: 'Find the hurricane lantern on the wooden table.' };
      if (!this.flags.gotMatches) return { bn: 'তাক থেকে দেশলাই খুঁজে হারিকেন জ্বালাও।', en: 'Find the matchbox on the shelf to light the lantern.' };
      if (!this.flags.readDiary) return { bn: 'জানালা পরীক্ষা করো ও দাদির পুরোনো ডায়েরি পড়ো।', en: 'Check the window and read Dadi’s old diary.' };
      if (!this.flags.foundBackyardKey) return { bn: 'মাটির কলসের প্রতীক মিলিয়ে পেছনের দরজার চাবি বের করো।', en: 'Solve the clay pot seal to find the backyard key.' };
      if (!this.flags.unlockedBackDoor) return { bn: 'চাবি দিয়ে পেছনের কাঠের দরজা খোলো।', en: 'Unlock the rear wooden door with the key.' };
      if (!this.flags.examinedFootprints) return { bn: 'বাড়ির পেছনের কাদায় ভেজা পায়ের ছাপ দেখো।', en: 'Inspect the wet footprints in the muddy backyard.' };
      return { bn: 'পায়ের ছাপ অনুসরণ করে বাঁশবনের পথে প্রবেশ করো।', en: 'Follow the wet footprints into the bamboo forest.' };
    }
    if (this.chapter === 'chapter2') {
      if (this.flags.forestPathChosen === 'none') return { bn: 'তিন রাস্তার মোড়ে প্রমাণ মিলিয়ে সঠিক পথ বেছে নাও।', en: 'Examine the three-path crossroads and choose the true trail.' };
      if (!this.flags.foundGateKey) return { bn: 'নিশিকে এড়িয়ে ([C] লুকাও) চায়ের দোকানের পাশে ফটকের চাবি খোঁজো।', en: 'Evade Nishi ([C] hide) and find the gate key near the tea stall.' };
      if (!this.flags.unlockedForestGate) return { bn: 'বাঁশবনের তালাবদ্ধ ফটকটি খোলো।', en: 'Unlock the padlocked bamboo forest gate ahead.' };
      return { bn: 'দৌড়াও! [Shift] + [Space] দিয়ে বাধা টপকে আলোর ঘরে পৌঁছাও!', en: 'RUN! Sprint [Shift], jump [Space] over logs, and reach the lit shed!' };
    }
    if (this.chapter === 'chapter3') {
      if (!this.flags.foundPondPhoto) return { bn: 'ভাঙা বাঁশের ঘাটে পড়ে থাকা ১৯৯৮ সালের ছবিটি সংগ্রহ করো।', en: 'Recover the 1998 photograph on the broken bamboo dock.' };
      if (!this.flags.foundMayaBracelet) return { bn: 'পরিত্যক্ত নৌকার কাছে মায়ার কাঁচের চুড়ি পরীক্ষা করো।', en: 'Inspect the abandoned boat and recover Maya’s bracelet.' };
      if (!this.flags.solvedReflectionPuzzle) return { bn: 'পুকুরপাড়ের স্তম্ভে পানির প্রতিবিম্বের ধাঁধা সমাধান করো।', en: 'Solve the Pond Reflection Shrine puzzle along the bank.' };
      return { bn: 'দৌড়াও! ভাঙা বাঁশের সাঁকো টপকে পরিত্যক্ত গ্রামের পথে পৌঁছাও!', en: 'RUN! Leap across the damaged bamboo walkway to the village trailhead!' };
    }
    if (this.chapter === 'chapter4') {
      if (!this.flags.foundMissingRecords) return { bn: 'নিশিকে এড়িয়ে পরিত্যক্ত চায়ের দোকানে নিখোঁজ খাতা খোঁজো।', en: 'Evade Nishi and find the Missing Villagers Ledger at the tea stall.' };
      if (!this.flags.foundSchoolDiary) return { bn: 'শিমুলতলী প্রাথমিক বিদ্যালয়ের বারান্দায় মায়ার ডায়েরি খোঁজো।', en: 'Reach Shimultoli Primary School and find Maya’s diary page.' };
      if (!this.flags.solvedPhotoSequence) return { bn: 'বিদ্যালয়ের ছবির বোর্ড সমাধান করে জমিদারবাড়ির নকশা নাও।', en: 'Solve the Photograph Timeline Board to obtain the Mansion Map.' };
      return { bn: 'গ্রামের শেষ ফটক পেরিয়ে জমিদারবাড়ির রাস্তায় এগিয়ে যাও।', en: 'Unlock the village exit gate and head to the Zamindar Mansion.' };
    }
    if (this.chapter === 'chapter5') {
      if (!this.flags.solvedPortraitPuzzle) return { bn: 'জমিদারবাড়ির তিনটি তৈলচিত্রের ধাঁধা সমাধান করো।', en: 'Solve the Three Zamindar Portraits puzzle in the grand hall.' };
      if (!this.flags.brokeCorridorLoop) return { bn: 'অন্তহীন বারান্দার অদ্ভুত পরিবর্তন খুঁজে বিভ্রম ভাঙো।', en: 'Spot the anomaly inside the looping corridor and break the illusion.' };
      if (!this.flags.solvedMansionSeal) return { bn: 'ভূগর্ভস্থ কক্ষে শতবর্ষী শপথের তালা খোলো।', en: 'Unlock the Century Oath Seal in the flooded underground cellar.' };
      if (!this.flags.foundMayaFinalDiary) return { bn: 'সিন্দুকের ভেতর থেকে মায়ার শেষ ডায়েরি ও গোপন দলিল সংগ্রহ করো।', en: 'Recover Maya’s Final Diary and the 1911 Zamindar Chronicle.' };
      return { bn: 'ঝড়ের রাতে বটতলার দিকে বেরিয়ে পড়ো।', en: 'Step through the exit arch into the pre-dawn storm.' };
    }
    // Chapter 6
    if (!this.flags.passedFinalIllusion) {
      return { bn: 'জমিদারবাড়ির প্রাঙ্গণে নিশির চূড়ান্ত বিভ্রম ভেদ করো।', en: 'Confront and break Nishi’s final voice illusion in the courtyard.' };
    }
    if (this.flags.finalChoice === 'none') {
      return { bn: 'ঝড়ের মধ্যে দৌড়ে ভাঙা সাঁকো পার হয়ে প্রাচীন বটতলায় পৌঁছাও!', en: 'Sprint through the storm, cross the broken bridge, and reach the Ancient Banyan!' };
    }
    return { bn: 'রাতের অভিশাপ সমাপ্ত।', en: 'The midnight call has ended.' };
  }

  private getNearbyInteractable(): { hint: InteractableHint | null; worldX: number | null } {
    if (!this.player || !this.currentLevel || this.voiceEncounter || this.activePuzzle) {
      return { hint: null, worldX: null };
    }
    let closest: InteractableHint | null = null;
    let closestX: number | null = null;
    let bestDist = Infinity;

    for (const item of this.currentLevel.interactables) {
      if (!item.isAvailable(this.flags, this.inventoryIds)) continue;
      const d = Math.hypot(
        this.player.position.x - item.position.x,
        this.player.position.z - item.position.z,
      );
      if (d <= item.radius && d < bestDist) {
        bestDist = d;
        closestX = item.position.x;
        closest = {
          id: item.id,
          label: item.label,
          canInteract: true,
        };
      }
    }
    return { hint: closest, worldX: closestX };
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    this.elapsed += dt;

    if (!this.isSoftwareGl && this.gameState === 'PLAYING' && this.resolveEffectiveQuality() !== 'low') {
      if (rawDt > 0.055) {
        this.lowFpsTimer += dt;
        if (this.lowFpsTimer > 4.8) {
          this.lowFpsTimer = 0;
          this.fpsLowWarning = true;
          this.adaptiveLowQuality = true;
          this.applyPixelRatio();
          if (this.renderer) this.renderer.shadowMap.enabled = false;
          if (this.bloomPass) this.bloomPass.enabled = false;
        }
      } else {
        this.lowFpsTimer = Math.max(0, this.lowFpsTimer - dt * 0.5);
      }
    }

    this.stepSimulation(dt);
    this.renderFrame();

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void): void {
    if (!this.renderer || this.disposed) return;
    try {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } catch {
      this.frameId = window.setTimeout(cb, 90);
    }
  }

  private stepSimulation(dt: number): void {
    const input = this.input.sample(dt);

    if (this.notificationTimer > 0) {
      this.notificationTimer -= dt;
      if (this.notificationTimer <= 0) {
        this.notification = null;
        this.emitHUD();
      }
    }
    if (this.horrorFlashTimer > 0) {
      this.horrorFlashTimer -= dt;
      if (this.horrorFlashTimer <= 0) {
        this.horrorFlashText = null;
        this.emitHUD();
      }
    }

    // Menu animated background (zero per-frame Vector3 allocations!)
    if (this.gameState === 'MENU' && this.menuSceneObj) {
      this.weather.update(dt, 0, this.elapsed, this.settings.reducedFlashing);
      if (this.weather.justStruckLightning) {
        this.menuSceneObj.revealSilhouette(1.0);
        this.audio.playThunder();
      }
      this.menuSceneObj.foliage?.update(this.elapsed, this.weather.config.windStrength);
      this.menuSceneObj.update?.(dt, this.elapsed, this._zeroVec, this.flags);
      if (this.skyDome && this.skyUniforms) {
        this.skyDome.position.x = this.menuSceneObj.menuCameraPos.x;
        this.skyUniforms.uTime.value = this.elapsed;
        this.skyUniforms.uLightning.value = this.weather.lightningFlashIntensity;
      }
      this.cameraCtrl.camera.position.copy(this.menuSceneObj.menuCameraPos);
      this.cameraCtrl.camera.lookAt(this.menuSceneObj.menuCameraLook);
      this.audio.update(dt, 0);
      this.input.endFrame();
      return;
    }

    // Cutscene progression (still updates level for golden sunrise dawn!)
    if (this.gameState === 'CUTSCENE' && this.activeCutscene) {
      this.activeCutscene.elapsed += dt;
      this.weather.update(dt, this.player?.position.x ?? 0, this.elapsed, this.settings.reducedFlashing);
      this.currentLevel?.foliage?.update(this.elapsed, this.weather.config.windStrength);
      this.currentLevel?.update?.(dt, this.elapsed, this.player?.position ?? this._zeroVec, this.flags);
      this.audio.update(dt, 0);
      if (input.jumpJustPressed || input.interactJustPressed || this.activeCutscene.elapsed >= this.activeCutscene.duration) {
        this.skipCutscene();
      }
      this.input.endFrame();
      return;
    }

    if (this.gameState === 'PLAYING') {
      if (input.pauseJustPressed) {
        if (this.activePuzzle) this.closePuzzle();
        else this.pauseGame();
        this.input.endFrame();
        return;
      }
      if (input.inventoryJustPressed && !this.activePuzzle && !this.voiceEncounter) {
        this.onOpenInventory();
        this.input.endFrame();
        return;
      }
    } else if (this.gameState === 'PAUSED') {
      if (input.pauseJustPressed) this.resumeGame();
      this.input.endFrame();
      return;
    } else {
      this.audio.update(dt, 0);
      this.input.endFrame();
      return;
    }

    if (!this.player || !this.currentLevel) {
      this.input.endFrame();
      return;
    }

    const modalBlocking = Boolean(this.activePuzzle || this.voiceEncounter);

    if (this.activeDialogue) {
      this.dialogueTimer -= dt;
      if (this.dialogueTimer <= 0 && (!this.dialogueAudioDriven || !this.voiceEngine.isMainSpeaking())) {
        this.advanceDialogue();
      }
    }

    // Toggle lantern with [F]
    if (!modalBlocking && input.lanternJustPressed && this.lantern.hasLantern) {
      if (this.chapter === 'chapter1' && !this.flags.gotMatches && !this.flags.lanternLit) {
        this.showNotification({
          bn: 'হারিকেন জ্বালাতে আগে দেশলাই খুঁজে বের করো।',
          en: 'Find the matchbox first to light the hurricane lantern.',
        });
      } else {
        const nowOn = this.lantern.toggle();
        if (nowOn) this.player.triggerLanternAnim();
        this.audio.playLanternToggle(nowOn);
        this.emitHUD();
      }
    }

    const pxPre = this.player.position.x;
    const inSafeZone = this.currentLevel.safeZones.some((z) => pxPre >= z.minX && pxPre <= z.maxX);
    const isIndoor = Boolean(this.currentLevel.indoorZones?.some((z) => pxPre >= z.minX && pxPre <= z.maxX));

    // Update Player
    const stepAudio = this.player.update(dt, input, this.collision, {
      hasLantern: this.lantern.hasLantern,
      lanternOn: this.lantern.isOn,
      fear: this.fear.value,
      canMove: !modalBlocking,
      inSafeZone,
      lookTargetX: this.nearbyInteractableX,
    });
    if (input.jumpJustPressed) this.input.consumeJumpBuffer();

    const px = this.player.position.x;
    if (stepAudio === 'step' || stepAudio === 'land') {
      const inWater = Boolean(this.currentLevel.waterZones?.some((z) => px >= z.minX && px <= z.maxX));
      const onWood = this.currentLevel.woodZones.some((z) => px >= z.minX && px <= z.maxX);
      const surface = inWater ? 'water' : onWood ? 'wood' : 'mud';
      this.audio.playFootstep(surface, this.player.isRunning || stepAudio === 'land');
    } else if (stepAudio === 'breath') {
      this.audio.playBreathing(this.player.isExhausted);
    }

    // Update 10-State Nishi AI
    let enemyDist = 999;
    if (this.enemy) {
      const ev = this.enemy.update(dt, {
        playerPos: this.player.position,
        playerNoise: this.player.noiseLevel,
        playerLanternOn: this.lantern.isOn,
        playerHiding: this.player.isHiding,
        inSafeZone,
        nightmareMode: this.nightmareMode,
        collision: this.collision,
      });
      enemyDist = this.enemy.getDistanceTo(this.player.position);

      if (ev.justEnteredAmbushWarning) {
        this.audio.playStinger();
        this.cameraCtrl.addShake(0.45);
        this.showHorrorFlash({
          bn: 'নিশি তোমাকে দেখে ফেলেছে! লুকাও অথবা দৌড়াও!',
          en: 'Nishi spotted you! Hide or RUN!',
        });
      }
      if (ev.justStartedLure) {
        this.triggerSpatialNishiVoice('“আরিফ... আমি এখানে।”', this.enemy.position.x > px ? 0.8 : -0.8, true, 'ambient');
      }
      if (ev.justLostPlayerWhileHidden) {
        this.flags.timesHiddenFromNishi += 1;
        this.grantAchievement('silent_survivor');
      }

      if (this.enemy.caughtPlayer) {
        this.voiceEngine.stopAll();
        this.audio.playStinger();
        this.triggerSpatialNishiVoice('“তুমি উত্তর দিয়েছ আরিফ... এবার আমি আসছি...”', 0, true, 'cinematic');
        this.gameState = 'DEAD';
        this.input.clearAll();
        this.emitHUD();
        this.input.endFrame();
        return;
      }
    }

    // Psychological Horror Director
    if (!modalBlocking) {
      const hEvent = this.horrorDirector.update(dt, {
        chapter: this.chapter,
        playerPos: this.player.position,
        playerSpeed: Math.hypot(this.player.velocity.x, this.player.velocity.z),
        fear: this.fear.value,
        lanternOn: this.lantern.isOn,
        inSafeZone,
        enemyChasing: Boolean(this.enemy && this.enemy.state === 'CHASING'),
        nightmareMode: this.nightmareMode,
      });
      if (hEvent) {
        this.fear.addSpike(hEvent.fearDelta);
        if (hEvent.flashNote) this.showHorrorFlash(hEvent.flashNote);
        if (hEvent.type === 'echo_footsteps') {
          this.audio.playFootstep('mud', false, hEvent.pan);
        } else if (hEvent.type === 'distant_whisper' && hEvent.whisperText) {
          this.triggerSpatialNishiVoice(hEvent.whisperText.bn, hEvent.pan, true, 'ambient');
          this.recordSubtitleHistory({ bn: 'নিশি', en: 'Nishi' }, hEvent.whisperText, true);
          this.showHorrorFlash(hEvent.whisperText);
        } else if (hEvent.type === 'lantern_malfunction') {
          this.lantern.triggerMalfunction(2.5);
          this.audio.playLanternToggle(false);
        } else if (hEvent.type === 'sudden_silence') {
          const prevMode = this.currentLevel.ambienceMode;
          this.audio.setAmbienceMode('silence');
          this.scheduleStoryTimeout(() => {
            if (this.currentLevel && this.gameState === 'PLAYING') {
              this.audio.setAmbienceMode(prevMode);
            }
          }, 4200);
        } else if (hEvent.type === 'school_bell') {
          this.audio.playSchoolBell(hEvent.pan);
        } else if (hEvent.type === 'distant_dog') {
          this.audio.playDistantDog(hEvent.pan);
        } else if (hEvent.type === 'phantom_silhouette' || hEvent.type === 'shadow_cross') {
          this.audio.playStinger();
        }
      }
    }

    // Update Lantern with wind & supernatural proximity flicker
    this.lantern.supernaturalFlicker =
      this.enemy && this.enemy.active && enemyDist < 18 ? Math.max(0, 1 - enemyDist / 18) : 0;
    this.lantern.update(
      dt,
      this.player.rig.lanternRig,
      this.settings.brightness,
      this.settings.reducedFlashing,
      this.weather.config.windStrength,
      this.nightmareMode,
    );

    // Update Fear & heartbeat audio
    const beat = this.fear.update(dt, {
      inDarkness: !this.lantern.isOn && this.chapter !== 'prologue',
      enemyDistance: enemyDist,
      enemyActive: Boolean(this.enemy && this.enemy.active && this.enemy.state !== 'DORMANT'),
      isHiding: this.player.isHiding,
      inSafeZone,
    });
    if (beat) {
      this.audio.playHeartbeat(this.fear.value / 100);
    }

    // Weather, sky dome & moonlight shadow frustum follow
    this.weather.update(dt, px, this.elapsed, this.settings.reducedFlashing);
    if (this.weather.justStruckLightning) {
      this.audio.playThunder();
      this.cameraCtrl.addShake(0.22);
    }
    this.moonLight.position.set(px - 14, 24, 14);
    this.moonLight.target.position.set(px, 0, 0);
    if (this.skyDome && this.skyUniforms) {
      this.skyDome.position.x = this.cameraCtrl.camera.position.x;
      this.skyUniforms.uTime.value = this.elapsed;
      this.skyUniforms.uLightning.value = this.weather.lightningFlashIntensity;
    }

    // Update level objects & foliage (including near-camera foreground silhouette fade)
    this.currentLevel.foliage?.update(this.elapsed, this.weather.config.windStrength, px);
    this.currentLevel.update?.(dt, this.elapsed, this.player.position, this.flags);

    // Interactables & Story Triggers
    const near = this.getNearbyInteractable();
    this.nearbyInteractable = near.hint;
    this.nearbyInteractableX = near.worldX;
    if (!modalBlocking && input.interactJustPressed && this.nearbyInteractable) {
      this.handleInteract(this.nearbyInteractable.id);
    }
    this.checkStoryTriggers();

    // Update Cinematic Camera
    this.cameraCtrl.update(dt, this.player.position, this.player.facingDir, {
      isChased: Boolean(this.enemy && this.enemy.state === 'CHASING'),
      isIndoor,
      isHiding: this.player.isHiding,
      fear: this.fear.value,
      cameraShakeEnabled: this.settings.cameraShake,
    });

    this.audio.update(dt, this.fear.value);
    this.voiceEngine.updateListener(px, 1.45, this.player.position.z);

    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.1) {
      this.hudSyncTimer = 0;
      this.emitHUD();
    }

    this.input.endFrame();
  }

  private renderFrame(): void {
    if (!this.renderer) return;
    if (!this.isSoftwareGl && this.composer && this.resolveEffectiveQuality() !== 'low') {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.cameraCtrl.camera);
    }
  }

  private emitHUD(): void {
    const items = this.inventoryIds
      .map((id) => ITEM_CATALOG[id])
      .filter((item): item is NonNullable<typeof item> => Boolean(item));

    const px = this.player?.position.x ?? 0;
    const inSafeZone = Boolean(this.currentLevel?.safeZones.some((z) => px >= z.minX && px <= z.maxX));

    this.onHUDUpdate({
      gameState: this.gameState,
      chapter: this.chapter,
      nightmareMode: this.nightmareMode,
      objective: this.getCurrentObjective(),
      fear: Math.round(this.fear.value),
      stamina: Math.round(this.player?.stamina ?? 100),
      isExhausted: this.player?.isExhausted ?? false,
      lanternFuel: Math.round(this.lantern.fuel),
      lanternOn: this.lantern.isOn,
      lanternMalfunction: this.lantern.malfunctionTimer > 0,
      hasLantern: this.lantern.hasLantern,
      isHiding: this.player?.isHiding ?? false,
      isCrouching: this.player?.isCrouching ?? false,
      inSafeZone,
      enemyState: this.enemy?.state ?? 'DORMANT',
      enemyAwareness: Math.round(this.enemy?.awareness ?? 0),
      enemyDistance: this.enemy && this.player ? this.enemy.getDistanceTo(this.player.position) : 999,
      nearbyInteractable: this.nearbyInteractable,
      dialogue: this.activeDialogue,
      subtitleHistory: [...this.subtitleHistory],
      voiceEncounter: this.voiceEncounter,
      activePuzzle: this.activePuzzle,
      cutscene: this.activeCutscene ? { ...this.activeCutscene } : null,
      inventory: items,
      clues: [...this.clues],
      journal: [...this.journal],
      flags: { ...this.flags },
      notification: this.notification,
      horrorFlashText: this.horrorFlashText,
      chapterSummary: this.chapterSummary,
      ending: this.endingInfo,
      fpsLowWarning: this.fpsLowWarning,
      webglError: this.webglError,
    });
  }

  private handleResize(): void {
    if (!this.renderer) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.cameraCtrl.setAspect(w / h);
    this.renderer.setSize(w, h);
    this.applyPixelRatio();
    if (this.composer) this.composer.setSize(w, h);
    if (this.bloomPass) {
      this.bloomPass.resolution.set(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2)));
    }
  }

  private handleVisibilityChange(): void {
    if (document.hidden && this.gameState === 'PLAYING') {
      this.pauseGame();
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.clearStoryTimeouts();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.onResizeBound);
    document.removeEventListener('visibilitychange', this.onVisibilityBound);
    this.input.dispose();
    this.voiceEngine.dispose();
    this.audio.dispose();
    this.weather.dispose();
    this.clearScene();
    this.textures?.dispose();
    this.composer?.dispose();
    this.renderer?.dispose();
  }
}

export { ALL_CHAPTERS };
