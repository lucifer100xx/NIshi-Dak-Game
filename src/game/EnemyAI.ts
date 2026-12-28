import * as THREE from 'three';
import {chaseSpeed} from './MissionGuide';
import { NishiRig } from '../assets/CharacterBuilder';
import { CollisionSystem } from './CollisionSystem';
import { DifficultyMode, EnemyState, NishiForm } from './types';

export interface EnemyUpdateInput {
  playerPos: THREE.Vector3;
  playerNoise: number;
  playerLanternOn: boolean;
  playerHiding: boolean;
  playerHidingType?: 'none' | 'cover' | 'enclosed';
  playerEnteredHidingWhileVisible?: boolean;
  inSafeZone: boolean;
  nightmareMode: boolean;
  difficulty?: DifficultyMode;
  assistActive?: boolean;
  frozen?: boolean;
  collision?: CollisionSystem;
}

export interface EnemyUpdateEvents {
  justEnteredAmbushWarning: boolean;
  justStartedLure: boolean;
  justLostPlayerWhileHidden: boolean;
}

/**
 * 10-State Supernatural Antagonist AI for Nishi:
 * DORMANT · OBSERVING · STALKING · LISTENING · INVESTIGATING
 * SEARCHING · LURING · AMBUSH_WARNING · CHASING · RETREATING
 *
 * V5.2 Improvements:
 * - True 2D Line-of-Sight raycast against solid walls/doors (cannot see through walls)
 * - Post-spawn / post-checkpoint grace immunity timer (no unfair instant kills)
 * - Enclosed vs Cover hiding behavior (safely loses Nishi when enclosed & lantern off)
 * - Anti-camping retreat direction (always retreats away from hiding spot & mandatory exits)
 */
export class EnemyAI {
  public rig: NishiRig;
  public state: EnemyState = 'DORMANT';
  public form: NishiForm = 'stalker';
  public position = new THREE.Vector3(0, 0, -8);
  public active = false;
  public forcedChase = false;
  public caughtPlayer = false;
  public detectionReason: 'none' | 'sound' | 'lantern' | 'sight' | 'call' | 'script' | 'distraction' = 'none';
  public awareness = 0; // 0 to 100 subtle stealth awareness meter

  private lastKnownX = 0;
  private lastKnownZ = 0;
  private stateTimer = 0;
  private animTime = 0;
  private patrolMinX = -10;
  private patrolMaxX = 65;
  private lureCooldown = 0;
  private graceTimer = 0;
  private retreatTargetX = 0;
  private chaseElapsed = 0;
  private lostSightElapsed = 0;
  private attackWindup = 0;
  private pendingWarning = false;

  public get calmSeconds(): number {
    return this.state === 'RETREATING' ? Math.max(0, this.stateTimer) : 0;
  }

  private retreat(playerX: number, difficulty: DifficultyMode, assisted: boolean): void {
    this.forcedChase = false;
    this.state = 'RETREATING';
    this.retreatTargetX = this.pickRetreatTargetX(playerX);
    this.stateTimer = difficulty === 'nightmare' ? 10 : difficulty === 'story' || assisted ? 35 : 20;
    this.awareness = 0;
    this.attackWindup = 0;
    this.chaseElapsed = 0;
    this.lostSightElapsed = 0;
    this.pendingWarning = false;
  }

  // V5.4 Controlled non-snapping form transformation shroud
  private pendingForm: NishiForm | null = null;
  private formTransitionTimer = 0;
  private formTransitionDuration = 1.15;
  private formSwappedMidTransition = false;

  constructor(rig: NishiRig) {
    this.rig = rig;
    this.rig.root.visible = false;
    this.rig.setForm('stalker');
  }

  public setFormImmediate(form: NishiForm): void {
    this.form = form;
    this.pendingForm = null;
    this.formTransitionTimer = 0;
    this.formSwappedMidTransition = false;
    this.rig.setForm(form);
    this.rig.setTransitionVeil(0, this.animTime);
  }

