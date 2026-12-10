import * as THREE from 'three';
import { NishiRig } from '../assets/CharacterBuilder';
import { EnemyState } from './types';

export interface EnemyUpdateInput {
  playerPos: THREE.Vector3;
  playerNoise: number;
  playerLanternOn: boolean;
  playerHiding: boolean;
  inSafeZone: boolean;
}

/**
 * 7-State Supernatural Enemy FSM for Nishi:
 * DORMANT -> OBSERVING -> STALKING -> INVESTIGATING -> SEARCHING -> CHASING -> RETREATING
 */
export class EnemyAI {
  public rig: NishiRig;
  public state: EnemyState = 'DORMANT';
  public position = new THREE.Vector3(0, 0, -8);
  public active = false;
  public forcedChase = false;
  public caughtPlayer = false;

  private lastKnownX = 0;
  private lastKnownZ = 0;
  private stateTimer = 0;
  private animTime = 0;
  private patrolMinX = -10;
  private patrolMaxX = 65;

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
  }): void {
    this.active = options.active;
    this.state = options.state;
    this.position.set(options.x, 0, options.z);
    this.patrolMinX = options.patrolMinX ?? -10;
    this.patrolMaxX = options.patrolMaxX ?? 80;
    this.forcedChase = options.forcedChase ?? false;
    this.caughtPlayer = false;
    this.stateTimer = 0;
    this.rig.root.visible = this.active && this.state !== 'DORMANT';
    this.rig.root.position.copy(this.position);
  }

  public alertTo(x: number, z: number, escalateToChase = false): void {
    if (!this.active) return;
    this.lastKnownX = x;
    this.lastKnownZ = z;
    this.stateTimer = 4.5;
    this.state = escalateToChase ? 'CHASING' : 'INVESTIGATING';
    this.rig.root.visible = true;
  }

  public startChase(spawnBehindX: number): void {
    this.active = true;
    this.forcedChase = true;
    this.state = 'CHASING';
    this.position.set(spawnBehindX, 0, 0);
    this.rig.root.visible = true;
    this.caughtPlayer = false;
  }

  public getDistanceTo(pos: THREE.Vector3): number {
    if (!this.active || this.state === 'DORMANT') return 999;
    return Math.hypot(this.position.x - pos.x, this.position.z - pos.z);
  }

  public update(dt: number, input: EnemyUpdateInput): void {
    this.animTime += dt;
    this.caughtPlayer = false;

    if (!this.active || this.state === 'DORMANT') {
      this.rig.root.visible = false;
      return;
    }

    this.rig.root.visible = true;
    const dx = input.playerPos.x - this.position.x;
    const dz = input.playerPos.z - this.position.z;
    const dist = Math.hypot(dx, dz);

    // Safe zone immediately pushes Nishi into RETREATING
    if (input.inSafeZone) {
      this.forcedChase = false;
      this.state = 'RETREATING';
    }

    // Detection radius depends on hiding, lantern visibility, and movement noise
    const detectRange = input.playerHiding
      ? input.playerLanternOn
        ? 4.6
        : 1.5
      : input.playerLanternOn
        ? 14.5
        : 8.0 + input.playerNoise * 6.5;

    let speed = 0;
    let targetX = this.position.x;
    let targetZ = this.position.z;

    switch (this.state) {
      case 'OBSERVING': {
        // Watches silently from deep in the bamboo trees (-Z)
        targetX = THREE.MathUtils.clamp(input.playerPos.x + 9, this.patrolMinX, this.patrolMaxX);
        targetZ = -6.2;
        speed = 1.8;
        if (dist < detectRange && !input.playerHiding) {
          this.state = 'STALKING';
          this.stateTimer = 5.0;
        }
        break;
      }

      case 'STALKING': {
        // Creeps closer along the tree line toward the road
        targetX = input.playerPos.x - Math.sign(dx || 1) * 3.5;
        targetZ = -2.2;
        speed = 2.4;
        if (dist < detectRange * 0.72 && !input.playerHiding) {
          this.lastKnownX = input.playerPos.x;
          this.lastKnownZ = input.playerPos.z;
          this.state = 'INVESTIGATING';
          this.stateTimer = 4.2;
        }
        break;
      }

      case 'INVESTIGATING': {
        targetX = this.lastKnownX;
        targetZ = this.lastKnownZ;
        speed = 3.0;
        this.stateTimer -= dt;
        if (dist < detectRange * 0.65 && !input.playerHiding) {
          this.state = 'CHASING';
          this.stateTimer = 6.5;
        } else if (Math.hypot(targetX - this.position.x, targetZ - this.position.z) < 0.8 || this.stateTimer <= 0) {
          this.state = 'SEARCHING';
          this.stateTimer = 4.2;
        }
        break;
      }

      case 'SEARCHING': {
        // Paces slowly near last known spot; player hiding with lantern off can survive!
        targetX = this.lastKnownX + Math.sin(this.animTime * 1.4) * 3.2;
        targetZ = -0.6;
        speed = 1.65;
        this.stateTimer -= dt;
        if (!input.playerHiding && dist < detectRange * 0.78) {
          this.state = 'CHASING';
          this.stateTimer = 6.0;
        } else if (input.playerHiding && input.playerLanternOn && dist < 3.4) {
          // Lantern gives away hiding spot if left lit very close
          this.state = 'CHASING';
          this.stateTimer = 5.0;
        } else if (this.stateTimer <= 0) {
          this.state = 'RETREATING';
          this.stateTimer = 4.5;
        }
        break;
      }

      case 'CHASING': {
        targetX = input.playerPos.x;
        targetZ = input.playerPos.z;
        // Fair chase speed: slightly slower than Arif's full sprint (5.65) so player can escape by running & jumping!
        speed = this.forcedChase ? 4.88 : 4.55;
        // Rubber-band softly if way too far behind during forced cinematic chase so tension stays electric
        if (this.forcedChase && dist > 15.5) {
          speed = 6.8;
        }

        if (!this.forcedChase) {
          if (input.playerHiding && !input.playerLanternOn && dist > 4.2) {
            this.lastKnownX = input.playerPos.x;
            this.lastKnownZ = input.playerPos.z;
            this.state = 'SEARCHING';
            this.stateTimer = 4.0;
          } else if (dist > 22) {
            this.state = 'RETREATING';
            this.stateTimer = 4.0;
          }
        }

        // Catch check (gives slight grace if player is jumping high)
        if (dist < 1.15 && input.playerPos.y < 0.85) {
          this.caughtPlayer = true;
        }
        break;
      }

      case 'RETREATING': {
        targetX = this.position.x - 6;
        targetZ = -7.8;
        speed = 2.9;
        this.stateTimer -= dt;
        if (this.stateTimer <= 0 && !input.inSafeZone) {
          this.state = 'OBSERVING';
        }
        break;
      }
    }

    // Move smoothly toward target
    const tx = targetX - this.position.x;
    const tz = targetZ - this.position.z;
    const tDist = Math.hypot(tx, tz);
    if (tDist > 0.08 && speed > 0) {
      const step = Math.min(tDist, speed * dt);
      this.position.x += (tx / tDist) * step;
      this.position.z += (tz / tDist) * step;
    }

    this.rig.root.position.copy(this.position);

    // Face movement or player
    const faceAngle = Math.atan2(dx, dz);
    this.rig.root.rotation.y = faceAngle;

    // Unnatural horror procedural animations
    const gait = this.state === 'CHASING' ? 9.5 : 4.2;
    const legAmp = speed > 0.5 ? (this.state === 'CHASING' ? 0.6 : 0.3) : 0.05;
    this.rig.leftLeg.rotation.x = Math.sin(this.animTime * gait) * legAmp;
    this.rig.rightLeg.rotation.x = -Math.sin(this.animTime * gait) * legAmp;

    // Erratic head twitch & leaning forward during chase
    const twitch = Math.sin(this.animTime * 11.7) > 0.92 ? 0.38 : 0;
    this.rig.head.rotation.z = Math.sin(this.animTime * 2.1) * 0.18 + twitch;
    this.rig.torso.rotation.x = this.state === 'CHASING' ? 0.34 : 0.12;

    // Reaching clawed arms when chasing
    const armReach = this.state === 'CHASING' ? -1.25 : -0.25;
    this.rig.leftArm.rotation.x = armReach + Math.sin(this.animTime * gait) * 0.25;
    this.rig.rightArm.rotation.x = armReach - Math.sin(this.animTime * gait) * 0.25;

    // Orbiting dark shadow smoke
    this.rig.smokeGroup.rotation.y = this.animTime * 1.4;
    this.rig.smokeGroup.position.y = 1.4 + Math.sin(this.animTime * 2.2) * 0.16;

    // Reflective eyes brighten slightly when stalking/chasing
    const eyeScale = this.state === 'CHASING' ? 1.35 : 0.9;
    this.rig.eyes.forEach((e) => e.scale.setScalar(eyeScale));
  }
}
