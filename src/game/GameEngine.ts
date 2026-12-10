import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { createArifCharacter, createNishiCharacter } from '../assets/CharacterBuilder';
import { createProceduralTextures, ProceduralTextureSet } from '../assets/ProceduralTextures';
import { buildChapter1Level } from '../levels/Chapter1House';
import { buildChapter2Level } from '../levels/Chapter2Forest';
import { LevelBuildResult } from '../levels/LevelTypes';
import { buildMenuScene } from '../levels/MenuScene';
import { buildPrologueLevel } from '../levels/Prologue';
import { AudioManager } from './AudioManager';
import { CameraController } from './CameraController';
import { CollisionSystem } from './CollisionSystem';
import { EnemyAI } from './EnemyAI';
import { FearSystem } from './FearSystem';
import { ITEM_CATALOG } from './i18n';
import { InputManager } from './InputManager';
import { LanternSystem } from './LanternSystem';
import { PlayerController } from './PlayerController';
import { createDefaultFlags, createInitialSave, SaveManager } from './SaveManager';
import {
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
  LocalizedText,
  SaveData,
  StoryFlags,
} from './types';
import { WeatherSystem } from './WeatherSystem';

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

  // Lights
  private hemiLight: THREE.HemisphereLight;
  private moonLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;

  // Core systems
  public input: InputManager;
  public audio: AudioManager;
  private collision: CollisionSystem;
  private lantern: LanternSystem;
  private fear: FearSystem;
  private weather: WeatherSystem;
  private player: PlayerController | null = null;
  private enemy: EnemyAI | null = null;

  // Scene state
  private currentLevel: LevelBuildResult | null = null;
  private menuSceneObj: ReturnType<typeof buildMenuScene> | null = null;

  // Game & Story state
  public settings: GameSettings;
  private gameState: GameState = 'MENU';
  private chapter: ChapterId = 'prologue';
  private checkpointId = 'prologue_start';
  private flags: StoryFlags = createDefaultFlags();
  private inventoryIds: string[] = ['grandmother_letter'];
  private unlockedChapters: ChapterId[] = ['prologue'];
  private clues: LocalizedText[] = [];

  // Active overlays / events
  private dialogueQueue: DialogueLine[] = [];
  private activeDialogue: DialogueLine | null = null;
  private dialogueTimer = 0;
  private voiceEncounter: ActiveVoiceEncounter | null = null;
  private activePuzzle: ActivePuzzle | null = null;
  private activeCutscene: CutsceneData | null = null;
  private onCutsceneEnd: (() => void) | null = null;
  private notification: LocalizedText | null = null;
  private notificationTimer = 0;
  private nearbyInteractable: InteractableHint | null = null;
  private chapterSummary: HUDSnapshot['chapterSummary'] = null;
  private endingInfo: EndingInfo | null = null;
  private webglError: string | null = null;

  // Trigger deduplication per chapter run
  private triggeredEvents = new Set<string>();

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
    this.collision = new CollisionSystem();
    this.lantern = new LanternSystem();
    this.fear = new FearSystem();
    this.weather = new WeatherSystem();

    // Balanced warm/cool moonlight 3-point rig
    this.hemiLight = new THREE.HemisphereLight(0x829cb0, 0x1a261f, 0.72);
    this.moonLight = new THREE.DirectionalLight(0x8ea9c2, 1.05);
    this.moonLight.position.set(-14, 24, 14);
    this.rimLight = new THREE.DirectionalLight(0x4c6882, 0.45);
    this.rimLight.position.set(16, 10, -18);

    this.onResizeBound = this.handleResize.bind(this);
    this.onVisibilityBound = this.handleVisibilityChange.bind(this);

    this.initRenderer();
  }

  private initRenderer(): void {
    try {
      const w = Math.max(1, this.container.clientWidth);
      const h = Math.max(1, this.container.clientHeight);

      this.renderer = new THREE.WebGLRenderer({
        antialias: !this.isSoftwareGl && this.settings.graphics !== 'low',
        powerPreference: 'high-performance',
      });
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.08 * this.settings.brightness;
      this.renderer.setSize(w, h);
      this.applyPixelRatio();

      this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.settings.graphics !== 'low';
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

      // Mandatory studio RoomEnvironment reflection on every device
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();

      // Post-processing composer on hardware GPUs (medium/high graphics)
      if (!this.isSoftwareGl) {
        this.setupPostProcessing(w, h);
      }

      // Procedural textures
      const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
      this.textures = createProceduralTextures(maxAniso);

      // Load saved unlocked chapters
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

  private setupPostProcessing(w: number, h: number): void {
    if (!this.renderer || this.isSoftwareGl) return;
    try {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.cameraCtrl.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2))),
        0.38,
        0.45,
        0.82,
      );
      this.bloomPass.enabled = this.settings.graphics !== 'low';
      this.composer.addPass(this.bloomPass);
    } catch {
      this.composer = null;
      this.bloomPass = null;
    }
  }

  private applyPixelRatio(): void {
    if (!this.renderer) return;
    const baseDpr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    const qualityMult = this.settings.graphics === 'low' ? 0.78 : this.settings.graphics === 'medium' ? 0.9 : 1.0;
    const pr = Math.max(0.5, baseDpr * this.settings.resolutionScale * qualityMult);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : pr);
  }

  public updateSettings(next: GameSettings): void {
    const prevGraphics = this.settings.graphics;
    this.settings = { ...next };
    SaveManager.saveSettings(this.settings);
    this.input.touchSensitivity = next.touchSensitivity;
    this.audio.applySettings(next);

    if (this.renderer) {
      this.renderer.toneMappingExposure = 1.08 * next.brightness;
      this.applyPixelRatio();
      this.renderer.shadowMap.enabled = !this.isSoftwareGl && next.graphics !== 'low';
    }
    if (this.bloomPass) {
      this.bloomPass.enabled = !this.isSoftwareGl && next.graphics !== 'low';
    }
    if (prevGraphics !== next.graphics && this.gameState === 'MENU') {
      this.loadMenuScene();
    }
    this.emitHUD();
  }

  private clearScene(): void {
    // Dispose geometries/materials of level objects (keep shared procedural textures!)
    const keepTextures = this.textures;
    while (this.scene.children.length > 0) {
      const child = this.scene.children[0];
      this.scene.remove(child);
      child.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((m) => {
            if (m && typeof m.dispose === 'function') {
              m.dispose();
            }
          });
        }
      });
    }
    void keepTextures;
    this.currentLevel = null;
    this.menuSceneObj = null;
    this.player = null;
    this.enemy = null;
  }

  private addSceneBaseRig(isLow: boolean): void {
    this.scene.add(this.hemiLight);
    this.moonLight.castShadow = !this.isSoftwareGl && !isLow;
    if (this.moonLight.castShadow) {
      this.moonLight.shadow.mapSize.set(1024, 1024);
      this.moonLight.shadow.camera.near = 2;
      this.moonLight.shadow.camera.far = 70;
      const d = 22;
      this.moonLight.shadow.camera.left = -d;
      this.moonLight.shadow.camera.right = d;
      this.moonLight.shadow.camera.top = d;
      this.moonLight.shadow.camera.bottom = -d;
      this.moonLight.shadow.bias = -0.0005;
      this.moonLight.shadow.normalBias = 0.02;
    }
    this.scene.add(this.moonLight);
    this.scene.add(this.moonLight.target);
    this.scene.add(this.rimLight);
    this.weather.attachToScene(this.scene, isLow);
  }

  public loadMenuScene(): void {
    if (!this.textures) return;
    this.clearScene();
    const isLow = this.settings.graphics === 'low';
    this.addSceneBaseRig(isLow);

    this.hemiLight.intensity = 0.65;
    this.moonLight.intensity = 0.9;

    const menuObj = buildMenuScene(this.scene, this.textures, isLow);
    this.menuSceneObj = menuObj;
    this.currentLevel = menuObj;
    this.weather.setConfig(this.scene, menuObj.weather);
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
    this.audio.setAmbienceMode('menu');

    if (this.renderer && !this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.cameraCtrl.camera);
    }
    this.emitHUD();
  }

  public startNewGame(): void {
    this.audio.init(this.settings);
    const initial = createInitialSave('prologue');
    // Preserve previously unlocked chapters if any
    const old = SaveManager.loadGame();
    if (old) {
      initial.unlockedChapters = Array.from(new Set([...old.unlockedChapters, 'prologue']));
    }
    SaveManager.saveGame(initial);
    this.loadFromSave(initial, true);
  }

  public continueGame(): void {
    this.audio.init(this.settings);
    const saved = SaveManager.loadGame();
    if (saved) {
      this.loadFromSave(saved, false);
    } else {
      this.startNewGame();
    }
  }

  public startChapter(chapterId: ChapterId): void {
    this.audio.init(this.settings);
    const fresh = createInitialSave(chapterId);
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
      this.startChapter(this.chapter);
    }
  }

  public restartChapter(): void {
    this.startChapter(this.chapter);
  }

  public pauseGame(): void {
    if (this.gameState === 'PLAYING') {
      this.gameState = 'PAUSED';
      this.input.clearAll();
      this.emitHUD();
    }
  }

  public resumeGame(): void {
    if (this.gameState === 'PAUSED') {
      this.gameState = 'PLAYING';
      this.emitHUD();
    }
  }

  public skipCutscene(): void {
    if (this.gameState === 'CUTSCENE' && this.activeCutscene) {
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
        this.audio.playPickup();
        this.showNotification({
          bn: 'হারিকেনে কেরোসিন তেল ভরা হয়েছে (+৫৫%)।',
          en: 'Refilled Hurricane Lantern with kerosene (+55%).',
        });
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

  private loadFromSave(save: SaveData, playOpeningCutscene: boolean): void {
    if (!this.textures) return;
    this.clearScene();
    const isLow = this.settings.graphics === 'low';
    this.addSceneBaseRig(isLow);

    this.chapter = save.chapter;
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
    this.rebuildCluesList();

    // Build level
    const deps = {
      scene: this.scene,
      textures: this.textures,
      collision: this.collision,
      isLowGraphics: isLow,
    };

    if (this.chapter === 'prologue') {
      this.currentLevel = buildPrologueLevel(deps);
      this.hemiLight.intensity = 1.05;
      this.moonLight.intensity = 1.3;
    } else if (this.chapter === 'chapter1') {
      this.currentLevel = buildChapter1Level(deps);
      this.hemiLight.intensity = 0.52;
      this.moonLight.intensity = 0.85;
      if (this.flags.unlockedBackDoor) {
        this.collision.setColliderActive('house_back_door', false);
      }
    } else {
      this.currentLevel = buildChapter2Level(deps);
      this.hemiLight.intensity = 0.56;
      this.moonLight.intensity = 0.92;
      if (this.flags.forestPathChosen !== 'none') {
        this.collision.setColliderActive('crossroads_fog_wall', false);
      }
      if (this.flags.unlockedForestGate) {
        this.collision.setColliderActive('forest_gate_collider', false);
      }
    }

    this.weather.setConfig(this.scene, this.currentLevel.weather);
    this.cameraCtrl.setBounds(this.currentLevel.cameraBounds);
    this.audio.setAmbienceMode(this.currentLevel.ambienceMode);

    // Spawn Arif
    const arifRig = createArifCharacter(this.textures);
    this.scene.add(arifRig.root);
    this.player = new PlayerController(arifRig);
    const spawnX = save.checkpointId.endsWith('_start') ? this.currentLevel.spawnPos.x : save.playerX;
    const spawnZ = save.checkpointId.endsWith('_start') ? this.currentLevel.spawnPos.z : save.playerZ;
    const groundY = this.collision.getGroundHeight(spawnX, spawnZ, 0.5);
    this.player.teleport(spawnX, groundY, spawnZ, 1);
    this.cameraCtrl.snapTo(spawnX, groundY, spawnZ);

    // Configure lantern & fear
    this.lantern.configure(
      this.inventoryIds.includes('lantern') || this.flags.gotLantern,
      save.lanternOn,
      save.lanternFuel,
    );
    this.fear.reset(save.fear);

    // Spawn Nishi enemy rig (active in Chapter 2, dormant otherwise)
    const nishiRig = createNishiCharacter();
    this.scene.add(nishiRig.root);
    this.enemy = new EnemyAI(nishiRig);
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
    } else {
      this.enemy.configure({ active: false, state: 'DORMANT', x: 0, z: -15 });
    }

    if (this.renderer && !this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.cameraCtrl.camera);
    }

    // Play intro cutscene or go straight into gameplay
    if (playOpeningCutscene && this.chapter === 'prologue') {
      this.startCutscene(
        {
          id: 'prologue_intro',
          lines: [
            {
              bn: '“কিছু ডাক কখনো উত্তর দিতে নেই...”',
              en: '"Some calls must never be answered..."',
            },
            {
              bn: 'সাত বছর পর দাদির চিঠি পেয়ে আরিফ ফিরে এসেছে তার পৈতৃক গ্রামে।',
              en: 'Seven years later, a desperate letter from his grandmother draws Arif back to his ancestral village.',
            },
          ],
          duration: 6.2,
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
    } else if (this.chapter === 'chapter1' && !this.flags.gotLantern) {
      this.gameState = 'PLAYING';
      this.queueDialogue([
        {
          speaker: { bn: 'অজানা কণ্ঠ (বাইরে থেকে)', en: 'Familiar Voice (Outside)' },
          text: { bn: '“আরিফ... দরজাটা খোল...”', en: '"Arif... open the door..."' },
          duration: 4.2,
          isWhisper: true,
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
      this.audio.playNishiVoice('আরিফ... দরজাটা খোল...', 0.75, this.settings.voiceVolume);
      this.emitHUD();
    } else if (this.chapter === 'chapter2' && save.checkpointId === 'chapter2_start') {
      this.gameState = 'PLAYING';
      this.queueDialogue([
        {
          speaker: { bn: 'আরিফ', en: 'Arif' },
          text: {
            bn: 'কাদায় ভেজা পায়ের ছাপগুলো এই বাঁশবনের ভেতর ঢুকেছে... সাবধানে এগোতে হবে। [C] চেপে লুকানো যায়।',
            en: 'The wet footprints lead deep into this bamboo forest... I must stay alert. Press [C] inside cover to hide.',
          },
          duration: 5.0,
        },
      ]);
      this.emitHUD();
    } else {
      this.gameState = 'PLAYING';
      this.emitHUD();
    }
  }

  private startCutscene(data: CutsceneData, onEnd: () => void): void {
    this.gameState = 'CUTSCENE';
    this.activeCutscene = data;
    this.onCutsceneEnd = onEnd;
    this.input.clearAll();
    this.emitHUD();
  }

  private saveCheckpoint(checkpointId: string): void {
    if (!this.player) return;
    this.checkpointId = checkpointId;
    const data: SaveData = {
      version: 1,
      timestamp: Date.now(),
      chapter: this.chapter,
      checkpointId,
      playerX: this.player.position.x,
      playerZ: this.player.position.z,
      lanternFuel: this.lantern.fuel,
      lanternOn: this.lantern.isOn,
      fear: this.fear.value,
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
      this.showNotification({
        bn: `সংগৃহীত: ${item.name.bn}`,
        en: `Collected: ${item.name.en}`,
      });
    }
  }

  private rebuildCluesList(): void {
    const list: LocalizedText[] = [];
    list.push({
      bn: 'দাদির সতর্কতা: রাতে কেউ নাম ধরে ডাকলে কখনো উত্তর দেবে না।',
      en: "Dadi's Warning: Never answer a voice calling your name in the night.",
    });
    if (this.flags.readDiary) {
      list.push({
        bn: 'ডায়েরির সূত্র: নিশি ভেজা কাদায় পায়ের ছাপ ফেলে না। চাবির প্রতীক—চাঁদ, বাঁশপাতা, বৃষ্টি।',
        en: 'Diary Clue: Nishi leaves no wet footprints in mud. Key symbols — Moon, Bamboo, Rain.',
      });
    }
    if (this.flags.examinedFootprints) {
      list.push({
        bn: 'ভেজা পায়ের ছাপ: বাড়ির পেছন থেকে ছাপগুলো সরাসরি বাঁশবনের ভেতরে গেছে।',
        en: 'Wet Footprints: Barefoot prints lead from the backyard straight into the bamboo forest.',
      });
    }
    if (this.flags.foundMayaPhoto) {
      list.push({
        bn: 'মায়ার ছবি: “ডাক শুনলে তাকিও না, শুধু কাদার ছাপ দেখো।”',
        en: 'Maya’s Photo: "Do not look when called—follow only the tracks in the mud."',
      });
    }
    this.clues = list;
  }

  private showNotification(msg: LocalizedText): void {
    this.notification = msg;
    this.notificationTimer = 3.2;
    this.emitHUD();
  }

  private queueDialogue(lines: DialogueLine[]): void {
    this.dialogueQueue.push(...lines);
    if (!this.activeDialogue) {
      this.advanceDialogue();
    }
  }

  private advanceDialogue(): void {
    if (this.dialogueQueue.length === 0) {
      this.activeDialogue = null;
      this.dialogueTimer = 0;
      this.emitHUD();
      return;
    }
    const next = this.dialogueQueue.shift()!;
    this.activeDialogue = next;
    this.dialogueTimer = next.duration ?? 4.0;
    if (next.isWhisper) {
      this.audio.playNishiVoice(next.text.bn, next.pan ?? 0, this.settings.voiceVolume);
    }
    this.emitHUD();
  }

  public resolveVoiceChoice(action: 'answer' | 'ignore' | 'investigate' | 'hide' | 'follow'): void {
    if (!this.voiceEncounter) return;
    const enc = this.voiceEncounter;
    this.voiceEncounter = null;

    if (action === 'answer' || action === 'follow') {
      this.flags.answeredNishiCount += 1;
      this.fear.addSpike(28);
      this.audio.playStinger();
      this.cameraCtrl.addShake(0.65);
      this.weather.triggerLightning(this.settings.reducedFlashing);
      this.audio.playThunder();
      this.player?.triggerLookBehind();

      if (this.chapter === 'chapter2' && this.enemy && this.player) {
        this.enemy.alertTo(this.player.position.x, this.player.position.z, false);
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
            bn: 'দাদির কথা ঠিক... উত্তর না দিলে ও কাছে আসতে পারে না।',
            en: 'Dadi was right... if I do not answer, it cannot claim me.',
          },
          duration: 3.8,
        },
      ]);
    } else if (action === 'investigate') {
      this.fear.addSpike(10);
      this.queueDialogue([
        {
          speaker: { bn: 'আরিফ', en: 'Arif' },
          text: {
            bn: 'সরাসরি দরজা খুলব না। আগে জানালা দিয়ে বাইরে দেখে নিই এবং প্রমাণ খুঁজি।',
            en: 'I will not open the door blindly. Let me check the window and look for clues first.',
          },
          duration: 4.0,
        },
      ]);
    }

    this.emitHUD();
  }

  public solvePuzzle(puzzleId: ActivePuzzle['id'], choice: string): { success: boolean; feedback: LocalizedText } {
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
          bn: 'চিহ্নগুলো মেলেনি। দাদির ডায়েরিতে লেখা তিন প্রতীকের কথা মনে করো (চাঁদ · বাঁশপাতা · বৃষ্টি)।',
          en: 'The seal did not budge. Recall the three symbols in Dadi’s diary (Moon · Bamboo · Rain).',
        },
      };
    }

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
        if (this.enemy) {
          this.enemy.configure({
            active: true,
            state: 'STALKING',
            x: 34,
            z: -5.5,
            patrolMinX: 12,
            patrolMaxX: 54,
          });
        }
        this.emitHUD();
        return {
          success: true,
          feedback: { bn: 'সঠিক পথ নির্বাচন করেছ!', en: 'You chose the true path!' },
        };
      } else if (choice === 'voice') {
        this.flags.answeredNishiCount += 1;
        this.fear.addSpike(26);
        this.audio.playStinger();
        this.cameraCtrl.addShake(0.6);
        this.weather.triggerLightning(this.settings.reducedFlashing);
        this.audio.playNishiVoice('ভুল পথ বেছে নিয়েছ আরিফ...', -0.7, this.settings.voiceVolume);
        return {
          success: false,
          feedback: {
            bn: 'সেটা নিশির ফাঁদ ছিল! কুয়াশায় পথ বন্ধ হয়ে গেছে। ডায়েরির প্রমাণ মনে করো।',
            en: 'That voice was Nishi’s trap! The mist closes in. Trust the physical evidence from the diary.',
          },
        };
      } else {
        // Broken lantern decoy path yields Maya's photo if not yet found
        if (!this.flags.foundMayaPhoto) {
          this.flags.foundMayaPhoto = true;
          this.addItem('maya_photo');
          this.lantern.addFuel(30);
          this.rebuildCluesList();
        }
        return {
          success: false,
          feedback: {
            bn: 'ভাঙা লণ্ঠনের পাশে মায়ার ছেঁড়া ছবি ও তেল পাওয়া গেছে, কিন্তু সামনে বাঁশঝাড় বন্ধ। ছবিটির লেখা পড়ো ও সঠিক পথ বেছে নাও।',
            en: 'You found Maya’s torn photograph & extra kerosene by the broken lantern, but the path ahead is blocked. Choose the true trail.',
          },
        };
      }
    }

    if (puzzleId === 'gate_lock') {
      if (choice === 'unlock') {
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

        // Start climactic playable chase!
        if (this.enemy && this.player) {
          this.enemy.startChase(this.player.position.x - 10.5);
        }
        this.queueDialogue([
          {
            speaker: { bn: 'নিশি', en: 'Nishi' },
            text: {
              bn: '“পালাবি কোথায় আরিফ?!”',
              en: '"Where will you run, Arif?!"',
            },
            duration: 3.4,
            isWhisper: true,
            pan: -0.9,
          },
          {
            speaker: { bn: 'আরিফ', en: 'Arif' },
            text: {
              bn: 'ও পেছনে আসছে! দৌড়াও [Shift + D], বাঁশের গুঁড়ি টপকে [Space] সাঁকো পার হয়ে আলোর ঘরে পৌঁছাও!',
              en: 'It’s right behind me! SPRINT [Shift + D], JUMP [Space] over fallen bamboo, and cross the bridge to the lit sanctuary!',
            },
            duration: 5.5,
          },
        ]);
        this.emitHUD();
        return {
          success: true,
          feedback: { bn: 'ফটক খুলেছে—দৌড়াও!', en: 'Gate unlocked—RUN!' },
        };
      }
    }

    return { success: false, feedback: { bn: 'চেষ্টা চালিয়ে যাও।', en: 'Keep searching.' } };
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
        this.audio.playPickup();

        this.queueDialogue([
          {
            speaker: { bn: 'দাদি', en: 'Grandmother (Dadi)' },
            text: {
              bn: '“আরিফ ভাই, তুই এসেছিস! এই হারিকেনটা তোর কাছে রাখ। আর একটা কথা কখনো ভুলিস না—”',
              en: '"Arif, my dear, you came! Keep this hurricane lantern close. And never forget one thing—"',
            },
            duration: 4.2,
          },
          {
            speaker: { bn: 'দাদি', en: 'Grandmother (Dadi)' },
            text: {
              bn: '“রাতে কেউ নাম ধরে ডাকলে উত্তর দিবি না।”',
              en: '"If anyone calls your name in the night, do not answer."',
            },
            duration: 4.4,
          },
        ]);

        // After Dadi's warning, smoothly fade into the cinematic Title Card and transition to Chapter 1
        window.setTimeout(() => {
          if (this.disposed || this.chapter !== 'prologue' || this.gameState !== 'PLAYING') return;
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
              duration: 5.6,
              elapsed: 0,
            },
            () => {
              this.startChapter('chapter1');
            },
          );
        }, 7200);
        break;
      }

      // ===== CHAPTER 1 =====
      case 'ch1_lantern': {
        this.flags.gotLantern = true;
        this.addItem('lantern');
        this.lantern.configure(true, false, 70);
        this.tryLightLanternIfReady();
        break;
      }

      case 'ch1_matches': {
        this.flags.gotMatches = true;
        this.addItem('matches');
        this.tryLightLanternIfReady();
        break;
      }

      case 'ch1_kerosene': {
        this.flags.gotKerosene = true;
        this.addItem('kerosene');
        this.lantern.addFuel(35);
        this.tryLightLanternIfReady();
        break;
      }

      case 'ch1_window': {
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
      }

      case 'ch1_diary': {
        this.flags.readDiary = true;
        if (!this.inventoryIds.includes('old_diary')) {
          this.addItem('old_diary');
        }
        this.rebuildCluesList();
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
      }

      case 'ch1_clay_pots': {
        this.activePuzzle = {
          id: 'clay_pot_key',
          title: { bn: 'মাটির কলসের গোপন চিহ্ন', en: 'Clay Pot Symbol Seal' },
          subtitle: {
            bn: 'দাদির ডায়েরি অনুযায়ী সঠিক তিনটি প্রতীক সাজিয়ে চাবিটি বের করো।',
            en: 'Align the three folklore symbols from Dadi’s diary to open the hidden compartment.',
          },
          hint: {
            bn: 'সূত্র: “চাঁদ · বাঁশপাতা · বৃষ্টি” (ডায়েরিটি [Tab] চেপে আবার পড়তে পারো)।',
            en: 'Hint: "Moon · Bamboo · Rain" (Press [Tab] anytime to re-read the Diary).',
          },
        };
        this.emitHUD();
        break;
      }

      case 'ch1_back_door': {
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
      }

      case 'ch1_footprints': {
        this.flags.examinedFootprints = true;
        this.rebuildCluesList();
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
      }

      case 'ch1_forest_gate': {
        this.unlockedChapters = Array.from(new Set([...this.unlockedChapters, 'prologue', 'chapter1', 'chapter2']));
        this.saveCheckpoint('chapter1_complete');
        this.chapterSummary = {
          chapter: 'chapter1',
          answeredCalls: this.flags.answeredNishiCount,
          ignoredCalls: this.flags.ignoredNishiCount,
          cluesFound: this.clues.length,
          nextChapter: 'chapter2',
        };
        this.gameState = 'CHAPTER_COMPLETE';
        this.input.clearAll();
        this.emitHUD();
        break;
      }

      // ===== CHAPTER 2 =====
      case 'ch2_broken_lantern': {
        this.flags.foundMayaPhoto = true;
        this.addItem('maya_photo');
        this.lantern.addFuel(35);
        this.rebuildCluesList();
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
      }

      case 'ch2_crossroads': {
        this.audio.playNishiVoice('আরিফ... এদিকে আয়... আমি মায়া...', 0.7, this.settings.voiceVolume);
        this.activePuzzle = {
          id: 'forest_crossroads',
          title: { bn: 'বাঁশবনের তিন রাস্তার ধাঁধা', en: 'The Three-Path Crossroads' },
          subtitle: {
            bn: 'ঘন কুয়াশায় তিনটি পথ ভাগ হয়েছে। পূর্বের প্রমাণ ব্যবহার করে সঠিক পথ বেছে নাও।',
            en: 'Three trails split into the dense fog. Use your discovered evidence to choose the safe route.',
          },
          hint: {
            bn: 'সূত্র: ডায়েরি অনুযায়ী নিশি কাদায় পায়ের ছাপ ফেলে না, শুধু চেনা কণ্ঠে ডাকে।',
            en: 'Hint: According to Dadi’s diary, Nishi leaves no wet footprints—it only lures you with familiar voices.',
          },
        };
        this.emitHUD();
        break;
      }

      case 'ch2_kerosene': {
        const kMesh = this.currentLevel?.dynamicObjects?.kerosenePickup;
        if (kMesh) kMesh.visible = false;
        this.lantern.addFuel(50);
        this.audio.playPickup();
        this.showNotification({
          bn: 'কেরোসিন সংগ্রহ করে হারিকেন পূর্ণ করা হয়েছে (+৫০%)।',
          en: 'Collected kerosene bottle (+50% Lantern Fuel).',
        });
        break;
      }

      case 'ch2_gate_key': {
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
      }

      case 'ch2_forest_gate': {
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
            hint: {
              bn: 'Shift চেপে দৌড়াও এবং Space চেপে পড়ে থাকা বাঁশের গুঁড়ি টপকে যাও।',
              en: 'Hold Shift to sprint and press Space to jump over fallen bamboo logs.',
            },
          };
          this.emitHUD();
        }
        break;
      }

      case 'ch2_sanctuary_door': {
        this.flags.escapedForest = true;
        this.saveCheckpoint('chapter2_complete');
        this.audio.playPickup();
        this.fear.reset(0);

        // Compute ending trajectory based on player's choices & clues!
        let ending: EndingInfo;
        if (this.flags.answeredNishiCount === 0 && this.flags.foundMayaPhoto) {
          ending = {
            type: 'secret',
            title: { bn: 'ভুলে যাওয়া সত্য (গোপন অধ্যায় উন্মুক্ত)', en: 'The Forgotten Truth (Secret Path)' },
            description: {
              bn: 'তুমি একবারও নিশির ডাকে সাড়া দাওনি এবং মায়ার ছবিটি খুঁজে পেয়েছ। আলোতে দাঁড়িয়ে আরিফ বুঝতে পারে—মায়া আজও পুকুরপাড়ের ওপারে কোনো গোপন সত্য রেখে গেছে।',
              en: 'You resisted every deceptive call and recovered Maya’s hidden photograph. Beneath the sanctuary lanterns, Arif realizes Maya left a trail leading toward the Silent Pond.',
            },
            epilogue: {
              bn: 'দূরে ভোরের প্রথম আলো ফুটছে... নিশির ছায়া বাঁশবনে মিলিয়ে গেল। পরবর্তী পর্ব: অধ্যায় ৩ — নিঃশব্দ পুকুর।',
              en: 'Pale pre-dawn light breaks beyond the trees as Nishi dissolves into mist. To be continued in Chapter 3 — The Silent Pond.',
            },
          };
        } else if (this.flags.answeredNishiCount >= 2) {
          ending = {
            type: 'bad',
            title: { bn: 'অভিশপ্ত প্রতিধ্বনি (অন্ধকার পরিণতি)', en: 'The Echoing Call (Dark Path)' },
            description: {
              bn: 'তুমি নিরাপদ ঘরে পৌঁছালেও রাতের অন্ধকারে বারবার নিশির ডাকে সাড়া দিয়েছ। হারিকেনের আলো কেঁপে ওঠে—বাইরে থেকে এখন তোমার নিজের কণ্ঠ শোনা যাচ্ছে।',
              en: 'Though you reached the watch-shed, answering Nishi’s calls bound its curse to you. The lantern trembles—outside in the rain, a voice identical to your own begins calling.',
            },
            epilogue: {
              bn: '“আরিফ... ভেতরে কে আছো?...” — কখনো অন্ধকারের ডাকের উত্তর দিতে নেই।',
              en: '"Arif... who is inside?..." — Whatever you hear, never answer.',
            },
          };
        } else {
          ending = {
            type: 'good',
            title: { bn: 'নতুন ভোরের পথে (বেঁচে ফেরা)', en: 'Toward a New Dawn (Survivor)' },
            description: {
              bn: 'বাঁশের সাঁকো পার হয়ে আরিফ আলোর আশ্রয়ে পৌঁছেছে। নিশি পেছনের অন্ধকারে থেমে যেতে বাধ্য হয়েছে।',
              en: 'Crossing the creaking bamboo bridge, Arif reaches the sanctuary lanterns. Driven back by the amber light, Nishi retreats into the storm.',
            },
            epilogue: {
              bn: 'তুমি বাঁশবনের অভিশাপ থেকে বেঁচে ফিরেছ। মায়ার অন্তর্ধানের রহস্য এখন নিঃশব্দ পুকুরের তীরে অপেক্ষা করছে।',
              en: 'You survived the Shadow of the Bamboo Forest. The mystery of Maya’s disappearance awaits at the Silent Pond.',
            },
          };
        }

        this.endingInfo = ending;
        this.chapterSummary = {
          chapter: 'chapter2',
          answeredCalls: this.flags.answeredNishiCount,
          ignoredCalls: this.flags.ignoredNishiCount,
          cluesFound: this.clues.length,
          nextChapter: null,
        };
        this.gameState = 'ENDING';
        this.input.clearAll();
        this.emitHUD();
        break;
      }
    }
    this.emitHUD();
  }

  private tryLightLanternIfReady(): void {
    if (this.flags.gotLantern && this.flags.gotMatches && !this.flags.lanternLit) {
      this.flags.lanternLit = true;
      this.lantern.configure(true, true, Math.max(75, this.lantern.fuel));
      this.audio.playLanternToggle(true);
      this.showNotification({
        bn: 'হারিকেন জ্বালানো হয়েছে! [F] চেপে জ্বালানো বা নেভানো যাবে।',
        en: 'Hurricane Lantern lit! Press [F] anytime to toggle.',
      });

      // Trigger signature Nishi Voice Encounter #1 right after lighting the lantern!
      window.setTimeout(() => {
        if (this.disposed || this.chapter !== 'chapter1' || this.gameState !== 'PLAYING') return;
        if (this.triggeredEvents.has('ch1_voice_1')) return;
        this.triggeredEvents.add('ch1_voice_1');
        this.audio.playNishiVoice('আরিফ... আমি মায়া... দরজাটা খুলে দে...', 0.8, this.settings.voiceVolume);
        this.voiceEncounter = {
          id: 'ch1_maya_door',
          caller: { bn: 'দরজার বাইরে থেকে চেনা কণ্ঠ', en: 'Familiar Voice at the Door' },
          line: {
            bn: '“আরিফ... আমি মায়া... বৃষ্টিতে ভিজছি, দরজাটা খুলে দে...”',
            en: '"Arif... it’s Maya... I’m freezing in the rain, please open the door..."',
          },
          direction: 'right',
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

    // Chapter 2 mid-forest eerie silence & Nishi voice from behind
    if (this.chapter === 'chapter2') {
      if (px > -18 && !this.triggeredEvents.has('ch2_voice_behind')) {
        this.triggeredEvents.add('ch2_voice_behind');
        this.audio.setAmbienceMode('silence');
        this.player.triggerLookBehind();
        this.audio.playNishiVoice('তুই আমাকে চিনতে পারছিস না? পেছনে তাকাস না...', -0.85, this.settings.voiceVolume);

        this.voiceEncounter = {
          id: 'ch2_voice_1',
          caller: { bn: 'পেছনের বাঁশঝাড় থেকে ফিসফিসানি', en: 'Whisper from Behind the Bamboo' },
          line: {
            bn: '“তুই আমাকে চিনতে পারছিস না? আরিফ... পেছনে তাকাস না...”',
            en: '"Don’t you recognize me? Arif... don’t look behind you..."',
          },
          direction: 'behind',
          isTrap: true,
          choices: [
            { id: 'v1', label: { bn: 'পেছনে ঘুরে ডাক দাও', en: 'Turn Back and Answer' }, action: 'answer' },
            { id: 'v2', label: { bn: 'উত্তর না দিয়ে চুপচাপ সামনে হাঁটো', en: 'Ignore and Keep Moving' }, action: 'ignore' },
          ],
        };

        window.setTimeout(() => {
          if (!this.disposed && this.chapter === 'chapter2') {
            this.audio.setAmbienceMode('forest');
          }
        }, 5500);
        this.emitHUD();
      }

      // Auto-complete chase if player runs all the way into sanctuary veranda (x > 100.5)
      if (px > 100.5 && this.flags.unlockedForestGate && !this.flags.escapedForest) {
        this.handleInteract('ch2_sanctuary_door');
      }
    }
  }

  private getCurrentObjective(): LocalizedText {
    if (this.chapter === 'prologue') {
      if (!this.flags.spokeToBoatman) {
        return { bn: 'নদীর ঘাটে বুড়ো মাঝির সাথে কথা বলো।', en: 'Speak with the old boatman at the pier.' };
      }
      return {
        bn: 'বাঁশের সাঁকো পার হয়ে দাদির বাড়িতে পৌঁছাও।',
        en: 'Cross the bamboo bridge and reach Grandmother’s house.',
      };
    }

    if (this.chapter === 'chapter1') {
      if (!this.flags.gotLantern) {
        return { bn: 'টেবিল থেকে হারিকেনটি খুঁজে নাও।', en: 'Find the hurricane lantern on the wooden table.' };
      }
      if (!this.flags.gotMatches) {
        return { bn: 'তাক থেকে দেশলাইয়ের বাক্স খুঁজে হারিকেন জ্বালাও।', en: 'Find the matchbox on the shelf to light the lantern.' };
      }
      if (!this.flags.readDiary) {
        return { bn: 'জানালা পরীক্ষা করো এবং দাদির পুরোনো ডায়েরি পড়ো।', en: 'Check the window and read Dadi’s old diary.' };
      }
      if (!this.flags.foundBackyardKey) {
        return { bn: 'মাটির কলসের গোপন চিহ্ন মিলিয়ে পেছনের দরজার চাবি বের করো।', en: 'Solve the clay pot seal to find the backyard key.' };
      }
      if (!this.flags.unlockedBackDoor) {
        return { bn: 'চাবি দিয়ে পেছনের কাঠের দরজা খোলো।', en: 'Unlock the rear wooden door with the key.' };
      }
      if (!this.flags.examinedFootprints) {
        return { bn: 'বাড়ির পেছনের কাদায় ভেজা পায়ের ছাপ পরীক্ষা করো।', en: 'Inspect the wet footprints in the muddy backyard.' };
      }
      return { bn: 'পায়ের ছাপ অনুসরণ করে বাঁশবনের পথে প্রবেশ করো।', en: 'Follow the wet footprints into the bamboo forest.' };
    }

    // Chapter 2
    if (this.flags.forestPathChosen === 'none') {
      return {
        bn: 'তিন রাস্তার মোড়ে প্রমাণ মিলিয়ে সঠিক পথ খুঁজে বের করো।',
        en: 'Examine the three-path crossroads and choose the true trail.',
      };
    }
    if (!this.flags.foundGateKey) {
      return {
        bn: 'নিশিকে এড়িয়ে ([C] চেপে লুকিয়ে) পরিত্যক্ত চায়ের দোকানের পাশে ফটকের চাবি খোঁজো।',
        en: 'Evade Nishi (Crouch [C] in cover) and find the gate key near the tea stall.',
      };
    }
    if (!this.flags.unlockedForestGate) {
      return {
        bn: 'বাঁশবনের তালাবদ্ধ ফটকটি খোলো।',
        en: 'Unlock the padlocked bamboo forest gate ahead.',
      };
    }
    return {
      bn: 'দৌড়াও! [Shift] + [Space] দিয়ে বাধা টপকে বাঁশের সাঁকো পার হয়ে আলোর ঘরে পৌঁছাও!',
      en: 'RUN! Sprint [Shift], jump [Space] over fallen bamboo, and cross the bridge to the lit shed!',
    };
  }

  private getNearbyInteractable(): InteractableHint | null {
    if (!this.player || !this.currentLevel || this.voiceEncounter || this.activePuzzle) return null;
    let closest: InteractableHint | null = null;
    let bestDist = Infinity;

    for (const item of this.currentLevel.interactables) {
      if (!item.isAvailable(this.flags, this.inventoryIds)) continue;
      const d = Math.hypot(
        this.player.position.x - item.position.x,
        this.player.position.z - item.position.z,
      );
      if (d <= item.radius && d < bestDist) {
        bestDist = d;
        closest = {
          id: item.id,
          label: item.label,
          canInteract: true,
        };
      }
    }
    return closest;
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    this.elapsed += dt;

    // Adaptive performance guard on hardware GPUs
    if (!this.isSoftwareGl && this.gameState === 'PLAYING' && this.settings.graphics !== 'low') {
      if (rawDt > 0.052) {
        this.lowFpsTimer += dt;
        if (this.lowFpsTimer > 4.5) {
          this.lowFpsTimer = 0;
          this.fpsLowWarning = true;
          this.updateSettings({ ...this.settings, graphics: 'low' });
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

    // Notification decay
    if (this.notificationTimer > 0) {
      this.notificationTimer -= dt;
      if (this.notificationTimer <= 0) {
        this.notification = null;
        this.emitHUD();
      }
    }

    // Menu animated background
    if (this.gameState === 'MENU' && this.menuSceneObj) {
      this.weather.update(dt, 0, this.elapsed, this.settings.reducedFlashing);
      if (this.weather.justStruckLightning) {
        this.menuSceneObj.revealSilhouette(1.0);
        this.audio.playThunder();
      }
      this.menuSceneObj.foliage?.update(this.elapsed, this.weather.config.windStrength);
      this.menuSceneObj.update?.(dt, this.elapsed, new THREE.Vector3(), this.flags);
      this.cameraCtrl.camera.position.copy(this.menuSceneObj.menuCameraPos);
      this.cameraCtrl.camera.lookAt(this.menuSceneObj.menuCameraLook);
      this.audio.update(dt, 0);
      this.input.endFrame();
      return;
    }

    // Cutscene progression
    if (this.gameState === 'CUTSCENE' && this.activeCutscene) {
      this.activeCutscene.elapsed += dt;
      this.weather.update(dt, this.player?.position.x ?? 0, this.elapsed, this.settings.reducedFlashing);
      this.currentLevel?.foliage?.update(this.elapsed, this.weather.config.windStrength);
      if (input.jumpJustPressed || input.interactJustPressed) {
        this.skipCutscene();
      } else if (this.activeCutscene.elapsed >= this.activeCutscene.duration) {
        this.skipCutscene();
      }
      this.input.endFrame();
      return;
    }

    // Pause / Inventory toggles during gameplay
    if (this.gameState === 'PLAYING') {
      if (input.pauseJustPressed) {
        if (this.activePuzzle) {
          this.closePuzzle();
        } else {
          this.pauseGame();
        }
        this.input.endFrame();
        return;
      }
      if (input.inventoryJustPressed && !this.activePuzzle && !this.voiceEncounter) {
        this.onOpenInventory();
        this.input.endFrame();
        return;
      }
    } else if (this.gameState === 'PAUSED') {
      if (input.pauseJustPressed) {
        this.resumeGame();
      }
      this.input.endFrame();
      return;
    } else {
      this.input.endFrame();
      return;
    }

    // Active gameplay loop
    if (!this.player || !this.currentLevel) {
      this.input.endFrame();
      return;
    }

    const modalBlocking = Boolean(this.activePuzzle || this.voiceEncounter);

    // Dialogue timer
    if (this.activeDialogue) {
      this.dialogueTimer -= dt;
      if (this.dialogueTimer <= 0) {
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
        this.audio.playLanternToggle(nowOn);
        this.emitHUD();
      }
    }

    // Update Player
    const stepAudio = this.player.update(dt, input, this.collision, {
      hasLantern: this.lantern.hasLantern,
      lanternOn: this.lantern.isOn,
      fear: this.fear.value,
      canMove: !modalBlocking,
    });
    if (input.jumpJustPressed) {
      this.input.consumeJumpBuffer();
    }

    if (stepAudio === 'step') {
      const px = this.player.position.x;
      const onWood = this.currentLevel.woodZones.some((z) => px >= z.minX && px <= z.maxX);
      this.audio.playFootstep(onWood, this.player.isRunning);
    }

    // Check safe zone
    const px = this.player.position.x;
    const inSafeZone = this.currentLevel.safeZones.some((z) => px >= z.minX && px <= z.maxX);

    // Update Enemy AI
    let enemyDist = 999;
    if (this.enemy) {
      this.enemy.update(dt, {
        playerPos: this.player.position,
        playerNoise: this.player.noiseLevel,
        playerLanternOn: this.lantern.isOn,
        playerHiding: this.player.isHiding,
        inSafeZone,
      });
      enemyDist = this.enemy.getDistanceTo(this.player.position);

      if (this.enemy.caughtPlayer) {
        this.audio.playStinger();
        this.audio.playNishiVoice('তুমি ভুল ডাকের উত্তর দিয়েছ...', 0, this.settings.voiceVolume);
        this.gameState = 'DEAD';
        this.input.clearAll();
        this.emitHUD();
        this.input.endFrame();
        return;
      }
    }

    // Update Lantern with supernatural proximity flicker
    this.lantern.supernaturalFlicker =
      this.enemy && this.enemy.active && enemyDist < 18 ? Math.max(0, 1 - enemyDist / 18) : 0;
    this.lantern.update(dt, this.player.rig.lanternRig, this.settings.brightness, this.settings.reducedFlashing);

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

    // Update weather & follow moonlight shadow frustum with player X
    this.weather.update(dt, px, this.elapsed, this.settings.reducedFlashing);
    if (this.weather.justStruckLightning) {
      this.audio.playThunder();
      this.cameraCtrl.addShake(0.22);
    }
    this.moonLight.position.set(px - 14, 24, 14);
    this.moonLight.target.position.set(px, 0, 0);

    // Update level objects & foliage
    this.currentLevel.foliage?.update(this.elapsed, this.weather.config.windStrength);
    this.currentLevel.update?.(dt, this.elapsed, this.player.position, this.flags);

    // Interactables & Story Triggers
    this.nearbyInteractable = this.getNearbyInteractable();
    if (!modalBlocking && input.interactJustPressed && this.nearbyInteractable) {
      this.handleInteract(this.nearbyInteractable.id);
    }
    this.checkStoryTriggers();

    // Update Camera
    this.cameraCtrl.update(dt, this.player.position, this.player.facingDir, {
      isChased: Boolean(this.enemy && this.enemy.state === 'CHASING'),
      fear: this.fear.value,
      cameraShakeEnabled: this.settings.cameraShake,
    });

    // Ambient soundscape updates
    this.audio.update(dt, this.fear.value);

    // Throttled HUD sync (~10 Hz) so React stays ultra-light
    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.1) {
      this.hudSyncTimer = 0;
      this.emitHUD();
    }

    this.input.endFrame();
  }

  private renderFrame(): void {
    if (!this.renderer) return;
    if (!this.isSoftwareGl && this.composer && this.settings.graphics !== 'low') {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.cameraCtrl.camera);
    }
  }

  private emitHUD(): void {
    const items = this.inventoryIds
      .map((id) => ITEM_CATALOG[id])
      .filter((item): item is NonNullable<typeof item> => Boolean(item));

    this.onHUDUpdate({
      gameState: this.gameState,
      chapter: this.chapter,
      objective: this.getCurrentObjective(),
      fear: Math.round(this.fear.value),
      lanternFuel: Math.round(this.lantern.fuel),
      lanternOn: this.lantern.isOn,
      hasLantern: this.lantern.hasLantern,
      isHiding: this.player?.isHiding ?? false,
      isCrouching: this.player?.isCrouching ?? false,
      enemyState: this.enemy?.state ?? 'DORMANT',
      enemyDistance: this.enemy && this.player ? this.enemy.getDistanceTo(this.player.position) : 999,
      nearbyInteractable: this.nearbyInteractable,
      dialogue: this.activeDialogue,
      voiceEncounter: this.voiceEncounter,
      activePuzzle: this.activePuzzle,
      cutscene: this.activeCutscene ? { ...this.activeCutscene } : null,
      inventory: items,
      clues: [...this.clues],
      flags: { ...this.flags },
      notification: this.notification,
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
    if (this.composer) {
      this.composer.setSize(w, h);
    }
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
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.onResizeBound);
    document.removeEventListener('visibilitychange', this.onVisibilityBound);
    this.input.dispose();
    this.audio.dispose();
    this.clearScene();
    this.textures?.dispose();
    this.composer?.dispose();
    this.renderer?.dispose();
  }
}
