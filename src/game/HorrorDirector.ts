import * as THREE from 'three';
import {ambientScareAllowed} from './AtmosphereProfile';
import {makePhantomBody,makePhantomShadow} from './PhantomVisuals';
import { ChapterId, LocalizedText } from './types';

/**
 * V5.4 Psychological Horror Director Event Pool (15+ atmospheric, restrained events — zero cheap jumpscare spam):
 * 1. phantom_silhouette        — distant human silhouette in mist that dissolves on approach
 * 2. shadow_cross              — fast shadow passing across a window or background doorway
 * 3. echo_footsteps            — unexplained extra footsteps right after Arif stops moving
 * 4. lantern_malfunction       — unexplained lantern flicker in a cold draft
 * 5. door_knock                — subtle creak / three knocks behind a closed wooden door
 * 6. curtain_flutter           — indoor curtain or cloth fluttering in windless air
 * 7. sudden_silence            — crickets and monsoon rain fall briefly dead silent
 * 8. object_shift              — familiar object subtly out of place
 * 9. tree_disappear            — dark figure stepping behind a tree trunk and vanishing
 * 10. water_reflection_anomaly — abnormal pale silhouette rippling across dark pond/canal water
 * 11. distant_watcher          — still watching figure far down the lane, gone on second glance
 * 12. abandoned_room_movement  — faint scrape / movement inside an empty room
 * 13. bamboo_sway_gust         — single bamboo clump shaking in still air
 * 14. environmental_anomaly    — unexplained damp footprints or chill along the wall
 * 15. distant_whisper / window_rattle / school_bell / child_laughter / distant_dog
 */
export type HorrorEventType =
  | 'shadow_cross'
  | 'phantom_silhouette'
  | 'echo_footsteps'
  | 'sudden_silence'
  | 'lantern_malfunction'
  | 'distant_whisper'
  | 'door_knock'
  | 'window_rattle'
  | 'curtain_flutter'
  | 'object_shift'
  | 'tree_disappear'
  | 'water_reflection_anomaly'
  | 'distant_watcher'
  | 'abandoned_room_movement'
  | 'environmental_anomaly'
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

export class HorrorDirector {
  private phantomMesh: THREE.Group | null = null;
  private phantomMat: THREE.MeshBasicMaterial | null = null;
  private phantomEyeMat: THREE.MeshBasicMaterial | null = null;
  private phantomTimer = 0;
  private phantomDuration = 2.8;
  private phantomSlideVelX = 0;

  private shadowMesh: THREE.Mesh | null = null;
  private shadowMat: THREE.MeshBasicMaterial | null = null;
  private shadowVelX = 0;
  private shadowTimer = 0;
  private shadowDuration = 1.15;

  private reflectionMesh: THREE.Mesh | null = null;
  private reflectionMat: THREE.MeshBasicMaterial | null = null;
  private reflectionTimer = 0;

  private cooldown = 12;
  private checkpointGraceTimer = 0;
  private quietPhaseTimer = 0;
  private lastStopTimer = 0;
  private echoStepPending = false;
  private echoStepTimer = 0;
  private sessionSeed = Math.floor(Math.random() * 997);
  private eventCounter = 0;
  private lastEventType: HorrorEventType | null = null;

  public grantCheckpointGrace(seconds = 10): void {
    this.checkpointGraceTimer = Math.max(this.checkpointGraceTimer, seconds);
    this.phantomTimer = 0;
    this.shadowTimer = 0;
    this.reflectionTimer = 0;
    if (this.phantomMesh) this.phantomMesh.visible = false;
    if (this.shadowMesh) this.shadowMesh.visible = false;
    if (this.reflectionMesh) this.reflectionMesh.visible = false;
  }

  public easeForDiscovery(seconds: number): void {
    this.cooldown = Math.max(this.cooldown, seconds);
    this.echoStepTimer = Math.max(this.echoStepTimer, seconds);
  }

