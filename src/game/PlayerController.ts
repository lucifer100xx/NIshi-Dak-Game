import * as THREE from 'three';
import { ArifRig } from '../assets/CharacterBuilder';
import { CollisionSystem } from './CollisionSystem';
import { InputState } from './InputManager';

export class PlayerController {
  public rig: ArifRig;
  public position = new THREE.Vector3(0, 0, 0);
  public velocity = new THREE.Vector3(0, 0, 0);
  public facingDir = 1; // +1 right, -1 left
  public facingAngle = Math.PI / 2;

  public isGrounded = true;
  public isCrouching = false;
  public isRunning = false;
  public isHiding = false;
  public noiseLevel = 0; // 0 to 1 (used by EnemyAI)

  private coyoteTimer = 0;
  private walkCycle = 0;
  private idleTime = 0;
  private stepAccum = 0;
  private interactAnimTimer = 0;
  private lookBehindTimer = 0;

  constructor(rig: ArifRig) {
    this.rig = rig;
  }

  public teleport(x: number, y: number, z: number, facing: 1 | -1 = 1): void {
    this.position.set(x, y, z);
    this.velocity.set(0, 0, 0);
    this.facingDir = facing;
    this.facingAngle = facing > 0 ? Math.PI / 2 : -Math.PI / 2;
    this.isGrounded = true;
    this.isCrouching = false;
    this.isHiding = false;
    this.rig.root.position.copy(this.position);
    this.rig.bodyPivot.rotation.y = this.facingAngle;
  }

  public triggerInteractAnim(): void {
    this.interactAnimTimer = 0.45;
  }

  public triggerLookBehind(): void {
    this.lookBehindTimer = 1.4;
  }

