import * as THREE from 'three';
import { NishiRig } from '../assets/CharacterBuilder';
import { CollisionSystem } from './CollisionSystem';
import { DifficultyMode, EnemyState } from './types';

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
  public position = new THREE.Vector3(0, 0, -8);
  public active = false;
  public forcedChase = false;
  public caughtPlayer = false;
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

  constructor(rig: NishiRig) {
    this.rig = rig;
    this.rig.root.visible = false;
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
  }): void {
    this.active = options.active;
    this.state = options.state;
    this.position.set(options.x, 0, options.z);
    this.patrolMinX = options.patrolMinX ?? -10;
    this.patrolMaxX = options.patrolMaxX ?? 95;
    this.forcedChase = options.forcedChase ?? false;
    this.caughtPlayer = false;
    this.awareness = this.state === 'CHASING' ? 100 : 0;
    this.stateTimer = 0;
    this.graceTimer = options.graceSec ?? (this.forcedChase ? 1.2 : 3.2);
    this.rig.root.visible = this.active && this.state !== 'DORMANT';
    this.rig.root.position.copy(this.position);
  }

  public grantGracePeriod(seconds = 3.2): void {
    this.graceTimer = Math.max(this.graceTimer, seconds);
    this.caughtPlayer = false;
  }

  public alertTo(x: number, z: number, escalateToChase = false): void {
    if (!this.active) return;
    this.lastKnownX = x;
    this.lastKnownZ = z;
    this.stateTimer = escalateToChase ? 0.85 : 4.6;
    this.awareness = escalateToChase ? 100 : Math.max(this.awareness, 65);
    this.state = escalateToChase ? 'AMBUSH_WARNING' : 'INVESTIGATING';
    this.rig.root.visible = true;
  }

  public startChase(spawnBehindX: number): void {
    this.active = true;
    this.forcedChase = true;
    this.state = 'CHASING';
    this.awareness = 100;
    this.graceTimer = 0.8;
    this.position.set(spawnBehindX, 0, 0);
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
    this.animTime += dt;
    this.caughtPlayer = false;
    this.lureCooldown = Math.max(0, this.lureCooldown - dt);
    if (this.graceTimer > 0) {
      this.graceTimer = Math.max(0, this.graceTimer - dt);
    }

    const events: EnemyUpdateEvents = {
      justEnteredAmbushWarning: false,
      justStartedLure: false,
      justLostPlayerWhileHidden: false,
    };

    if (!this.active || this.state === 'DORMANT') {
      this.rig.root.visible = false;
      this.awareness = Math.max(0, this.awareness - dt * 30);
      return events;
    }

    // Never ambush or advance AI while blocking story dialogue/cutscene/flashback is active
    if (input.frozen) {
      this.rig.root.visible = true;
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
    const isEnclosedSafe =
      hidingType === 'enclosed' &&
      !input.playerLanternOn &&
      !input.playerEnteredHidingWhileVisible;
    const isEffectivelyHidden = input.playerHiding && !input.playerLanternOn && !input.playerEnteredHidingWhileVisible;

    // Safe zone immediately repels Nishi
    if (input.inSafeZone) {
      this.forcedChase = false;
      this.state = 'RETREATING';
      this.retreatTargetX = this.pickRetreatTargetX(input.playerPos.x);
      this.awareness = Math.max(0, this.awareness - dt * 45);
    }

    const diff: DifficultyMode = input.difficulty ?? (input.nightmareMode ? 'nightmare' : 'normal');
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
    if (!input.inSafeZone && (visuallySpotted || heardLoudNoise)) {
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
          this.stateTimer = 0.95;
          events.justEnteredAmbushWarning = true;
        } else if (visuallySpotted && dist < visualDetectRange * 0.72 && !isEffectivelyHidden) {
          this.lastKnownX = input.playerPos.x;
          this.lastKnownZ = input.playerPos.z;
          this.state = 'INVESTIGATING';
          this.stateTimer = 4.2;
        } else if (isEnclosedSafe && this.awareness < 20) {
          this.state = 'RETREATING';
          this.retreatTargetX = this.pickRetreatTargetX(input.playerPos.x);
          this.stateTimer = 4.2;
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
          this.stateTimer = 0.85;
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
          this.stateTimer = 0.75;
          events.justEnteredAmbushWarning = true;
        } else if (input.playerHiding && input.playerLanternOn && hasLOS && dist < 3.6) {
          this.state = 'AMBUSH_WARNING';
          this.stateTimer = 0.75;
          events.justEnteredAmbushWarning = true;
        } else if (this.stateTimer <= 0) {
          if (input.playerHiding && !input.playerLanternOn) {
            events.justLostPlayerWhileHidden = true;
          }
          this.state = 'RETREATING';
          this.retreatTargetX = this.pickRetreatTargetX(input.playerPos.x);
          this.stateTimer = 4.8;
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
          if (isEnclosedSafe) {
            this.state = 'SEARCHING';
            this.stateTimer = 3.8;
          } else {
            this.state = 'CHASING';
            this.stateTimer = 6.5;
          }
        }
        break;
      }

      case 'CHASING': {
        targetX = input.playerPos.x;
        targetZ = input.playerPos.z;
        // Fair chase speed scaled cleanly by difficulty + optional assist mode
        const baseChase = this.forcedChase ? 4.85 : 4.5;
        const chaseScale = (diff === 'story' ? 0.8 : diff === 'nightmare' ? 1.07 : 1.0) * (input.assistActive ? 0.84 : 1.0);
        speed = Math.min(5.28, baseChase * chaseScale);
        if (this.forcedChase && dist > 15.5) {
          speed = diff === 'story' || input.assistActive ? 5.55 : 6.65;
        }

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
            this.state = 'RETREATING';
            this.retreatTargetX = this.pickRetreatTargetX(input.playerPos.x);
            this.stateTimer = 4.2;
          }
        }

        // Cannot catch player during grace window, while safely enclosed without lantern, or through solid walls
        if (
          this.graceTimer <= 0 &&
          !isEnclosedSafe &&
          hasLOS &&
          dist < 1.12 &&
          input.playerPos.y < 0.85
        ) {
          this.caughtPlayer = true;
        }
        break;
      }

      case 'RETREATING': {
        targetX = this.retreatTargetX || this.pickRetreatTargetX(input.playerPos.x);
        targetZ = -7.8;
        speed = 3.2;
        this.stateTimer -= dt;
        if (this.stateTimer <= 0 && !input.inSafeZone) {
          this.state = 'OBSERVING';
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
      if (input.collision && this.state !== 'OBSERVING' && this.state !== 'RETREATING' && !this.forcedChase) {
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

    // Unnatural horror procedural animations
    const isChaseOrWarn = this.state === 'CHASING' || this.state === 'AMBUSH_WARNING';
    const gait = this.state === 'CHASING' ? 9.8 : 4.0;
    const legAmp = speed > 0.5 ? (this.state === 'CHASING' ? 0.62 : 0.32) : 0.04;
    this.rig.leftLeg.rotation.x = Math.sin(this.animTime * gait) * legAmp;
    this.rig.rightLeg.rotation.x = -Math.sin(this.animTime * gait) * legAmp;

    // Erratic unnatural head tilt & silhouette distortion
    const listeningTilt = this.state === 'LISTENING' ? 0.45 : 0;
    const twitch = Math.sin(this.animTime * 12.3) > 0.91 ? 0.42 : 0;
    this.rig.head.rotation.z = Math.sin(this.animTime * 2.1) * 0.16 + twitch + listeningTilt;
    this.rig.torso.rotation.x = this.state === 'CHASING' ? 0.36 : this.state === 'AMBUSH_WARNING' ? 0.25 : 0.12;

    // Subtle supernatural silhouette distortion during warning/luring
    const distort = isChaseOrWarn ? 1 + Math.sin(this.animTime * 24) * 0.04 : 1;
    this.rig.root.scale.set(distort, 1 + (distort - 1) * 1.4, distort);

    // Reaching clawed arms
    const armReach = this.state === 'CHASING' ? -1.32 : this.state === 'AMBUSH_WARNING' ? -0.95 : -0.24;
    this.rig.leftArm.rotation.x = armReach + Math.sin(this.animTime * gait) * 0.26;
    this.rig.rightArm.rotation.x = armReach - Math.sin(this.animTime * gait) * 0.26;

    // Wet swaying hair tendrils
    this.rig.hairStrands.forEach((strand, idx) => {
      strand.rotation.z = Math.sin(this.animTime * 3.2 + idx * 1.4) * 0.08;
    });

    // Orbiting dark shadow wisps
    this.rig.smokeGroup.rotation.y = this.animTime * (isChaseOrWarn ? 2.4 : 1.3);
    this.rig.smokeGroup.position.y = 1.45 + Math.sin(this.animTime * 2.2) * 0.16;

    // Reflective eyes glint brighter when stalking/warning/chasing
    const eyeScale = this.state === 'AMBUSH_WARNING' ? 1.65 : this.state === 'CHASING' ? 1.4 : 0.88;
    this.rig.eyes.forEach((e) => e.scale.setScalar(eyeScale));

    return events;
  }
}