  /**
   * Smoothly transforms Nishi into another form concealed inside a brief swirling
   * shadow/mist shroud (never snaps abruptly in plain sight, never breaks AI state or chase fairness).
   */
  public transitionToForm(target: NishiForm, immediate = false): void {
    if (target === this.form && !this.pendingForm) return;
    if (immediate || !this.active || this.state === 'DORMANT') {
      this.setFormImmediate(target);
      return;
    }
    this.pendingForm = target;
    this.formTransitionTimer = this.formTransitionDuration;
    this.formSwappedMidTransition = false;
  }

  public configure(options: {
    active: boolean;
    state: EnemyState;
    x: number;
    z: number;
    patrolMinX?: number;
    patrolMaxX?: number;
    forcedChase?: boolean;
    graceSec?: number;
    form?: NishiForm;
  }): void {
    this.active = options.active;
    this.state = options.state;
    this.position.set(options.x, 0, options.z);
    this.patrolMinX = options.patrolMinX ?? -10;
    this.patrolMaxX = options.patrolMaxX ?? 95;
    this.forcedChase = options.forcedChase ?? false;
    this.caughtPlayer = false;
    this.awareness = this.state === 'CHASING' ? 100 : 0;
    this.stateTimer = this.state === 'AMBUSH_WARNING' ? 2.8 : 0;
    this.detectionReason = this.forcedChase ? 'script' : 'none';
    this.attackWindup = this.chaseElapsed = this.lostSightElapsed = 0;
    this.pendingWarning = this.state === 'AMBUSH_WARNING';
    this.lureCooldown = 5;
    this.graceTimer = options.graceSec ?? (this.forcedChase ? 1.2 : 3.2);
    if (options.form) {
      this.setFormImmediate(options.form);
    }
    this.rig.root.visible = this.active && this.state !== 'DORMANT';
    this.rig.root.position.copy(this.position);
  }

  /** A throwable noise is a short investigation, never an interrupt to a chase or attack. */
  public distractionTarget(playerPos: THREE.Vector3, facingDir: number, collision?: CollisionSystem): {x:number;z:number} | null {
    if (!this.active || this.forcedChase || this.attackWindup > 0 ||
      !['OBSERVING', 'LISTENING', 'STALKING', 'INVESTIGATING', 'SEARCHING'].includes(this.state)) return null;
    const dist = this.getDistanceTo(playerPos);
    if (dist < 4.5 || dist > 16) return null;
    const bounds = collision?.bounds ?? {minX:this.patrolMinX,maxX:this.patrolMaxX,minZ:-3.5,maxZ:3.5};
    const sign = facingDir < 0 ? -1 : 1;
    // Toss behind the player's facing direction, away from their intended movement.
    for (const offset of [-sign * 5.8, sign * 5.8]) {
      const x = THREE.MathUtils.clamp(playerPos.x + offset, bounds.minX + .5, bounds.maxX - .5);
      const z = THREE.MathUtils.clamp(playerPos.z - 1.8, bounds.minZ + .3, bounds.maxZ - .3);
      if (Math.hypot(x-playerPos.x,z-playerPos.z) < 3 ||
          Math.hypot(x-this.position.x,z-this.position.z) > 13 ||
          (collision && (!collision.hasLineOfSight(this.position.x,this.position.z,x,z) || !collision.hasLineOfSight(playerPos.x,playerPos.z,x,z)))) continue;
      return {x,z};
    }
    return null;
  }

  public investigateDistraction(playerPos: THREE.Vector3, facingDir: number, collision?: CollisionSystem): {x:number;z:number} | null {
    const target = this.distractionTarget(playerPos,facingDir,collision);
    if (!target) return null;
    this.lastKnownX = target.x;
    this.lastKnownZ = target.z;
    this.detectionReason = 'distraction';
    this.state = 'INVESTIGATING';
    this.stateTimer = 4.8;
    // Preserve awareness and all attack/grace mechanics; this is not invulnerability.
    return target;
  }