  /**
   * Returns 'step' when a footstep sound should play, or 'jump' / 'land' / null.
   */
  public update(
    dt: number,
    input: InputState,
    collision: CollisionSystem,
    options: {
      hasLantern: boolean;
      lanternOn: boolean;
      fear: number;
      canMove: boolean;
    },
  ): 'step' | 'jump' | 'land' | null {
    let audioEvent: 'step' | 'jump' | 'land' | null = null;
    this.idleTime += dt;
    if (this.interactAnimTimer > 0) this.interactAnimTimer = Math.max(0, this.interactAnimTimer - dt);
    if (this.lookBehindTimer > 0) this.lookBehindTimer = Math.max(0, this.lookBehindTimer - dt);

    const mx = options.canMove ? input.moveX : 0;
    const mz = options.canMove ? input.moveZ : 0;

    this.isCrouching = options.canMove && input.crouch && this.isGrounded;
    const inHidingSpot = collision.isInHidingZone(this.position.x, this.position.z);
    this.isHiding = this.isCrouching && inHidingSpot;

    this.isRunning =
      options.canMove && input.run && !this.isCrouching && (Math.abs(mx) > 0.1 || Math.abs(mz) > 0.1);

    const maxSpeedX = this.isCrouching ? 1.85 : this.isRunning ? 5.65 : 3.35;
    const maxSpeedZ = this.isCrouching ? 1.4 : this.isRunning ? 3.2 : 2.35;

    const targetVx = mx * maxSpeedX;
    const targetVz = mz * maxSpeedZ;
    const accel = this.isGrounded ? 13 : 5.5;

    this.velocity.x = THREE.MathUtils.damp(this.velocity.x, targetVx, accel, dt);
    this.velocity.z = THREE.MathUtils.damp(this.velocity.z, targetVz, accel, dt);

    // Coyote time & jump
    if (this.isGrounded) {
      this.coyoteTimer = 0.12;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    if (options.canMove && input.jumpJustPressed && this.coyoteTimer > 0 && !this.isCrouching) {
      this.velocity.y = 7.4;
      this.isGrounded = false;
      this.coyoteTimer = 0;
      audioEvent = 'jump';
    }

    // Gravity
    this.velocity.y -= 20.5 * dt;

    // Horizontal movement with collision resolution
    const prevX = this.position.x;
    const prevZ = this.position.z;
    const nextX = prevX + this.velocity.x * dt;
    const nextZ = prevZ + this.velocity.z * dt;
    const resolved = collision.resolveHorizontal(prevX, prevZ, nextX, nextZ, this.position.y, 0.34);
    this.position.x = resolved.x;
    this.position.z = resolved.z;

    // Vertical movement & ground detection
    const wasGrounded = this.isGrounded;
    this.position.y += this.velocity.y * dt;
    const groundY = collision.getGroundHeight(this.position.x, this.position.z, this.position.y);

    if (this.position.y <= groundY) {
      this.position.y = groundY;
      if (!wasGrounded && this.velocity.y < -3.0) {
        audioEvent = 'land';
      }
      this.velocity.y = 0;
      this.isGrounded = true;
    } else {
      this.isGrounded = false;
    }

    // Facing rotation
    const speedHoriz = Math.hypot(this.velocity.x, this.velocity.z);
    if (Math.abs(mx) > 0.12) {
      this.facingDir = mx > 0 ? 1 : -1;
    }
    let desiredYaw = this.facingDir > 0 ? Math.PI / 2 : -Math.PI / 2;
    if (speedHoriz > 0.25) {
      desiredYaw = Math.atan2(this.velocity.x, this.velocity.z);
    }
    // Shortest angle interpolation
    let diff = desiredYaw - this.facingAngle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.facingAngle += diff * (1 - Math.exp(-12 * dt));

    // Noise calculation for Enemy AI
    if (this.isRunning && speedHoriz > 3.5) {
      this.noiseLevel = 1.0;
    } else if (speedHoriz > 1.2 && !this.isCrouching) {
      this.noiseLevel = 0.45;
    } else {
      this.noiseLevel = 0.08;
    }

    // Footstep timing
    if (this.isGrounded && speedHoriz > 0.55) {
      const freq = this.isRunning ? 3.2 : this.isCrouching ? 1.45 : 2.15;
      this.stepAccum += dt * freq;
      if (this.stepAccum >= 1) {
        this.stepAccum -= 1;
        if (!audioEvent) audioEvent = 'step';
      }
    } else {
      this.stepAccum = 0.4;
    }

    // Apply procedural character animation
    this.animateRig(dt, speedHoriz, options.hasLantern, options.lanternOn, options.fear);

    return audioEvent;
  }

  private animateRig(
    dt: number,
    speed: number,
    hasLantern: boolean,
    lanternOn: boolean,
    fear: number,
  ): void {
    this.rig.root.position.copy(this.position);
    this.rig.bodyPivot.rotation.y = this.facingAngle;

    const moving = speed > 0.25 && this.isGrounded;
    const strideFreq = this.isRunning ? 10.5 : this.isCrouching ? 5.2 : 7.0;
    if (moving) {
      this.walkCycle += dt * strideFreq;
    } else {
      this.walkCycle = THREE.MathUtils.damp(this.walkCycle, Math.round(this.walkCycle / Math.PI) * Math.PI, 8, dt);
    }

    const strideAmp = moving ? (this.isRunning ? 0.72 : this.isCrouching ? 0.34 : 0.48) : 0;
    const swing = Math.sin(this.walkCycle) * strideAmp;

    // Crouch lowers body pivot & bends torso slightly forward
    const targetPivotY = this.isCrouching ? -0.34 : moving ? Math.abs(Math.cos(this.walkCycle)) * 0.065 : 0;
    this.rig.bodyPivot.position.y = THREE.MathUtils.damp(this.rig.bodyPivot.position.y, targetPivotY, 12, dt);

    // Legs
    if (!this.isGrounded) {
      this.rig.leftLeg.rotation.x = THREE.MathUtils.damp(this.rig.leftLeg.rotation.x, -0.45, 10, dt);
      this.rig.rightLeg.rotation.x = THREE.MathUtils.damp(this.rig.rightLeg.rotation.x, 0.35, 10, dt);
    } else {
      this.rig.leftLeg.rotation.x = swing;
      this.rig.rightLeg.rotation.x = -swing;
    }

    // Breathing + forward lean when running or crouching
    const breath = Math.sin(this.idleTime * (2.2 + (fear / 100) * 3.5)) * 0.025;
    const leanX = this.isCrouching ? 0.34 : this.isRunning ? 0.22 : 0.04;
    this.rig.torso.rotation.x = THREE.MathUtils.damp(this.rig.torso.rotation.x, leanX + breath, 9, dt);

    // Subtle fear tremor
    const shiver = fear > 60 ? Math.sin(this.idleTime * 28) * 0.025 * ((fear - 60) / 40) : 0;
    this.rig.torso.rotation.z = shiver;

    // Left arm swings naturally (or reaches out during interact)
    if (this.interactAnimTimer > 0) {
      this.rig.leftArm.rotation.x = THREE.MathUtils.damp(this.rig.leftArm.rotation.x, -1.05, 14, dt);
    } else {
      this.rig.leftArm.rotation.x = -swing * 0.9;
    }

    // Right arm holds the hurricane lantern up forward when lit, or hangs loosely when not
    if (hasLantern && lanternOn) {
      const holdAngle = this.isRunning ? -0.78 : -0.95;
      const sway = Math.sin(this.walkCycle) * 0.08;
      this.rig.rightArm.rotation.x = THREE.MathUtils.damp(this.rig.rightArm.rotation.x, holdAngle + sway, 10, dt);
      this.rig.lanternRig.group.rotation.x = -this.rig.rightArm.rotation.x * 0.72;
    } else {
      this.rig.rightArm.rotation.x = swing * 0.85;
      this.rig.lanternRig.group.rotation.x = -this.rig.rightArm.rotation.x * 0.5;
    }

    // Head look-behind reaction when hearing Nishi
    const headYawTarget = this.lookBehindTimer > 0 ? Math.PI * 0.42 : Math.sin(this.idleTime * 0.65) * 0.06;
    this.rig.head.rotation.y = THREE.MathUtils.damp(this.rig.head.rotation.y, headYawTarget, 6, dt);

    // Contact shadow fades when jumping
    const shadowScale = Math.max(0.55, 1 - Math.max(0, this.position.y) * 0.22);
    this.rig.shadowPlane.scale.setScalar(shadowScale);
    this.rig.shadowPlane.position.y = Math.max(0.02, -this.position.y + 0.025);
  }
}
