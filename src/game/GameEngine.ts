import * as THREE from 'three';
import {BOAT_DOCK_X,BOAT_DRAFT_Y} from './PrologueRiverLayout';
import {missionStep,directionForTarget,survivalGuide,automaticAssist,chaseGrace,runStaminaDrain,type MissionGuide} from './MissionGuide';
import {sceneLightPalette,discoveryQuietSeconds} from './AtmosphereProfile';
import {completeEvidence,endingForChoice} from './StoryDecision';
import {closestOptionalInspection} from './AmbientDiscovery';
import {chooseRefuge,forwardSafeZone} from './SurvivalRoute';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { AssetManager } from '../assets/AssetManager';
import { createArifCharacter, createMayaCharacter, createNishiCharacter } from '../assets/CharacterBuilder';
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
import { AudioManager, MusicState } from './AudioManager';
import { CameraController } from './CameraController';
import { CinematicDirector } from './CinematicDirector';
import { CollisionSystem, HidingSpot } from './CollisionSystem';
import { DialogueController, DialogueMode } from './DialogueController';
import { EnemyAI } from './EnemyAI';
import { FearSystem } from './FearSystem';
import { HorrorDirector } from './HorrorDirector';
import { ACHIEVEMENTS, ALL_CHAPTERS, ITEM_CATALOG } from './i18n';
import { InputManager } from './InputManager';
import { LanternSystem } from './LanternSystem';
import { PlayerController } from './PlayerController';
import { createDefaultFlags, createInitialSave, checkpointSpawn, continueCampaignSave, restartCampaignSave, SaveManager } from './SaveManager';
import {
  AREA_LOCATIONS,
  BOATMAN_FINAL_WARNING,
  CHAPTER_FAILURE_HINTS,
  CHAPTER_SKIP_RECAPS,
  CONTEXTUAL_INNER_MONOLOGUES,
  MEMORY_FLASHBACKS,
  OPENING_BOAT_DIALOGUE,
  PROLOGUE_VILLAGER_DIALOGUES,
  RESIDENCE_INTERACTION_LINES,
} from './StoryContent';
import {
  AchievementId,
  ActiveFlashbackHUD,
  ActivePuzzle,
  ActiveVoiceEncounter,
  ArifOutfitId,
  BackpackVisualState,
  ChapterId,
  CharacterEmotionState,
  CutsceneData,
  DialogueLine,
  DifficultyMode,
  EffectiveGraphicsQuality,
  EndingInfo,
  FootstepSurface,
  GameSettings,
  GameState,
  HUDSnapshot,
  InteractableHint,
  JournalEntry,
  LoadingProgressHUD,
  LocalizedText,
  NishiForm,
  SaveData,
  StoryFlags,
  SubtitleHistoryEntry,
  UmbrellaVisualState,
} from './types';
import { WeatherSystem } from './WeatherSystem';
import { renderPixelRatio, simulationFrame, renderIntervalMs, usesBloom, initialAdaptiveResolution, stepAdaptiveResolution } from './PerformanceBudget';
import { VoiceAudioEngine } from '../voice/VoiceAudioEngine';
import { withRequestDeadline } from '../shared/RequestDeadline';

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
  private environmentTarget: THREE.WebGLRenderTarget | null = null;
  private blockedFrameDrawn = false;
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
    uSunWarmth: { value: number };
    uCloudCover: { value: number };
  } | null = null;
  private adaptiveLowQuality = false;
  private readonly _skyTmpA = new THREE.Color();
  private readonly _skyTmpB = new THREE.Color();
  private readonly _skyTmpC = new THREE.Color();

  // Core systems
  public input: InputManager;
  public audio: AudioManager;
  public voiceEngine: VoiceAudioEngine;
  private dialogueController: DialogueController;
  private cinematicDirector: CinematicDirector;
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
  private difficulty: DifficultyMode = 'normal';
  private nightmareMode = false;
  private checkpointId = 'prologue_start';
  private flags: StoryFlags = createDefaultFlags();
  private inventoryIds: string[] = ['grandmother_letter'];
  private unlockedChapters: ChapterId[] = ['prologue'];
  private failureCounts: Record<string, number> = {};
  private assistedCompletions: ChapterId[] = [];
  private unlockedMemories: string[] = [];
  private assistActive = false;
  private clues: LocalizedText[] = [];
  private journal: JournalEntry[] = [];

  // Active overlays / events
  private voiceEncounter: ActiveVoiceEncounter | null = null;
  private activePuzzle: ActivePuzzle | null = null;
  private activeCutscene: CutsceneData | null = null;
  private onCutsceneEnd: (() => void) | null = null;
  private activeFlashback: ActiveFlashbackHUD | null = null;
  private flashbackBaseHemiIntensity = 0.6;
  private flashbackBaseMoonColor = 0x82a7cf;
  private locationBanner: LocalizedText | null = null;
  private locationSubtitle: LocalizedText | null = null;
  private locationBannerTimer = 0;
  private visitedLocations = new Set<string>();
  private inspectedAtmosphere = new Set<string>();
  private activeChapterHint: LocalizedText | null = null;
  private chapterHintTimer = 0;
  private photoMode = false;
  private photoOrbitOffset = new THREE.Vector3(0, 0, 0);
  private autoSaveNoticeTimer = 0;
  private notification: LocalizedText | null = null;
  private notificationTimer = 0;
  private horrorFlashText: LocalizedText | null = null;
  private horrorFlashTimer = 0;
  private nearbyInteractable: InteractableHint | null = null;
  private nearbyInteractableX: number | null = null;
  private nearbyHidingSpot: HidingSpot | null = null;
  private chapterSummary: HUDSnapshot['chapterSummary'] = null;
  private endingInfo: EndingInfo | null = null;
  private webglError: string | null = null;
  private isReplayMode = false;
  private loadingProgress: LoadingProgressHUD | null = null;
  private chapterLoadTicket = 0;

  // Trigger deduplication & tracked story timeouts (prevents stale callbacks on chapter switch!)
  private triggeredEvents = new Set<string>();
  private storyTimeouts = new Set<number>();
  private readonly _zeroVec = new THREE.Vector3();

  // V5.1 Appearance, Umbrella, Backpack, Opening Boat & Smooth Fade Transition State
  private currentOutfit: ArifOutfitId = 'arrival';
  private wetness = 0;
  private dirtWear = 0;
  private umbrellaAvailable = true;
  private umbrellaState: UmbrellaVisualState = 'stowed';
  private umbrellaWasOpen = false;
  private backpackState: BackpackVisualState = 'worn';
  private openingBoatActive = false;
  private lastOarSplashCycle = -1;
  private screenFade: { opacity: number; caption?: LocalizedText } | null = null;
  private fadeTransition: {
    phase: 'in' | 'hold' | 'out';
    timer: number;
    durationIn: number;
    durationHold: number;
    durationOut: number;
    caption?: LocalizedText;
    onMidpoint?: () => void;
    midpointFired: boolean;
  } | null = null;
  private readonly _boatCamTarget = new THREE.Vector3();
  private readonly _boatLookTarget = new THREE.Vector3();
  private readonly _seatAnchor = new THREE.Vector3();

  // Loop & mobile lifecycle management
  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private lastRenderTime = 0;
  private elapsed = 0;
  private hudSyncTimer = 0;
  private adaptiveResolution = initialAdaptiveResolution();
  private smoothedFps = 60;
  private fpsLowWarning = false;
  private orientationPaused = false;
  private contextLost = false;
  private lastViewportW = 0;
  private lastViewportH = 0;
  private resizeRafId = 0;
  private resizeObserver: ResizeObserver | null = null;

  private onResizeBound: () => void;
  private onVisibilityBound: () => void;
  private onPageHideBound: () => void;
  private onFullscreenBound: () => void;
  private dangerResolutionTimer = 0;
  private wasChasedLastFrame = false;
  private lanternClinkTimer = 3.2;
  private nishiPresenceTimer = 5;
  private distractionCooldown = 0;
  private nishiPresenceIndex = 0;

  constructor(
    container: HTMLElement,
    settings: GameSettings,
    onHUDUpdate: (snapshot: HUDSnapshot) => void,
    onOpenInventory: () => void,
  ) {
    this.container = container;
    this.settings = { ...settings };
    this.difficulty = settings.difficulty ?? 'normal';
    this.nightmareMode = this.difficulty === 'nightmare';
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
    this.voiceEngine.setFallbackMode(this.settings.voiceFallbackMode);
    this.voiceEngine.setAccessibilityOptions(
      this.settings.reducedHorrorIntensity,
      this.settings.reducedLoudSounds,
    );
    void this.voiceEngine.loadManifest();
    this.dialogueController = new DialogueController(
      this.voiceEngine,
      () => this.settings.voiceVolume,
      () => this.emitHUD(),
    );
    this.cinematicDirector = new CinematicDirector(this.dialogueController);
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

    this.onResizeBound = this.scheduleResize.bind(this);
    this.onVisibilityBound = this.handleVisibilityChange.bind(this);
    this.onPageHideBound = () => {
      if (this.gameState === 'PLAYING') {
        this.pauseGame();
      } else {
        this.input.clearAll();
        this.audio.suspendForBackground();
      }
    };
    this.onFullscreenBound = () => {
      this.scheduleResize();
      if (!document.hidden && !this.orientationPaused && this.gameState !== 'PAUSED') {
        this.audio.unlock();
      }
    };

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
      this.renderer.setSize(w, h, false);
      this.lastViewportW = w;
      this.lastViewportH = h;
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
        this.contextLost = true;
        this.input.clearAll();
        this.audio.suspendForBackground();
        this.webglError = 'WebGL graphics context was interrupted. Tap Reload or wait for recovery.';
        this.emitHUD();
      });
      canvas.addEventListener('webglcontextrestored', () => {
        this.contextLost = false;
        this.webglError = null;
        this.handleResize();
        if (!document.hidden && !this.orientationPaused && this.gameState !== 'PAUSED') {
          this.audio.resumeFromBackground();
        }
        this.emitHUD();
      });

      // Software targets do not need an expensive HDR environment convolution at startup.
      if (!this.isSoftwareGl) {
        const pmrem = new THREE.PMREMGenerator(this.renderer);
        const room = new RoomEnvironment();
        this.environmentTarget = pmrem.fromScene(room, 0.04);
        this.scene.environment = this.environmentTarget.texture;
        this.scene.environmentIntensity = 0.18;
        room.dispose();
        pmrem.dispose();
      }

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
      window.addEventListener('orientationchange', this.onResizeBound);
      window.visualViewport?.addEventListener('resize', this.onResizeBound);
      window.addEventListener('pagehide', this.onPageHideBound);
      document.addEventListener('visibilitychange', this.onVisibilityBound);
      document.addEventListener('fullscreenchange', this.onFullscreenBound);
      if (typeof ResizeObserver !== 'undefined') {
        this.resizeObserver = new ResizeObserver(() => this.scheduleResize());
        this.resizeObserver.observe(this.container);
      }

      this.lastTime = performance.now();
      this.lastRenderTime = this.lastTime;
      this.tick();

      // Dev-only QA inspection helper (NEVER active in production builds, always uses replayMode so primary save is untouched)
      if (import.meta.env.DEV) {
        (window as unknown as Record<string, unknown>).__NISHI_QA__ = {
          jumpChapter: (cid: ChapterId) => {
            this.replayChapter(cid, false);
          },
          skipDialogue: () => {
            this.skipDialogue();
          },
          skipCinematic: () => {
            this.skipCinematic();
          },
          teleportPlayer: (x: number, z = 0) => {
            this.player?.position.set(x, 0, z);
            if (this.player) {
              this.player.rig.root.position.set(x, 0, z);
            }
          },
          setOutfit: (outfit: ArifOutfitId, wetness = 0.08, dirt = 0.04) => {
            this.currentOutfit = outfit;
            this.wetness = wetness;
            this.dirtWear = dirt;
            this.player?.rig.wardrobe.applyAppearance(outfit, wetness, dirt);
            this.emitHUD();
          },
          setLantern: (on: boolean) => {
            if (!this.player) return;
            this.flags.gotLantern = true;
            this.lantern.configure(true, on, 100);
            this.lantern.update(0.016, this.player.rig.lanternRig, this.settings.brightness, this.settings.reducedFlashing);
            this.emitHUD();
          },
          setUmbrella: (open: boolean) => {
            if (!this.player) return;
            this.umbrellaAvailable = true;
            this.umbrellaState = open ? 'open' : 'stowed';
            this.player.umbrellaOpenProgress = open ? 1 : 0;
            this.player.rig.umbrellaRig.setOpenAmount(open ? 1 : 0, open ? 0.65 : 0, 0.016);
            this.emitHUD();
          },
          previewNishi: (form: NishiForm, dx = 2.6, dz = 0.15, veilIntensity = 0) => {
            if (!this.enemy || !this.player) return;
            const nx = this.player.position.x + dx;
            const nz = this.player.position.z + dz;
            this.enemy.configure({
              active: true,
              state: 'LISTENING',
              x: nx,
              z: nz,
              graceSec: 120,
              form,
            });
            this.enemy.rig.root.visible = true;
            this.enemy.rig.root.position.set(nx, 0, nz);
            this.enemy.rig.root.rotation.y = dx >= 0 ? -Math.PI / 2 : Math.PI / 2;
            this.enemy.rig.setForm(form);
            if (veilIntensity > 0) {
              this.enemy.rig.setTransitionVeil(veilIntensity, 1.2);
            }
            this.emitHUD();
          },
          triggerNishiTransform: (targetForm: NishiForm) => {
            this.enemy?.transitionToForm(targetForm, false);
          },
          getStats: () => ({
            gameState: this.gameState,
            chapter: this.chapter,
            isReplayMode: this.isReplayMode,
            playerPos: this.player
              ? { x: +this.player.position.x.toFixed(2), y: +this.player.position.y.toFixed(2), z: +this.player.position.z.toFixed(2) }
              : null,
            enemyForm: this.enemy?.form ?? null,
            enemyState: this.enemy?.state ?? null,
            hidingSpots: this.collision.hidingSpots.length,
            nearbyHidingSpotId:this.nearbyHidingSpot?.id??null,
            activeHidingSpotId:this.player?.activeHidingSpot?.id??null,
            nearbyInteractableId:this.nearbyInteractable?.id??null,
            missionTargetAvailable:(()=>{const id=missionStep(this.chapter,this.flags).targetId;return id?Boolean(this.currentLevel?.interactables.find(i=>i.id===id&&i.isAvailable(this.flags,this.inventoryIds))):null;})(),
            playerHiding:this.player?.isHiding??false,
            lanternOn:this.lantern.isOn,
            survivalPrompt:this.getSurvivalPrompt(),
            fps: Math.round(this.smoothedFps),
            drawCalls: this.renderer?.info.render.calls ?? 0,
            triangles: this.renderer?.info.render.triangles ?? 0,
            isSoftwareGl: this.isSoftwareGl,
            effectiveQuality: this.resolveEffectiveQuality(),
            pixelRatio: this.renderer?.getPixelRatio() ?? 0,
            adaptiveRenderScale:this.adaptiveResolution.scale,
            canvasWidth: this.renderer?.domElement.width ?? 0,
            canvasHeight: this.renderer?.domElement.height ?? 0,
            elapsed: this.elapsed,
            textures: this.renderer?.info.memory.textures ?? 0,
            geometries: this.renderer?.info.memory.geometries ?? 0,
            rigidBatchesRemoved: this.currentLevel?.group.userData.rigidBatchesRemoved ?? 0,
            chapterLight: { sky:this.hemiLight.color.getHexString(),key:this.moonLight.color.getHexString(),rim:this.rimLight.color.getHexString() },
            locationSubtitle: this.locationSubtitle,
            riverCoverage: this.currentLevel?.group.userData.riverCoverage??null,
            boatX: this.currentLevel?.dynamicObjects?.riverBoat?.position.x??null,
            missionGuide:this.getMissionGuide(),
          }),
        };
      }
    } catch (err) {
      this.webglError =
        err instanceof Error
          ? `Unable to initialize 3D WebGL renderer: ${err.message}`
          : 'Unable to initialize 3D WebGL renderer on this device.';
      this.emitHUD();
    }
  }

  private isTouchHardware(): boolean {
    return (
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0 ||
      (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches)
    );
  }

  private resolveEffectiveQuality(): EffectiveGraphicsQuality {
    if (this.isSoftwareGl || this.adaptiveLowQuality) return 'low';
    if (this.settings.graphics !== 'auto') return this.settings.graphics;
    const isTouch = this.isTouchHardware();
    const cores = navigator.hardwareConcurrency || 4;
    const deviceMem = (navigator as unknown as { deviceMemory?: number }).deviceMemory ?? 6;
    if (isTouch) {
      // Mobile GPUs prioritize thermal stability and smooth frame pacing over desktop pixel counts
      if (cores <= 4 || deviceMem <= 4) return 'low';
      return 'medium';
    }
    // Core count alone does not indicate GPU strength. Start balanced; High/Cinema remain opt-in.
    return 'medium';
  }

  private disposePostProcessing(): void {
    if (this.composer) {
      for (const pass of this.composer.passes) pass.dispose();
      this.composer.dispose();
    }
    this.composer = null;
    this.bloomPass = null;
  }

  private setupPostProcessing(w: number, h: number): void {
    if (!this.renderer || this.isSoftwareGl || !usesBloom(this.resolveEffectiveQuality())) {
      this.disposePostProcessing();
      return;
    }
    const quality = this.resolveEffectiveQuality();
    try {
      if (!this.composer) {
        // Offscreen MSAA combined with bloom is expensive on integrated GPUs.
        // Renderer antialiasing still applies to direct Low/Medium rendering.
        this.composer = new EffectComposer(this.renderer, new THREE.WebGLRenderTarget(w, h, { samples: 0, type: THREE.HalfFloatType }));
        this.composer.addPass(new RenderPass(this.scene, this.cameraCtrl.camera));
        this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.28, 0.44, 0.84);
        this.composer.addPass(this.bloomPass);
        this.composer.addPass(new OutputPass());
      }
      if (this.bloomPass) this.bloomPass.strength = quality === 'cinematic' ? 0.34 : 0.28;
      this.composer.setPixelRatio(this.renderer.getPixelRatio());
      this.composer.setSize(w, h);
      // Bloom is low-frequency light; smaller buffers preserve the look without full-res blur.
      const ratio = this.renderer.getPixelRatio() * 0.65;
      this.bloomPass?.setSize(Math.max(1, Math.floor(w * ratio)), Math.max(1, Math.floor(h * ratio)));
    } catch {
      this.disposePostProcessing();
    }
  }

  private applyPixelRatio(): void {
    if (!this.renderer) return;
    const w = Math.max(1, this.lastViewportW || this.container.clientWidth);
    const h = Math.max(1, this.lastViewportH || this.container.clientHeight);
    const ratio = renderPixelRatio({
      width: w, height: h, dpr: window.devicePixelRatio || 1,
      resolutionScale: this.settings.resolutionScale * (this.settings.graphics==='auto'&&!this.isSoftwareGl?this.adaptiveResolution.scale:1),
      quality: this.resolveEffectiveQuality(), touch: this.isTouchHardware(), software: this.isSoftwareGl,
    });
    if (Math.abs(this.renderer.getPixelRatio() - ratio) > 0.001) this.renderer.setPixelRatio(ratio);
  }

  public updateSettings(next: GameSettings): void {
    const prevGraphics = this.settings.graphics;
    const resetAdaptive=prevGraphics!==next.graphics||this.settings.resolutionScale!==next.resolutionScale||this.settings.mobileFpsTarget!==next.mobileFpsTarget;
    this.settings = { ...next };
    if (next.difficulty) {
      this.difficulty = next.difficulty;
      this.nightmareMode = next.difficulty === 'nightmare';
    }
    if (resetAdaptive) {
      this.adaptiveLowQuality = false;
      this.fpsLowWarning = false;
      this.adaptiveResolution = initialAdaptiveResolution();
    }
    this.blockedFrameDrawn = false;
    SaveManager.saveSettings(this.settings);
    this.input.touchSensitivity = next.touchSensitivity;
    this.audio.applySettings(next);
    this.voiceEngine.setFallbackMode(next.voiceFallbackMode);
    this.voiceEngine.setAccessibilityOptions(next.reducedHorrorIntensity, next.reducedLoudSounds);

    const effQuality = this.resolveEffectiveQuality();
    if (this.renderer) {
      this.renderer.toneMappingExposure = 1.05 * next.brightness;
      this.applyPixelRatio();
      this.renderer.shadowMap.enabled = !this.isSoftwareGl && effQuality !== 'low';
    }
    this.setupPostProcessing(this.lastViewportW, this.lastViewportH);
    if (prevGraphics !== next.graphics && this.gameState === 'MENU') {
      this.loadMenuScene();
    }
    this.emitHUD();
  }

  public setDifficulty(diff: DifficultyMode): void {
    this.difficulty = diff;
    this.assistActive = automaticAssist(diff,this.failureCounts[this.chapter]??0);
    this.nightmareMode = diff === 'nightmare';
    this.settings = { ...this.settings, difficulty: diff };
    SaveManager.saveSettings(this.settings);
    this.emitHUD();
  }

  private clearScene(): void {
    this.clearStoryTimeouts();
    this.cinematicDirector.cancel(this.cameraCtrl.camera);
    this.dialogueController.reset(false);
    this.voiceEngine.stopAll();
    this.activeFlashback = null;
    this.photoMode = false;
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
      uSunWarmth: { value: 0.0 },
      uCloudCover: { value: 0.55 },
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
        uniform float uSunWarmth;
        uniform float uCloudCover;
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
        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.52;
          for (int i = 0; i < 4; i++) {
            v += a * noise(p);
            p = p * 2.04 + vec2(17.1, 31.7);
            a *= 0.48;
          }
          return v;
        }

        void main() {
          vec3 dir = normalize(vLocalDir);
          float h = clamp(dir.y * 1.45, 0.0, 1.0);
          vec3 col = mix(uHorizonColor, uZenithColor, pow(h, 0.65));

          // Warm late-afternoon golden-peach horizon haze (Prologue opening -> fades into dusk)
          if (uSunWarmth > 0.01) {
            vec3 sunDir = normalize(vec3(0.45, 0.16, -0.88));
            float sunCos = max(dot(dir, sunDir), 0.0);
            float hazeBand = exp(-abs(dir.y) * 5.2);
            vec3 warmGlow = vec3(0.92, 0.64, 0.36) * (pow(sunCos, 6.0) * 0.55 + hazeBand * 0.35);
            float sunDisc = smoothstep(0.996, 0.9992, sunCos);
            col += (warmGlow + vec3(1.0, 0.88, 0.66) * sunDisc * 0.75) * uSunWarmth;
          }

          // Multi-layered monsoon clouds drifting overhead with lit rims
          if (dir.y > 0.01) {
            vec2 uv = dir.xz / (dir.y + 0.32) * 1.65 + vec2(uTime * 0.016, uTime * 0.006);
            float c1 = fbm(uv);
            float c2 = fbm(uv * 1.85 - vec2(uTime * 0.024, -uTime * 0.008));
            float density = c1 * 0.62 + c2 * 0.38;
            float cloudMask = smoothstep(0.38 - uCloudCover * 0.12, 0.82, density) * smoothstep(0.01, 0.24, dir.y);
            vec3 cloudDark = mix(uZenithColor * 0.75, vec3(0.18, 0.23, 0.30), 0.38);
            vec3 cloudLit = mix(uHorizonColor * 1.42 + vec3(0.06, 0.09, 0.14), vec3(0.86, 0.68, 0.52), uSunWarmth * 0.72);
            vec3 cloudCol = mix(cloudDark, cloudLit, smoothstep(0.35, 0.75, c2));
            col = mix(col, cloudCol, cloudMask * (0.42 + uCloudCover * 0.32));
          }

          // Moon disc & atmospheric pale silver-blue halo (fades down during warm afternoon)
          float moonVis = clamp(1.0 - uSunWarmth * 0.85, 0.0, 1.0);
          float moonCos = max(dot(dir, uMoonDir), 0.0);
          float halo = pow(moonCos, 16.0) * 0.32 + pow(moonCos, 160.0) * 0.55;
          float disc = smoothstep(0.9984, 0.9993, moonCos);
          col += vec3(0.46, 0.62, 0.82) * halo * moonVis;
          col += vec3(0.88, 0.93, 1.0) * disc * 0.95 * moonVis;

          // Subtle storm lightning sky sheet flash
          col += vec3(0.45, 0.60, 0.80) * uLightning * 0.34;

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

  private syncSkyToWeather(sunWarmth = 0, cloudCover = 0.58): void {
    if (!this.skyUniforms) return;
    this._skyTmpA.setHex(this.weather.config.skyColor);
    this._skyTmpB.setHex(this.weather.config.fogColor);
    this._skyTmpC.setHex(sunWarmth > 0.12 ? 0xa89278 : 0x1f3652);
    this.skyUniforms.uZenithColor.value.copy(this._skyTmpA).multiplyScalar(sunWarmth > 0.12 ? 0.78 : 0.55);
    this.skyUniforms.uHorizonColor.value.copy(this._skyTmpB).lerp(this._skyTmpC, 0.26);
    this.skyUniforms.uSunWarmth.value = sunWarmth;
    this.skyUniforms.uCloudCover.value = cloudCover;
  }

  private addSceneBaseRig(): void {
    const quality = this.resolveEffectiveQuality();
    const isLow = quality === 'low';
    this.buildCinematicSkyDome();

    this.scene.add(this.hemiLight);
    this.moonLight.castShadow = !this.isSoftwareGl && !isLow;
    if (this.moonLight.castShadow) {
      const shadowSize = quality === 'high' || quality === 'cinematic' ? 2048 : 1024;
      this.moonLight.shadow.mapSize.set(shadowSize, shadowSize);
      this.moonLight.shadow.camera.near = 2;
      this.moonLight.shadow.camera.far = 70;
      const d = quality === 'cinematic' ? 26 : 22;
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

  private applyScenePalette(chapter: ChapterId | 'menu'): void {
    const p=sceneLightPalette(chapter);
    this.hemiLight.color.setHex(p.sky);this.hemiLight.groundColor.setHex(p.ground);
    this.moonLight.color.setHex(p.key);this.rimLight.color.setHex(p.rim);
    this.hemiLight.intensity=p.fillIntensity;this.moonLight.intensity=p.keyIntensity;this.rimLight.intensity=p.rimIntensity;
  }

  public loadMenuScene(): void {
    this.chapterLoadTicket++;
    this.loadingProgress = null;
    if (!this.textures) return;
    this.clearScene();
    const isLow = this.resolveEffectiveQuality() === 'low';
    this.addSceneBaseRig();

    this.applyScenePalette('menu');

    const menuObj = buildMenuScene(this.scene, this.textures, isLow);
    this.menuSceneObj = menuObj;
    this.currentLevel = menuObj;
    this.weather.setConfig(this.scene, menuObj.weather);
    this.syncSkyToWeather();
    this.cameraCtrl.camera.position.copy(menuObj.menuCameraPos);
    this.cameraCtrl.camera.lookAt(menuObj.menuCameraLook);

    this.gameState = 'MENU';
    this.dialogueController.reset(false);
    this.voiceEncounter = null;
    this.activePuzzle = null;
    this.activeCutscene = null;
    this.activeFlashback = null;
    this.photoMode = false;
    this.chapterSummary = null;
    this.endingInfo = null;
    this.horrorFlashText = null;
    this.audio.setAmbienceMode('menu');
    this.audio.setMusicState('menu');
    this.audio.setIndoorAcoustics(false);
    this.weather.setExclusionZones([]);

    if (this.renderer && !this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.cameraCtrl.camera);
    }
    this.emitHUD();
  }

  public startNewGame(nightmareMode = false): void {
    this.isReplayMode = false;
    this.audio.init(this.settings);
    const effDiff: DifficultyMode = nightmareMode ? 'nightmare' : this.settings.difficulty ?? 'normal';
    const initial = createInitialSave('prologue', effDiff === 'nightmare');
    initial.difficulty = effDiff;
    const old = SaveManager.loadGame();
    if (old) {
      initial.unlockedChapters = Array.from(new Set([...old.unlockedChapters, 'prologue']));
    }
    const profile = SaveManager.loadProfile();
    profile.totalPlaySessions += 1;
    SaveManager.saveProfile(profile);
    SaveManager.saveGame(initial);
    this.loadFromSaveWithScreen(initial, true);
  }

  public continueGame(): void {
    this.isReplayMode = false;
    this.audio.init(this.settings);
    const saved = SaveManager.loadGame();
    if (saved) {
      // A saved completion must continue to the next chapter, not reopen an already-cleared level.
      const next=ALL_CHAPTERS[ALL_CHAPTERS.indexOf(saved.chapter)+1];
      if(next && saved.checkpointId===`${saved.chapter}_complete`){
        const continuation=continueCampaignSave(saved,next);
        SaveManager.saveGame(continuation);
        this.loadFromSaveWithScreen(continuation,false);
      } else this.loadFromSaveWithScreen(saved, false);
    } else {
      this.startNewGame(false);
    }
  }

  public continueChapter(next: ChapterId): void {
    if (next !== ALL_CHAPTERS[ALL_CHAPTERS.indexOf(this.chapter)+1] ||
      (this.gameState !== 'CHAPTER_COMPLETE' && !(this.chapter==='prologue' && this.flags.spokeToDadi && this.gameState==='CUTSCENE'))) return;
    const current=this.captureSave(`${this.chapter}_complete`);
    if(!current)return;
    const continuation=continueCampaignSave(current,next);
    if(!this.isReplayMode)SaveManager.saveGame(continuation);
    this.loadFromSaveWithScreen(continuation,false);
  }

  public startChapter(chapterId: ChapterId, nightmareMode = false, replayMode = false): void {
    this.isReplayMode = replayMode;
    this.audio.init(this.settings);
    const effDiff: DifficultyMode = nightmareMode ? 'nightmare' : this.settings.difficulty ?? 'normal';
    const fresh = createInitialSave(chapterId, effDiff === 'nightmare');
    fresh.difficulty = effDiff;
    if(chapterId===this.chapter)fresh.failureCounts={...this.failureCounts};
    const existing = SaveManager.loadGame();
    if (existing) {
      fresh.unlockedChapters = Array.from(new Set([...existing.unlockedChapters, chapterId]));
      fresh.assistedCompletions = existing.assistedCompletions ?? [];
      fresh.unlockedMemories = existing.unlockedMemories ?? [];
    }
    // Replay Mode strictly protects the player's main campaign save from being overwritten!
    if (!replayMode) {
      SaveManager.saveGame(fresh);
    }
    this.loadFromSaveWithScreen(fresh, chapterId === 'prologue');
  }

  public replayChapter(chapterId: ChapterId, nightmareMode = false): void {
    this.startChapter(chapterId, nightmareMode, true);
  }

  private loadFromSaveWithScreen(save: SaveData, playOpeningCutscene: boolean): void {
    const ticket = ++this.chapterLoadTicket;
    const isCurrent = () => !this.disposed && this.chapterLoadTicket === ticket;
    let acceptingProgress = true;
    const tips: LocalizedText[] = [
      {
        bn: 'দাদির সাবধানবাণী: মধ্যরাতে চেনা কণ্ঠে ডাক শুনলে কখনোই উত্তর দিও না।',
        en: 'Dadi’s Warning: Never answer a familiar voice calling from the dark after midnight.',
      },
      {
        bn: 'লুকানোর পর হারিকেন [F] নিভিয়ে দাও, আর [Q]/[R] বা [A]/[D] চেপে সাবধানে বাইরে উঁকি দাও।',
        en: 'Douse your lantern [F] while hidden, and hold [Q]/[R] or [A]/[D] to carefully peek outside.',
      },
      {
        bn: 'নিশির প্রকৃত রূপের বদল ঘটলে আতঙ্কিত না হয়ে কাছের আলমারি, বাঁশঝাড় বা খড়ের গাদায় আশ্রয় নাও।',
        en: 'When Nishi shifts form, stay calm and slip into a nearby wardrobe, bamboo thicket, or haystack.',
      },
      {
        bn: 'জার্নাল [Tab] খুলে চিঠি, ছবি আর ডায়েরি ঘুরিয়ে-জুম করে পরীক্ষা করো।',
        en: 'Open your Journal [Tab] to inspect and rotate recovered letters, diaries, and photographs.',
      },
    ];
    const tip = tips[Math.floor(Math.random() * tips.length)];

    this.gameState = 'LOADING';
    this.loadingProgress = {
      chapter: save.chapter,
      percent: 18,
      stage: { bn: 'অধ্যায়ের পরিবেশ ও সম্পদ প্রস্তুত হচ্ছে...', en: 'Preparing chapter assets & monsoon atmosphere...' },
      tip,
    };
    this.emitHUD();

    const assetMgr = AssetManager.getInstance();
    assetMgr.disposeUnusedChapterAssets(save.chapter);
    void withRequestDeadline(async () => {
      await assetMgr.preloadChapterAssets(save.chapter, (loaded, total) => {
        if (!isCurrent() || !acceptingProgress) return;
        const pct = Math.min(72, 18 + Math.round((loaded / Math.max(1, total)) * 54));
        this.loadingProgress = {
          chapter: save.chapter,
          percent: pct,
          stage: { bn: 'চরিত্র ও শব্দ-ব্যবস্থা যুক্ত হচ্ছে...', en: 'Binding character rigs & audio layers...' },
          tip,
        };
        this.emitHUD();
      });
      return true;
    }, 6500).then((ready) => {
        acceptingProgress = false;
        if (!isCurrent()) return;
        this.loadingProgress = {
          chapter: save.chapter,
          percent: 90,
          stage: ready
            ? { bn: 'দৃশ্য ও আলো বিন্যাস সম্পন্ন হচ্ছে...', en: 'Finalizing lighting, weather & level geometry...' }
            : { bn: 'অতিরিক্ত সম্পদ ছাড়া দৃশ্য প্রস্তুত হচ্ছে...', en: 'Preparing scene with built-in assets...' },
          tip,
        };
        this.emitHUD();
        // Yield one animation frame so the real loading screen paints cleanly before heavy scene build
        requestAnimationFrame(() => {
          if (!isCurrent()) return;
          this.loadFromSave(save, playOpeningCutscene);
          this.loadingProgress = null;
          this.emitHUD();
        });
      });
  }

  public retryCheckpoint(): void {
    this.audio.init(this.settings);
    this.audio.setHidingTension(false);
    if (this.isReplayMode) {
      this.restartChapter();
      return;
    }
    const saved = SaveManager.loadGame();
    if (saved && saved.chapter === this.chapter) {
      saved.failureCounts = { ...this.failureCounts };
      this.loadFromSave(saved, false);
    } else {
      this.startChapter(this.chapter, this.nightmareMode, false);
    }
  }

  public restartChapter(): void {
    const current=this.captureSave(this.checkpointId);
    if(!current){this.startChapter(this.chapter,this.nightmareMode,this.isReplayMode);return;}
    this.audio.init(this.settings);
    const fresh=restartCampaignSave(current);
    if(!this.isReplayMode)SaveManager.saveGame(fresh);
    this.loadFromSaveWithScreen(fresh,this.chapter==='prologue');
  }

  public unlockAudio(): void {
    this.audio.init(this.settings);
    this.audio.unlock();
  }

  public setOrientationPaused(paused: boolean): void {
    if (this.orientationPaused === paused) return;
    this.orientationPaused = paused;
    if (paused) {
      this.input.clearAll();
      if (this.gameState === 'PLAYING' || this.gameState === 'CUTSCENE') {
        this.dialogueController.pause();
      }
      this.audio.suspendForBackground();
    } else {
      if (this.gameState === 'PLAYING' || this.gameState === 'CUTSCENE') {
        this.dialogueController.resume();
      }
      if (!document.hidden && this.gameState !== 'PAUSED') {
        this.audio.resumeFromBackground();
      }
    }
    this.emitHUD();
  }

  public addLookDelta(dx: number, dy: number): void { this.input.addTouchLook(dx, dy); }

  public pauseGame(): void {
    if (this.gameState === 'PLAYING') {
      this.gameState = 'PAUSED';
      this.photoMode = false;
      this.input.clearAll();
      this.dialogueController.pause();
      this.audio.suspendForBackground();
      this.emitHUD();
    }
  }

  public resumeGame(): void {
    if (this.gameState === 'PAUSED') {
      this.gameState = 'PLAYING';
      if (!this.orientationPaused) {
        this.dialogueController.resume();
        this.audio.resumeFromBackground();
      }
      this.emitHUD();
    }
  }

  /**
   * Advances ONLY the current dialogue line (or closes a flashback) without skipping an entire cinematic sequence.
   */
  public skipDialogue(): void {
    if (this.activeFlashback) {
      this.closeFlashback();
      return;
    }
    if (this.dialogueController.isActive()) {
      // Skip means skip: end the whole dialogue sequence in one tap
      this.dialogueController.skipSequence();
      this.emitHUD();
    }
  }

  /**
   * Explicitly skips an entire active directed cinematic or full-screen cutscene,
   * cleanly restoring camera, player posture, equipment, weather, and story flags.
   */
  public skipCinematic(): void {
    if (this.cinematicDirector.isActive()) {
      this.cinematicDirector.skip(this.cameraCtrl.camera);
      this.emitHUD();
      return;
    }
    if (this.gameState === 'CUTSCENE' && this.activeCutscene) {
      this.skipCutscene();
    }
  }

  public toggleDialoguePause(): void {
    if (!this.dialogueController.isActive()) return;
    this.dialogueController.togglePause();
    if (this.activeFlashback) {
      this.activeFlashback = {
        ...this.activeFlashback,
        paused: this.dialogueController.getPlaybackHUD().paused,
      };
    }
    this.emitHUD();
  }

  public replayDialogueEntry(entry: SubtitleHistoryEntry): void {
    this.audio.init(this.settings);
    this.dialogueController.replayHistoryEntry(entry);
    this.emitHUD();
  }

  public replayMemoryFlashback(memoryId: string): void {
    const mem = MEMORY_FLASHBACKS.find((m) => m.id === memoryId);
    if (!mem) return;
    this.audio.init(this.settings);
    this.triggerFlashbackOverlay(mem, true);
  }

  public closeFlashback(): void {
    if (!this.activeFlashback) return;
    this.activeFlashback = null;
    this.dialogueController.skipSequence();
    this.hemiLight.intensity = this.flashbackBaseHemiIntensity;
    this.moonLight.color.setHex(this.flashbackBaseMoonColor);
    this.setChapterMusicState();
    this.emitHUD();
  }

  public toggleAssistMode(): void {
    this.assistActive = !this.assistActive;
    this.showNotification(
      this.assistActive
        ? {
            bn: 'সাহায্য মোড চালু হয়েছে — নিশির গতি কিছুটা ধীর ও লুকানো সহজ।',
            en: 'Assist Mode enabled — Nishi is slightly slower and stealth is more forgiving.',
          }
        : {
            bn: 'সাহায্য মোড বন্ধ করা হয়েছে।',
            en: 'Assist Mode disabled.',
          },
    );
    this.emitHUD();
  }

  public showCurrentHint(): void {
    const hint = this.getMissionGuide()?.detail ?? CHAPTER_FAILURE_HINTS[this.chapter];
    if (!hint) return;
    this.activeChapterHint = hint;
    this.chapterHintTimer = 9.0;
    this.emitHUD();
  }

  public togglePhotoMode(): void {
    if (this.gameState !== 'PLAYING' && this.gameState !== 'PAUSED') return;
    if (this.photoMode) {
      this.photoMode = false;
      this.photoOrbitOffset.set(0, 0, 0);
      this.emitHUD();
      return;
    }
    // Safe-zone Photo Mode: strictly disabled during active chase, ambush, modals, or cutscenes
    const inDanger = Boolean(
      this.enemy &&
        this.enemy.active &&
        (this.enemy.state === 'CHASING' || this.enemy.state === 'AMBUSH_WARNING'),
    );
    if (inDanger || this.activePuzzle || this.voiceEncounter || this.activeFlashback) {
      this.showNotification({
        bn: 'বিপদের মুহূর্তে ফটো মোড চালু করা যাবে না—আগে নিরাপদ স্থানে যাও।',
        en: 'Photo Mode is unavailable during active danger—reach safety first.',
      });
      return;
    }
    if (this.gameState === 'PAUSED') {
      this.gameState = 'PLAYING';
    }
    this.photoMode = true;
    this.photoOrbitOffset.set(0, 0, 0);
    this.input.clearAll();
    this.emitHUD();
  }

  public nudgePhotoCamera(dx: number, dy: number, dz: number): void {
    if (!this.photoMode) return;
    this.photoOrbitOffset.x = Math.max(-5, Math.min(5, this.photoOrbitOffset.x + dx));
    this.photoOrbitOffset.y = Math.max(-1.2, Math.min(3.2, this.photoOrbitOffset.y + dy));
    this.photoOrbitOffset.z = Math.max(-4.5, Math.min(4.5, this.photoOrbitOffset.z + dz));
  }

  public capturePhotoDataUrl(): string | null {
    if (!this.renderer) return null;
    this.renderFrame();
    try {
      return this.renderer.domElement.toDataURL('image/png');
    } catch {
      return null;
    }
  }

  /**
   * Optional 3-failure chapter skip with Bengali voice-narrated recap.
   * Never auto-skips; preserves collected items/clues, grants ONLY mandatory flags/items
   * (no optional collectibles, achievements, or Secret Ending unlock), and marks assisted completion.
   */
  public recordFailedPuzzle(puzzleId: ActivePuzzle['id']): void {
    if(this.activePuzzle?.id!==puzzleId)return;
    this.failureCounts[this.chapter]=(this.failureCounts[this.chapter]??0)+1;
    if(!this.isReplayMode){const saved=SaveManager.loadGame();if(saved){saved.failureCounts={...this.failureCounts};SaveManager.saveGame(saved);}}
    this.emitHUD();
  }

  public skipCurrentLevel(): void {
    const fails = this.failureCounts[this.chapter] ?? 0;
    if (fails < 3) return;
    const recap = CHAPTER_SKIP_RECAPS[this.chapter];
    if (!recap) return;

    this.dialogueController.reset(false);
    this.voiceEncounter = null;
    this.activePuzzle = null;
    this.activeFlashback = null;
    this.failureCounts[this.chapter] = 0;

    if (!this.assistedCompletions.includes(this.chapter)) {
      this.assistedCompletions.push(this.chapter);
    }
    if(this.chapter!=='chapter6')SaveManager.recordChapterComplete(this.chapter, true);

    // Chapter 6 special case: advance cleanly to the Ancient Banyan Shrine so the player still plays the Final Decision!
    if (this.chapter === 'chapter6') {
      this.flags.passedFinalIllusion = true;
      this.startCutscene(
        {
          id: 'skip_recap_chapter6',
          lines: recap.lines,
          duration: 6.5,
          elapsed: 0,
        },
        () => {
          const saved = (!this.isReplayMode ? SaveManager.loadGame() : null) ?? createInitialSave('chapter6', this.nightmareMode);
          saved.chapter = 'chapter6';
          saved.difficulty=this.difficulty;
          saved.checkpointId = 'chapter6_banyan_assisted';
          saved.playerX = 93.8;
          saved.playerZ = 0;
          saved.lanternOn = true;
          saved.lanternFuel = Math.max(saved.lanternFuel, 65);
          saved.fear = 18;
          saved.flags = { ...this.flags, passedFinalIllusion: true };
          saved.inventory = Array.from(new Set([...this.inventoryIds, 'lantern', 'matches']));
          saved.failureCounts = { ...this.failureCounts };
          saved.assistedCompletions = [...this.assistedCompletions];
          saved.unlockedMemories = [...this.unlockedMemories];
          saved.completedDialogueIds=this.dialogueController.getCompletedSequences();
          if(!this.isReplayMode)SaveManager.saveGame(saved);
          this.loadFromSave(saved, false);
        },
      );
      return;
    }

    const nextChapter = recap.nextChapter!;
    const mergedFlags: StoryFlags = { ...this.flags };
    const mergedInv = new Set<string>(this.inventoryIds);

    // Grant ONLY mandatory progression requirements for the skipped chapter (never optional secrets!)
    if (this.chapter === 'prologue') {
      mergedFlags.boatArrivalCompleted = true;
      mergedFlags.spokeToBoatman = true;
      mergedFlags.spokeToDadi = true;
    } else if (this.chapter === 'chapter1') {
      mergedFlags.guidedSleepCompleted = true;
      mergedFlags.gotLantern = true;
      mergedFlags.gotMatches = true;
      mergedFlags.lanternLit = true;
      mergedFlags.readDiary = true;
      mergedFlags.foundBackyardKey = true;
      mergedFlags.unlockedBackDoor = true;
      mergedFlags.examinedFootprints = true;
      mergedInv.add('lantern');
      mergedInv.add('matches');
      mergedInv.add('old_diary');
    } else if (this.chapter === 'chapter2') {
      mergedFlags.forestPathChosen = 'footprints';
      mergedFlags.foundGateKey = true;
      mergedFlags.unlockedForestGate = true;
      mergedFlags.escapedForest = true;
      mergedInv.add('lantern');
      mergedInv.add('matches');
    } else if (this.chapter === 'chapter3') {
      mergedFlags.solvedReflectionPuzzle = true;
      mergedFlags.escapedPond = true;
    } else if (this.chapter === 'chapter4') {
      mergedFlags.solvedPhotoSequence = true;
      mergedFlags.foundMansionMap = true;
      mergedFlags.escapedVillage = true;
      mergedInv.add('mansion_map');
    } else if (this.chapter === 'chapter5') {
      mergedFlags.solvedPortraitPuzzle = true;
      mergedFlags.brokeCorridorLoop = true;
      mergedFlags.solvedMansionSeal = true;
      mergedFlags.escapedMansion = true;
    }

    const unlocked = Array.from(new Set([...this.unlockedChapters, this.chapter, nextChapter]));

    this.startCutscene(
      {
        id: `skip_recap_${this.chapter}`,
        lines: recap.lines,
        duration: 6.5,
        elapsed: 0,
      },
      () => {
        const nextSave = createInitialSave(nextChapter, this.nightmareMode);
        nextSave.difficulty = this.difficulty;
        nextSave.flags = { ...mergedFlags };
        nextSave.inventory = Array.from(mergedInv);
        nextSave.unlockedChapters = unlocked;
        nextSave.failureCounts = { ...this.failureCounts };
        nextSave.assistedCompletions = [...this.assistedCompletions];
        nextSave.unlockedMemories = [...this.unlockedMemories];
        nextSave.completedDialogueIds = this.dialogueController.getCompletedSequences();
        if(!this.isReplayMode)SaveManager.saveGame(nextSave);
        this.loadFromSave(nextSave, false);
      },
    );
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
    this.chapterLoadTicket++;
    this.loadingProgress = null;
    if (!this.textures) return;
    this.clearScene();
    const isLow = this.resolveEffectiveQuality() === 'low';
    this.addSceneBaseRig();

    this.chapter = save.chapter;
    this.difficulty = save.difficulty ?? (save.nightmareMode ? 'nightmare' : this.settings.difficulty ?? 'normal');
    this.nightmareMode = this.difficulty === 'nightmare';
    this.checkpointId = save.checkpointId;
    this.flags = { ...save.flags };
    this.inventoryIds = [...save.inventory];
    this.unlockedChapters = Array.from(new Set([...save.unlockedChapters, save.chapter]));
    this.failureCounts = { ...(save.failureCounts ?? {}) };
    this.assistActive = automaticAssist(this.difficulty,this.failureCounts[this.chapter]??0);
    this.assistedCompletions = [...(save.assistedCompletions ?? [])];
    this.unlockedMemories = Array.from(
      new Set([...(save.unlockedMemories ?? []), ...(SaveManager.loadProfile().unlockedMemories ?? [])]),
    );
    this.dialogueController.setCompletedSequences(save.completedDialogueIds ?? []);
    this.triggeredEvents.clear();
    this.visitedLocations.clear();
    this.inspectedAtmosphere.clear();
    this.locationBanner = null;
    this.locationSubtitle = null;
    this.locationBannerTimer = 0;
    this.activeChapterHint = null;
    this.chapterHintTimer = 0;
    this.activeFlashback = null;
    this.photoMode = false;
    this.voiceEncounter = null;
    this.activePuzzle = null;
    this.chapterSummary = null;
    this.endingInfo = null;
    this.horrorFlashText = null;
    this.nearbyHidingSpot = null;
    this.audio.setHidingTension(false);
    this.rebuildCluesAndJournal();
    this.voiceEngine.preloadChapter(this.chapter);

    const effQuality = this.resolveEffectiveQuality();
    const deps = {
      scene: this.scene,
      textures: this.textures,
      collision: this.collision,
      isLowGraphics: isLow,
      quality: effQuality,
    };

    switch (this.chapter) {
      case 'prologue':
        this.currentLevel = buildPrologueLevel(deps);
        this.hemiLight.intensity = 1.05;
        this.moonLight.intensity = 1.3;
        break;
      case 'chapter1':
        this.currentLevel = buildChapter1Level(deps);
        this.hemiLight.intensity = 0.56;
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

    this.applyScenePalette(this.chapter);
    this.flashbackBaseHemiIntensity = this.hemiLight.intensity;
    this.flashbackBaseMoonColor = this.moonLight.color.getHex();
    this.weather.setConfig(this.scene, this.currentLevel.weather);
    this.weather.setExclusionZones(this.currentLevel.rainExclusionZones ?? []);
    this.weather.setRoofDripZones(this.currentLevel.roofDripZones ?? []);
    this.syncSkyToWeather();
    this.cameraCtrl.setBounds(this.currentLevel.cameraBounds);
    this.audio.setAmbienceMode(this.currentLevel.ambienceMode);
    this.setChapterMusicState();
    this.horrorDirector.resetForChapter(this.scene, this.chapter, this.nightmareMode);

    // Spawn Arif
    const arifRig = createArifCharacter(this.textures);
    this.scene.add(arifRig.root);
    this.player = new PlayerController(arifRig);
    const {x:spawnX,z:spawnZ}=checkpointSpawn(save,this.currentLevel.spawnPos);
    const groundY = this.collision.getGroundHeight(spawnX, spawnZ, 0.5);
    this.player.teleport(spawnX, groundY, spawnZ, 1);
    this.player.stamina = save.stamina ?? 100;
    this.cameraCtrl.snapTo(spawnX, groundY, spawnZ);

    // Restore V5.1 persistent outfit, wetness, dirtWear, umbrella & backpack state (backward-compatible with V5.0 saves)
    this.openingBoatActive = false;
    this.fadeTransition = null;
    this.screenFade = null;
    if (save.appearance) {
      this.currentOutfit = save.appearance.outfit;
      this.wetness = save.appearance.wetness;
      this.dirtWear = save.appearance.dirtWear;
      this.umbrellaAvailable = save.appearance.umbrellaAvailable;
      this.umbrellaState = save.appearance.umbrellaState;
      this.backpackState = save.appearance.backpackState;
    } else {
      this.currentOutfit =
        this.chapter === 'prologue'
          ? 'arrival'
          : this.chapter === 'chapter1' && !this.flags.unlockedBackDoor
            ? 'indoor'
            : 'exploration';
      this.wetness = this.chapter === 'chapter1' && !this.flags.unlockedBackDoor ? 0.08 : 0.25;
      this.dirtWear =
        this.chapter === 'chapter2' || this.chapter === 'chapter3'
          ? 0.25
          : this.chapter === 'chapter4' || this.chapter === 'chapter5' || this.chapter === 'chapter6'
            ? 0.45
            : 0.05;
      this.umbrellaAvailable = true;
      this.umbrellaState =
        this.chapter === 'chapter1' && !this.flags.unlockedBackDoor ? 'parked_home' : 'stowed';
      this.backpackState =
        this.chapter === 'chapter1' && !this.flags.unlockedBackDoor ? 'placed_home' : 'worn';
    }
    this.umbrellaWasOpen = false;
    this.applyAppearanceToWorld();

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
    this.enemy.grantGracePeriod(3.2);

    if (this.renderer && !this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.cameraCtrl.camera);
    }

    this.playChapterIntro(save, playOpeningCutscene);
  }

  private runFadeTransition(
    caption: LocalizedText | undefined,
    onMidpoint: () => void,
    holdSec = 0.65,
  ): void {
    this.fadeTransition = {
      phase: 'in',
      timer: 0,
      durationIn: 0.55,
      durationHold: holdSec,
      durationOut: 0.65,
      caption,
      onMidpoint,
      midpointFired: false,
    };
    this.screenFade = { opacity: 0.01, caption };
    this.input.clearAll();
    this.emitHUD();
  }

  private applyAppearanceToWorld(): void {
    if (!this.player) return;
    this.player.rig.wardrobe.applyAppearance(this.currentOutfit, this.wetness, this.dirtWear);
    this.player.rig.setBackpackWorn(this.backpackState === 'worn');

    // Single-instance backpack & umbrella prop consistency in Chapter 1 house
    const homeBackpack = this.currentLevel?.dynamicObjects?.homeBackpack;
    if (homeBackpack) {
      homeBackpack.visible = this.backpackState === 'placed_home';
    }
    const umbrellaStand = this.currentLevel?.dynamicObjects?.umbrellaStand;
    if (umbrellaStand) {
      const rackUmbrella = umbrellaStand.userData.umbrellaMesh as THREE.Object3D | undefined;
      if (rackUmbrella) {
        rackUmbrella.visible = this.umbrellaState === 'parked_home';
      }
    }
  }

  private getChapterMusicState(): MusicState {
    switch (this.chapter) {
      case 'prologue':
        return this.openingBoatActive ? 'peaceful_river' : 'village_exploration';
      case 'chapter1':
        return 'dadi_warning';
      case 'chapter2':
        return 'bamboo_forest';
      case 'chapter3':
        return 'silent_pond';
      case 'chapter4':
        return 'forgotten_village';
      case 'chapter5':
        return 'zamindar_mansion';
      case 'chapter6':
        return 'final_call';
      default:
        return 'nishi_presence';
    }
  }

  private setChapterMusicState(): void {
    this.audio.setMusicState(this.getChapterMusicState());
  }

  private configureEnemyForChapter(spawnX: number): void {
    if (!this.enemy) return;
    this.nishiPresenceTimer=5;this.nishiPresenceIndex=0;this.distractionCooldown=0;
    if (this.chapter === 'chapter2') {
      // Early Chapter 2: deceptive Mimic silhouette in the bamboo mist -> escalates to Stalker when gate unlocks!
      this.enemy.configure({
        active: true,
        state: this.flags.unlockedForestGate ? 'AMBUSH_WARNING' : 'OBSERVING',
        x: this.flags.unlockedForestGate ? spawnX - 11 : 18,
        z: this.flags.unlockedForestGate ? 0 : -6.2,
        patrolMinX: -12,
        patrolMaxX: 95,
        forcedChase: this.flags.unlockedForestGate,
        form: this.flags.unlockedForestGate ? 'stalker' : 'mimic',
      });
    } else if (this.chapter === 'chapter3') {
      // Chapter 3 Silent Pond: Stalker emerges after the reflection puzzle
      this.enemy.configure({
        active: this.flags.solvedReflectionPuzzle,
        state: this.flags.solvedReflectionPuzzle ? 'AMBUSH_WARNING' : 'DORMANT',
        x: this.flags.solvedReflectionPuzzle ? spawnX - 10 : 38,
        z: this.flags.solvedReflectionPuzzle ? 0 : -6.5,
        patrolMinX: 16,
        patrolMaxX: 70,
        forcedChase: this.flags.solvedReflectionPuzzle,
        form: 'stalker',
      });
    } else if (this.chapter === 'chapter4') {
      // Chapter 4 Forgotten Village: active Stalker hunting between ruins and school
      this.enemy.configure({
        active: true,
        state: 'STALKING',
        x: Math.max(spawnX + 18, 4),
        z: -5.4,
        patrolMinX: -18,
        patrolMaxX: 88,
        forcedChase: false,
        form: 'stalker',
      });
    } else if (this.chapter === 'chapter5') {
      // Chapter 5 Zamindar Mansion: Stalker until Maya's Final Diary is uncovered, then escalates to Wraith!
      this.enemy.configure({
        active: this.flags.solvedPortraitPuzzle,
        state: this.flags.solvedPortraitPuzzle ? 'OBSERVING' : 'DORMANT',
        x: 42,
        z: -2.4,
        patrolMinX: 14,
        patrolMaxX: 86,
        forcedChase: false,
        form: this.flags.foundMayaFinalDiary ? 'wraith' : 'stalker',
      });
    } else if (this.chapter === 'chapter6') {
      // Chapter 6 The Final Call: full supernatural Wraith manifestation
      this.enemy.configure({
        active: this.flags.passedFinalIllusion,
        state: this.flags.passedFinalIllusion ? 'AMBUSH_WARNING' : 'OBSERVING',
        x: this.flags.passedFinalIllusion ? spawnX - 11 : -4,
        z: this.flags.passedFinalIllusion ? 0 : -5.5,
        patrolMinX: -12,
        patrolMaxX: 86,
        forcedChase: this.flags.passedFinalIllusion,
        form: 'wraith',
      });
    } else {
      this.enemy.configure({ active: false, state: 'DORMANT', x: 0, z: -15, form: 'mimic' });
    }
    this.horrorDirector.grantCheckpointGrace(10);
  }

  private playChapterIntro(save: SaveData, playOpeningCutscene: boolean): void {
    if ((playOpeningCutscene || !this.flags.boatArrivalCompleted) && this.chapter === 'prologue') {
      this.startOpeningBoatSequence();
      return;
    }

    this.gameState = 'PLAYING';

    if (this.chapter === 'chapter1' && !this.flags.gotLantern) {
      if (!this.flags.guidedSleepCompleted) {
        // V5.1 Optional daily-life evening phase + guided sleep transition before midnight storm
        this.flags.houseLampOn = true;
        this.currentOutfit = 'indoor';
        this.backpackState = 'placed_home';
        this.umbrellaState = 'parked_home';
        this.applyAppearanceToWorld();
        this.hemiLight.intensity = 0.84;
        this.moonLight.intensity = 0.92;
        this.weather.setConfig(this.scene, {
          rainIntensity: 0.34,
          windStrength: 0.4,
          fogColor: 0x0d1722,
          fogDensity: 0.022,
          lightningEnabled: false,
          skyColor: 0x0a131f,
        });
        this.syncSkyToWeather();
        this.showNotification({
          bn: 'সন্ধ্যা গড়িয়ে রাত হচ্ছে—ঘরে একটু হাত-মুখ ধুয়ে, পানি খেয়ে বা বিছানায় [E] চেপে বিশ্রাম নিতে পারো।',
          en: 'Evening settles inside the house—freshen up, drink water, explore, or press [E] at the bed to sleep.',
        });
      } else {
        this.triggerChapter1MidnightCall();
      }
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
      const nextLine = data.lines[idx + 1];
      if (nextLine) this.voiceEngine.preloadLine(undefined, nextLine.bn);
      let advanced = false;
      const advance = () => { if (!advanced) { advanced = true; playLineAt(idx + 1); } };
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
          window.setTimeout(advance, 350);
        },
        onError: () => {
          // Missing voice: hold subtitle for reading time, then move on
          window.setTimeout(advance, 3200);
        },
      }).then((started) => {
        if (!started) window.setTimeout(advance, 3200);
      });
    };
    playLineAt(0);
  }

  /**
   * V5.1 Expanded 3-Scene River Boat Opening Cinematic (Fully Directed Camera):
   * Scene 1: Atmospheric wide monsoon river glide, distant huts/trees/birds, gradual title reveal.
   * Scene 2: 10-line grounded Bengali dialogue between Old Boatman & Arif (with Maya pause,
   *          subtle distant thunder, and Arif's quiet zero-lip-movement inner thought).
   * Scene 3: Slow docking at the village ghat, Arif stands & collects backpack from boat deck,
   *          steps onto the pier, light drizzle begins (umbrella opens automatically),
   *          Boatman delivers final warning, and camera smoothly hands off to gameplay.
   */
  private startOpeningBoatSequence(): void {
    if (!this.player || !this.currentLevel) return;
    const riverBoat = this.currentLevel.dynamicObjects?.riverBoat;
    const journeyState = riverBoat?.userData.journeyState as
      | {
          active: boolean;
          boatX: number;
          boatZ: number;
          speed: number;
          rowPhase: number;
          boatmanLookAtArif: number;
          showBoatBackpack: boolean;
          splashPulse?: number;
        }
      | undefined;
    const seatAnchorNode = riverBoat?.userData.seatAnchorNode as THREE.Object3D | undefined;

    this.gameState = 'PLAYING';
    this.openingBoatActive = true;
    this.lastOarSplashCycle = -1;
    this.currentOutfit = 'arrival';
    this.wetness = 0.04;
    this.dirtWear = 0.04;
    this.umbrellaAvailable = true;
    this.umbrellaState = 'stowed';
    this.backpackState = 'boat_beside';
    this.applyAppearanceToWorld();

    // V5.3 Warm hazy late-afternoon golden sun before monsoon dusk settles at the village ghat
    this.hemiLight.intensity = 1.32;
    this.moonLight.intensity = 1.62;
    this.moonLight.color.setHex(0xebc18b);
    this.weather.setConfig(this.scene, {
      rainIntensity: 0.0,
      windStrength: 0.24,
      fogColor: 0x565047,
      fogDensity: 0.0095,
      lightningEnabled: false,
      skyColor: 0x3b4d5d,
    });
    this.syncSkyToWeather(0.92, 0.42);
    this.audio.setAmbienceMode('river');
    this.audio.setMusicState('peaceful_river');

    if (journeyState) {
      journeyState.active = true;
      journeyState.boatX = -88;
      journeyState.boatZ = -0.7;
      journeyState.speed = 1.15;
      journeyState.rowPhase = 0;
      journeyState.boatmanLookAtArif = 0.08;
      journeyState.showBoatBackpack = true;
      journeyState.splashPulse = 0;
    }

    if (riverBoat) {
      riverBoat.position.set(-88, BOAT_DRAFT_Y, -0.7);
      riverBoat.updateMatrixWorld(true);
    }
    if (seatAnchorNode) {
      seatAnchorNode.getWorldPosition(this._seatAnchor);
    } else {
      this._seatAnchor.set(-87.0, 0.04, -0.7);
    }
    this.player.setForcedPosture('boat_seated', this._seatAnchor, -Math.PI / 2);
    this.cameraCtrl.camera.position.set(-79, 4.2, 13.8);
    this.cameraCtrl.camera.lookAt(-87.5, 0.9, -0.7);

    let boatX = -88;
    let rowPhase = 0;
    let targetBoatmanLook = 0.08;
    let dockingStarted = false;
    let steppedOntoPier = false;

    const finishBoatArrival = () => {
      this.openingBoatActive = false;
      this.flags.boatArrivalCompleted = true;
      this.flags.spokeToBoatman = true;
      if (journeyState) {
        journeyState.active = false;
        journeyState.boatX = -39.8;
        journeyState.speed = 0;
        journeyState.showBoatBackpack = false;
      }
      this.backpackState = 'worn';
      this.umbrellaState = 'stowed';
      this.applyAppearanceToWorld();

      // Transition cleanly to moody late-dusk monsoon drizzle at the ghat (umbrella opens automatically!)
      this.hemiLight.intensity = 1.02;
      this.moonLight.intensity = 1.24;
      this.moonLight.color.setHex(0x8aa7c7);
      this.weather.setConfig(this.scene, this.currentLevel!.weather);
      this.syncSkyToWeather(0.0, 0.68);
      this.audio.setAmbienceMode('village');
      this.audio.setMusicState('rainy_afternoon');

      const pierGroundY = this.collision.getGroundHeight(-35.2, 0.25, 0.5);
      this.player?.setForcedPosture('none');
      this.player?.teleport(-35.2, pierGroundY, 0.25, 1);
      this.cameraCtrl.snapTo(-35.2, pierGroundY, 0.25);

      this.saveCheckpoint('prologue_ghat_arrival');

      // Boatman's final warning as Arif begins walking into the village
      this.queueDialogue(
        [
          {
            id: BOATMAN_FINAL_WARNING.id,
            speaker: BOATMAN_FINAL_WARNING.displaySpeaker,
            text: BOATMAN_FINAL_WARNING.text,
            duration: BOATMAN_FINAL_WARNING.duration,
            pan: -0.25,
          },
        ],
        { mode: 'ambient' },
      );
      this.emitHUD();
    };

    const lines: DialogueLine[] = OPENING_BOAT_DIALOGUE.map((line) => ({
      id: line.id,
      speaker: line.displaySpeaker,
      text: line.text,
      isInnerThought: line.isInnerThought,
      blocking: true,
      duration: line.duration + (line.postPauseSec ?? 0),
      pan: line.speaker === 'boatman' ? -0.18 : 0,
    }));

    this.cinematicDirector.play(
      {
        id: 'opening_river_boat_v51',
        chapter: 'prologue',
        lines,
        preDialogueDelaySec: 6.4,
        postDialogueTailSec: 4.2,
        titleReveal: {
          startSec: 1.0,
          endSec: 5.8,
          main: 'NISHI',
          sub: 'THE MIDNIGHT CALL',
          bengali: 'নিশি — নিশির ডাক',
        },
        onLineChange: (idx) => {
          const meta = OPENING_BOAT_DIALOGUE[idx];
          if (!meta) return;
          targetBoatmanLook = meta.boatmanTurnsToArif ? 0.52 : meta.speaker === 'boatman' ? 0.34 : 0.14;
          if (meta.triggerThunderBefore) {
            this.audio.playThunder();
            this.weather.triggerLightning(this.settings.reducedFlashing);
            this.player?.triggerThunderFlinch();
          }
        },
        updateCamera: (dt, elapsed, lineIdx, camera) => {
          const isPostTail = lineIdx >= lines.length - 1 && !this.dialogueController.isActive();

          // Smoothly glide boat from mid-river (-88) to village ghat (-39.8)
          const targetDockX = BOAT_DOCK_X;
          const remaining = Math.max(0, targetDockX - boatX);
          const cruiseSpeed = isPostTail
            ? Math.min(2.6, remaining * 1.4)
            : elapsed < 6.4
              ? 1.18
              : Math.max(0.45, Math.min(1.25, remaining / 18));
          boatX = Math.min(targetDockX, boatX + cruiseSpeed * dt);

          // Advance rowing cycle & trigger synchronized audio + physical water oar splashes
          if (cruiseSpeed > 0.22) {
            rowPhase += dt * (1.55 + cruiseSpeed * 0.45);
            const cycle = Math.floor((rowPhase + 0.5) / (Math.PI * 2));
            if (cycle !== this.lastOarSplashCycle) {
              this.lastOarSplashCycle = cycle;
              this.audio.playOarSplash(-0.2);
              if (cycle % 3 === 0) {
                this.audio.playBoatCreak(0.15);
              }
              if (journeyState) {
                journeyState.splashPulse = (journeyState.splashPulse ?? 0) + 1;
              }
            }
          }

          // Smooth cinematic progression: warm hazy late afternoon -> cool monsoon dusk as ghat nears
          const journeyProgress = THREE.MathUtils.clamp((boatX - -88) / (targetDockX - -88), 0, 1);
          const duskCurve = journeyProgress * journeyProgress * (3 - 2 * journeyProgress);
          this.hemiLight.intensity = THREE.MathUtils.lerp(1.32, 1.02, duskCurve);
          this.moonLight.intensity = THREE.MathUtils.lerp(1.62, 1.24, duskCurve);
          this._skyTmpA.setHex(0xebc18b);
          this._skyTmpB.setHex(0x8aa7c7);
          this.moonLight.color.copy(this._skyTmpA).lerp(this._skyTmpB, duskCurve);

          // Gradually cool scene fog & sky dome sun warmth without recreating objects
          this._skyTmpA.setHex(0x565047);
          this._skyTmpB.setHex(0x102033);
          this._skyTmpA.lerp(this._skyTmpB, duskCurve);
          if (this.scene.fog instanceof THREE.FogExp2) {
            this.scene.fog.color.copy(this._skyTmpA);
            this.scene.fog.density = THREE.MathUtils.lerp(0.0095, 0.0195, duskCurve);
          }
          this._skyTmpC.setHex(0x3b4d5d).lerp(this._skyTmpB.setHex(0x0b1626), duskCurve);
          if (this.scene.background instanceof THREE.Color) {
            this.scene.background.copy(this._skyTmpC);
          }
          if (this.skyUniforms) {
            this.skyUniforms.uSunWarmth.value = THREE.MathUtils.lerp(0.92, 0.06, duskCurve);
            this.skyUniforms.uCloudCover.value = THREE.MathUtils.lerp(0.42, 0.68, duskCurve);
            this.skyUniforms.uZenithColor.value.copy(this._skyTmpC).multiplyScalar(0.68);
            this.skyUniforms.uHorizonColor.value.copy(this._skyTmpA).lerp(this._skyTmpC, 0.25);
          }

          if (journeyState) {
            journeyState.boatX = boatX;
            journeyState.speed = cruiseSpeed;
            journeyState.rowPhase = rowPhase;
            journeyState.boatmanLookAtArif = THREE.MathUtils.damp(
              journeyState.boatmanLookAtArif,
              targetBoatmanLook,
              3.5,
              dt,
            );
          }

          // Shot 6: Docking, picking up backpack, stepping onto village ghat
          if (isPostTail && remaining < 2.5 && !dockingStarted) {
            dockingStarted = true;
            if (journeyState) journeyState.showBoatBackpack = false;
            this.backpackState = 'worn';
            this.applyAppearanceToWorld();
            this.player?.triggerBackpackAnim();
            this.audio.playClothRustle();
          }

          if (isPostTail && remaining < 0.45 && !steppedOntoPier) {
            steppedOntoPier = true;
            const pierGroundY = this.collision.getGroundHeight(-35.2, 0.25, 0.5);
            this.player?.setForcedPosture('none');
            this.player?.teleport(-35.2, pierGroundY, 0.25, 1);
            // Light rain begins gently as Arif steps onto the ghat
            this.weather.setConfig(this.scene, {
              ...this.currentLevel!.weather,
              rainIntensity: 0.34,
            });
            this.syncSkyToWeather(0.0, 0.68);
          } else if (!steppedOntoPier && this.player) {
            // Exact 1:1 attachment to boat's bow bench anchor node so Arif never floats or drifts on waves
            if (seatAnchorNode) {
              riverBoat?.updateMatrixWorld(true);
              seatAnchorNode.getWorldPosition(this._seatAnchor);
            } else {
              this._seatAnchor.set(boatX + 1.02, 0.04, -0.7);
            }
            this.player.setForcedPosture('boat_seated', this._seatAnchor, -Math.PI / 2);
          }

          // V5.3 6-Shot Directed Cinematic Camera Storyboard
          if (elapsed < 3.6) {
            // Shot 1: Wide river establishing shot across hazy golden water, Kashful banks & drifting birds
            const t1 = elapsed / 3.6;
            this._boatCamTarget.set(boatX + 9.0 - t1 * 2.8, 4.25 - t1 * 0.55, 13.8 - t1 * 2.4);
            this._boatLookTarget.set(boatX - 0.2, 0.9, -1.6);
          } else if (elapsed < 6.4) {
            // Shot 2: Boat reveal sweeping closer to sculpted wooden hull, trailing wake & rhythmic oar splashes
            const t2 = (elapsed - 3.6) / 2.8;
            this._boatCamTarget.set(boatX + 5.4 - t2 * 2.6, 2.95 - t2 * 0.75, 9.8 - t2 * 3.8);
            this._boatLookTarget.set(boatX + 0.1, 0.75, -0.6);
          } else if (isPostTail) {
            // Shot 6: Ghat docking arrival & smooth pull toward third-person gameplay camera
            this._boatCamTarget.set(steppedOntoPier ? -35.2 : boatX + 4.2, 2.65, steppedOntoPier ? 10.6 : 7.6);
            this._boatLookTarget.set(steppedOntoPier ? -34.2 : boatX + 1.6, 1.35, -0.3);
          } else if (lineIdx <= 1) {
            // Shot 3: Arif close-up seated in bow gazing across the hazy village river
            this._boatCamTarget.set(boatX + 3.05, 1.82, 3.25);
            this._boatLookTarget.set(boatX + 0.92, 1.08, -0.68);
          } else if (lineIdx === 3 || lineIdx === 4) {
            // Shot 4a: Intimate over-the-shoulder angle capturing Boatman's uneasy reaction to Maya's name
            this._boatCamTarget.set(boatX + 2.45, 1.92, 3.15);
            this._boatLookTarget.set(boatX - 0.85, 1.05, -0.7);
          } else if (lineIdx >= 7) {
            // Shot 5: Mystery foreshadowing moody low/wide profile as monsoon dusk & distant thunder gather
            const sideShift = lineIdx === 9 ? 3.25 : 4.2;
            this._boatCamTarget.set(boatX + sideShift, lineIdx === 9 ? 1.8 : 2.15, lineIdx === 9 ? 3.45 : 5.9);
            this._boatLookTarget.set(boatX + 0.65, 1.12, -0.85);
          } else {
            // Shot 4b: Conversational medium two-shot across the wooden country boat
            const sideBias = lineIdx % 2 === 0 ? -0.45 : 0.65;
            this._boatCamTarget.set(boatX + 1.85 + sideBias, 2.02, 5.05);
            this._boatLookTarget.set(boatX + sideBias * 0.45, 1.05, -0.7);
          }

          // Aspect-ratio safety pull-back so Arif & Boatman remain fully visible on short mobile landscape & portrait screens
          const aspectPull =
            camera.aspect > 2.25
              ? Math.min(1.6, (camera.aspect - 2.25) * 0.95)
              : camera.aspect < 1.1
                ? Math.min(2.2, (1.15 - camera.aspect) * 2.1)
                : 0;
          this._boatCamTarget.z += aspectPull;
          this._boatCamTarget.y += aspectPull * 0.14;

          camera.position.lerp(this._boatCamTarget, Math.min(1, dt * 2.45));
          camera.lookAt(this._boatLookTarget);
        },
        onComplete: finishBoatArrival,
      },
      this.cameraCtrl.camera,
    );
    this.emitHUD();
  }

  private triggerChapter1MidnightCall(): void {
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
  }

  private captureSave(checkpointId: string): SaveData | null {
    if (!this.player) return null;
    return {
      version: 3,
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
      difficulty: this.difficulty,
      inventory: [...this.inventoryIds],
      clues: this.clues.map((c) => c.en),
      unlockedChapters: [...this.unlockedChapters],
      failureCounts: { ...this.failureCounts },
      assistedCompletions: [...this.assistedCompletions],
      completedDialogueIds: this.dialogueController.getCompletedSequences(),
      unlockedMemories: [...this.unlockedMemories],
      flags: { ...this.flags },
      appearance: {
        outfit: this.currentOutfit,
        wetness: Math.round(this.wetness * 100) / 100,
        dirtWear: Math.round(this.dirtWear * 100) / 100,
        umbrellaAvailable: this.umbrellaAvailable,
        umbrellaState: this.umbrellaState,
        backpackState: this.backpackState,
      },
    };
  }

  private saveCheckpoint(checkpointId: string): void {
    if (!this.player) return;
    this.checkpointId = checkpointId;
    if (this.isReplayMode) return;
    const data=this.captureSave(checkpointId);
    if(!data)return;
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

  private checkMemoryFlashbacks(): void {
    for (const mem of MEMORY_FLASHBACKS) {
      if (this.unlockedMemories.includes(mem.id)) continue;
      if (Boolean(this.flags[mem.requiredFlag])) {
        this.unlockedMemories.push(mem.id);
        SaveManager.recordMemoryUnlocked(mem.id);
        this.triggerFlashbackOverlay(mem, false);
        break;
      }
    }
  }

  private triggerFlashbackOverlay(
    mem: (typeof MEMORY_FLASHBACKS)[number],
    isReplay: boolean,
  ): void {
    this.flashbackBaseHemiIntensity = this.hemiLight.intensity;
    this.flashbackBaseMoonColor = this.moonLight.color.getHex();
    // Warm golden nostalgic lighting shift during memory flashback
    this.hemiLight.intensity = Math.min(1.35, this.flashbackBaseHemiIntensity + 0.45);
    this.moonLight.color.setHex(0xf2c680);
    this.audio.setMusicState('maya_memories');

    this.activeFlashback = {
      id: mem.id,
      title: mem.title,
      subtitle: mem.subtitle,
      speaker: mem.speaker,
      narration: mem.narration,
      progress: 0,
      paused: false,
      isReplay,
    };

    this.dialogueController.enqueue({
      sequenceId: isReplay ? undefined : `flashback_${mem.id}`,
      chapter: mem.chapter,
      mode: 'blocking',
      recordHistory: !isReplay,
      lines: [
        {
          id: mem.id,
          speaker: mem.speaker,
          text: mem.narration,
          isInnerThought: true,
          blocking: true,
          duration: 6.2,
        },
      ],
      onComplete: () => {
        if (this.activeFlashback?.id === mem.id) {
          this.activeFlashback = null;
          this.hemiLight.intensity = this.flashbackBaseHemiIntensity;
          this.moonLight.color.setHex(this.flashbackBaseMoonColor);
          this.setChapterMusicState();
          this.emitHUD();
        }
      },
    });
    this.emitHUD();
  }

  private rebuildCluesAndJournal(): void {
    const list: LocalizedText[] = [];
    const journal: JournalEntry[] = [];

    list.push({
      bn: 'দাদির সতর্কতা: রাতে কেউ নাম ধরে ডাকলে কখনো উত্তর দেবে না। সব ডাকের উত্তর দিতে নেই।',
      en: "Dadi's Warning: Never answer a voice calling your name in the night. Not every call should be answered.",
    });
    journal.push({
      id: 'j_prologue',
      chapter: 'prologue',
      title: { bn: 'গ্রামে ফেরা', en: 'Returning to the Village' },
      body: {
        bn: 'তিন বছর পর দাদির জরুরি চিঠি পেয়ে গ্রামে ফিরেছি। বুড়ো মাঝি আর দাদি—দুজনের চোখেই অদ্ভুত ভয়। রাতে নাকি আবার চেনা কণ্ঠে ডাক শোনা যাচ্ছে।',
        en: 'Returned after three years because of Dadi’s urgent letter. Both the old boatman and Dadi are terrified—something has begun mimicking familiar voices again at night.',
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
          bn: 'মধ্যরাতে দরজার বাইরে থেকে মায়ার মতো কণ্ঠে ডাক এলো। দাদির ডায়েরিতে স্পষ্ট লেখা: নিশি কেবল পরিচিত কণ্ঠ নকল করে, কিন্তু ভেজা কাদায় পায়ের ছাপ ফেলতে পারে না।',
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
          bn: 'ভাঙা লণ্ঠনের পাশে মায়া রহমানের শৈশবের ছবি পেলাম। ও নিজেই সতর্কতার চিহ্ন রেখে গেছে—যাতে আমি ভুল ডাকের ফাঁদে না পড়ি।',
          en: 'Found Maya Rahman’s childhood photograph beside a broken lantern. She left warning clues so I would not fall for Nishi’s calls.',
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
        bn: 'নিখোঁজ খাতা: বহু বছর ধরে গ্রামবাসীরা রাতের ডাকে হারিয়েছে। ছবির ক্রম—বন্যার রাত → বটতলা → ভাঙা ঘাট → জমিদারবাড়ি।',
        en: 'Vanished Ledger: Villagers lost to midnight calls across decades. Timeline — Flood Night → Banyan → Silent Dock → Zamindar Mansion.',
      });
      journal.push({
        id: 'j_ch4',
        chapter: 'chapter4',
        title: { bn: 'নিখোঁজ তালিকা ও প্রাথমিক বিদ্যালয়', en: 'Missing Records & The Old School' },
        body: {
          bn: 'শিমুলতলী প্রাথমিক বিদ্যালয়ের নথিতে নিখোঁজ গ্রামবাসীদের নাম। তিন বছর আগে মায়া রহমান জমিদারবাড়ির পুরোনো ইতিহাস খুঁজে বের করতে গিয়েছিল—সেই মানচিত্র এখন আমার হাতে।',
          en: 'The village ledger records everyone claimed by midnight voices. Three years ago Maya Rahman traced the origin to the ruined Zamindar Mansion; her red-ink map is now in my hands.',
        },
      });
    }
    if (this.flags.foundMayaFinalDiary || this.flags.foundZamindarChronicle) {
      list.push({
        bn: 'আশি বছর আগের সত্য: বন্যার রাতে জমিদার নিচু গুদামে গ্রামবাসীদের তালাবদ্ধ রেখেছিলেন। তিন বছর আগে নিশি আরিফের গলা নকল করে মায়াকে এখানে ডেকে এনেছিল।',
        en: 'Truth From 80 Years Ago: During a devastating flood, the Zamindar locked villagers in a low storage chamber. Three years ago, Nishi imitated Arif’s voice to lure Maya here.',
      });
      journal.push({
        id: 'j_ch5',
        chapter: 'chapter5',
        title: { bn: 'মায়ার শেষ ডায়েরি ও বন্যার সত্য', en: "Maya's Final Diary & The Flood Truth" },
        body: {
          bn: 'অবশেষে সত্যটা জানলাম... তিন বছর আগে নিশি আমার গলা নকল করে মায়াকে এই গোপন কক্ষে ডেকে এনেছিল। মায়া শেষ মুহূর্তে লিখে গেছে—আমি যেন তাকে খুঁজতে গিয়ে নিজের জীবন হারিয়ে না ফেলি। আশি বছর আগে বন্যার রাতে তালাবদ্ধ গুদামে হারিয়ে যাওয়া মানুষদের চাপা শোক থেকেই এই নিশির জন্ম।',
          en: 'At last I know the truth... three years ago Nishi mimicked my voice and lured Maya into this hidden chamber. In her final words she asked me to live. Nishi was born from the suppressed grief of villagers locked inside the flooded storage chamber eighty years ago.',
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

  private triggerSpatialNishiVoice(
    textBn: string,
    pan = 0,
    isWhisper = true,
    priority: 'cinematic' | 'story' | 'ambient' = 'cinematic',
  ): void {
    // VoiceAudioEngine is the sole spoken-voice path. Never stack a procedural
    // whisper over a recording, nor interrupt an ongoing story line with a scare.
    if (this.settings.voiceVolume <= 0.01 || this.dialogueController.isActive()) return;
    void this.voiceEngine.play({
      textBn,
      pan,
      isWhisper,
      priority,
    });
  }

  private queueDialogue(
    lines: DialogueLine[],
    opts?: {
      mode?: DialogueMode;
      sequenceId?: string;
      onComplete?: () => void;
    },
  ): void {
    const inferredMode: DialogueMode =
      opts?.mode ??
      (opts?.onComplete || lines.some((l) => l.blocking) || lines.length > 1
        ? 'blocking'
        : 'ambient');

    this.dialogueController.enqueue({
      lines,
      mode: inferredMode,
      chapter: this.chapter,
      sequenceId: opts?.sequenceId,
      onComplete: opts?.onComplete,
    });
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
    if(this.activePuzzle?.id!==puzzleId)return {success:false,feedback:{bn:'ধাঁধাটি এখন আর সক্রিয় নেই।',en:'This puzzle is no longer active.'}};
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
      if (this.enemy && this.player) this.enemy.startChase(this.player.position.x - 10.5,chaseGrace(this.difficulty,this.assistActive));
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
          this.enemy.startChase(this.player.position.x - 10.0,chaseGrace(this.difficulty,this.assistActive));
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
          this.enemy.startChase(this.player.position.x - 10.5,chaseGrace(this.difficulty,this.assistActive));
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
      if(!this.flags.passedFinalIllusion || this.flags.finalChoice!=='none')return {success:false,feedback:{bn:'আগে নিশির বিভ্রম ভাঙো।',en:'Break the final illusion first.'}};
      const resolvedEnding=endingForChoice(choice,this.hasCompleteEvidence());
      if(!resolvedEnding)return {success:false,feedback:{bn:'সত্য প্রকাশের জন্য সব প্রমাণ লাগবে। অন্য সিদ্ধান্ত বেছে নাও।',en:'That decision is not available. Collect all the evidence or choose another option.'}};
      this.activePuzzle = null;
      this.flags.completedFinalEscape = true;
      this.enemy?.configure({ active: false, state: 'DORMANT', x: 0, z: -20 });
      SaveManager.recordChapterComplete('chapter6',this.assistedCompletions.includes('chapter6'));

      if (this.flags.answeredNishiCount === 0 && resolvedEnding!=='bad') {
        this.grantAchievement('never_answer');
      }

      if (resolvedEnding === 'secret') {
        this.flags.finalChoice = 'truth';
        this.audio.setMusicState('secret_ending');
        this.triggerEnding({
          type: 'secret',
          dawnScene: true,
          title: { bn: 'ভুলে যাওয়া সত্য (গোপন ও প্রকৃত পরিণতি)', en: 'The Forgotten Truth (Canonical True Ending)' },
          description: {
            bn: 'আরিফ আশি বছর আগের বন্যার রাতে হারিয়ে যাওয়া গ্রামবাসীদের চাপা সত্য স্বীকার করে এবং নিশির প্রতারণা প্রত্যাখ্যান করে। ভোরের সোনালি আলোয় পুকুরপাড়ে মায়ার স্মৃতির কণ্ঠ ভেসে ওঠে: “আমাকে খুঁজতে গিয়ে নিজেকে হারিয়ে ফেলিস না, আরিফ। আমাদের স্মৃতিগুলোই যথেষ্ট। এবার তুই বেঁচে থাক।”',
            en: 'Arif refuses Nishi’s deception and acknowledges the forgotten villagers lost in the flood eighty years ago. As golden sunrise breaks beside the pond, Maya’s remembered voice speaks softly: "Do not lose yourself searching for me, Arif. Our memories are enough. Now live."',
          },
          epilogue: {
            bn: 'আরিফ চোখ মুছে ফিসফিস করে: “ভালো থাকিস, মায়া।” গ্রামবাসীরা অবশেষে ভুলে যাওয়া মানুষগুলোকে স্মরণ করে—রাতের অভিশাপ চিরতরে শান্ত হয়। (নাইটমেয়ার মোড আনলক হয়েছে)',
            en: 'Arif whispers through quiet tears: "Be well, Maya." At last, the village remembers its forgotten souls—and the midnight curse fades into peaceful dawn. (Nightmare Mode Unlocked)',
          },
        });
        this.grantAchievement('complete_truth');
        return { success: true, feedback: { bn: 'ভুলে যাওয়া সত্য উন্মোচিত হয়েছে।', en: 'The Forgotten Truth unveiled.' } };
      }

      if (resolvedEnding === 'good') {
        this.flags.finalChoice = 'reject';
        this.audio.setMusicState('good_ending');
        this.triggerEnding({
          type: 'good',
          dawnScene: true,
          title: { bn: 'নতুন ভোর (ভালো পরিণতি)', en: 'A New Dawn (Good Ending)' },
          description: {
            bn: 'আরিফ শেষবারের মতো নিশির মিথ্যা ডাক প্রত্যাখ্যান করে হারিকেন উঁচু করে ধরে। ঝড় থেমে পূর্ব দিগন্তে সোনালি সূর্যোদয় ফুটে ওঠে। আরিফ নিরাপদে দাদির বাড়িতে ফিরে আসে—দাদি জিজ্ঞেস করেন: “ফিরে এসেছিস, দাদুভাই?” আরিফ উত্তর দেয়: “হ্যাঁ দাদি। এবার আর পেছনে ফিরব না।”',
            en: 'Beneath the ancient banyan, Arif rejects Nishi’s final deceptive call and raises his lantern. The storm breaks into golden sunrise as he returns home. Dadi asks: "You came back, my boy?" Arif answers: "Yes, Dadi. I will not look back anymore."',
          },
          epilogue: {
            bn: 'বৃষ্টি থেমেছে, ধানখেতে ভোরের আলো আর পাখির ডাক। আরিফ বেঁচে ফিরেছে—সমস্ত প্রমাণ সংগ্রহ করে আবার বটতলায় এলে “ভুলে যাওয়া সত্য” প্রকৃত পরিণতি উন্মোচিত হবে। (নাইটমেয়ার মোড আনলক হয়েছে)',
            en: 'Rain yields to golden paddy fields and dawn birdsong. Arif survives the night—collect every hidden clue to unlock The Forgotten Truth canonical ending. (Nightmare Mode Unlocked)',
          },
        });
        this.grantAchievement('new_dawn');
        return { success: true, feedback: { bn: 'নতুন ভোর উদিত হয়েছে।', en: 'A New Dawn breaks.' } };
      }

      // Bad Ending: Follow Nishi's Illusion
      this.flags.finalChoice = 'follow';
      this.lantern.configure(true, false, 0);
      this.audio.setAmbienceMode('silence');
      this.audio.setMusicState('bad_ending');
      this.triggerSpatialNishiVoice('আরিফ... আয়... এবার আমরা একসাথে ডাকব...', 0, true, 'cinematic');
      this.triggerEnding({
        type: 'bad',
        dawnScene: false,
        title: { bn: 'আরেকটি হারানো প্রাণ (অন্ধকার পরিণতি)', en: 'Another Lost Soul (Bad Ending)' },
        description: {
          bn: 'মায়ার নকল কণ্ঠের টানে আরিফ অন্ধকারের দিকে পা বাড়ায়। হাতের হারিকেন মাটিতে পড়ে নিভে যায়, ঘন কুয়াশা তাকে গ্রাস করে। সকালে দাদি শুধু নিভে যাওয়া হারিকেনটাই খুঁজে পান।',
          en: 'Drawn by the desperate imitation of Maya’s voice, Arif steps willingly into the dark. His hurricane lantern falls and goes out as cold mist swallows him whole. By morning, Dadi finds only the dead lantern.',
        },
        epilogue: {
          bn: 'পরের রাতে গ্রামের এক বাসিন্দা অন্ধকার থেকে চেনা এক কণ্ঠ শুনতে পায়: “চাচা... আমি আরিফ। একটু এদিকে আসবেন?”',
          en: 'The very next night, a villager hears a familiar voice drifting from the dark: "Uncle... it’s Arif. Could you come over here for a moment?"',
        },
      });
      return { success: true, feedback: { bn: 'অন্ধকার তোমাকে গ্রাস করেছে...', en: 'Darkness claims another voice...' } };
    }

    return { success: false, feedback: { bn: 'চেষ্টা চালিয়ে যাও।', en: 'Keep searching.' } };
  }

  private hasCompleteEvidence(): boolean {
    return completeEvidence(this.flags);
  }

  private triggerEnding(ending: EndingInfo): void {
    SaveManager.recordEnding(ending.type);
    this.fear.reset(0);
    const px = this.player?.position.x ?? 84;
    const pz = this.player?.position.z ?? 0;

    if (ending.type === 'good') {
      // Ending 1 — নতুন ভোর (A New Dawn): warm golden sunrise sweep over misty village
      this.audio.setAmbienceMode('dawn');
      this.weather.setConfig(this.scene, {
        rainIntensity: 0,
        windStrength: 0.22,
        fogColor: 0xe2ae72,
        fogDensity: 0.017,
        lightningEnabled: false,
        skyColor: 0x7693ab,
      });
      this.syncSkyToWeather(0.95, 0.28);
      this.hemiLight.intensity = 1.48;
      this.moonLight.color.setHex(0xffd291);
      this.moonLight.intensity = 1.75;
      this.cameraCtrl.triggerCinematicFocus(
        new THREE.Vector3(px - 2.6, 2.35, pz + 6.4),
        new THREE.Vector3(px + 6.5, 2.2, pz - 4.0),
        7.8,
      );
    } else if (ending.type === 'secret') {
      // Ending 3 — ভুলে যাওয়া সত্য (The Forgotten Truth): solemn golden-amber dawn with Maya's peaceful remembered silhouette
      this.audio.setAmbienceMode('dawn');
      this.weather.setConfig(this.scene, {
        rainIntensity: 0,
        windStrength: 0.16,
        fogColor: 0xd9a87c,
        fogDensity: 0.015,
        lightningEnabled: false,
        skyColor: 0x627c98,
      });
      this.syncSkyToWeather(0.86, 0.34);
      this.hemiLight.intensity = 1.38;
      this.moonLight.color.setHex(0xffc985);
      this.moonLight.intensity = 1.65;
      if (this.textures) {
        const mayaMemory = createMayaCharacter(this.textures);
        mayaMemory.position.set(px + 4.8, 0, pz - 2.2);
        mayaMemory.rotation.y = -Math.PI * 0.42;
        this.scene.add(mayaMemory);
        const warmAura = new THREE.PointLight(0xffcb82, 2.8, 9, 1.5);
        warmAura.position.set(px + 4.8, 1.65, pz - 1.6);
        this.scene.add(warmAura);
      }
      this.cameraCtrl.triggerCinematicFocus(
        new THREE.Vector3(px + 1.4, 2.1, pz + 6.6),
        new THREE.Vector3(px + 3.4, 1.45, pz - 1.6),
        8.2,
      );
    } else {
      // Ending 2 — আরেকটি হারানো প্রাণ (Another Lost Soul): cold encroaching fog & Nishi Wraith looming behind Arif
      this.weather.setConfig(this.scene, {
        rainIntensity: 0.15,
        windStrength: 0.45,
        fogColor: 0x05090f,
        fogDensity: 0.048,
        lightningEnabled: false,
        skyColor: 0x03060a,
      });
      this.syncSkyToWeather(0, 0.92);
      this.hemiLight.intensity = 0.22;
      this.moonLight.intensity = 0.35;
      if (this.enemy) {
        this.enemy.configure({
          active: true,
          state: 'OBSERVING',
          x: px - 2.2,
          z: pz - 1.1,
          form: 'wraith',
          graceSec: 99,
        });
      }
      this.cameraCtrl.triggerCinematicFocus(
        new THREE.Vector3(px + 1.2, 1.9, pz + 8.8),
        new THREE.Vector3(px - 1.0, 1.55, pz - 0.8),
        7.8,
      );
    }

    // Play atmospheric 3D ending sequence with Skip support before showing the Ending Summary
    this.startCutscene(
      {
        id: `ending_${ending.type}`,
        isDawn: Boolean(ending.dawnScene),
        lines: [ending.title, ending.description],
        duration: ending.type === 'secret' ? 8.0 : 7.5,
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
          assisted: this.assistedCompletions.includes('chapter6'),
        };
        this.gameState = 'ENDING';
        this.input.clearAll();
        this.emitHUD();
      },
    );
  }

  private completeChapter(current: ChapterId, next: ChapterId): void {
    const wasAssisted = this.assistedCompletions.includes(current);
    this.unlockedChapters = Array.from(new Set([...this.unlockedChapters, current, next]));
    SaveManager.recordChapterComplete(current, wasAssisted);
    this.saveCheckpoint(`${current}_complete`);
    this.chapterSummary = {
      chapter: current,
      answeredCalls: this.flags.answeredNishiCount,
      ignoredCalls: this.flags.ignoredNishiCount,
      cluesFound: this.clues.length,
      nextChapter: next,
      assisted: wasAssisted,
    };
    this.gameState = 'CHAPTER_COMPLETE';
    this.input.clearAll();
    this.emitHUD();
  }

  private handleInteract(id: string): void {
    if(id.startsWith('ambient_')){
      if(!this.player)return;
      const d=closestOptionalInspection(this.chapter,this.player.position.x,this.player.position.z,this.inspectedAtmosphere,Boolean(this.player.isHiding||this.nearbyHidingSpot||this.enemy?.state==='CHASING'||this.enemy?.state==='AMBUSH_WARNING'));
      if(d?.id!==id)return;
      this.inspectedAtmosphere.add(id);
      this.player.triggerInteractAnim();
      this.showNotification(d.note);
      this.horrorDirector.easeForDiscovery(discoveryQuietSeconds(this.settings.reducedHorrorIntensity));
      return;
    }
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
            id: 'rahim_pro_tea_01',
            speaker: { bn: 'রহিম চাচা (চা দোকানি)', en: 'Rahim Uncle (Tea Stall Keeper)' },
            text: {
              bn: 'আরে আরিফ বাবা! কত বছর পর আইলা। বসো, এক কাপ গরম চা দেই—রাস্তার ধকলটা কাটুক।',
              en: 'Arif, my boy! After so many years. Sit, let me pour you a hot cup of tea for the journey.',
            },
            duration: 5.0,
          },
          {
            id: 'rahim_pro_tea_02',
            speaker: { bn: 'রহিম চাচা (চা দোকানি)', en: 'Rahim Uncle (Tea Stall Keeper)' },
            text: {
              bn: 'তবে বাবা, চা খাইয়াই দাদির বাড়ি যাইও। সন্ধ্যার পর এই রাস্তায় আর কেউ থাকে না... দোকানও বন্ধ কইরা দিমু।',
              en: 'But finish your tea and head to your grandmother’s house. After dusk nobody stays on this road... I will close the stall too.',
            },
            duration: 5.5,
          },
        ]);
        break;
      }

      case 'prologue_villager_male': {
        const v = PROLOGUE_VILLAGER_DIALOGUES.male;
        this.queueDialogue(
          [{ id: v.id, speaker: v.displaySpeaker, text: v.text, duration: 5.5, pan: -0.15 }],
          { mode: 'ambient' },
        );
        break;
      }

      case 'prologue_villager_female': {
        const v = PROLOGUE_VILLAGER_DIALOGUES.female;
        this.queueDialogue(
          [{ id: v.id, speaker: v.displaySpeaker, text: v.text, duration: 5.5, pan: 0.15 }],
          { mode: 'ambient' },
        );
        break;
      }

      case 'prologue_villager_elder': {
        const v = PROLOGUE_VILLAGER_DIALOGUES.elder;
        this.queueDialogue(
          [{ id: v.id, speaker: v.displaySpeaker, text: v.text, duration: 5.8, pan: -0.2 }],
          { mode: 'ambient' },
        );
        break;
      }

      case 'prologue_dadi': {
        if (this.flags.spokeToDadi) break;
        this.audio.playPickup();

        // Mode A blocking dialogue: wait strictly until Dadi finishes speaking before transitioning to Chapter 1!
        this.queueDialogue(
          [
            {
              speaker: { bn: 'দাদি', en: 'Grandmother (Dadi)' },
              text: {
                bn: '“আরিফ ভাই, তুই এসেছিস! এই হারিকেনটা তোর কাছে রাখ। আর একটা কথা কখনো ভুলিস না—”',
                en: '"Arif, my dear, you came! Keep this hurricane lantern close. And never forget one thing—"',
              },
              blocking: true,
              duration: 4.4,
            },
            {
              speaker: { bn: 'দাদি', en: 'Grandmother (Dadi)' },
              text: {
                bn: '“রাতে কেউ নাম ধরে ডাকলে উত্তর দিবি না।”',
                en: '"If anyone calls your name in the night, do not answer."',
              },
              blocking: true,
              duration: 4.2,
            },
          ],
          {
            mode: 'blocking',
            sequenceId: 'prologue_dadi_warning',
            onComplete: () => {
              if (this.chapter !== 'prologue' || this.gameState !== 'PLAYING' || this.flags.spokeToDadi) return;
              // Completing the warning is the durable chapter boundary. Reloading
              // during the title card must not force players to repeat the village.
              this.flags.spokeToDadi = true;
              this.unlockedChapters = Array.from(new Set([...this.unlockedChapters, 'prologue', 'chapter1']));
              SaveManager.recordChapterComplete('prologue');
              this.saveCheckpoint('prologue_complete');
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
                  this.continueChapter('chapter1');
                },
              );
            },
          },
        );
        break;
      }

      // ===== CHAPTER 1 — RESIDENCE DAILY LIFE & MIDNIGHT HORROR =====
      case 'ch1_bed_rest': {
        if (!this.flags.guidedSleepCompleted) {
          this.audio.playClothRustle();
          this.runFadeTransition(
            {
              bn: 'আরিফ ঘুমের পোশাক পরে বিশ্রাম নিল... রাত গভীর হলো।',
              en: 'Arif changes into nightwear and falls asleep... Midnight descends.',
            },
            () => {
              this.flags.guidedSleepCompleted = true;
              this.flags.houseLampOn = false;
              this.currentOutfit = 'sleeping';
              this.wetness = 0;
              this.applyAppearanceToWorld();

              // Shift atmosphere to dark stormy midnight
              this.hemiLight.intensity = 0.56;
              this.moonLight.intensity = 0.85;
              if (this.currentLevel) {
                this.weather.setConfig(this.scene, this.currentLevel.weather);
                this.syncSkyToWeather();
              }
              this.audio.setAmbienceMode('house');

              // Pose Arif briefly waking up cleanly on the wooden charpai mattress edge
              this._seatAnchor.set(-9.15, 0.54, -1.45);
              this.player?.setForcedPosture('waking', this._seatAnchor, 0.25);

              // Midnight door knock + storm thunder wake Arif up
              this.scheduleStoryTimeout(() => {
                this.audio.playThunder();
                this.audio.playDoorKnock(0.8);
                this.weather.triggerLightning(this.settings.reducedFlashing);
                this.cameraCtrl.addShake(0.3);
                this.player?.setForcedPosture('none');
                this.player?.teleport(-6.8, 0.02, -0.4, 1);
                this.currentOutfit = 'indoor';
                this.applyAppearanceToWorld();
                this.saveCheckpoint('chapter1_midnight_wake');
                this.triggerChapter1MidnightCall();
              }, 1150);
            },
            1.1,
          );
        } else {
          this.queueDialogue(
            [
              {
                id: RESIDENCE_INTERACTION_LINES.wake_up_storm.id,
                speaker: { bn: 'আরিফ', en: 'Arif' },
                text: RESIDENCE_INTERACTION_LINES.wake_up_storm.text,
                isInnerThought: true,
                duration: 4.0,
              },
            ],
            { mode: 'ambient' },
          );
        }
        break;
      }

      case 'ch1_wash_freshen': {
        this.audio.playClothRustle();
        this.runFadeTransition(
          {
            bn: 'হাত-মুখ ধুয়ে শুকনো কাপড় পরা হচ্ছে...',
            en: 'Freshening up and changing into dry indoor clothes...',
          },
          () => {
            this.flags.freshenedUp = true;
            this.wetness = 0;
            this.dirtWear = 0;
            this.currentOutfit = 'indoor';
            this.applyAppearanceToWorld();
            this.fear.calm(8);
            this.queueDialogue(
              [
                {
                  id: RESIDENCE_INTERACTION_LINES.freshen_up.id,
                  speaker: { bn: 'আরিফ', en: 'Arif' },
                  text: RESIDENCE_INTERACTION_LINES.freshen_up.text,
                  isInnerThought: true,
                  duration: 4.0,
                },
              ],
              { mode: 'ambient' },
            );
          },
          0.7,
        );
        break;
      }

      case 'ch1_chair': {
        if (this.player?.posture === 'sitting') {
          this.player.setForcedPosture('none');
        } else {
          // Sit flush on the wooden chair at (-4.65, 0, -1.55) facing outward from backrest
          this._seatAnchor.set(-4.65, 0.02, -1.55);
          this.player?.setForcedPosture('sitting', this._seatAnchor, -0.35);
          this.fear.calm(6);
          this.queueDialogue(
            [
              {
                id: RESIDENCE_INTERACTION_LINES.sit_chair.id,
                speaker: { bn: 'আরিফ', en: 'Arif' },
                text: RESIDENCE_INTERACTION_LINES.sit_chair.text,
                isInnerThought: true,
                duration: 3.8,
              },
            ],
            { mode: 'ambient' },
          );
        }
        break;
      }

      case 'ch1_light_switch': {
        this.flags.houseLampOn = !this.flags.houseLampOn;
        this.audio.playSwitchClick();
        this.showNotification(
          this.flags.houseLampOn
            ? { bn: 'ঘরের বাতি জ্বালানো হয়েছে।', en: 'Room lamp switched ON.' }
            : { bn: 'ঘরের বাতি নেভানো হয়েছে।', en: 'Room lamp switched OFF.' },
        );
        break;
      }

      case 'ch1_drink_water': {
        this.flags.drankWater = true;
        this.player?.triggerDrinkWaterAnim();
        this.audio.playWaterDrink();
        this.fear.calm(10);
        if (this.player) this.player.stamina = Math.min(100, this.player.stamina + 25);
        this.queueDialogue(
          [
            {
              id: RESIDENCE_INTERACTION_LINES.water_drink.id,
              speaker: { bn: 'আরিফ', en: 'Arif' },
              text: RESIDENCE_INTERACTION_LINES.water_drink.text,
              isInnerThought: true,
              duration: 3.8,
            },
          ],
          { mode: 'ambient' },
        );
        break;
      }

      case 'ch1_window_shutter': {
        this.flags.houseWindowOpen = !this.flags.houseWindowOpen;
        this.audio.playDoorCreak();
        this.showNotification(
          this.flags.houseWindowOpen
            ? { bn: 'জানালার পাল্লা খোলা হয়েছে—বাইরে থেকে বৃষ্টির বাতাস বইছে।', en: 'Window shutters opened—monsoon breeze stirs the curtains.' }
            : { bn: 'জানালার পাল্লা বন্ধ করা হয়েছে।', en: 'Window shutters closed.' },
        );
        break;
      }

      case 'ch1_lantern':
        this.flags.gotLantern = true;
        this.flags.guidedSleepCompleted = true;
        this.addItem('lantern');
        this.lantern.configure(true, false, 70);
        if (!this.flags.gotMatches) {
          const thought = CONTEXTUAL_INNER_MONOLOGUES.find((t) => t.id === 'arif_ch1_lantern_pickup');
          if (thought) {
            this.queueDialogue(
              [
                {
                  id: thought.id,
                  speaker: { bn: 'আরিফ', en: 'Arif' },
                  text: thought.text,
                  isInnerThought: true,
                  duration: 4.4,
                },
              ],
              { mode: 'ambient' },
            );
          }
        }
        this.tryLightLanternIfReady();
        break;
      case 'ch1_matches':
        this.flags.gotMatches = true;
        this.flags.guidedSleepCompleted = true;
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
        this.flags.houseWindowOpen = true;
        this.weather.triggerLightning(this.settings.reducedFlashing);
        this.audio.playThunder();
        this.audio.playStinger();
        this.player?.triggerThunderFlinch();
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
        this.player?.triggerReadLetterAnim();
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
        this.player?.triggerOpenDoorAnim();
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
          // Arif straps on his backpack, grabs his umbrella from the rack, and switches to outdoor exploration attire
          this.currentOutfit = 'exploration';
          this.backpackState = 'worn';
          this.umbrellaState = 'stowed';
          this.applyAppearanceToWorld();
          this.player?.triggerBackpackAnim();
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
        this.player?.triggerThunderFlinch();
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
        this.player?.triggerReadLetterAnim(6.5);
        this.player?.setEmotion('sadness');
        this.addItem('maya_final_diary');
        this.rebuildCluesAndJournal();
        this.saveCheckpoint('chapter5_found_truth');
        this.audio.setMusicState('final_diary');
        // Dramatic quiet emotional focus beat for the canonical Chapter 5 revelation
        if (this.player) {
          this.cameraCtrl.triggerCinematicFocus(
            new THREE.Vector3(this.player.position.x + 1.4, this.player.position.y + 1.95, this.player.position.z + 4.4),
            new THREE.Vector3(this.player.position.x, this.player.position.y + 1.35, this.player.position.z),
            6.8,
          );
        }
        this.queueDialogue(
          [
            {
              speaker: { bn: 'মায়ার শেষ ডায়েরি', en: "Maya's Final Diary" },
              text: {
                bn: '“আজ আরিফের গলা শুনলাম। প্রথমে মনে হলো সে সত্যিই এসেছে। কিন্তু এখন বুঝতে পারছি, এটা আরিফ নয়। যদি কোনোদিন আরিফ এই ডায়েরিটা খুঁজে পায়, সে যেন আমাকে খুঁজতে গিয়ে নিজের জীবন হারিয়ে না ফেলে। আরিফ, আমি চাই তুই বেঁচে থাকিস।”',
                en: '"Today I heard Arif’s voice. At first I believed he had truly come back. Now I realize it is not Arif. If Arif ever finds this diary, let him not lose his own life searching for me. Arif, I want you to live."',
              },
              blocking: true,
              duration: 8.0,
            },
          ],
          {
            mode: 'blocking',
            sequenceId: 'ch5_maya_final_diary_reveal',
            onComplete: () => {
              // After the devastating truth surfaces, Nishi drops her Stalker facade into Wraith form
              this.enemy?.transitionToForm('wraith');
              this.checkMemoryFlashbacks();
            },
          },
        );
        break;
      case 'ch5_zamindar_chronicle':
        this.flags.foundZamindarChronicle = true;
        this.player?.triggerReadLetterAnim();
        this.addItem('zamindar_chronicle');
        this.rebuildCluesAndJournal();
        this.queueDialogue(
          [
            {
              speaker: { bn: 'আরিফ', en: 'Arif' },
              text: {
                bn: 'আশি বছর আগের মহাবন্যার গোপন দলিল! জমিদার আশ্রয় নিতে আসা গ্রামবাসীদের নিচু গুদামে তালাবদ্ধ করে রেখেছিলেন—তাদের চাপা আর্তনাদ থেকেই এই নিশির জন্ম।',
                en: 'The hidden record of the flood eighty years ago! The Zamindar locked shelter-seeking villagers into a low chamber—Nishi was born from their silenced grief.',
              },
              isInnerThought: true,
              blocking: true,
              duration: 6.4,
            },
          ],
          {
            mode: 'blocking',
            sequenceId: 'ch5_zamindar_chronicle_reveal',
            onComplete: () => this.checkMemoryFlashbacks(),
          },
        );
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
        if(!this.flags.passedFinalIllusion || this.flags.finalChoice!=='none')break;
        if(this.checkpointId!=='chapter6_banyan_assisted' && this.checkpointId!=='chapter6_banyan_decision')this.saveCheckpoint('chapter6_banyan_decision');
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

    this.checkMemoryFlashbacks();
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
      if (px > 32 && px < 88 && this.flags.passedFinalIllusion && !this.triggeredEvents.has('ch6_mid_cp')) {
        this.triggeredEvents.add('ch6_mid_cp');
        this.saveCheckpoint('chapter6_bridge_approach');
      }
      if (px > 91.5 && this.flags.passedFinalIllusion && this.flags.finalChoice === 'none' && !this.activePuzzle) {
        this.handleInteract('ch6_final_shrine');
      }
    }
  }

  private canThrowDistraction(): boolean {
    if (!this.player || !this.enemy || !this.currentLevel || this.gameState !== 'PLAYING' ||
        this.chapter === 'prologue' || this.distractionCooldown > 0 || this.player.isHiding ||
        this.player.activeHidingSpot || this.player.isInForcedPosture() || this.activePuzzle ||
        this.voiceEncounter || this.fadeTransition || this.activeFlashback || this.photoMode ||
        this.dialogueController.isBlocking() || this.cinematicDirector.isActive()) return false;
    if (this.currentLevel.safeZones.some(z => this.player!.position.x >= z.minX && this.player!.position.x <= z.maxX)) return false;
    return !!this.enemy.distractionTarget(this.player.position,this.player.facingDir,this.collision);
  }

  private tryThrowDistraction(): boolean {
    if (!this.canThrowDistraction() || !this.enemy || !this.player) return false;
    const target=this.enemy.investigateDistraction(this.player.position,this.player.facingDir,this.collision);
    if (!target) return false;
    this.distractionCooldown=16;
    this.audio.playStoneDistraction(THREE.MathUtils.clamp((target.x-this.player.position.x)/6,-.9,.9));
    this.showNotification({bn:'ঢিলের শব্দে নিশি অন্যদিকে যাচ্ছে। আলো নেভিয়ে নিঃশব্দে এগোও।',en:'Nishi is investigating the stone sound. Douse the lantern and move quietly.'});
    this.emitHUD();
    return true;
  }

  private getSurvivalPrompt(): LocalizedText | null {
    if(!this.player||!this.enemy||this.chapter==='prologue')return null;
    const enemy=this.enemy;
    if(enemy.state==='RETREATING'&&enemy.calmSeconds>0){
      const seconds=Math.ceil(enemy.calmSeconds);
      const hidden=this.player.isHiding||Boolean(this.player.activeHidingSpot);
      return {bn:'নিশি সরে গেছে। '+seconds+' সেকেন্ড নিরাপদ সময় — '+(hidden?'বের হয়ে ':'')+'ধীরে মিশনের দিকে যাও।',en:'Nishi retreated. '+seconds+'s of calm — '+(hidden?'leave hiding and ':'')+'continue your mission.'};
    }
    const reason:Record<string,LocalizedText>={
      sound:{bn:'নিশি তোমার শব্দ শুনেছে। ',en:'Nishi heard your footsteps. '},
      lantern:{bn:'নিশি হারিকেনের আলো দেখেছে। ',en:'Nishi saw your lantern. '},
      sight:{bn:'নিশি তোমাকে দেখেছে। ',en:'Nishi spotted you. '},
      call:{bn:'নকল ডাকে সাড়া দিয়েছ। ',en:'You answered the false call. '},
      script:{bn:'এই ঘটনার পর নিশি জেগে উঠেছে। ',en:'The encounter awakened Nishi. '},
      distraction:{bn:'নিশি ঢিলের শব্দের দিকে যাচ্ছে। ',en:'Nishi is investigating the stone sound. '},
      none:{bn:'নিশি কাছে! ',en:'Nishi nearby! '},
    };
    const cause=reason[enemy.detectionReason]??reason.none;
    if(this.player.isHiding||this.player.activeHidingSpot){
      if(this.lantern.isOn)return {bn:'লুকিয়ে আছো — এখনই নেভাও চাপো (PC: F)। নিশি সরে না যাওয়া পর্যন্ত বের হয়ো না।',en:'Hidden — douse the lantern now (F). Stay until Nishi retreats.'};
      return enemy.state==='RETREATING'||!enemy.active||enemy.state==='DORMANT'?{bn:'নিশি সরে যাচ্ছে — নিরাপদ হলে বের হয়ে গন্তব্যের দিকে যাও।',en:'Nishi is moving away. Exit when clear and follow the mission.'}:{bn:'আলো বন্ধ। চুপ করে অপেক্ষা করো; নিশি সরে গেলে বের হও।',en:'Lantern off. Stay still until Nishi leaves.'};
    }
    if(this.chapter==='chapter1'&&(!enemy.active||enemy.state==='DORMANT'||enemy.state==='RETREATING'))return null;
    const p=this.player.position;
    const danger=enemy.active&&enemy.state!=='DORMANT'&&enemy.state!=='RETREATING'&&(enemy.getDistanceTo(p)<=18||enemy.state==='CHASING'||enemy.state==='AMBUSH_WARNING');
    const forced=enemy.forcedChase&&(enemy.state==='CHASING'||enemy.state==='AMBUSH_WARNING');
    const gentle=this.difficulty==='story'||(this.assistActive&&!this.nightmareMode);
    const spot=chooseRefuge({player:p,enemy:danger?enemy.position:null,danger,gentle,forced,
      spots:this.collision.hidingSpots,clear:(from,to)=>this.collision.hasLineOfSight(from.x,from.z,to.x,to.z)});
    if(!spot){
      if(!danger)return null;
      if(forced){
        const safeX=forwardSafeZone(p.x,this.currentLevel?.safeZones??[]);
        const meters=safeX===null?'':' · '+Math.max(1,Math.ceil(safeX-p.x));
        return {bn:'ডানদিকে নিরাপদ আলোর দিকে দৌড়াও'+(meters?meters+' মি.':'।')+' বাধা এলে লাফ দাও।',en:'Sprint right toward the lit safe area'+(meters?meters+'m.':'.')+' Jump obstacles.'};
      }
      const dx=p.x-enemy.position.x;
      const canMoveAway=dx<0?p.x>this.collision.bounds.minX+3:p.x<this.collision.bounds.maxX-3;
      const away=canMoveAway?(dx<0?{bn:'বামদিকে',en:'left'}:{bn:'ডানদিকে',en:'right'}):{bn:'খোলা পথ ধরে',en:'along the open path'};
      return {bn:cause.bn+'আলো নেভাও, '+away.bn+' নিশি থেকে দূরে সরো; আড়াল খোঁজো।',en:cause.en+'Douse the light, move '+away.en+' away from Nishi and find cover.'};
    }
    const {direction,distance}=directionForTarget(p.x,p.z,{x:spot.triggerX,z:spot.triggerZ,radius:spot.triggerRadius});
    if(Math.hypot(p.x-spot.triggerX,p.z-spot.triggerZ)<=spot.triggerRadius){
      return this.lantern.isOn?{bn:'আশ্রয় কাছেই — লুকাও চাপো, তারপর আলো নেভাও। নিশি সরে যাওয়া পর্যন্ত থাকো।',en:'Shelter in reach — Hide, then douse the lantern. Wait until Nishi retreats.'}:{bn:'আশ্রয় কাছেই — আলো বন্ধ আছে। লুকাও চাপো, চুপ করে অপেক্ষা করো।',en:'Shelter in reach — lantern is off. Hide and wait quietly.'};
    }
    return {bn:(danger?cause.bn:'কাছের আশ্রয়: ')+direction.bn+' · '+distance+' মি. ('+spot.label.bn+')। '+(this.lantern.isOn?'আলো নেভিয়ে লুকাও।':'আলো বন্ধ রেখেই লুকাও।'),en:(danger?cause.en:'Nearby shelter: ')+direction.en+' · '+distance+'m ('+spot.label.en+'). '+(this.lantern.isOn?'Douse the lantern and hide.':'Keep the lantern off and hide.')};
  }

  private getMissionGuide(survival=this.getSurvivalPrompt()): MissionGuide | null {
    if(!this.currentLevel||!this.player)return null;
    const step=missionStep(this.chapter,this.flags);
    const match=this.currentLevel.interactables.find(i=>i.id===step.targetId);
    const target=match?{x:match.position.x,z:match.position.z,radius:match.radius}:step.fallbackX!==undefined?{x:step.fallbackX,z:0,radius:1.5,walkThrough:true}:null;
    return {...step,...directionForTarget(this.player.position.x,this.player.position.z,target),survival:survival??survivalGuide(this.chapter,this.enemy?.state??'DORMANT',this.lantern.isOn)};
  }
  private getCurrentObjective(): LocalizedText {
    return missionStep(this.chapter,this.flags).title;
  }

  private getNearbyInteractable(): { hint: InteractableHint | null; worldX: number | null } {
    if (!this.player || !this.currentLevel || this.voiceEncounter || this.activePuzzle) {
      return { hint: null, worldX: null };
    }
    // If the guide says an available mission action is in reach, make the actual
    // context button agree. Otherwise keep the legacy nearest-interaction behavior.
    const reachable: typeof this.currentLevel.interactables = [];
    let closest: InteractableHint | null = null;
    let closestX: number | null = null;
    let bestDist = Infinity;

    for (const item of this.currentLevel.interactables) {
      if (!item.isAvailable(this.flags, this.inventoryIds)) continue;
      const d = Math.hypot(
        this.player.position.x - item.position.x,
        this.player.position.z - item.position.z,
      );
      if(d<=item.radius)reachable.push(item);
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
    if(reachable.length>1&&this.settings?.guidanceEnabled!==false){
      const targetId=missionStep(this.chapter,this.flags).targetId;
      const target=reachable.find(item=>item.id===targetId);
      if(target)return {hint:{id:target.id,label:target.label,canInteract:true},worldX:target.position.x};
    }
    // Optional atmosphere must never mask a story item, puzzle or hiding interaction.
    if(!closest && !this.nearbyHidingSpot && !this.player.isHiding){
      const d=closestOptionalInspection(this.chapter,this.player.position.x,this.player.position.z,this.inspectedAtmosphere,Boolean(this.enemy?.state==='CHASING'||this.enemy?.state==='AMBUSH_WARNING'||this.dialogueController.isActive()));
      if(d){closest={id:d.id,label:d.label,canInteract:true};closestX=d.x;}
    }
    return { hint: closest, worldX: closestX };
  }

  private tick = (): void => {
    if (this.disposed) return;

    // Suspend GPU rendering completely when tab/app is backgrounded
    if (document.hidden || this.contextLost) {
      this.adaptiveResolution.slow=0;this.adaptiveResolution.fast=0;
      this.lastTime = performance.now();
      this.frameId = window.setTimeout(this.tick, 250);
      return;
    }

    const now = performance.now();
    // No ongoing GPU work while gameplay is frozen or a new scene is loading.
    if (this.gameState === 'PAUSED' || this.orientationPaused || this.gameState === 'LOADING') {
      this.adaptiveResolution.slow=0;this.adaptiveResolution.fast=0;
      if (!this.blockedFrameDrawn && this.gameState !== 'LOADING') {
        this.lastRenderTime = now;
        this.renderFrame();
        this.blockedFrameDrawn = true;
      }
      this.lastTime = now;
      this.frameId = window.setTimeout(this.tick, 65);
      return;
    }
    this.blockedFrameDrawn = false;

    const isTouch = this.isTouchHardware();
    const interval = renderIntervalMs(this.gameState === 'MENU', isTouch, this.settings.mobileFpsTarget, this.isSoftwareGl);
    if (now - this.lastRenderTime < interval) {
      this.frameId = requestAnimationFrame(this.tick);
      return;
    }

    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    this.lastRenderTime = now;
    const { duration: dt, count, step } = simulationFrame(rawDt);
    if (rawDt > 0.001) {
      const instFps = Math.min(144, 1 / rawDt);
      const weight = 1 - Math.exp(-rawDt / 0.5);
      this.smoothedFps += (instFps - this.smoothedFps) * weight;
    }

    // First lower render resolution, preserving lights, materials and world geometry.
    // Only if sustained low FPS persists at the scale floor use the existing Low fallback.
    // Auto is opt-in through the graphics setting; explicit quality never changes.
    if(!this.isSoftwareGl&&this.settings.graphics==='auto'&&this.gameState==='PLAYING'){
      const decision=stepAdaptiveResolution(this.adaptiveResolution,rawDt,isTouch?this.settings.mobileFpsTarget:60);
      this.adaptiveResolution=decision.state;
      if(decision.changed){
        this.fpsLowWarning=decision.state.scale<1;
        this.applyPixelRatio();
      }
      if(decision.requestLowTier&&this.resolveEffectiveQuality()!=='low'){
        this.fpsLowWarning=true;
        this.adaptiveLowQuality=true;
        this.applyPixelRatio();
        if(this.renderer)this.renderer.shadowMap.enabled=false;
        this.disposePostProcessing();
      }
    }else{
      this.adaptiveResolution.slow=0;
      this.adaptiveResolution.fast=0;
    }

    // Physics/game timers receive bounded substeps instead of slowing down to 50ms
    // of game time per slow frame. Never advance hidden/paused time.
    let simulated = 0;
    for (let i = 0; i < count; i++) {
      if (this.isSimulationBlocked()) break;
      this.elapsed += step;
      this.stepSimulation(step);
      simulated += step;
    }
    // Foliage only has absolute-time visual animation, no collision/state logic.
    // Upload wind, fireflies and mist once per render, not once per physics substep.
    if(simulated>0 && !this.isSimulationBlocked())this.updateFrameFoliage(simulated);
    this.renderFrame();

    // WebGL sync fences can remain unsignalled for seconds on software drivers.
    // A single animation-frame loop lets the browser pace command submission.
    this.frameId = requestAnimationFrame(this.tick);
  };

  private isSimulationBlocked(): boolean {
    return this.gameState === 'PAUSED' || this.gameState === 'LOADING' || this.orientationPaused || document.hidden || this.contextLost;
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
    if (this.locationBannerTimer > 0) {
      this.locationBannerTimer -= dt;
      if (this.locationBannerTimer <= 0) {
        this.locationBanner = null;
        this.locationSubtitle = null;
        this.emitHUD();
      }
    }
    if (this.chapterHintTimer > 0) {
      this.chapterHintTimer -= dt;
      if (this.chapterHintTimer <= 0) {
        this.activeChapterHint = null;
        this.emitHUD();
      }
    }
    if (this.autoSaveNoticeTimer > 0) {
      this.autoSaveNoticeTimer -= dt;
      if (this.autoSaveNoticeTimer <= 0) {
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

    // Cutscene progression — NEVER skipped by accidental movement/interact/jump; only explicit Skip button or natural finish!
    if (this.gameState === 'CUTSCENE' && this.activeCutscene) {
      this.activeCutscene.elapsed += dt;
      this.weather.update(dt, this.player?.position.x ?? 0, this.elapsed, this.settings.reducedFlashing);
      this.currentLevel?.update?.(dt, this.elapsed, this.player?.position ?? this._zeroVec, this.flags);
      this.audio.update(dt, 0);
      if (this.activeCutscene.elapsed >= this.activeCutscene.duration && !this.voiceEngine.isMainSpeaking()) {
        this.skipCutscene();
      }
      this.input.endFrame();
      return;
    }

    if (this.gameState === 'PLAYING') {
      if (input.pauseJustPressed) {
        if (this.photoMode) this.togglePhotoMode();
        else if (this.activePuzzle) this.closePuzzle();
        else this.pauseGame();
        this.input.endFrame();
        return;
      }
      if (input.inventoryJustPressed && !this.activePuzzle && !this.voiceEncounter && !this.photoMode) {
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

    // Safe-Zone Photo Mode: freezes gameplay cleanly while allowing subtle camera adjustments
    if (this.photoMode) {
      if (Math.abs(input.moveX) > 0.05 || Math.abs(input.moveZ) > 0.05) {
        this.nudgePhotoCamera(input.moveX * dt * 2.8, 0, input.moveZ * dt * 2.8);
      }
      const pPos = this.player.position;
      this.cameraCtrl.camera.position.set(
        pPos.x + this.photoOrbitOffset.x,
        pPos.y + 2.1 + this.photoOrbitOffset.y,
        pPos.z + 7.2 + this.photoOrbitOffset.z,
      );
      this.cameraCtrl.camera.lookAt(pPos.x, pPos.y + 1.25, pPos.z);
      this.input.endFrame();
      return;
    }

    // Update centralized audio-driven DialogueController & CinematicDirector
    this.dialogueController.update(dt);
    this.cinematicDirector.update(dt, this.cameraCtrl.camera);
    if (this.activeFlashback) {
      const pb = this.dialogueController.getPlaybackHUD();
      this.activeFlashback = {
        ...this.activeFlashback,
        progress: pb.progress,
        paused: pb.paused,
      };
    }

    // Step smooth screen fade transition (sleep, freshen-up, outfit change)
    if (this.fadeTransition) {
      const ft = this.fadeTransition;
      ft.timer += dt;
      if (ft.phase === 'in') {
        const t = Math.min(1, ft.timer / ft.durationIn);
        this.screenFade = { opacity: t, caption: ft.caption };
        if (t >= 1) {
          ft.phase = 'hold';
          ft.timer = 0;
          if (!ft.midpointFired) {
            ft.midpointFired = true;
            ft.onMidpoint?.();
          }
        }
      } else if (ft.phase === 'hold') {
        this.screenFade = { opacity: 1, caption: ft.caption };
        if (ft.timer >= ft.durationHold) {
          ft.phase = 'out';
          ft.timer = 0;
        }
      } else {
        const t = Math.min(1, ft.timer / ft.durationOut);
        this.screenFade = { opacity: 1 - t, caption: ft.caption };
        if (t >= 1) {
          this.fadeTransition = null;
          this.screenFade = null;
        }
      }
      this.emitHUD();
    }

    const modalBlocking = Boolean(this.activePuzzle || this.voiceEncounter || this.fadeTransition);
    const dialogueBlocking =
      this.dialogueController.isBlocking() ||
      this.cinematicDirector.isActive() ||
      Boolean(this.activeFlashback);
    const totalInputBlock = modalBlocking || dialogueBlocking;

    // Stand up smoothly from sitting posture whenever player presses movement or jump
    if (
      !totalInputBlock &&
      this.player.posture === 'sitting' &&
      (Math.abs(input.moveX) > 0.12 || Math.abs(input.moveZ) > 0.12 || input.jumpJustPressed)
    ) {
      this.player.setForcedPosture('none');
      this.emitHUD();
    }

    // Toggle lantern with [F]
    if (!totalInputBlock && input.lanternJustPressed && this.lantern.hasLantern) {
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
    const pzPre = this.player.position.z;
    const inSafeZone = this.currentLevel.safeZones.some((z) => pxPre >= z.minX && pxPre <= z.maxX);
    const isIndoor = Boolean(this.currentLevel.indoorZones?.some((z) => pxPre >= z.minX && pxPre <= z.maxX));
    const inShelterZone = Boolean(
      this.currentLevel.rainExclusionZones?.some(
        (z) => pxPre >= z.minX && pxPre <= z.maxX && pzPre >= z.minZ && pzPre <= z.maxZ,
      ),
    );
    this.audio.setIndoorAcoustics(isIndoor);
    this.audio.setHidingTension(
      Boolean(this.player.activeHidingSpot),
      this.player.activeHidingSpot?.type === 'enclosed',
    );

    // Phase A — Automatic Context-Aware Umbrella Logic
    const rainIntensity = this.weather.config.rainIntensity;
    const inDangerChase = Boolean(
      this.enemy &&
        this.enemy.active &&
        (this.enemy.state === 'CHASING' || this.enemy.state === 'AMBUSH_WARNING'),
    );
    const exposedToRain = rainIntensity > 0.08 && !isIndoor && !inShelterZone;
    const umbrellaPermitted =
      this.umbrellaAvailable &&
      this.umbrellaState !== 'parked_home' &&
      !this.openingBoatActive &&
      !inDangerChase &&
      !this.player.isCrouching &&
      !this.player.isHiding &&
      !this.player.isRunning &&
      !this.player.isInForcedPosture() &&
      !this.activePuzzle &&
      !this.voiceEncounter;
    const umbrellaTargetOpen = exposedToRain && umbrellaPermitted;
    if (umbrellaTargetOpen !== this.umbrellaWasOpen) {
      this.umbrellaWasOpen = umbrellaTargetOpen;
      if (this.umbrellaState !== 'parked_home') {
        this.umbrellaState = umbrellaTargetOpen ? 'open' : 'stowed';
      }
      if (!this.openingBoatActive && this.gameState === 'PLAYING') {
        this.audio.playUmbrellaToggle(umbrellaTargetOpen);
      }
    }

    // Continuous Wetness, Drying, & Dirt/Wear Updates
    if (exposedToRain) {
      const soakRate = umbrellaTargetOpen ? 0.012 : 0.085;
      this.wetness = Math.min(1, this.wetness + soakRate * rainIntensity * dt);
    } else if (isIndoor || inShelterZone) {
      this.wetness = Math.max(0, this.wetness - 0.065 * dt);
    }
    const moveSpeedPre = Math.hypot(this.player.velocity.x, this.player.velocity.z);
    if (!isIndoor && moveSpeedPre > 0.4 && this.chapter !== 'prologue') {
      const wearRate = inDangerChase || this.player.isRunning ? 0.014 : 0.0045;
      this.dirtWear = Math.min(0.85, this.dirtWear + wearRate * dt);
    }
    this.applyAppearanceToWorld();

    // Context-aware emotional facial expression
    const emotionOverride: CharacterEmotionState =
      this.fear.value > 58 || inDangerChase
        ? 'fear'
        : this.player.isExhausted
          ? 'exhaustion'
          : this.activeFlashback
            ? 'sadness'
            : this.voiceEncounter
              ? 'confusion'
              : 'calm';

    // Update Player
    const stepAudio = this.player.update(dt, input, this.collision, {
      hasLantern: this.lantern.hasLantern,
      lanternOn: this.lantern.isOn,
      fear: this.fear.value,
      canMove: !totalInputBlock,
      inSafeZone,
      staminaDrain: runStaminaDrain(this.difficulty,this.assistActive),
      lookTargetX: this.nearbyInteractableX,
      umbrellaTargetOpen: umbrellaTargetOpen ? 1 : 0,
      rainIntensity,
      emotionOverride,
    });
    if (input.jumpJustPressed) this.input.consumeJumpBuffer();

    // Umbrella rain patter audio scaled by real-time canopy openness & rain intensity
    this.audio.setUmbrellaRainAudio(
      this.player.umbrellaOpenProgress,
      exposedToRain ? rainIntensity : 0,
    );

    // Real-time eyelid blinking & amplitude-driven mouth lip-sync (STRICTLY zero mouth movement during inner thoughts!)
    const voiceState = this.voiceEngine.getMainPlaybackState();
    const arifSpeakingAloud =
      voiceState.active &&
      voiceState.speaker === 'arif' &&
      !voiceState.isInnerThought &&
      !voiceState.paused;
    const voiceAmp = arifSpeakingAloud ? this.voiceEngine.getVoiceAmplitude() : 0;
    this.player.updateFacialAnimation(dt, voiceAmp, arifSpeakingAloud, this.fear.value);

    const px = this.player.position.x;
    if (stepAudio === 'step' || stepAudio === 'land') {
      const inWater = Boolean(this.currentLevel.waterZones?.some((z) => px >= z.minX && px <= z.maxX));
      const onWood = this.currentLevel.woodZones.some((z) => px >= z.minX && px <= z.maxX);
      const onConcrete = Boolean(this.currentLevel.concreteZones?.some((z) => px >= z.minX && px <= z.maxX));
      const onGrass = Boolean(this.currentLevel.grassZones?.some((z) => px >= z.minX && px <= z.maxX));
      const surface: FootstepSurface = inWater
        ? 'water'
        : onWood
          ? 'wood'
          : onConcrete
            ? 'concrete'
            : onGrass
              ? 'grass'
              : this.chapter === 'chapter5'
                ? 'stone'
                : this.chapter === 'chapter2'
                  ? 'bamboo'
                  : 'mud';
      this.audio.playFootstep(surface, this.player.isRunning || stepAudio === 'land');
      if (this.lantern.isOn && !this.player.isHiding) {
        this.lanternClinkTimer -= 1;
        if (this.lanternClinkTimer <= 0) {
          this.lanternClinkTimer = 3 + Math.floor(Math.random() * 4);
          this.audio.playLanternClink();
        }
      }
    } else if (stepAudio === 'breath') {
      this.audio.playBreathing(this.player.isExhausted);
    }

    // Location title banners as Arif discovers new landmarks
    for (const loc of AREA_LOCATIONS) {
      if (
        !totalInputBlock && !this.dialogueController.isActive() && !this.notification && !this.locationBanner &&
        !inDangerChase && !this.player.isHiding &&
        loc.chapter === this.chapter &&
        !this.visitedLocations.has(loc.id) &&
        px >= loc.minX &&
        px <= loc.maxX
      ) {
        this.visitedLocations.add(loc.id);
        this.locationBanner = loc.title;
        this.locationSubtitle = loc.subtitle;
        this.locationBannerTimer = 4.8;
        this.horrorDirector.easeForDiscovery(discoveryQuietSeconds(this.settings.reducedHorrorIntensity));
        this.emitHUD();
        break;
      }
    }

    // Optional stealth tool. No inventory, flags or scripted encounter is bypassed.
    if (!totalInputBlock) {
      this.distractionCooldown = Math.max(0,this.distractionCooldown-dt);
      if (input.distractionJustPressed) {
        if (!this.tryThrowDistraction() && this.distractionCooldown>0 && !this.player.isHiding) {
          this.showNotification({bn:'আবার ঢিল ছুড়তে '+Math.ceil(this.distractionCooldown)+' সেকেন্ড অপেক্ষা করো।',en:'Wait '+Math.ceil(this.distractionCooldown)+'s before throwing another stone.'});
        }
      }
    }

    // Update 10-State Nishi AI (respects Difficulty, Assist Mode, and freezes during blocking dialogue/cutscenes!)
    let enemyDist = 999;
    if (this.enemy) {
      const ev = this.enemy.update(dt, {
        playerPos: this.player.position,
        playerNoise: this.player.noiseLevel,
        playerLanternOn: this.lantern.isOn,
        playerHiding: this.player.isHiding,
        playerHidingType: this.player.getHidingType(),
        playerEnteredHidingWhileVisible: this.player.enteredHidingWhileVisible,
        inSafeZone,
        nightmareMode: this.nightmareMode,
        difficulty: this.difficulty,
        assistActive: this.assistActive,
        frozen: totalInputBlock,
        collision: this.collision,
      });
      enemyDist = this.enemy.getDistanceTo(this.player.position);
      if (!totalInputBlock) this.nishiPresenceTimer = Math.max(0,this.nishiPresenceTimer-dt);
      const threatening = this.enemy.active && this.enemy.state !== 'DORMANT' && this.enemy.state !== 'RETREATING';
      if (threatening && enemyDist < 14 && this.nishiPresenceTimer <= 0 && !totalInputBlock &&
          !this.dialogueController.isActive() && !this.voiceEncounter) {
        const kinds = ['anklet','breath','knock'] as const;
        const kind=kinds[this.nishiPresenceIndex++ % kinds.length];
        const pan=THREE.MathUtils.clamp((this.enemy.position.x-px)/7,-.9,.9);
        this.audio.playNishiPresence(kind,pan,1-enemyDist/14);
        this.nishiPresenceTimer=this.settings.reducedHorrorIntensity?13:7.5;
      }

      // Dynamic Music Director: escalate seamlessly between chase, hiding tension, danger resolution, and exploration
      if (this.dangerResolutionTimer > 0) {
        this.dangerResolutionTimer = Math.max(0, this.dangerResolutionTimer - dt);
      }
      const isChasingNow = this.enemy.state === 'CHASING' || this.enemy.state === 'AMBUSH_WARNING';
      if (this.wasChasedLastFrame && !isChasingNow) {
        this.dangerResolutionTimer = 6.5;
      }
      this.wasChasedLastFrame = isChasingNow;

      if (!this.activeFlashback) {
        if (isChasingNow) {
          this.audio.setMusicState('nishi_chase');
        } else if (this.player.isHiding && this.enemy.active && this.enemy.state !== 'DORMANT' && this.enemy.state !== 'RETREATING') {
          this.audio.setMusicState('hiding_tension');
        } else if (this.dangerResolutionTimer > 0) {
          this.audio.setMusicState('danger_resolution');
        } else if (this.enemy.active && enemyDist < 16 && this.enemy.state !== 'DORMANT' && this.enemy.state !== 'RETREATING') {
          this.audio.setMusicState('psychological_suspense');
        } else if (this.enemy.state === 'STALKING' || this.enemy.state === 'INVESTIGATING' || this.enemy.state === 'OBSERVING' || this.enemy.state === 'RETREATING') {
          this.audio.setMusicState(this.getChapterMusicState());
        }
      }

      if (ev.justEnteredAmbushWarning) {
        // Controlled mid-encounter Nishi form escalation (Mimic -> Stalker when revealing herself!)
        if (this.enemy.form === 'mimic') {
          this.enemy.transitionToForm('stalker');
        }
        this.audio.playStinger();
        this.cameraCtrl.addShake(0.45);
        this.showHorrorFlash({
          bn: 'নিশি সতর্ক হয়েছে! আলো নিভিয়ে আড়াল খোঁজো; তাড়া শুরুর আগে সময় আছে।',
          en: 'Nishi is alerted! Douse your light and find cover before the chase.',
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
        this.failureCounts[this.chapter] = (this.failureCounts[this.chapter] ?? 0) + 1;
        if (!this.isReplayMode) {
          const currentSave = SaveManager.loadGame();
          if (currentSave) {
            currentSave.failureCounts = { ...this.failureCounts };
            SaveManager.saveGame(currentSave);
          }
        }
        this.dialogueController.reset(false);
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

    // Psychological Horror Director (suppressed cleanly during blocking dialogue / flashbacks / checkpoint grace)
    if (!totalInputBlock) {
      const hEvent = this.horrorDirector.update(dt, {
        chapter: this.chapter,
        playerPos: this.player.position,
        playerSpeed: Math.hypot(this.player.velocity.x, this.player.velocity.z),
        fear: this.fear.value,
        lanternOn: this.lantern.isOn,
        inSafeZone,
        isHiding: this.player.isHiding || Boolean(this.player.activeHidingSpot),
        enemyChasing: Boolean(this.enemy && ['CHASING','AMBUSH_WARNING','RETREATING'].includes(this.enemy.state)),
        nightmareMode: this.nightmareMode,
        reducedHorrorIntensity: this.settings.reducedHorrorIntensity,
        suppressDuringDialogue: this.dialogueController.isActive() || Boolean(this.voiceEncounter) || voiceState.active,
        recentFailures: this.failureCounts[this.chapter] ?? 0,
      });
      if (hEvent) {
        this.fear.addSpike(hEvent.fearDelta);
        if (hEvent.flashNote) this.showHorrorFlash(hEvent.flashNote);
        if (hEvent.type === 'echo_footsteps') {
          this.audio.playNishiPresence('echo',hEvent.pan,.28);
        } else if (hEvent.type === 'bamboo_sway_gust') {
          this.audio.playFootstep('bamboo', false, hEvent.pan);
        } else if (hEvent.type === 'distant_whisper' && hEvent.whisperText) {
          this.triggerSpatialNishiVoice(hEvent.whisperText.bn, hEvent.pan, true, 'ambient');
          this.player.triggerVoiceReaction(hEvent.pan);
          this.showHorrorFlash(hEvent.whisperText);
        } else if (hEvent.type === 'door_knock' || hEvent.type === 'abandoned_room_movement') {
          this.audio.playDoorKnock(hEvent.pan);
          this.player.triggerVoiceReaction(hEvent.pan);
        } else if (hEvent.type === 'window_rattle' || hEvent.type === 'curtain_flutter') {
          this.audio.playWindowRattle(hEvent.pan);
          this.player.triggerVoiceReaction(hEvent.pan);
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
        } else if (
          hEvent.type === 'phantom_silhouette' ||
          hEvent.type === 'shadow_cross' ||
          hEvent.type === 'tree_disappear' ||
          hEvent.type === 'water_reflection_anomaly' ||
          hEvent.type === 'distant_watcher'
        ) {
          this.audio.playStinger();
          this.player.triggerVoiceReaction(hEvent.pan);
        }
      }
    }

    // Update Lantern with wind & supernatural proximity flicker
    this.lantern.supernaturalFlicker =
      this.enemy && this.enemy.active && this.enemy.state !== 'RETREATING' && enemyDist < 18 ? Math.max(0, 1 - enemyDist / 18) : 0;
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
      inDarkness: !this.lantern.isOn && this.chapter !== 'prologue' && !this.flags.houseLampOn,
      enemyDistance: enemyDist,
      enemyActive: Boolean(this.enemy && this.enemy.active && this.enemy.state !== 'DORMANT' && this.enemy.state !== 'RETREATING'),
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
      if (!isIndoor && !this.openingBoatActive) {
        this.player.triggerThunderFlinch();
      }
    }
    this.moonLight.position.set(px - 14, 24, 14);
    this.moonLight.target.position.set(px, 0, 0);
    if (this.skyDome && this.skyUniforms) {
      this.skyDome.position.x = this.cameraCtrl.camera.position.x;
      this.skyUniforms.uTime.value = this.elapsed;
      this.skyUniforms.uLightning.value = this.weather.lightningFlashIntensity;
    }

    // Update level objects & foliage (including near-camera foreground silhouette fade)
    this.currentLevel.update?.(dt, this.elapsed, this.player.position, this.flags);

    // Interactive Hiding Spots & Story Interactables (locked cleanly while blocking dialogue is active!)
    let handledHideToggle = false;
    if (!totalInputBlock && this.player.activeHidingSpot) {
      if (input.interactJustPressed || input.jumpJustPressed) {
        this.player.exitHidingSpot(this.collision);
        this.audio.setHidingTension(false);
        handledHideToggle = true;
        this.emitHUD();
      }
    }

    this.nearbyHidingSpot =
      !totalInputBlock && !this.player.activeHidingSpot
        ? this.collision.findNearestHidingSpot(this.player.position.x, this.player.position.z)
        : null;

    const near = this.getNearbyInteractable();
    this.nearbyInteractable = totalInputBlock || this.player.activeHidingSpot ? null : near.hint;
    this.nearbyInteractableX = near.worldX;

    if (!totalInputBlock && !handledHideToggle && (input.interactJustPressed || input.hideJustPressed)) {
      // Old narrated hints say C; let that key enter cover without activating an unrelated object.
      if (this.nearbyHidingSpot && (input.hideJustPressed || !this.nearbyInteractable || inDangerChase)) {
        const visibleToEnemy = Boolean(
          this.enemy &&
            this.enemy.active &&
            this.enemy.state !== 'DORMANT' &&
            this.enemy.getDistanceTo(this.player.position) < 4.5 &&
            this.enemy.canSeePoint(this.player.position.x, this.player.position.z, this.collision),
        );
        this.player.enterHidingSpot(this.nearbyHidingSpot, visibleToEnemy);
        this.audio.setHidingTension(true, this.nearbyHidingSpot.type === 'enclosed');
        if (this.lantern.isOn) {
          this.showNotification({
            bn: 'লুকিয়ে আছো! নিশির চোখ এড়াতে হারিকেন [F] নিভিয়ে দাও।',
            en: 'Hiding! Press [F] to douse your lantern so Nishi cannot spot the light.',
          });
        }
        this.emitHUD();
      } else if (input.interactJustPressed && this.nearbyInteractable) {
        this.handleInteract(this.nearbyInteractable.id);
      }
    }
    if (!dialogueBlocking) {
      this.checkStoryTriggers();
    }

    // Feed simultaneous multi-touch camera look drag into CameraController during free exploration
    const touchLook = this.input.consumeTouchLook();
    if (!totalInputBlock && (Math.abs(touchLook.dx) > 0.01 || Math.abs(touchLook.dy) > 0.01)) {
      this.cameraCtrl.applyTouchLook(
        touchLook.dx,
        touchLook.dy,
        this.settings.cameraSensitivity,
        this.settings.invertCameraY,
      );
    }

    // Update Cinematic Camera (unless CinematicDirector is currently driving the shot)
    if (!this.cinematicDirector.isActive()) {
      this.cameraCtrl.update(dt, this.player.position, this.player.facingDir, {
        isChased: Boolean(this.enemy && this.enemy.state === 'CHASING'),
        isIndoor,
        isHiding: this.player.isHiding,
        isPeeking: this.player.isPeeking,
        hidingPeekDir: this.player.isPeeking
          ? this.player.peekDir
          : this.player.activeHidingSpot?.peekDir ?? 0,
        umbrellaOpen: this.player.umbrellaOpenProgress > 0.25,
        fear: this.fear.value,
        cameraShakeEnabled: this.settings.cameraShake,
      });
    }

    this.audio.update(dt, this.fear.value);
    this.voiceEngine.updateListener(px, 1.45, this.player.position.z);

    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.1) {
      this.hudSyncTimer = 0;
      this.emitHUD();
    }

    this.input.endFrame();
  }

  private updateFrameFoliage(dt: number): void {
    const wind=this.weather.config.windStrength;
    if(this.gameState==='MENU')this.menuSceneObj?.foliage?.update(this.elapsed,wind,undefined,dt);
    else if(this.gameState==='PLAYING'||this.gameState==='CUTSCENE')this.currentLevel?.foliage?.update(this.elapsed,wind,this.gameState==='PLAYING'?this.player?.position.x:undefined,dt);
  }

  private renderFrame(): void {
    if (!this.renderer) return;
    if (!this.isSoftwareGl && this.composer && usesBloom(this.resolveEffectiveQuality())) {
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
    const currentFails = this.failureCounts[this.chapter] ?? 0;
    const renderInfo = this.renderer?.info.render;
    const memInfo = this.renderer?.info.memory;

    const survivalPrompt=this.getSurvivalPrompt();
    this.onHUDUpdate({
      gameState: this.gameState,
      chapter: this.chapter,
      difficulty: this.difficulty,
      nightmareMode: this.nightmareMode,
      objective: this.getCurrentObjective(),
      missionGuide: this.getMissionGuide(survivalPrompt),
      survivalPrompt,
      distractionReady:this.canThrowDistraction(),
      distractionCooldown:Math.ceil(this.distractionCooldown),
      fear: Math.round(this.fear.value),
      fearTier: this.fear.getTier(),
      stamina: Math.round(this.player?.stamina ?? 100),
      isExhausted: this.player?.isExhausted ?? false,
      lanternFuel: Math.round(this.lantern.fuel),
      lanternOn: this.lantern.isOn,
      lanternMalfunction: this.lantern.malfunctionTimer > 0,
      hasLantern: this.lantern.hasLantern,
      isHiding: this.player?.isHiding ?? false,
      isPeeking: this.player?.isPeeking ?? false,
      peekDir: this.player?.peekDir ?? 0,
      isCrouching: this.player?.isCrouching ?? false,
      activeHidingSpotLabel: this.player?.activeHidingSpot?.label ?? null,
      nearbyHidingSpotLabel: this.nearbyHidingSpot?.label ?? null,
      inSafeZone,
      isReplayMode: this.isReplayMode,
      loadingProgress: this.loadingProgress,
      enemyState: this.enemy?.state ?? 'DORMANT',
      nishiForm: this.enemy?.form ?? 'stalker',
      enemyAwareness: Math.round(this.enemy?.awareness ?? 0),
      enemyDistance: this.enemy && this.player ? this.enemy.getDistanceTo(this.player.position) : 999,
      nearbyInteractable: this.nearbyInteractable,
      dialogue: this.dialogueController.getCurrentLine(),
      dialogueState: this.dialogueController.getPlaybackHUD(),
      subtitleHistory: [...this.dialogueController.getHistory()],
      voiceEncounter: this.voiceEncounter,
      activePuzzle: this.activePuzzle,
      cutscene: this.activeCutscene ? { ...this.activeCutscene } : null,
      cinematicActive: this.cinematicDirector.isActive(),
      cinematicTitleCard: this.cinematicDirector.getActiveTitleCard(),
      screenFade: this.screenFade ? { ...this.screenFade } : null,
      umbrellaOpen: this.umbrellaWasOpen,
      currentOutfit: this.currentOutfit,
      wetness: Math.round(this.wetness * 100),
      backpackWorn: this.backpackState === 'worn',
      isSitting: this.player?.posture === 'sitting',
      activeFlashback: this.activeFlashback ? { ...this.activeFlashback } : null,
      locationBanner: this.locationBanner,
      locationSubtitle: this.locationSubtitle,
      currentChapterFailures: currentFails,
      assistActive: this.assistActive,
      canSkipLevel: currentFails >= 3,
      chapterHint: this.activeChapterHint,
      photoMode: this.photoMode,
      autoSaveNotice: this.autoSaveNoticeTimer > 0,
      unlockedMemories: [...this.unlockedMemories],
      assistedCompletions: [...this.assistedCompletions],
      inventory: items,
      clues: [...this.clues],
      journal: [...this.journal],
      flags: { ...this.flags },
      notification: this.notification,
      horrorFlashText: this.horrorFlashText,
      chapterSummary: this.chapterSummary,
      ending: this.endingInfo,
      perfStats: {
        fps: Math.round(this.smoothedFps),
        drawCalls: renderInfo?.calls ?? 0,
        triangles: renderInfo?.triangles ?? 0,
        geometries: memInfo?.geometries ?? 0,
        activeVoices: this.voiceEngine.isMainSpeaking() ? 1 : 0,
        missingAudioCount: this.dialogueController.getMissingAudioCount(),
        renderScale: this.settings.graphics==='auto'&&!this.isSoftwareGl?this.adaptiveResolution.scale:1,
      },
      voiceDiagnostics: this.voiceEngine.getDiagnostics(),
      fpsLowWarning: this.fpsLowWarning,
      webglError: this.webglError,
    });
  }

  private scheduleResize(): void {
    if (this.disposed || this.resizeRafId) return;
    this.resizeRafId = requestAnimationFrame(() => {
      this.resizeRafId = 0;
      this.handleResize();
    });
  }

  private handleResize(): void {
    if (!this.renderer || this.disposed) return;
    const rect = this.container.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width || this.container.clientWidth));
    const h = Math.max(1, Math.round(rect.height || this.container.clientHeight));
    if (w === this.lastViewportW && h === this.lastViewportH) return;
    this.lastViewportW = w;
    this.lastViewportH = h;
    this.cameraCtrl.setAspect(w / h);
    if (this.skyUniforms) {
      if (w / h < 1) this.skyUniforms.uMoonDir.value.set(-0.16, 0.30, -0.94).normalize();
      else this.skyUniforms.uMoonDir.value.set(-0.36, 0.34, -0.87).normalize();
    }
    this.renderer.setSize(w, h, false);
    this.applyPixelRatio();
    this.setupPostProcessing(w, h);
    this.blockedFrameDrawn = false;
  }

  private handleVisibilityChange(): void {
    if (document.hidden) {
      this.input.clearAll();
      if (this.gameState === 'PLAYING') {
        this.pauseGame();
      } else {
        this.dialogueController.pause();
        this.audio.suspendForBackground();
      }
    } else {
      this.scheduleResize();
      if (this.gameState !== 'PAUSED' && !this.orientationPaused) {
        this.audio.resumeFromBackground();
        if (this.gameState === 'CUTSCENE') {
          this.dialogueController.resume();
        }
      }
    }
  }

  public dispose(): void {
    this.disposed = true;
    if (import.meta.env.DEV) {
      delete (window as unknown as Record<string, unknown>).__NISHI_QA__;
    }
    this.clearStoryTimeouts();
    cancelAnimationFrame(this.frameId);
    cancelAnimationFrame(this.resizeRafId);
    clearTimeout(this.frameId);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    window.removeEventListener('resize', this.onResizeBound);
    window.removeEventListener('orientationchange', this.onResizeBound);
    window.visualViewport?.removeEventListener('resize', this.onResizeBound);
    window.removeEventListener('pagehide', this.onPageHideBound);
    document.removeEventListener('visibilitychange', this.onVisibilityBound);
    document.removeEventListener('fullscreenchange', this.onFullscreenBound);
    this.input.dispose();
    this.voiceEngine.dispose();
    this.audio.dispose();
    this.weather.dispose();
    this.clearScene();
    this.textures?.dispose();
    this.disposePostProcessing();
    this.environmentTarget?.dispose();
    this.environmentTarget = null;
    this.renderer?.dispose();
  }
}

export { ALL_CHAPTERS };