  public resetForChapter(scene: THREE.Scene, chapter: ChapterId, nightmareMode: boolean): void {
    this.cooldown = chapter === 'prologue' ? 24 : nightmareMode ? 9 : 14;
    this.checkpointGraceTimer = chapter === 'prologue' ? 0 : 7.5;
    this.quietPhaseTimer = 0;
    this.phantomTimer = 0;
    this.phantomSlideVelX = 0;
    this.shadowTimer = 0;
    this.reflectionTimer = 0;
    this.echoStepPending = false;
    this.lastStopTimer = 0;
    this.echoStepTimer = 0;
    this.lastEventType = null;

    // Reusable eerie human silhouette (used for phantom_silhouette, tree_disappear, distant_watcher)
    const g = new THREE.Group();
    const darkMat = new THREE.MeshBasicMaterial({
      color: 0x05070a,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.phantomMat = darkMat;
    const body = new THREE.Mesh(makePhantomBody(), darkMat);
    g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 10), darkMat);
    head.scale.set(.93,1.16,.92);
    head.position.y = 2.18;
    g.add(head);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xcbe4ff, transparent: true, opacity: 0 });
    this.phantomEyeMat = eyeMat;
    for (const ex of [-0.04, 0.04]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.015, 5, 5), eyeMat);
      eye.position.set(ex, 2.2, 0.13);
      g.add(eye);
    }
    g.visible = false;
    scene.add(g);
    this.phantomMesh = g;

    // Fast crossing shadow strip behind windows / walls
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x030406,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.shadowMat = shadowMat;
    const shadow = new THREE.Mesh(makePhantomShadow(), shadowMat);
    shadow.visible = false;
    scene.add(shadow);
    this.shadowMesh = shadow;

    // Pale water reflection anomaly plane (for pond / wet mud / canal chapters)
    const reflMat = new THREE.MeshBasicMaterial({
      color: 0xa9c3d8,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.reflectionMat = reflMat;
    const refl = new THREE.Mesh(makePhantomShadow(), reflMat);
    refl.scale.set(.85,.78,1);
    refl.rotation.x = -Math.PI / 2;
    refl.visible = false;
    scene.add(refl);
    this.reflectionMesh = refl;
  }

  public getAllSupportedEvents(): HorrorEventType[] {
    return [
      'phantom_silhouette',
      'shadow_cross',
      'echo_footsteps',
      'lantern_malfunction',
      'door_knock',
      'curtain_flutter',
      'sudden_silence',
      'object_shift',
      'tree_disappear',
      'water_reflection_anomaly',
      'distant_watcher',
      'abandoned_room_movement',
      'bamboo_sway_gust',
      'environmental_anomaly',
      'distant_whisper',
      'window_rattle',
      'school_bell',
      'child_laughter',
      'distant_dog',
    ];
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
      recentFailures?: number;
    },
  ): HorrorDirectorEvent | null {
    if (this.checkpointGraceTimer > 0) {
      this.checkpointGraceTimer = Math.max(0, this.checkpointGraceTimer - dt);
    }

    // Animate active phantom / tree-disappear / distant-watcher silhouette
    if (this.phantomMesh && this.phantomTimer > 0) {
      this.phantomTimer -= dt;
      this.phantomMesh.position.x += this.phantomSlideVelX * dt;
      const dist = Math.hypot(
        params.playerPos.x - this.phantomMesh.position.x,
        params.playerPos.z - this.phantomMesh.position.z,
      );
      if (this.phantomTimer <= 0 || dist < 6.5) {
        this.phantomMesh.visible = false;
        this.phantomTimer = 0;
        this.phantomSlideVelX = 0;
        if (this.phantomMat) this.phantomMat.opacity = 0;
        if (this.phantomEyeMat) this.phantomEyeMat.opacity = 0;
      } else {
        const life = 1 - this.phantomTimer / this.phantomDuration;
        const env = Math.sin(THREE.MathUtils.clamp(life, 0, 1) * Math.PI);
        const distFade = THREE.MathUtils.clamp((dist - 6.5) / 3.5, 0, 1);
        if (this.phantomMat) this.phantomMat.opacity = 0.72 * env * distFade;
        if (this.phantomEyeMat) this.phantomEyeMat.opacity = 0.78 * env * distFade;
      }
    }

    // Animate crossing background/window shadow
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

    // Animate abnormal water reflection ripple
    if (this.reflectionMesh && this.reflectionTimer > 0) {
      this.reflectionTimer -= dt;
      if (this.reflectionTimer <= 0) {
        this.reflectionMesh.visible = false;
        if (this.reflectionMat) this.reflectionMat.opacity = 0;
      } else if (this.reflectionMat) {
        const env = Math.sin((1 - this.reflectionTimer / 2.6) * Math.PI);
        this.reflectionMat.opacity = 0.34 * env;
        this.reflectionMesh.scale.x = 1 + Math.sin(this.reflectionTimer * 7) * 0.08;
      }
    }

    // Track sudden stop for "footsteps continuing briefly after Arif stops" chill
    if (params.playerSpeed > 1.2) {
      this.lastStopTimer = 0;
      this.echoStepPending = true;
    } else if (this.echoStepPending) {
      this.lastStopTimer += dt;
      if (this.lastStopTimer > 0.34 && this.lastStopTimer < 0.56) {
        this.echoStepPending = false;
        if (
          params.chapter !== 'prologue' &&
          this.checkpointGraceTimer <= 0 &&
          !params.inSafeZone &&
          !params.enemyChasing &&
          !params.isHiding &&
          !params.suppressDuringDialogue &&
          ambientScareAllowed(params.fear,Boolean(params.reducedHorrorIntensity)) &&
          this.echoStepTimer <= 0 &&
          Math.random() < (params.nightmareMode ? 0.34 : 0.22)
        ) {
          this.echoStepTimer = 24;
          return {
            type: 'echo_footsteps',
            pan: Math.random() > 0.5 ? -0.62 : 0.62,
            flashNote: {
              bn: 'তুমি থামার পরেও পেছনে আরও দুটি ভেজা পায়ের শব্দ থেমে গেল...',
              en: 'Even after you stop, two wet footsteps echo behind you before falling silent...',
            },
            fearDelta: params.reducedHorrorIntensity ? 3 : 6,
          };
        }
      }
    }
    if (this.echoStepTimer > 0) this.echoStepTimer -= dt;

    // Respect pacing: never stack scares during Prologue, Safe Zones, Active Chases, Hiding, Checkpoint Grace, or Blocking Dialogue
    if (
      params.chapter === 'prologue' ||
      this.checkpointGraceTimer > 0 ||
      params.inSafeZone ||
      params.enemyChasing ||
      params.suppressDuringDialogue ||
      params.isHiding ||
      !ambientScareAllowed(params.fear,Boolean(params.reducedHorrorIntensity))
    ) {
      return null;
    }

    if (this.quietPhaseTimer > 0) {
      this.quietPhaseTimer -= dt;
      return null;
    }

    this.cooldown -= dt;
    if (this.cooldown > 0) return null;

    // Pacing discipline: ease director intensity when reducedHorrorIntensity is enabled or after recent deaths
    this.eventCounter++;
    const intensityScale = (params.reducedHorrorIntensity ? 1.7 : 1.0) * ((params.recentFailures ?? 0) >= 2 ? 1.35 : 1.0);
    const baseCooldown = (params.nightmareMode ? 12 : 18) * intensityScale;
    this.cooldown = baseCooldown + Math.random() * 11;
    if (this.eventCounter % 3 === 0) {
      this.quietPhaseTimer = params.reducedHorrorIntensity ? 10.5 : 7.0;
    }

    const pool = this.getChapterPool(params.chapter, params.lanternOn);
    let pickIndex = (this.sessionSeed + this.eventCounter * 7 + Math.floor(Math.random() * pool.length)) % pool.length;
    let chosen = pool[pickIndex];
    if (chosen === this.lastEventType && pool.length > 1) {
      chosen = pool[(pickIndex + 1) % pool.length];
    }
    this.lastEventType = chosen;

    const pan = Math.random() > 0.5 ? 0.72 : -0.72;
    const fearScale = params.reducedHorrorIntensity ? 0.55 : 1.0;

    if (chosen === 'phantom_silhouette' && this.phantomMesh) {
      const side = Math.random() > 0.35 ? 1 : -1;
      this.phantomMesh.position.set(params.playerPos.x + side * 12.5, 0, -5.2 - Math.random() * 2.4);
      this.phantomSlideVelX = 0;
      this.phantomMesh.visible = true;
      this.phantomDuration = 2.8;
      this.phantomTimer = 2.8;
      return { type: 'phantom_silhouette', pan: side * 0.75, fearDelta: Math.round(9 * fearScale) };
    }

    if (chosen === 'tree_disappear' && this.phantomMesh) {
      const side = Math.random() > 0.4 ? 1 : -1;
      this.phantomMesh.position.set(params.playerPos.x + side * 11.2, 0, -4.4);
      this.phantomSlideVelX = side * 1.45;
      this.phantomMesh.visible = true;
      this.phantomDuration = 1.9;
      this.phantomTimer = 1.9;
      return {
        type: 'tree_disappear',
        pan: side * 0.7,
        flashNote: {
          bn: 'অন্ধকার গাছের আড়ালে একটা ছায়ামূর্তি সরে গিয়ে মিলিয়ে গেল...',
          en: 'A dark figure slips behind a tree trunk and vanishes completely...',
        },
        fearDelta: Math.round(8 * fearScale),
      };
    }

    if (chosen === 'distant_watcher' && this.phantomMesh) {
      const side = Math.random() > 0.5 ? 1 : -1;
      this.phantomMesh.position.set(params.playerPos.x + side * 16.5, 0, -3.2);
      this.phantomSlideVelX = 0;
      this.phantomMesh.visible = true;
      this.phantomDuration = 3.2;
      this.phantomTimer = 3.2;
      return {
        type: 'distant_watcher',
        pan: side * 0.82,
        flashNote: {
          bn: 'দূরের কুয়াশায় স্থির হয়ে কেউ যেন তোমাকে দেখছে...',
          en: 'Far down the mist, a motionless figure watches you before fading...',
        },
        fearDelta: Math.round(7 * fearScale),
      };
    }

    if (chosen === 'shadow_cross' && this.shadowMesh) {
      const dir = Math.random() > 0.5 ? 1 : -1;
      this.shadowMesh.position.set(params.playerPos.x - dir * 7.5, 1.35, -3.5);
      this.shadowVelX = dir * 13.5;
      this.shadowMesh.visible = true;
      this.shadowTimer = 1.15;
      return { type: 'shadow_cross', pan: -dir * 0.65, fearDelta: Math.round(7 * fearScale) };
    }

    if (chosen === 'water_reflection_anomaly' && this.reflectionMesh) {
      this.reflectionMesh.position.set(params.playerPos.x + 2.2, 0.04, -2.6);
      this.reflectionMesh.visible = true;
      this.reflectionTimer = 2.6;
      return {
        type: 'water_reflection_anomaly',
        pan: 0.35,
        flashNote: {
          bn: 'কালো জলের ছায়ায় তোমার পাশে আরও কারো অবয়ব মুহূর্তের জন্য ভেসে উঠল...',
          en: 'For a heartbeat, another pale silhouette ripples beside yours on the dark water...',
        },
        fearDelta: Math.round(9 * fearScale),
      };
    }

    if (chosen === 'distant_whisper') {
      const line = AMBIENT_WHISPERS[(this.eventCounter + this.sessionSeed) % AMBIENT_WHISPERS.length];
      return { type: 'distant_whisper', pan, whisperText: line, fearDelta: Math.round(8 * fearScale) };
    }

    if (chosen === 'lantern_malfunction') {
      return {
        type: 'lantern_malfunction',
        pan: 0,
        flashNote: {
          bn: 'অজানা ঠান্ডা বাতাসে হারিকেনের শিখা নিভে যাওয়ার উপক্রম হলো...',
          en: 'A sudden cold draft nearly snuffs out your hurricane lantern...',
        },
        fearDelta: Math.round(10 * fearScale),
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
        fearDelta: Math.round(8 * fearScale),
      };
    }

    if (chosen === 'curtain_flutter') {
      return {
        type: 'curtain_flutter',
        pan,
        flashNote: {
          bn: 'বদ্ধ ঘরের ভেতর জানালার পর্দাটা বাতাস ছাড়াই নড়ে উঠল...',
          en: 'Inside the still room, a hanging cloth curtain flutters against no wind...',
        },
        fearDelta: Math.round(6 * fearScale),
      };
    }

    if (chosen === 'object_shift') {
      return {
        type: 'object_shift',
        pan,
        flashNote: {
          bn: 'ঘরের পরিচিত জিনিসটা যেন একটু আগে যেখানে ছিল, সেখান থেকে সরে গেছে...',
          en: 'A familiar household object rests slightly displaced from where it was moments ago...',
        },
        fearDelta: Math.round(6 * fearScale),
      };
    }

    if (chosen === 'abandoned_room_movement') {
      return {
        type: 'abandoned_room_movement',
        pan,
        flashNote: {
          bn: 'পাশের খালি ঘরের মেঝেতে কাঠের চেয়ার টানার মৃদু শব্দ শোনা গেল...',
          en: 'A soft wooden scrape echoes from inside an empty room nearby...',
        },
        fearDelta: Math.round(7 * fearScale),
      };
    }

    if (chosen === 'environmental_anomaly') {
      return {
        type: 'environmental_anomaly',
        pan,
        flashNote: {
          bn: 'ভেজা মাটির ওপরে সদ্য তৈরি খালি পায়ের ছাপ—অথচ সামনে কেউ নেই...',
          en: 'Fresh barefoot prints glisten in the wet mud ahead—yet nobody is there...',
        },
        fearDelta: Math.round(7 * fearScale),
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
        fearDelta: Math.round(9 * fearScale),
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
        fearDelta: Math.round(8 * fearScale),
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
        fearDelta: Math.round(8 * fearScale),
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
        fearDelta: Math.round(7 * fearScale),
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
        fearDelta: Math.round(6 * fearScale),
      };
    }

    return { type: 'distant_dog', pan, fearDelta: Math.round(4 * fearScale) };
  }

  private getChapterPool(chapter: ChapterId, lanternOn: boolean): HorrorEventType[] {
    const base: HorrorEventType[] = [
      'shadow_cross',
      'phantom_silhouette',
      'distant_whisper',
      'sudden_silence',
      'distant_watcher',
      'environmental_anomaly',
    ];
    if (lanternOn) base.push('lantern_malfunction');
    if (chapter === 'chapter1') {
      return [
        'shadow_cross',
        'distant_whisper',
        'door_knock',
        'window_rattle',
        'curtain_flutter',
        'object_shift',
        'distant_dog',
        'sudden_silence',
      ];
    }
    if (chapter === 'chapter2') {
      return [...base, 'tree_disappear', 'bamboo_sway_gust', 'distant_dog'];
    }
    if (chapter === 'chapter3') {
      return [
        'phantom_silhouette',
        'water_reflection_anomaly',
        'tree_disappear',
        'sudden_silence',
        'distant_whisper',
        'lantern_malfunction',
        'bamboo_sway_gust',
      ];
    }
    if (chapter === 'chapter4') {
      return [
        ...base,
        'door_knock',
        'window_rattle',
        'curtain_flutter',
        'abandoned_room_movement',
        'school_bell',
        'child_laughter',
        'distant_dog',
      ];
    }
    if (chapter === 'chapter5') {
      return [
        ...base,
        'door_knock',
        'window_rattle',
        'curtain_flutter',
        'object_shift',
        'abandoned_room_movement',
        'child_laughter',
      ];
    }
    return [...base, 'tree_disappear', 'water_reflection_anomaly', 'bamboo_sway_gust'];
  }
}