  public grantGracePeriod(seconds = 3.2): void {
    this.graceTimer = Math.max(this.graceTimer, seconds);
    this.caughtPlayer = false;
  }

  public alertTo(x: number, z: number, escalateToChase = false): void {
    if (!this.active) return;
    this.lastKnownX = x;
    this.lastKnownZ = z;
    this.detectionReason = 'call';
    this.stateTimer = escalateToChase ? 2.0 : 4.6;
    this.pendingWarning = escalateToChase;
    this.awareness = escalateToChase ? 100 : Math.max(this.awareness, 65);
    this.state = escalateToChase ? 'AMBUSH_WARNING' : 'INVESTIGATING';
    this.rig.root.visible = true;
  }

  public startChase(spawnBehindX: number, graceSec = .8): void {
    this.active = true;
    this.forcedChase = true;
    this.state = 'AMBUSH_WARNING';
    this.stateTimer = 2.8;
    this.pendingWarning = true;
    this.detectionReason = 'script';
    this.attackWindup = this.chaseElapsed = this.lostSightElapsed = 0;
    this.awareness = 100;
    this.graceTimer = Math.max(3.8, graceSec);
    // Fresh scripted encounters emerge behind the player, not on top of them.
    // A visible existing enemy keeps its position, rather than snapping nearby.
    if (!this.rig.root.visible) this.position.set(spawnBehindX, 0, 0);
    this.rig.root.visible = true;
    this.caughtPlayer = false;
  }

  public getDistanceTo(pos: THREE.Vector3): number {
    if (!this.active || this.state === 'DORMANT') return 999;
    return Math.hypot(this.position.x - pos.x, this.position.z - pos.z);
  }

  public canSeePoint(x: number, z: number, collision?: CollisionSystem): boolean {
    if (!this.active || this.state === 'DORMANT') return false;
    if (!collision) return true;
    return collision.hasLineOfSight(this.position.x, this.position.z, x, z);
  }

  private pickRetreatTargetX(playerX: number): number {
    // Choose a retreat direction away from the player (preferring the side with more room so exits stay unblocked)
    const leftRoom = playerX - this.patrolMinX;
    const rightRoom = this.patrolMaxX - playerX;
    const dir = leftRoom >= rightRoom ? -1 : 1;
    return THREE.MathUtils.clamp(playerX + dir * 12.5, this.patrolMinX, this.patrolMaxX);
  }

