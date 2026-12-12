import * as THREE from 'three';
import { ChapterId, LocalizedText } from './types';

export type HorrorEventType =
  | 'shadow_cross'
  | 'phantom_silhouette'
  | 'echo_footsteps'
  | 'sudden_silence'
  | 'lantern_malfunction'
  | 'distant_whisper'
  | 'door_knock'
  | 'window_rattle'
  | 'school_bell'
  | 'child_laughter'
  | 'distant_dog'
  | 'bamboo_sway_gust';

export interface HorrorDirectorEvent {
  type: HorrorEventType;
  pan: number;
  whisperText?: LocalizedText;
  flashNote?: LocalizedText;
  fearDelta: number;
}

const AMBIENT_WHISPERS: LocalizedText[] = [
  { bn: '“আরিফ... আমি এখানে।”', en: '"Arif... I am right here."' },
  { bn: '“তুই আমাকে ফেলে চলে গেলি কেন?”', en: '"Why did you leave me behind?"' },
  { bn: '“আমি তোকে কতদিন ধরে খুঁজছি...”', en: '"I have been searching for you for so long..."' },
  { bn: '“হারিকেনটা নিভিয়ে ফেল... আমি ভয় পাচ্ছি।”', en: '"Put out the lantern... I am afraid."' },
  { bn: '“একবার পেছনে তাকিয়ে দেখ।”', en: '"Look behind you, just once."' },
  { bn: '“আমার গলা চিনতে পারছিস না?”', en: '"Don’t you recognize my voice?"' },
  { bn: '“বাড়ি চলে আয়, বাবা।”', en: '"Come home, my child."' },
  { bn: '“ওটা আমি না, আরিফ...”', en: '"That is not me, Arif..."' },
];

/**
 * Modular Psychological Horror Director:
 * Builds dread through pacing, quiet periods, cooldowns, and context-sensitive
 * supernatural anomalies—including a 3D phantom silhouette that appears in the mist
 * and vanishes the moment lightning fades or the player approaches.
 */
export class HorrorDirector {
  private phantomMesh: THREE.Group | null = null;
  private phantomMat: THREE.MeshBasicMaterial | null = null;
  private phantomEyeMat: THREE.MeshBasicMaterial | null = null;
  private phantomTimer = 0;
  private phantomDuration = 2.8;
  private shadowMesh: THREE.Mesh | null = null;
  private shadowMat: THREE.MeshBasicMaterial | null = null;
  private shadowVelX = 0;
  private shadowTimer = 0;
  private shadowDuration = 1.15;

  private cooldown = 11;
  private quietPhaseTimer = 0;
  private lastStopTimer = 0;
  private echoStepPending = false;
  private echoStepTimer = 0;
  private sessionSeed = Math.floor(Math.random() * 997);
  private eventCounter = 0;

