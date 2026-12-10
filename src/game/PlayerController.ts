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
  public noiseLevel = 0; // 0 to 1

  // Balanced Stamina system
  public stamina = 100; // 0 to 100
  public isExhausted = false;

  private coyoteTimer = 0;
  private walkCycle = 0;
  private idleTime = 0;
  private stepAccum = 0;
  private interactAnimTimer = 0;
  private lanternLightAnimTimer = 0;
  private lookBehindTimer = 0;
  private stumbleTimer = 0;
  private landingCompression = 0;
  private breathTimer = 0;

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
    this.stamina = 100;
    this.isExhausted = false;
    this.rig.root.position.copy(this.position);
    this.rig.bodyPivot.rotation.y = this.facingAngle;
  }

  public triggerInteractAnim(): void {
    this.interactAnimTimer = 0.45;
  }

  public triggerLanternAnim(): void {
    this.lanternLightAnimTimer = 0.65;
  }

  public triggerLookBehind(): void {
    this.lookBehindTimer = 1.65;
  }

  public triggerStumble(): void {
    this.stumbleTimer = 0.55;
  }

  /**
   * Returns 'step' | 'jump' | 'land' | 'breath' | null for procedural audio triggers.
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
      inSafeZone: boolean;
      lookTargetX?: number | null;
    },
  ): 'step' | 'jump' | 'land' | 'breath' | null {
    let audioEvent: 'step' | 'jump' | 'land' | 'breath' | null = null;
    this.idleTime += dt;
    if (this.interactAnimTimer > 0) this.interactAnimTimer = Math.max(0, this.interactAnimTimer - dt);
    if (this.lanternLightAnimTimer > 0) this.lanternLightAnimTimer = Math.max(0, this.lanternLightAnimTimer - dt);
    if (this.lookBehindTimer > 0) this.lookBehindTimer = Math.max(0, this.lookBehindTimer - dt);
    if (this.stumbleTimer > 0) this.stumbleTimer = Math.max(0, this.stumbleTimer - dt);
    if (this.landingCompression > 0) this.landingCompression = Math.max(0, this.landingCompression - dt * 5.2);

    const mx = options.canMove ? input.moveX : 0;
    const mz = options.canMove ? input.moveZ : 0;
    const wantsMove = Math.abs(mx) > 0.1 || Math.abs(mz) > 0.1;

    this.isCrouching = options.canMove && input.crouch && this.isGrounded;
    const inHidingSpot = collision.isInHidingZone(this.position.x, this.position.z);
    this.isHiding = this.isCrouching && inHidingSpot;

    // Balanced Stamina update (never leaves player helpless — brisk walk still works when tired)
    const wantsRun = options.canMove && input.run && !this.isCrouching && wantsMove && this.stumbleTimer <= 0;
    if (wantsRun && !this.isExhausted && this.stamina > 2) {
      this.isRunning = true;
      this.stamina = Math.max(0, this.stamina - 16.5 * dt);
      if (this.stamina <= 0.5) {
        this.isExhausted = true;
        this.isRunning = false;
      }
    } else {
      this.isRunning = false;
      const regen = options.inSafeZone ? 34 : wantsMove ? 13 : 24;
      this.stamina = Math.min(100, this.stamina + regen * dt);
      if (this.isExhausted && this.stamina >= 28) {
        this.isExhausted = false;
      }
    }

    // Exhausted / nervous heavy breathing audio cue
    if ((this.stamina < 32 || options.fear > 72) && !this.isHiding) {
      this.breathTimer -= dt;
      if (this.breathTimer <= 0) {
        this.breathTimer = this.isExhausted ? 1.55 : 2.6;
        audioEvent = 'breath';
      }
    }

    const stumbleSlow = this.stumbleTimer > 0 ? 0.55 : 1.0;
    const exhaustedSlow = this.isExhausted ? 0.88 : 1.0;
    const maxSpeedX = (this.isCrouching ? 1.9 : this.isRunning ? 5.75 : 3.45) * stumbleSlow * exhaustedSlow;
    const maxSpeedZ = (this.isCrouching ? 1.45 : this.isRunning ? 3.25 : 2.4) * stumbleSlow;

    const targetVx = mx * maxSpeedX;
    const targetVz = mz * maxSpeedZ;
    const accel = this.isGrounded ? 13.5 : 5.5;

    this.velocity.x = THREE.MathUtils.damp(this.velocity.x, targetVx, accel, dt);
    this.velocity.z = THREE.MathUtils.damp(this.velocity.z, targetVz, accel, dt);

    // Coyote time & jump
    if (this.isGrounded) {
      this.coyoteTimer = 0.13;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    if (options.canMove && input.jumpJustPressed && this.coyoteTimer > 0 && !this.isCrouching) {
      this.velocity.y = 7.45;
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
        this.landingCompression = 0.16;
        audioEvent = 'land';
      }
      this.velocity.y = 0;
      this.isGrounded = true;
    } else {
      this.isGrounded = false;
    }

    // Smooth facing rotation
    const speedHoriz = Math.hypot(this.velocity.x, this.velocity.z);
    if (Math.abs(mx) > 0.12) {
      this.facingDir = mx > 0 ? 1 : -1;
    }
    let desiredYaw = this.facingDir > 0 ? Math.PI / 2 : -Math.PI / 2;
    if (speedHoriz > 0.25) {
      desiredYaw = Math.atan2(this.velocity.x, this.velocity.z);
    }
    let diff = desiredYaw - this.facingAngle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.facingAngle += diff * (1 - Math.exp(-12.5 * dt));

    // Noise calculation for Nishi AI stealth system
    if (this.isRunning && speedHoriz > 3.5) {
      this.noiseLevel = 1.0;
    } else if (speedHoriz > 1.2 && !this.isCrouching) {
      this.noiseLevel = 0.44;
    } else if (this.isCrouching && speedHoriz > 0.4) {
      this.noiseLevel = 0.12;
    } else {
      this.noiseLevel = 0.04;
    }

    // Footstep timing
    if (this.isGrounded && speedHoriz > 0.55) {
      const freq = this.isRunning ? 3.25 : this.isCrouching ? 1.45 : 2.2;
      this.stepAccum += dt * freq;
      if (this.stepAccum >= 1) {
        this.stepAccum -= 1;
        if (!audioEvent) audioEvent = 'step';
      }
    } else {
      this.stepAccum = 0.4;
    }

    this.animateRig(
      dt,
      speedHoriz,
      options.hasLantern,
      options.lanternOn,
      options.fear,
      options.lookTargetX ?? null,
    );

    return audioEvent;
  }

  private animateRig(
    dt: number,
    speed: number,
    hasLantern: boolean,
    lanternOn: boolean,
    fear: number,
    lookTargetX: number | null,
  ): void {
    this.rig.root.position.copy(this.position);
    this.rig.bodyPivot.rotation.y = this.facingAngle;

    // If an external rigged GLB character was loaded via AssetManager, drive its skeletal AnimationMixer
    if (this.rig.mixer && this.rig.actions) {
      this.rig.mixer.update(dt);
      const desiredClip = !this.isGrounded
        ? 'jump'
        : this.interactAnimTimer > 0
          ? 'interact'
          : this.isCrouching
            ? 'crouch'
            : speed > 4.0
              ? 'run'
              : speed > 0.35
                ? 'walk'
                : 'idle';
      if (this.rig.activeAction !== desiredClip && this.rig.actions[desiredClip]) {
        const prev = this.rig.activeAction ? this.rig.actions[this.rig.activeAction] : null;
        const next = this.rig.actions[desiredClip];
        if (prev) prev.fadeOut(0.18);
        next.reset().fadeIn(0.18).play();
        this.rig.activeAction = desiredClip;
      }
    }

    const moving = speed > 0.22 && this.isGrounded;
    // Stride frequency proportional to true ground speed to eliminate foot sliding
    const strideFreq = moving ? Math.max(4.4, speed * (this.isRunning ? 1.95 : 2.15)) : 5.0;
    if (moving) {
      this.walkCycle += dt * strideFreq;
    } else {
      this.walkCycle = THREE.MathUtils.damp(
        this.walkCycle,
        Math.round(this.walkCycle / Math.PI) * Math.PI,
        9,
        dt,
      );
    }

    const speedRatio = THREE.MathUtils.clamp(speed / 5.5, 0, 1);
    const strideAmp = moving ? (this.isRunning ? 0.68 : this.isCrouching ? 0.36 : 0.48) * (0.55 + speedRatio * 0.45) : 0;
    const sinC = Math.sin(this.walkCycle);
    const cosC = Math.cos(this.walkCycle);
    const swing = sinC * strideAmp;

    // Natural pelvis vertical bounce, crouch compression & landing absorption
    const targetPivotY =
      (this.isCrouching ? -0.34 : moving ? Math.abs(cosC) * (this.isRunning ? 0.085 : 0.055) : 0) -
      this.landingCompression;
    this.rig.bodyPivot.position.y = THREE.MathUtils.damp(this.rig.bodyPivot.position.y, targetPivotY, 14, dt);

    // Articulated 2-bone legs (thigh + natural knee flexion during swing phase, crouch & jump!)
    if (!this.isGrounded) {
      this.rig.leftLeg.rotation.x = THREE.MathUtils.damp(this.rig.leftLeg.rotation.x, -0.52, 10, dt);
      this.rig.rightLeg.rotation.x = THREE.MathUtils.damp(this.rig.rightLeg.rotation.x, 0.28, 10, dt);
      this.rig.leftShin.rotation.x = THREE.MathUtils.damp(this.rig.leftShin.rotation.x, 0.72, 10, dt);
      this.rig.rightShin.rotation.x = THREE.MathUtils.damp(this.rig.rightShin.rotation.x, 0.48, 10, dt);
    } else if (this.isCrouching) {
      const crouchKnee = 0.62 + this.landingCompression * 1.4;
      this.rig.leftLeg.rotation.x = THREE.MathUtils.damp(this.rig.leftLeg.rotation.x, -0.42 + swing * 0.9, 12, dt);
      this.rig.rightLeg.rotation.x = THREE.MathUtils.damp(this.rig.rightLeg.rotation.x, -0.42 - swing * 0.9, 12, dt);
      this.rig.leftShin.rotation.x = THREE.MathUtils.damp(this.rig.leftShin.rotation.x, crouchKnee + Math.max(0, -cosC) * 0.28, 12, dt);
      this.rig.rightShin.rotation.x = THREE.MathUtils.damp(this.rig.rightShin.rotation.x, crouchKnee + Math.max(0, cosC) * 0.28, 12, dt);
    } else {
      const landBend = this.landingCompression * 2.2;
      this.rig.leftLeg.rotation.x = swing - landBend * 0.45;
      this.rig.rightLeg.rotation.x = -swing - landBend * 0.45;
      // Knee bends smoothly when leg swings forward/lifts off ground, straightens on stance plant
      const leftKneeBend = moving ? Math.max(0, -cosC) * (this.isRunning ? 0.98 : 0.62) + Math.max(0, sinC) * 0.14 : 0.04;
      const rightKneeBend = moving ? Math.max(0, cosC) * (this.isRunning ? 0.98 : 0.62) + Math.max(0, -sinC) * 0.14 : 0.04;
      this.rig.leftShin.rotation.x = THREE.MathUtils.damp(this.rig.leftShin.rotation.x, leftKneeBend + landBend, 14, dt);
      this.rig.rightShin.rotation.x = THREE.MathUtils.damp(this.rig.rightShin.rotation.x, rightKneeBend + landBend, 14, dt);
    }

    // Breathing + exhausted heave + nervous hunched posture under high fear + stumble pitch
    const breathRate = 2.0 + (fear / 100) * 3.8 + (this.isExhausted ? 2.4 : 0);
    const breathAmp = 0.022 + (this.isExhausted ? 0.032 : 0) + (fear > 55 ? 0.018 : 0);
    const breath = Math.sin(this.idleTime * breathRate) * breathAmp;
    const fearHunch = fear > 45 ? ((fear - 45) / 55) * 0.12 : 0;
    const stumbleLean = this.stumbleTimer > 0 ? Math.sin(this.stumbleTimer * 14) * 0.28 : 0;
    const leanX = (this.isCrouching ? 0.34 : this.isRunning ? 0.22 : 0.035) + fearHunch + stumbleLean;
    this.rig.torso.rotation.x = THREE.MathUtils.damp(this.rig.torso.rotation.x, leanX + breath, 10, dt);

    // Subtle natural torso counter-rotation (shoulder twist opposite to hips while walking/running)
    const targetTorsoYaw = moving ? -sinC * (this.isRunning ? 0.16 : 0.09) : 0;
    this.rig.torso.rotation.y = THREE.MathUtils.damp(this.rig.torso.rotation.y, targetTorsoYaw, 10, dt);

    // Subtle fear tremor & stride roll
    const shiver = fear > 58 ? Math.sin(this.idleTime * 27) * 0.024 * ((fear - 58) / 42) : 0;
    this.rig.torso.rotation.z = shiver + (moving ? cosC * 0.028 : 0) + (this.stumbleTimer > 0 ? 0.1 : 0);

    // Articulated Left Arm + Elbow
    if (this.lanternLightAnimTimer > 0) {
      this.rig.leftArm.rotation.x = THREE.MathUtils.damp(this.rig.leftArm.rotation.x, -0.78, 12, dt);
      this.rig.leftArm.rotation.z = THREE.MathUtils.damp(this.rig.leftArm.rotation.z, -0.35, 12, dt);
      this.rig.leftForearm.rotation.x = THREE.MathUtils.damp(this.rig.leftForearm.rotation.x, -0.72, 12, dt);
    } else if (this.interactAnimTimer > 0) {
      this.rig.leftArm.rotation.x = THREE.MathUtils.damp(this.rig.leftArm.rotation.x, -0.95, 14, dt);
      this.rig.leftArm.rotation.z = THREE.MathUtils.damp(this.rig.leftArm.rotation.z, 0, 10, dt);
      this.rig.leftForearm.rotation.x = THREE.MathUtils.damp(this.rig.leftForearm.rotation.x, -0.45, 14, dt);
    } else {
      this.rig.leftArm.rotation.x = -swing * 0.85;
      this.rig.leftArm.rotation.z = THREE.MathUtils.damp(this.rig.leftArm.rotation.z, 0.05, 10, dt);
      const elbowTarget = this.isRunning ? -0.95 : moving ? -0.32 - Math.max(0, -sinC) * 0.25 : -0.18;
      this.rig.leftForearm.rotation.x = THREE.MathUtils.damp(this.rig.leftForearm.rotation.x, elbowTarget, 11, dt);
    }

    // Articulated Right Arm + Elbow + Natural Hurricane Lantern Pendulum Inertia
    if (hasLantern && lanternOn) {
      const holdUpper = this.isRunning ? -0.42 : this.isCrouching ? -0.36 : -0.52;
      const holdForearm = this.isRunning ? -0.68 : -0.58;
      const sway = sinC * (this.isRunning ? 0.11 : 0.06);
      this.rig.rightArm.rotation.x = THREE.MathUtils.damp(this.rig.rightArm.rotation.x, holdUpper + sway, 10, dt);
      this.rig.rightForearm.rotation.x = THREE.MathUtils.damp(this.rig.rightForearm.rotation.x, holdForearm, 10, dt);
      // Keep lantern hanging naturally plumb downward with slight walking pendulum lag
      const totalArmPitch = this.rig.rightArm.rotation.x + this.rig.rightForearm.rotation.x;
      this.rig.lanternRig.group.rotation.x = -totalArmPitch * 0.88 - cosC * 0.07;
      this.rig.lanternRig.group.rotation.z = Math.sin(this.idleTime * 1.9) * 0.035;
    } else {
      this.rig.rightArm.rotation.x = swing * 0.82;
      const rElbow = this.isRunning ? -0.92 : moving ? -0.28 - Math.max(0, sinC) * 0.22 : -0.16;
      this.rig.rightForearm.rotation.x = THREE.MathUtils.damp(this.rig.rightForearm.rotation.x, rElbow, 11, dt);
      const totalPitch = this.rig.rightArm.rotation.x + this.rig.rightForearm.rotation.x;
      this.rig.lanternRig.group.rotation.x = -totalPitch * 0.72;
    }

    // Subtle head movement toward nearby interactables, sounds, or look-behind reaction
    let headYawTarget = Math.sin(this.idleTime * 0.65) * 0.06;
    if (this.lookBehindTimer > 0) {
      headYawTarget = Math.PI * 0.44;
    } else if (lookTargetX !== null) {
      const dx = lookTargetX - this.position.x;
      const rel = dx * this.facingDir;
      headYawTarget = THREE.MathUtils.clamp(rel * 0.08, -0.35, 0.35);
    } else if (fear > 65) {
      headYawTarget = Math.sin(this.idleTime * 2.4) * 0.16;
    }
    this.rig.head.rotation.y = THREE.MathUtils.damp(this.rig.head.rotation.y, headYawTarget, 6.5, dt);
    this.rig.head.rotation.x = THREE.MathUtils.damp(
      this.rig.head.rotation.x,
      this.isCrouching ? -0.22 : breath * 0.6,
      8,
      dt,
    );

    // Contact shadow stays flush on ground under Arif
    const shadowScale = Math.max(0.52, 1 - Math.max(0, this.position.y) * 0.22);
    this.rig.shadowPlane.scale.setScalar(shadowScale);
    this.rig.shadowPlane.position.y = Math.max(0.02, -this.position.y + 0.025);
  }
}