  public update(dt: number, input: EnemyUpdateInput): EnemyUpdateEvents {
    if (input.frozen) {
      this.caughtPlayer = false;
      return { justEnteredAmbushWarning: false, justStartedLure: false, justLostPlayerWhileHidden: false };
    }
    this.animTime += dt;
    this.caughtPlayer = false;
    this.lureCooldown = Math.max(0, this.lureCooldown - dt);
    if (this.graceTimer > 0) {
      this.graceTimer = Math.max(0, this.graceTimer - dt);
    }

    const events: EnemyUpdateEvents = {
      justEnteredAmbushWarning: this.pendingWarning,
      justStartedLure: false,
      justLostPlayerWhileHidden: false,
    };

    this.pendingWarning = false;
    if (!this.active || this.state === 'DORMANT') {
      this.rig.root.visible = false;
      this.awareness = Math.max(0, this.awareness - dt * 30);
      return events;
    }

    this.rig.root.visible = true;
    const dx = input.playerPos.x - this.position.x;
    const dz = input.playerPos.z - this.position.z;
    const dist = Math.hypot(dx, dz);

    const hasLOS = input.collision
      ? input.collision.hasLineOfSight(this.position.x, this.position.z, input.playerPos.x, input.playerPos.z)
      : true;
    const hidingType = input.playerHidingType ?? (input.playerHiding ? 'cover' : 'none');
    const gentle=input.difficulty!=='nightmare'&&!input.nightmareMode&&(input.difficulty==='story'||Boolean(input.assistActive));
    const assistedShelter=gentle&&hidingType==='enclosed'&&input.playerHiding&&!input.playerLanternOn;
    const isEnclosedSafe = hidingType==='enclosed'&&!input.playerLanternOn&&(!input.playerEnteredHidingWhileVisible||assistedShelter);
    const isEffectivelyHidden = input.playerHiding && !input.playerLanternOn && (!input.playerEnteredHidingWhileVisible||assistedShelter);

    const diff: DifficultyMode = input.difficulty ?? (input.nightmareMode ? 'nightmare' : 'normal');
    // Safe zones repel Nishi and preserve an escape window after leaving.
    if (input.inSafeZone && this.state !== 'RETREATING') {
      this.retreat(input.playerPos.x, diff, !!input.assistActive);
      events.justEnteredAmbushWarning = false;
    }
    const diffMult = diff === 'story' ? 0.72 : diff === 'nightmare' ? 1.2 : 1.0;
    const assistMult = input.assistActive ? 0.78 : 1.0;
    const nm = diffMult * assistMult;

    // Visibility & acoustic detection radius (walls block visual sight; enclosed unlit hiding gives strong concealment)
    const visualDetectRange =
      (hidingType === 'enclosed'
        ? input.playerLanternOn
          ? 4.4
          : input.playerEnteredHidingWhileVisible
            ? 5.0
            : 0.0
        : hidingType === 'cover' || input.playerHiding
          ? input.playerLanternOn
            ? 4.6
            : 1.8
          : input.playerLanternOn
            ? 14.2
            : 7.4) * nm;
    const acousticDetectRange = (2.8 + input.playerNoise * 9.5) * nm;
    const visuallySpotted = hasLOS && dist < visualDetectRange && this.graceTimer <= 0;
    const heardLoudNoise = input.playerNoise > 0.52 && dist < acousticDetectRange && this.graceTimer <= 0;

    // Update smooth stealth awareness meter
    if (!input.inSafeZone && this.state !== 'RETREATING' && (visuallySpotted || heardLoudNoise)) {
      if (this.detectionReason !== 'script' && this.detectionReason !== 'call') {
        this.detectionReason = heardLoudNoise ? 'sound' : input.playerLanternOn ? 'lantern' : 'sight';
      }
      const rate = (input.playerNoise > 0.7 ? 48 : input.playerLanternOn ? 32 : 20) * nm;
      this.awareness = Math.min(100, this.awareness + rate * dt);
    } else if (this.state !== 'CHASING') {
      const decay = isEnclosedSafe ? 42 : input.playerHiding ? 28 : 16;
      this.awareness = Math.max(0, this.awareness - decay * dt);
    }

    let speed = 0;
    let targetX = this.position.x;
    let targetZ = this.position.z;

    switch (this.state) {
      case 'OBSERVING': {
        // Watches silently from deep behind foliage / shadows
        targetX = THREE.MathUtils.clamp(input.playerPos.x + 9.5, this.patrolMinX, this.patrolMaxX);
        targetZ = -6.2;
        speed = 1.9;
        if (heardLoudNoise) {
          this.state = 'LISTENING';
          this.stateTimer = 2.6;
        } else if (visuallySpotted && !isEffectivelyHidden) {
          this.state = 'STALKING';
          this.stateTimer = 5.0;
        } else if (this.lureCooldown <= 0 && dist < 19 && dist > 8.5 && !input.playerHiding) {
          this.state = 'LURING';
          this.stateTimer = 3.2;
          this.lureCooldown = 18;
          events.justStartedLure = true;
        }
        break;
      }

      case 'LURING': {
        // Holds position in mist while projecting a false voice
        targetX = this.position.x;
        targetZ = -5.4;
        speed = 0.6;
        this.stateTimer -= dt;
        if (visuallySpotted && dist < visualDetectRange * 0.65 && !isEffectivelyHidden) {
          this.state = 'STALKING';
        } else if (this.stateTimer <= 0) {
          this.state = 'OBSERVING';
        }
        break;
      }

      case 'LISTENING': {
        // Freezes and tilts head sharply toward footsteps/sprint sound
        targetX = this.position.x;
        targetZ = this.position.z;
        speed = 0.2;
        this.stateTimer -= dt;
        if (input.playerNoise > 0.45 && dist < acousticDetectRange * 1.1) {
          this.lastKnownX = input.playerPos.x;
          this.lastKnownZ = input.playerPos.z;
          this.state = 'INVESTIGATING';
          this.stateTimer = 4.6;
        } else if (this.stateTimer <= 0) {
          this.state = 'STALKING';
          this.stateTimer = 4.2;
        }
        break;
      }

      case 'STALKING': {
        targetX = input.playerPos.x - Math.sign(dx || 1) * 3.8;
        targetZ = -2.4;
        speed = 2.35 * nm;
        if (heardLoudNoise) {
          this.lastKnownX = input.playerPos.x;
          this.lastKnownZ = input.playerPos.z;
          this.state = 'INVESTIGATING';
          this.stateTimer = 4.5;
        } else if (this.awareness >= 74 && visuallySpotted && !isEffectivelyHidden) {
          this.state = 'AMBUSH_WARNING';
          this.stateTimer = diff==='nightmare'?.95:input.assistActive||diff==='story'?1.75:1.25;
          events.justEnteredAmbushWarning = true;
        } else if (visuallySpotted && dist < visualDetectRange * 0.72 && !isEffectivelyHidden) {
          this.lastKnownX = input.playerPos.x;
          this.lastKnownZ = input.playerPos.z;
          this.state = 'INVESTIGATING';
          this.stateTimer = 4.2;
        } else if ((isEnclosedSafe || (!visuallySpotted && !heardLoudNoise)) && this.awareness < 20) {
          this.retreat(input.playerPos.x, diff, !!input.assistActive);
        }
        break;
      }

      case 'INVESTIGATING': {
        targetX = this.lastKnownX;
        targetZ = this.lastKnownZ;
        speed = 2.95 * nm;
        this.stateTimer -= dt;
        if (this.awareness >= 84 && visuallySpotted && !isEffectivelyHidden) {
          this.state = 'AMBUSH_WARNING';
          this.stateTimer = diff==='nightmare'?0.85:input.assistActive||diff==='story'?1.65:1.15;
          events.justEnteredAmbushWarning = true;
        } else if (Math.hypot(targetX - this.position.x, targetZ - this.position.z) < 0.95 || this.stateTimer <= 0) {
          this.state = 'SEARCHING';
          this.stateTimer = 4.0;
        }
        break;
      }

      case 'SEARCHING': {
        targetX = this.lastKnownX + Math.sin(this.animTime * 1.45) * 3.6;
        targetZ = -0.6;
        speed = 1.65 * nm;
        this.stateTimer -= dt;
        if (!isEffectivelyHidden && visuallySpotted && dist < visualDetectRange * 0.78) {
          this.state = 'AMBUSH_WARNING';
          this.stateTimer = diff==='nightmare'?0.75:input.assistActive||diff==='story'?1.55:1.05;
          events.justEnteredAmbushWarning = true;
        } else if (input.playerHiding && input.playerLanternOn && hasLOS && dist < 3.6) {
          this.state = 'AMBUSH_WARNING';
          this.stateTimer = diff==='nightmare'?0.75:input.assistActive||diff==='story'?1.55:1.05;
          events.justEnteredAmbushWarning = true;
        } else if (this.stateTimer <= 0) {
          if (input.playerHiding && !input.playerLanternOn) {
            events.justLostPlayerWhileHidden = true;
          }
          this.retreat(input.playerPos.x, diff, !!input.assistActive);
        }
        break;
      }

      case 'AMBUSH_WARNING': {
        // Fair split-second supernatural telegraph (head jerks, eyes flare, distortion) before sprinting
        targetX = this.position.x;
        targetZ = this.position.z;
        speed = 0.4;
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) {
          if (isEffectivelyHidden || (!this.forcedChase && !visuallySpotted && !heardLoudNoise)) {
            this.forcedChase = false;
            this.state = 'SEARCHING';
            this.stateTimer = 3.8;
          } else {
            this.state = 'CHASING';
            this.chaseElapsed = this.lostSightElapsed = this.attackWindup = 0;
            this.stateTimer = 6.5;
          }
        }
        break;
      }

      case 'CHASING': {
        targetX = input.playerPos.x;
        targetZ = input.playerPos.z;
        // Fair chase speed scaled cleanly by difficulty + optional assist mode
        speed = chaseSpeed(diff,Boolean(input.assistActive),this.forcedChase,dist);

        // Guided mode: a visible enclosed shelter with the light off breaks even a scripted chase.
        // Nightmare keeps the original forced-chase rules.
        if(assistedShelter){this.forcedChase=false;this.lastKnownX=input.playerPos.x;this.lastKnownZ=input.playerPos.z;this.state='SEARCHING';this.stateTimer=2.2;this.awareness=10;this.graceTimer=Math.max(this.graceTimer,2.5);break;}
        if (!this.forcedChase) {
          if (isEnclosedSafe && dist > 2.4) {
            this.lastKnownX = input.playerPos.x;
            this.lastKnownZ = input.playerPos.z;
            this.state = 'SEARCHING';
            this.stateTimer = 4.0;
          } else if (input.playerHiding && !input.playerLanternOn && dist > 4.0) {
            this.lastKnownX = input.playerPos.x;
            this.lastKnownZ = input.playerPos.z;
            this.state = 'SEARCHING';
            this.stateTimer = 4.0;
          } else if (dist > 22) {
            this.retreat(input.playerPos.x, diff, !!input.assistActive);
          }
        }

        if (this.state !== 'CHASING') { this.attackWindup = 0; break; }
        this.chaseElapsed += dt;
        this.lostSightElapsed = hasLOS || heardLoudNoise ? 0 : this.lostSightElapsed + dt;
        // A chase is a short encounter, not the default state of exploration.
        if (diff !== 'nightmare' && (this.chaseElapsed >= (gentle ? 18 : 25) || this.lostSightElapsed >= (gentle ? 2.8 : 4.0))) {
          this.retreat(input.playerPos.x, diff, !!input.assistActive);
          break;
        }

        // Cannot catch player during grace window, while safely enclosed without lantern, or through solid walls
        if (
          this.graceTimer <= 0 &&
          !isEnclosedSafe &&
          hasLOS &&
          dist < (diff==='story'||input.assistActive?0.82:1.12) &&
          input.playerPos.y < 0.85
        ) {
          this.attackWindup += dt;
          // Sustained contact is required; a momentary touch cannot kill.
          this.caughtPlayer = this.attackWindup >= (gentle ? 1.85 : diff === 'nightmare' ? .65 : 1.2);
        } else {
          this.attackWindup = 0;
        }
        break;
      }

      case 'RETREATING': {
        targetX = this.retreatTargetX;
        targetZ = -7.8;
        speed = 3.2;
        if (!input.inSafeZone) this.stateTimer -= dt;
        if (this.stateTimer <= 0 && !input.inSafeZone) {
          this.state = 'OBSERVING';
          this.detectionReason = 'none';
          this.awareness = 0;
          this.lureCooldown = 8;
        }
        break;
      }
    }