  public resetForChapter(scene: THREE.Scene, chapter: ChapterId, nightmareMode: boolean): void {
    this.cooldown = chapter === 'prologue' ? 22 : nightmareMode ? 8 : 13;
    this.quietPhaseTimer = 0;
    this.phantomTimer = 0;
    this.shadowTimer = 0;
    this.echoStepPending = false;

    // Build reusable eerie phantom silhouette (appears among bamboo/ruins then vanishes!)
    const g = new THREE.Group();
    const darkMat = new THREE.MeshBasicMaterial({
      color: 0x05070a,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.phantomMat = darkMat;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, 2.35, 8), darkMat);
    body.position.y = 1.18;
    g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), darkMat);
    head.position.y = 2.48;
    g.add(head);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xcbe4ff, transparent: true, opacity: 0 });
    this.phantomEyeMat = eyeMat;
    for (const ex of [-0.045, 0.045]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 5, 5), eyeMat);
      eye.position.set(ex, 2.5, 0.14);
      g.add(eye);
    }
    g.visible = false;
    scene.add(g);
    this.phantomMesh = g;

    // Fast crossing shadow strip behind the player
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x030406,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.shadowMat = shadowMat;
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.6), shadowMat);
    shadow.visible = false;
    scene.add(shadow);
    this.shadowMesh = shadow;
  }

  public update(
    dt: number,
    params: {
      chapter: ChapterId;
      playerPos: THREE.Vector3;
      playerSpeed: number;
      fear: number;
      lanternOn: boolean;
      inSafeZone: boolean;
      enemyChasing: boolean;
      nightmareMode: boolean;
      reducedHorrorIntensity?: boolean;
      suppressDuringDialogue?: boolean;
      isHiding?: boolean;
    },
  ): HorrorDirectorEvent | null {
    // Animate active phantom silhouette with organic fade-in / fade-out (dissolves if player approaches!)
    if (this.phantomMesh && this.phantomTimer > 0) {
      this.phantomTimer -= dt;
      const dist = Math.hypot(
        params.playerPos.x - this.phantomMesh.position.x,
        params.playerPos.z - this.phantomMesh.position.z,
      );
      if (this.phantomTimer <= 0 || dist < 6.5) {
        this.phantomMesh.visible = false;
        this.phantomTimer = 0;
        if (this.phantomMat) this.phantomMat.opacity = 0;
        if (this.phantomEyeMat) this.phantomEyeMat.opacity = 0;
      } else {
        const life = 1 - this.phantomTimer / this.phantomDuration;
        const env = Math.sin(THREE.MathUtils.clamp(life, 0, 1) * Math.PI);
        const distFade = THREE.MathUtils.clamp((dist - 6.5) / 3.5, 0, 1);
        if (this.phantomMat) this.phantomMat.opacity = 0.72 * env * distFade;
        if (this.phantomEyeMat) this.phantomEyeMat.opacity = 0.85 * env * distFade;
      }
    }

    // Animate crossing background shadow with smooth entrance/exit fade
    if (this.shadowMesh && this.shadowTimer > 0) {
      this.shadowTimer -= dt;
      this.shadowMesh.position.x += this.shadowVelX * dt;
      if (this.shadowTimer <= 0) {
        this.shadowMesh.visible = false;
        if (this.shadowMat) this.shadowMat.opacity = 0;
      } else if (this.shadowMat) {
        const life = 1 - this.shadowTimer / this.shadowDuration;
        this.shadowMat.opacity = 0.62 * Math.sin(THREE.MathUtils.clamp(life, 0, 1) * Math.PI);
      }
    }

    // Track sudden stop for "footsteps continuing after player stops" psychological chill
    if (params.playerSpeed > 1.2) {
      this.lastStopTimer = 0;
      this.echoStepPending = true;
    } else if (this.echoStepPending) {
      this.lastStopTimer += dt;
      if (this.lastStopTimer > 0.35 && this.lastStopTimer < 0.55) {
        this.echoStepPending = false;
        if (
          params.chapter !== 'prologue' &&
          !params.inSafeZone &&
          !params.enemyChasing &&
          !params.isHiding &&
          !params.suppressDuringDialogue &&
          this.echoStepTimer <= 0 &&
          Math.random() < (params.nightmareMode ? 0.35 : 0.2)
        ) {
          this.echoStepTimer = 24;
          return {
            type: 'echo_footsteps',
            pan: Math.random() > 0.5 ? -0.6 : 0.6,
            fearDelta: 6,
          };
        }
      }
    }
    if (this.echoStepTimer > 0) this.echoStepTimer -= dt;

    // Never stack horror director events during Prologue, Safe Zones, Active Chases, Hiding, or Blocking Story Dialogue
    if (
      params.chapter === 'prologue' ||
      params.inSafeZone ||
      params.enemyChasing ||
      params.suppressDuringDialogue ||
      params.isHiding
    ) {
      return null;
    }

    if (this.quietPhaseTimer > 0) {
      this.quietPhaseTimer -= dt;
      return null;
    }

    this.cooldown -= dt;
    if (this.cooldown > 0) return null;

    // Reset cooldown & insert deliberate eerie quiet periods (longer when reducedHorrorIntensity is enabled)
    this.eventCounter++;
    const intensityScale = params.reducedHorrorIntensity ? 1.7 : 1.0;
    const baseCooldown = (params.nightmareMode ? 12 : 18) * intensityScale;
    this.cooldown = baseCooldown + Math.random() * 11;
    if (this.eventCounter % 3 === 0) {
      this.quietPhaseTimer = params.reducedHorrorIntensity ? 10.0 : 7.0;
    }

    // Select chapter-appropriate event with randomized playthrough variation
    const pool = this.getChapterPool(params.chapter, params.lanternOn);
    const pickIndex = (this.sessionSeed + this.eventCounter * 7 + Math.floor(Math.random() * pool.length)) % pool.length;
    const chosen = pool[pickIndex];
    const pan = Math.random() > 0.5 ? 0.72 : -0.72;

    if (chosen === 'phantom_silhouette' && this.phantomMesh) {
      const side = Math.random() > 0.35 ? 1 : -1;
      this.phantomMesh.position.set(params.playerPos.x + side * 12.5, 0, -5.2 - Math.random() * 2.5);
      this.phantomMesh.visible = true;
      this.phantomTimer = 2.8;
      return {
        type: 'phantom_silhouette',
        pan: side * 0.75,
        fearDelta: 9,
      };
    }

    if (chosen === 'shadow_cross' && this.shadowMesh) {
      const dir = Math.random() > 0.5 ? 1 : -1;
      this.shadowMesh.position.set(params.playerPos.x - dir * 7.5, 1.35, -3.6);
      this.shadowVelX = dir * 13.5;
      this.shadowMesh.visible = true;
      this.shadowTimer = 1.15;
      return {
        type: 'shadow_cross',
        pan: -dir * 0.65,
        fearDelta: 7,
      };
    }

    if (chosen === 'distant_whisper') {
      const line = AMBIENT_WHISPERS[(this.eventCounter + this.sessionSeed) % AMBIENT_WHISPERS.length];
      return {
        type: 'distant_whisper',
        pan,
        whisperText: line,
        fearDelta: 8,
      };
    }

    if (chosen === 'lantern_malfunction') {
      return {
        type: 'lantern_malfunction',
        pan: 0,
        flashNote: {
          bn: 'অজানা ঠান্ডা বাতাসে হারিকেনের শিখা নিভে যাওয়ার উপক্রম হলো...',
          en: 'A sudden cold draft nearly snuffs out your hurricane lantern...',
        },
        fearDelta: 10,
      };
    }

    if (chosen === 'sudden_silence') {
      return {
        type: 'sudden_silence',
        pan: 0,
        flashNote: {
          bn: 'চারপাশের ঝিঁঝিঁ পোকা ও বৃষ্টির শব্দ হঠাৎ থেমে গেল...',
          en: 'Every cricket and raindrop suddenly falls dead silent...',
        },
        fearDelta: 8,
      };
    }

    if (chosen === 'school_bell') {
      return {
        type: 'school_bell',
        pan: 0.55,
        flashNote: {
          bn: 'পরিত্যক্ত প্রাথমিক বিদ্যালয়ের ঘণ্টা একা একাই বেজে উঠল...',
          en: 'The rusted bell of the abandoned village school tolls by itself...',
        },
        fearDelta: 9,
      };
    }

    if (chosen === 'child_laughter') {
      return {
        type: 'child_laughter',
        pan,
        flashNote: {
          bn: 'খালি ঘরের ভেতর থেকে এক শিশুর মৃদু হাসি ভেসে এলো...',
          en: 'A faint child’s laugh echoes from inside an empty room...',
        },
        fearDelta: 8,
      };
    }

    if (chosen === 'door_knock') {
      return {
        type: 'door_knock',
        pan,
        flashNote: {
          bn: 'বন্ধ কাঠের দরজার ওপাশে কে যেন তিনবার মৃদু টোকা দিল...',
          en: 'Three slow, deliberate knocks echo from behind a closed wooden door...',
        },
        fearDelta: params.reducedHorrorIntensity ? 4 : 8,
      };
    }

    if (chosen === 'window_rattle') {
      return {
        type: 'window_rattle',
        pan,
        flashNote: {
          bn: 'বাতাস না থাকলেও জানালার পাল্লাটা হঠাৎ কেঁপে উঠল...',
          en: 'The wooden window shutters rattle sharply despite the still air...',
        },
        fearDelta: params.reducedHorrorIntensity ? 4 : 7,
      };
    }

    if (chosen === 'bamboo_sway_gust') {
      return {
        type: 'bamboo_sway_gust',
        pan,
        flashNote: {
          bn: 'অন্ধকার বাঁশঝাড়টা হঠাৎ বাতাস ছাড়াই কেঁপে উঠল...',
          en: 'A single clump of bamboo shakes violently in the still night air...',
        },
        fearDelta: params.reducedHorrorIntensity ? 3 : 6,
      };
    }

    return {
      type: 'distant_dog',
      pan,
      fearDelta: 4,
    };
  }

  private getChapterPool(chapter: ChapterId, lanternOn: boolean): HorrorEventType[] {
    const base: HorrorEventType[] = ['shadow_cross', 'phantom_silhouette', 'distant_whisper', 'sudden_silence'];
    if (lanternOn) base.push('lantern_malfunction');
    if (chapter === 'chapter1') return ['shadow_cross', 'distant_whisper', 'door_knock', 'window_rattle', 'distant_dog', 'sudden_silence'];
    if (chapter === 'chapter2') return [...base, 'bamboo_sway_gust', 'distant_dog'];
    if (chapter === 'chapter3') return ['phantom_silhouette', 'sudden_silence', 'distant_whisper', 'lantern_malfunction', 'bamboo_sway_gust'];
    if (chapter === 'chapter4') return [...base, 'door_knock', 'window_rattle', 'school_bell', 'child_laughter', 'distant_dog'];
    if (chapter === 'chapter5') return [...base, 'door_knock', 'window_rattle', 'child_laughter'];
    return [...base, 'phantom_silhouette', 'bamboo_sway_gust'];
  }
}