    // Collision-aware movement
    const tx = targetX - this.position.x;
    const tz = targetZ - this.position.z;
    const tDist = Math.hypot(tx, tz);
    if (tDist > 0.08 && speed > 0) {
      const step = Math.min(tDist, speed * dt);
      const nextX = this.position.x + (tx / tDist) * step;
      const nextZ = this.position.z + (tz / tDist) * step;
      if (input.collision && this.state !== 'OBSERVING' && this.state !== 'RETREATING') {
        const res = input.collision.resolveHorizontal(this.position.x, this.position.z, nextX, nextZ, 0.2, 0.35);
        this.position.x = res.x;
        this.position.z = res.z;
      } else {
        this.position.x = nextX;
        this.position.z = nextZ;
      }
    }

    this.rig.root.position.copy(this.position);

    const faceAngle = Math.atan2(dx, dz);
    this.rig.root.rotation.y = faceAngle;

    // Controlled non-snapping visual form transition veil (swaps active form at peak shadow shroud)
    if (this.formTransitionTimer > 0 && this.pendingForm) {
      this.formTransitionTimer = Math.max(0, this.formTransitionTimer - dt);
      const progress = 1 - this.formTransitionTimer / this.formTransitionDuration;
      const veilIntensity = Math.sin(THREE.MathUtils.clamp(progress, 0, 1) * Math.PI);
      this.rig.setTransitionVeil(veilIntensity, this.animTime);
      if (!this.formSwappedMidTransition && progress >= 0.48) {
        this.form = this.pendingForm;
        this.rig.setForm(this.form);
        this.formSwappedMidTransition = true;
      }
      if (this.formTransitionTimer <= 0) {
        if (!this.formSwappedMidTransition && this.pendingForm) {
          this.form = this.pendingForm;
          this.rig.setForm(this.form);
        }
        this.pendingForm = null;
        this.rig.setTransitionVeil(0, this.animTime);
      }
    } else {
      this.rig.setTransitionVeil(0, this.animTime);
    }

    // Form-specific psychological horror animations (Mimic = eerie stillness; Stalker = uncanny hunched stalk; Wraith = towering dread)
    const isChaseOrWarn = this.state === 'CHASING' || this.state === 'AMBUSH_WARNING';
    const isMimic = this.form === 'mimic';
    const isWraith = this.form === 'wraith';

    const gait = this.state === 'CHASING' ? (isWraith ? 10.2 : 9.4) : isMimic ? 2.9 : 4.2;
    const legAmp = speed > 0.5 ? (this.state === 'CHASING' ? 0.62 : isMimic ? 0.2 : 0.36) : 0.025;
    this.rig.leftLeg.rotation.x = Math.sin(this.animTime * gait) * legAmp;
    this.rig.rightLeg.rotation.x = -Math.sin(this.animTime * gait) * legAmp;

    // Unnatural head tilt & silhouette distortion tailored to active form
    const listeningTilt = this.state === 'LISTENING' ? 0.44 : 0;
    const twitch = isMimic
      ? Math.sin(this.animTime * 4.2) > 0.975
        ? 0.1
        : 0
      : isWraith
        ? Math.sin(this.animTime * 15.6) > 0.84
          ? 0.5
          : 0
        : Math.sin(this.animTime * 11.4) > 0.91
          ? 0.34
          : 0;
    this.rig.head.rotation.z =
      Math.sin(this.animTime * (isMimic ? 0.95 : 2.2)) * (isMimic ? 0.06 : 0.17) + twitch + listeningTilt;
    this.rig.head.rotation.x = isMimic
      ? -0.04
      : isWraith
        ? Math.sin(this.animTime * 3.1) * 0.14 - 0.08
        : 0.08 + Math.sin(this.animTime * 2.4) * 0.06;
    this.rig.torso.rotation.x =
      this.state === 'CHASING'
        ? isWraith
          ? 0.4
          : 0.34
        : this.state === 'AMBUSH_WARNING'
          ? 0.25
          : isMimic
            ? 0.03
            : 0.16;

    // Subtle vertical hover/distort on Wraith form during chase or ambush warning
    const distort = isChaseOrWarn ? 1 + Math.sin(this.animTime * (isWraith ? 26 : 18)) * (isWraith ? 0.045 : 0.022) : 1;
    this.rig.root.scale.set(distort, 1 + (distort - 1) * 1.35, distort);
    if (isWraith) {
      this.rig.root.position.y = 0.07 + Math.sin(this.animTime * 2.8) * 0.055;
    } else {
      this.rig.root.position.y = 0;
    }

    // Slowly reveal the crooked smile / opening mouth on warning rather than
    // using a static expression. Keep the transformation subtle in calm scenes.
    const expression = this.rig.head.getObjectByName('nishi_expression');
    if (expression) {
      const menace = this.state === 'AMBUSH_WARNING' ? 1 : this.state === 'CHASING' ? .8 : this.state === 'LURING' ? .35 : .05;
      const blend = 1 - Math.exp(-dt * 4.5);
      expression.scale.x = THREE.MathUtils.lerp(expression.scale.x, 1 + menace * (isMimic ? .09 : .19), blend);
      expression.scale.y = THREE.MathUtils.lerp(expression.scale.y, 1 + menace * (isWraith ? .68 : .37), blend);
      expression.rotation.z = THREE.MathUtils.lerp(expression.rotation.z, isMimic ? 0 : menace * -.10, blend);
    }

    // Arms: Mimic stays unnaturally still at sides; Stalker hunches & reaches forward; Wraith lunges with wide clawed arms
    const armReach =
      this.state === 'CHASING'
        ? isWraith
          ? -1.46
          : -1.22
        : this.state === 'AMBUSH_WARNING'
          ? -0.96
          : isMimic
            ? -0.04
            : -0.32;
    const armSwing = isMimic ? 0.06 : isWraith ? 0.28 : 0.24;
    const armSpread = isWraith ? 0.24 : isMimic ? 0.05 : 0.14;
    this.rig.leftArm.rotation.x = armReach + Math.sin(this.animTime * gait) * armSwing;
    this.rig.rightArm.rotation.x = armReach - Math.sin(this.animTime * gait) * armSwing;
    this.rig.leftArm.rotation.z = -armSpread;
    this.rig.rightArm.rotation.z = armSpread;

    // Wet swaying hair tendrils (wild symmetrical billowing on Wraith, damp cling on Stalker)
    const hairSpeed = isWraith ? 4.8 : isMimic ? 1.5 : 2.9;
    const hairAmp = isWraith ? 0.16 : isMimic ? 0.035 : 0.075;
    this.rig.hairStrands.forEach((strand, idx) => {
      const baseSpread = isWraith ? Math.sin((idx / Math.max(1, this.rig.hairStrands.length - 1)) * Math.PI * 1.56 + 0.7) * 0.32 : 0;
      strand.rotation.z = baseSpread + Math.sin(this.animTime * hairSpeed + idx * 1.3) * hairAmp;
    });

    // Orbiting dark shadow wisps (strongest on Wraith)
    this.rig.smokeGroup.rotation.y = this.animTime * (isChaseOrWarn ? 2.6 : isWraith ? 1.7 : 1.0);
    this.rig.smokeGroup.position.y = (isWraith ? 1.48 : 1.15) + Math.sin(this.animTime * 2.2) * 0.15;

    // Reflective eyes glint brighter when stalking/warning/chasing
    const eyeScale = isMimic ? 1.0 : this.state === 'AMBUSH_WARNING' ? 1.65 : this.state === 'CHASING' ? 1.42 : 0.98;
    this.rig.eyes.forEach((e) => e.scale.setScalar(eyeScale));

    return events;
  }
}
