import * as THREE from 'three';
import { ArifRig } from '../assets/CharacterBuilder';
import { CollisionSystem, HidingSpot } from './CollisionSystem';
import { InputState } from './InputManager';
import { CharacterEmotionState, CharacterPostureState } from './types';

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

  // V5.1 Contextual Posture, Action & Emotion State Machine
  public posture: CharacterPostureState = 'standing';
  public emotion: CharacterEmotionState = 'calm';
  public umbrellaOpenProgress = 0; // 0 stowed .. 1 fully open
  private forcedPosture: 'none' | 'sitting' | 'sleeping' | 'waking' | 'boat_seated' = 'none';
  private seatAnchor = new THREE.Vector3();
  private seatYaw = Math.PI / 2;

  // V5.2/V5.4 Interactive Hiding Spot & Limited Peeking State
  public activeHidingSpot: HidingSpot | null = null;
  public enteredHidingWhileVisible = false;
  public isPeeking = false;
  public peekDir: -1 | 0 | 1 = 0;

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

  // V5.1 Additive expressive gesture timers
  private backpackAnimTimer = 0;
  private readingLetterTimer = 0;
  private openDoorTimer = 0;
  private thunderFlinchTimer = 0;
  private voiceReactTimer = 0;
  private voiceReactYaw = 0;
  private drinkWaterTimer = 0;
  private wakingTimer = 0;

  // V5.3 Locomotion banking, slope feel & zero-allocation quaternion scratch for exact umbrella upright compensation
  private turnBank = 0;
  private slopePitch = 0;
  private readonly _qTorso = new THREE.Quaternion();
  private readonly _qArm = new THREE.Quaternion();
  private readonly _qForearm = new THREE.Quaternion();
  private readonly _qParent = new THREE.Quaternion();
  private readonly _qTarget = new THREE.Quaternion();
  private readonly _tmpEuler = new THREE.Euler(0, 0, 0, 'XYZ');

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
    this.activeHidingSpot = null;
    this.enteredHidingWhileVisible = false;
    this.isPeeking = false;
    this.peekDir = 0;
    this.forcedPosture = 'none';
    this.posture = 'standing';
    this.stamina = 100;
    this.isExhausted = false;
    this.rig.root.position.copy(this.position);
    this.rig.bodyPivot.rotation.set(0, this.facingAngle, 0);
    this.rig.bodyPivot.position.set(0, 0, 0);
  }

  public enterHidingSpot(spot: HidingSpot, visibleToEnemy: boolean): void {
    this.activeHidingSpot = spot;
    this.enteredHidingWhileVisible = visibleToEnemy;
    this.isPeeking = false;
    this.peekDir = spot.peekDir;
    this.forcedPosture = 'none';
    this.velocity.set(0, 0, 0);
    this.isCrouching = true;
    this.isRunning = false;
    this.isHiding = true;
    this.posture = 'hiding';
    this.noiseLevel = 0.02;
    this.facingDir = spot.peekDir === 0 ? this.facingDir : spot.peekDir;
  }

  public exitHidingSpot(collision?: CollisionSystem): void {
    const spot = this.activeHidingSpot;
    this.activeHidingSpot = null;
    this.enteredHidingWhileVisible = false;
    this.isPeeking = false;
    this.peekDir = 0;
    this.isHiding = false;
    this.isCrouching = false;
    this.posture = 'standing';
    if (spot) {
      const targetX = spot.exitX;
      const targetZ = spot.exitZ;
      if (collision) {
        const res = collision.resolveHorizontal(this.position.x, this.position.z, targetX, targetZ, this.position.y, 0.34);
        this.position.x = res.x;
        this.position.z = res.z;
        this.position.y = collision.getGroundHeight(res.x, res.z, this.position.y);
      } else {
        this.position.x = targetX;
        this.position.z = targetZ;
      }
    }
  }

  public getHidingType(): 'none' | 'cover' | 'enclosed' {
    if (this.activeHidingSpot) return this.activeHidingSpot.type;
    if (this.isHiding) return 'cover';
    return 'none';
  }

  public setForcedPosture(
    mode: 'none' | 'sitting' | 'sleeping' | 'waking' | 'boat_seated',
    anchor?: THREE.Vector3,
    yaw?: number,
  ): void {
    this.forcedPosture = mode;
    if (anchor) {
      this.seatAnchor.copy(anchor);
      this.position.copy(anchor);
    }
    if (typeof yaw === 'number') {
      this.seatYaw = yaw;
      this.facingAngle = yaw;
    }
    if (mode === 'waking') {
      this.wakingTimer = 1.6;
    }
    if (mode === 'none') {
      this.posture = 'standing';
      this.rig.bodyPivot.rotation.x = 0;
      this.rig.bodyPivot.rotation.z = 0;
    } else {
      this.velocity.set(0, 0, 0);
      this.isCrouching = false;
      this.isRunning = false;
      this.isHiding = false;
      this.posture = mode;
      if (mode === 'boat_seated') {
        this.rig.root.position.copy(this.position);
        this.rig.bodyPivot.position.y = -0.82;
        this.rig.bodyPivot.rotation.set(0, this.seatYaw, 0);
        this.rig.leftLeg.rotation.x = -1.36;
        this.rig.rightLeg.rotation.x = -1.3;
        this.rig.leftShin.rotation.x = 1.26;
        this.rig.rightShin.rotation.x = 1.2;
        this.rig.leftArm.rotation.set(-0.36, 0, 0.12);
        this.rig.leftForearm.rotation.set(-0.68, 0, 0);
        this.rig.rightArm.rotation.set(-0.32, 0, -0.12);
        this.rig.rightForearm.rotation.set(-0.65, 0, 0);
        this.rig.shadowPlane.visible = false;
      }
    }
  }

  public isInForcedPosture(): boolean {
    return this.forcedPosture !== 'none';
  }

  public getForcedPosture(): 'none' | 'sitting' | 'sleeping' | 'waking' | 'boat_seated' {
    return this.forcedPosture;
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

  public triggerBackpackAnim(): void {
    this.backpackAnimTimer = 0.72;
  }

  public triggerReadLetterAnim(duration = 2.6): void {
    this.readingLetterTimer = Math.max(this.readingLetterTimer, duration);
  }

  public triggerOpenDoorAnim(): void {
    this.openDoorTimer = 0.65;
  }

  public triggerThunderFlinch(): void {
    this.thunderFlinchTimer = 0.68;
  }

  public triggerVoiceReaction(directionPan: number): void {
    this.voiceReactTimer = 1.85;
    this.voiceReactYaw = THREE.MathUtils.clamp(directionPan * 0.62, -0.75, 0.75);
  }

  public triggerDrinkWaterAnim(): void {
    this.drinkWaterTimer = 1.15;
  }

  public setEmotion(emotion: CharacterEmotionState): void {
    this.emotion = emotion;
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
      staminaDrain?: number;
      lookTargetX?: number | null;
      umbrellaTargetOpen?: number; // 0 stowed .. 1 open
      rainIntensity?: number;
      emotionOverride?: CharacterEmotionState;
    },
  ): 'step' | 'jump' | 'land' | 'breath' | null {
    let audioEvent: 'step' | 'jump' | 'land' | 'breath' | null = null;
    this.idleTime += dt;
    if (this.interactAnimTimer > 0) this.interactAnimTimer = Math.max(0, this.interactAnimTimer - dt);
    if (this.lanternLightAnimTimer > 0) this.lanternLightAnimTimer = Math.max(0, this.lanternLightAnimTimer - dt);
    if (this.lookBehindTimer > 0) this.lookBehindTimer = Math.max(0, this.lookBehindTimer - dt);
    if (this.stumbleTimer > 0) this.stumbleTimer = Math.max(0, this.stumbleTimer - dt);
    if (this.landingCompression > 0) this.landingCompression = Math.max(0, this.landingCompression - dt * 5.2);
    if (this.backpackAnimTimer > 0) this.backpackAnimTimer = Math.max(0, this.backpackAnimTimer - dt);
    if (this.readingLetterTimer > 0) this.readingLetterTimer = Math.max(0, this.readingLetterTimer - dt);
    if (this.openDoorTimer > 0) this.openDoorTimer = Math.max(0, this.openDoorTimer - dt);
    if (this.thunderFlinchTimer > 0) this.thunderFlinchTimer = Math.max(0, this.thunderFlinchTimer - dt);
    if (this.voiceReactTimer > 0) this.voiceReactTimer = Math.max(0, this.voiceReactTimer - dt);
    if (this.drinkWaterTimer > 0) this.drinkWaterTimer = Math.max(0, this.drinkWaterTimer - dt);
    if (this.wakingTimer > 0) {
      this.wakingTimer = Math.max(0, this.wakingTimer - dt);
      if (this.wakingTimer === 0 && this.forcedPosture === 'waking') {
        this.forcedPosture = 'none';
      }
    }

    // Smooth umbrella open/close progress (never deploys during forced postures, hiding, or two-handed actions)
    const canHoldUmbrellaNow =
      this.forcedPosture === 'none' &&
      this.activeHidingSpot === null &&
      this.backpackAnimTimer <= 0 &&
      this.openDoorTimer <= 0 &&
      this.drinkWaterTimer <= 0;
    const rawUmbrellaTarget = canHoldUmbrellaNow ? (options.umbrellaTargetOpen ?? 0) : 0;
    const umbrellaSpeed = rawUmbrellaTarget > this.umbrellaOpenProgress ? 4.6 : 6.2;
    this.umbrellaOpenProgress = THREE.MathUtils.damp(this.umbrellaOpenProgress, rawUmbrellaTarget, umbrellaSpeed, dt);
    if (this.umbrellaOpenProgress < 0.008 && rawUmbrellaTarget === 0) this.umbrellaOpenProgress = 0;
    this.rig.umbrellaRig.setOpenAmount(this.umbrellaOpenProgress, options.rainIntensity ?? 0, dt);

    // Derive emotional state automatically unless explicitly overridden
    if (options.emotionOverride) {
      this.emotion = options.emotionOverride;
    } else if (this.isExhausted || this.stamina < 25) {
      this.emotion = 'exhaustion';
    } else if (options.fear > 48) {
      this.emotion = 'fear';
    } else if (this.voiceReactTimer > 0) {
      this.emotion = 'confusion';
    } else {
      this.emotion = 'calm';
    }

    // Handle active interactive Hiding Spot (tucked quietly in cover/wardrobe/haystack/under bed, with optional limited peek!)
    if (this.activeHidingSpot) {
      const spot = this.activeHidingSpot;
      const gy = collision.getGroundHeight(spot.hideX, spot.hideZ, this.position.y);
      // Optional limited peeking: Q/R, touch peek button, or gentle A/D while hidden
      const inputPeek: -1 | 0 | 1 =
        input.peekDir !== 0
          ? input.peekDir
          : input.moveX < -0.35
            ? -1
            : input.moveX > 0.35
              ? 1
              : 0;
      this.isPeeking = options.canMove && inputPeek !== 0;
      this.peekDir = this.isPeeking ? inputPeek : spot.peekDir;

      const peekShiftX = this.isPeeking ? this.peekDir * 0.16 : 0;
      this.position.x = THREE.MathUtils.damp(this.position.x, spot.hideX + peekShiftX, 10, dt);
      this.position.z = THREE.MathUtils.damp(this.position.z, spot.hideZ + (this.isPeeking ? 0.08 : 0), 10, dt);
      this.position.y = THREE.MathUtils.damp(this.position.y, gy, 11, dt);
      this.velocity.set(0, 0, 0);
      this.isCrouching = true;
      this.isRunning = false;
      this.isHiding = true;
      this.posture = 'hiding';
      this.noiseLevel = 0.02;
      this.stamina = Math.min(100, this.stamina + 28 * dt);
      if (this.isExhausted && this.stamina >= 28) this.isExhausted = false;

      // Face outward slightly toward active peek direction so player can read Arif's tense stance
      const activeDir = this.isPeeking ? this.peekDir : spot.peekDir;
      const peekYaw = activeDir === -1 ? -Math.PI * 0.34 : activeDir === 1 ? Math.PI * 0.34 : 0;
      this.facingAngle = THREE.MathUtils.damp(this.facingAngle, peekYaw, 8, dt);

      this.animateRig(
        dt,
        0,
        0,
        options.hasLantern,
        options.lanternOn,
        options.fear,
        options.lookTargetX ?? (spot.hideX + activeDir * 7),
      );
      return null;
    }
    this.isPeeking = false;
    this.peekDir = 0;

    // Handle exclusive forced postures (seated in boat, sitting on chair/bed, sleeping, waking)
    if (this.forcedPosture !== 'none') {
      // Allow immediate stand-up if player is casually sitting on indoor chair/bed and moves or jumps
      if (
        this.forcedPosture === 'sitting' &&
        options.canMove &&
        (Math.abs(input.moveX) > 0.2 || Math.abs(input.moveZ) > 0.2 || input.jumpJustPressed)
      ) {
        this.setForcedPosture('none');
      } else {
        this.velocity.set(0, 0, 0);
        this.noiseLevel = 0.02;
        this.stamina = Math.min(100, this.stamina + 26 * dt);
        this.animateForcedPosture(dt, options.fear, options.lookTargetX ?? null);
        return null;
      }
    }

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
      this.stamina = Math.max(0, this.stamina - (options.staminaDrain??16.5) * dt);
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
    // Bridge assist: on raised walkway ground, gently centre on the path so
    // small joystick drift never wedges the player against the rails
    if (Math.abs(this.velocity.x) > 0.3 && collision.getGroundHeight(this.position.x, this.position.z, this.position.y) > 0.1) {
      this.position.z += (0 - this.position.z) * Math.min(1, dt * 2.2);
    }

    // Actual physical ground distance traversed (couples leg stride to real world displacement -> zero foot sliding!)
    const actualDist = Math.hypot(this.position.x - prevX, this.position.z - prevZ);
    const actualSpeed = dt > 0.0001 ? actualDist / dt : 0;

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

    // Gentle terrain slope estimation (bridges, embankments) for natural foot/torso alignment
    if (this.isGrounded && actualSpeed > 0.2) {
      const aheadY = collision.getGroundHeight(this.position.x + this.facingDir * 0.35, this.position.z, this.position.y);
      const behindY = collision.getGroundHeight(this.position.x - this.facingDir * 0.35, this.position.z, this.position.y);
      const slopeAngle = THREE.MathUtils.clamp((aheadY - behindY) / 0.7, -0.22, 0.22);
      this.slopePitch = THREE.MathUtils.damp(this.slopePitch, slopeAngle, 8, dt);
    } else {
      this.slopePitch = THREE.MathUtils.damp(this.slopePitch, 0, 8, dt);
    }

    // Smooth facing rotation + subtle natural turn banking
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
    const targetBank = this.isGrounded && actualSpeed > 0.4 ? THREE.MathUtils.clamp(-diff * 0.16, -0.11, 0.11) : 0;
    this.turnBank = THREE.MathUtils.damp(this.turnBank, targetBank, 9, dt);

    // Update active locomotion posture state
    if (this.backpackAnimTimer > 0) {
      this.posture = 'pickup_backpack';
    } else if (this.isCrouching) {
      this.posture = 'crouching';
    } else if (this.isRunning && actualSpeed > 3.2) {
      this.posture = 'running';
    } else if (actualSpeed > 0.25) {
      this.posture = 'walking';
    } else {
      this.posture = 'standing';
    }

    // Noise calculation for Nishi AI stealth system
    if (this.isRunning && actualSpeed > 3.2) {
      this.noiseLevel = 1.0;
    } else if (actualSpeed > 1.1 && !this.isCrouching) {
      this.noiseLevel = 0.44;
    } else if (this.isCrouching && actualSpeed > 0.35) {
      this.noiseLevel = 0.12;
    } else {
      this.noiseLevel = 0.04;
    }

    // Displacement-coupled footstep audio (never triggers when pushing against a wall)
    if (this.isGrounded && actualSpeed > 0.45) {
      const stepDist = this.isRunning ? 1.58 : this.isCrouching ? 1.08 : 1.38;
      this.stepAccum += actualDist / stepDist;
      if (this.stepAccum >= 1) {
        this.stepAccum -= 1;
        if (!audioEvent) audioEvent = 'step';
      }
    } else {
      this.stepAccum = 0.4;
    }

    this.animateRig(
      dt,
      actualSpeed,
      actualDist,
      options.hasLantern,
      options.lanternOn,
      options.fear,
      options.lookTargetX ?? null,
    );

    return audioEvent;
  }

  /**
   * Smoothly poses Arif in exclusive seated (boat / chair / bed), sleeping, or waking states
   * without clipping or fighting locomotion animations.
   */
  private animateForcedPosture(dt: number, fear: number, lookTargetX: number | null): void {
    this.rig.root.position.copy(this.position);
    this.rig.bodyPivot.rotation.y = THREE.MathUtils.damp(this.rig.bodyPivot.rotation.y, this.seatYaw, 8, dt);

    const breath = Math.sin(this.idleTime * (1.75 + (fear / 100) * 1.4)) * 0.022;

    if (this.forcedPosture === 'sleeping') {
      // Lying naturally on the wooden bed beneath the mosquito net
      this.rig.bodyPivot.position.y = THREE.MathUtils.damp(this.rig.bodyPivot.position.y, 0.54, 7, dt);
      this.rig.bodyPivot.rotation.x = THREE.MathUtils.damp(this.rig.bodyPivot.rotation.x, -Math.PI / 2 + 0.04, 7, dt);
      this.rig.bodyPivot.rotation.z = THREE.MathUtils.damp(this.rig.bodyPivot.rotation.z, 0, 7, dt);
      this.rig.torso.rotation.set(breath * 0.6, 0, 0);
      this.rig.leftLeg.rotation.x = THREE.MathUtils.damp(this.rig.leftLeg.rotation.x, 0.06, 7, dt);
      this.rig.rightLeg.rotation.x = THREE.MathUtils.damp(this.rig.rightLeg.rotation.x, -0.05, 7, dt);
      this.rig.leftShin.rotation.x = THREE.MathUtils.damp(this.rig.leftShin.rotation.x, 0.12, 7, dt);
      this.rig.rightShin.rotation.x = THREE.MathUtils.damp(this.rig.rightShin.rotation.x, 0.16, 7, dt);
      this.rig.leftArm.rotation.set(-0.18, 0, 0.14);
      this.rig.leftForearm.rotation.set(-0.35, 0, 0);
      this.rig.rightArm.rotation.set(-0.12, 0, -0.14);
      this.rig.rightForearm.rotation.set(-0.28, 0, 0);
      this.rig.head.rotation.set(0.08, 0.16, 0.05);
      this.rig.shadowPlane.visible = false;
      return;
    }

    if (this.forcedPosture === 'waking') {
      // Sitting up on bed edge, stretching / steadying after waking at midnight
      const wakeT = 1 - this.wakingTimer / 1.6;
      const ease = wakeT * wakeT * (3 - 2 * wakeT);
      this.rig.bodyPivot.position.y = THREE.MathUtils.damp(this.rig.bodyPivot.position.y, -0.28 + ease * 0.12, 6, dt);
      this.rig.bodyPivot.rotation.x = THREE.MathUtils.damp(this.rig.bodyPivot.rotation.x, (1 - ease) * -0.55, 6, dt);
      this.rig.torso.rotation.set(0.12 + breath, 0, 0);
      this.rig.leftLeg.rotation.x = THREE.MathUtils.damp(this.rig.leftLeg.rotation.x, -1.25 + ease * 0.4, 7, dt);
      this.rig.rightLeg.rotation.x = THREE.MathUtils.damp(this.rig.rightLeg.rotation.x, -1.25 + ease * 0.4, 7, dt);
      this.rig.leftShin.rotation.x = THREE.MathUtils.damp(this.rig.leftShin.rotation.x, 1.32 - ease * 0.3, 7, dt);
      this.rig.rightShin.rotation.x = THREE.MathUtils.damp(this.rig.rightShin.rotation.x, 1.32 - ease * 0.3, 7, dt);
      // Right hand gently lifts near brow while waking
      this.rig.rightArm.rotation.set(-0.62 * (1 - ease), 0, -0.15);
      this.rig.rightForearm.rotation.set(-0.95 * (1 - ease), 0, 0);
      this.rig.leftArm.rotation.set(-0.25, 0, 0.18);
      this.rig.leftForearm.rotation.set(-0.35, 0, 0);
      this.rig.head.rotation.set(0.05, Math.sin(wakeT * Math.PI * 1.5) * 0.25, 0);
      this.rig.shadowPlane.visible = false;
      return;
    }

    // Always release umbrella grip when seated/sleeping/waking
    this.rig.setLeftHandGrip(0);
    this.rig.umbrellaRig.group.rotation.set(0, 0, 0);

    // Seated naturally (either inside wooden boat on thwart bench or on residence wooden chair)
    const isBoat = this.forcedPosture === 'boat_seated';
    this.rig.shadowPlane.visible = !isBoat;
    this.rig.bodyPivot.rotation.x = THREE.MathUtils.damp(this.rig.bodyPivot.rotation.x, 0, 9, dt);
    this.rig.bodyPivot.rotation.z = THREE.MathUtils.damp(this.rig.bodyPivot.rotation.z, 0, 9, dt);
    // Boat anchor is at exact bench top (y = 0.50 local) -> -0.76 places pelvis (0.86) flush (+0.10 cushion) on bench!
    // Chair anchor is at floor (y = 0.02) with seat top at 0.48 -> -0.36 places pelvis (0.50) flush on chair seat!
    this.rig.bodyPivot.position.y = THREE.MathUtils.damp(
      this.rig.bodyPivot.position.y,
      isBoat ? -0.76 : -0.36,
      9,
      dt,
    );

    // Bent seated thighs & calves resting cleanly
    this.rig.leftLeg.rotation.x = THREE.MathUtils.damp(this.rig.leftLeg.rotation.x, isBoat ? -1.34 : -1.42, 9, dt);
    this.rig.rightLeg.rotation.x = THREE.MathUtils.damp(this.rig.rightLeg.rotation.x, isBoat ? -1.28 : -1.42, 9, dt);
    this.rig.leftShin.rotation.x = THREE.MathUtils.damp(this.rig.leftShin.rotation.x, isBoat ? 1.24 : 1.4, 9, dt);
    this.rig.rightShin.rotation.x = THREE.MathUtils.damp(this.rig.rightShin.rotation.x, isBoat ? 1.18 : 1.4, 9, dt);

    const swayZ = isBoat ? Math.sin(this.idleTime * 1.25) * 0.025 : 0;
    const flinch = this.thunderFlinchTimer > 0 ? Math.sin((this.thunderFlinchTimer / 0.68) * Math.PI) * 0.12 : 0;
    this.rig.torso.rotation.x = THREE.MathUtils.damp(this.rig.torso.rotation.x, 0.08 + breath - flinch * 0.4, 8, dt);
    this.rig.torso.rotation.y = THREE.MathUtils.damp(this.rig.torso.rotation.y, 0, 8, dt);
    this.rig.torso.rotation.z = THREE.MathUtils.damp(this.rig.torso.rotation.z, swayZ, 8, dt);

    // Relaxed hands resting near lap/knees
    this.rig.leftArm.rotation.x = THREE.MathUtils.damp(this.rig.leftArm.rotation.x, -0.36, 8, dt);
    this.rig.leftArm.rotation.z = THREE.MathUtils.damp(this.rig.leftArm.rotation.z, 0.12, 8, dt);
    this.rig.leftForearm.rotation.x = THREE.MathUtils.damp(this.rig.leftForearm.rotation.x, -0.68, 8, dt);
    this.rig.rightArm.rotation.x = THREE.MathUtils.damp(this.rig.rightArm.rotation.x, -0.32, 8, dt);
    this.rig.rightArm.rotation.z = THREE.MathUtils.damp(this.rig.rightArm.rotation.z, -0.12, 8, dt);
    this.rig.rightForearm.rotation.x = THREE.MathUtils.damp(this.rig.rightForearm.rotation.x, -0.65, 8, dt);

    // Subtle head glance toward boatman or scenery
    let headYaw = isBoat ? Math.sin(this.idleTime * 0.45) * 0.22 : Math.sin(this.idleTime * 0.55) * 0.1;
    if (lookTargetX !== null) {
      headYaw = THREE.MathUtils.clamp((lookTargetX - this.position.x) * 0.18, -0.58, 0.58);
    }
    this.rig.head.rotation.y = THREE.MathUtils.damp(this.rig.head.rotation.y, headYaw, 5, dt);
    this.rig.head.rotation.x = THREE.MathUtils.damp(
      this.rig.head.rotation.x,
      (isBoat ? -0.04 : 0.03) - flinch * 0.9,
      6,
      dt,
    );
  }

  private animateRig(
    dt: number,
    speed: number,
    actualDist: number,
    hasLantern: boolean,
    lanternOn: boolean,
    fear: number,
    lookTargetX: number | null,
  ): void {
    this.rig.root.position.copy(this.position);
    this.rig.shadowPlane.visible = true;
    this.rig.bodyPivot.rotation.x = THREE.MathUtils.damp(this.rig.bodyPivot.rotation.x, this.slopePitch * 0.25, 10, dt);
    this.rig.bodyPivot.rotation.z = THREE.MathUtils.damp(this.rig.bodyPivot.rotation.z, this.turnBank, 10, dt);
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

    // Displacement-coupled stride phase eliminates foot sliding during start, stop, turning, and wall contact
    const moving = speed > 0.16 && this.isGrounded;
    if (moving) {
      const strideMeters = this.isRunning ? 0.78 : this.isCrouching ? 0.38 : 0.56;
      this.walkCycle += (actualDist / strideMeters) * Math.PI;
    } else {
      this.walkCycle = THREE.MathUtils.damp(
        this.walkCycle,
        Math.round(this.walkCycle / Math.PI) * Math.PI,
        10,
        dt,
      );
    }

    const speedRatio = THREE.MathUtils.clamp(speed / 5.5, 0, 1);
    const strideAmp = moving
      ? (this.isRunning ? 0.68 : this.isCrouching ? 0.36 : 0.48) * THREE.MathUtils.clamp(speed / 1.4, 0.25, 1) * (0.62 + speedRatio * 0.38)
      : 0;
    const sinC = Math.sin(this.walkCycle);
    const cosC = Math.cos(this.walkCycle);
    const swing = sinC * strideAmp;

    // Backpack pickup bend dip
    const packDip = this.backpackAnimTimer > 0 ? Math.sin((this.backpackAnimTimer / 0.72) * Math.PI) * 0.16 : 0;

    // Natural pelvis vertical bounce, crouch compression & landing absorption
    const targetPivotY =
      (this.isCrouching ? -0.34 : moving ? Math.abs(cosC) * (this.isRunning ? 0.085 : 0.055) : 0) -
      this.landingCompression -
      packDip;
    this.rig.bodyPivot.position.y = THREE.MathUtils.damp(this.rig.bodyPivot.position.y, targetPivotY, 14, dt);

    // Articulated 2-bone legs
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
      const landBend = this.landingCompression * 2.2 + packDip * 1.6;
      this.rig.leftLeg.rotation.x = swing - landBend * 0.45;
      this.rig.rightLeg.rotation.x = -swing - landBend * 0.45;
      const leftKneeBend = moving ? Math.max(0, -cosC) * (this.isRunning ? 0.98 : 0.62) + Math.max(0, sinC) * 0.14 : 0.04;
      const rightKneeBend = moving ? Math.max(0, cosC) * (this.isRunning ? 0.98 : 0.62) + Math.max(0, -sinC) * 0.14 : 0.04;
      this.rig.leftShin.rotation.x = THREE.MathUtils.damp(this.rig.leftShin.rotation.x, leftKneeBend + landBend, 14, dt);
      this.rig.rightShin.rotation.x = THREE.MathUtils.damp(this.rig.rightShin.rotation.x, rightKneeBend + landBend, 14, dt);
    }

    // Breathing + emotional posture (sadness droop, exhaustion heave, fear hunch, thunder flinch)
    const breathRate = 2.0 + (fear / 100) * 3.8 + (this.isExhausted ? 2.4 : 0);
    const breathAmp = 0.022 + (this.isExhausted ? 0.032 : 0) + (fear > 55 ? 0.018 : 0);
    const breath = Math.sin(this.idleTime * breathRate) * breathAmp;
    const fearHunch = fear > 45 ? ((fear - 45) / 55) * 0.12 : 0;
    const sadDroop = this.emotion === 'sadness' ? 0.08 : 0;
    const exhaustSlump = this.emotion === 'exhaustion' ? 0.09 : 0;
    const flinchPulse = this.thunderFlinchTimer > 0 ? Math.sin((this.thunderFlinchTimer / 0.68) * Math.PI) : 0;
    const stumbleLean = this.stumbleTimer > 0 ? Math.sin(this.stumbleTimer * 14) * 0.28 : 0;
    const leanX =
      (this.isCrouching ? 0.34 : this.isRunning ? 0.22 : 0.035) +
      fearHunch +
      sadDroop +
      exhaustSlump +
      packDip * 1.4 -
      flinchPulse * 0.1 +
      stumbleLean;
    this.rig.torso.rotation.x = THREE.MathUtils.damp(this.rig.torso.rotation.x, leanX + breath, 10, dt);

    const targetTorsoYaw = moving ? -sinC * (this.isRunning ? 0.16 : 0.09) : 0;
    this.rig.torso.rotation.y = THREE.MathUtils.damp(this.rig.torso.rotation.y, targetTorsoYaw, 10, dt);

    const shiver = fear > 58 ? Math.sin(this.idleTime * 27) * 0.024 * ((fear - 58) / 42) : 0;
    this.rig.torso.rotation.z = shiver + (moving ? cosC * 0.028 : 0) + (this.stumbleTimer > 0 ? 0.1 : 0);

    // Articulated Left Arm + Elbow + Curl Grip (Priority: Lantern Light -> Backpack Sling -> Open Door -> Drink Water -> Read Letter -> Interact -> Umbrella Hold -> Walk Swing)
    const umb = this.umbrellaOpenProgress;
    this.rig.setLeftHandGrip(umb);
    if (this.lanternLightAnimTimer > 0) {
      this.rig.leftArm.rotation.x = THREE.MathUtils.damp(this.rig.leftArm.rotation.x, -0.78, 12, dt);
      this.rig.leftArm.rotation.z = THREE.MathUtils.damp(this.rig.leftArm.rotation.z, -0.35, 12, dt);
      this.rig.leftForearm.rotation.x = THREE.MathUtils.damp(this.rig.leftForearm.rotation.x, -0.72, 12, dt);
      this.rig.umbrellaRig.group.rotation.set(0, 0, 0);
    } else if (this.backpackAnimTimer > 0) {
      const p = Math.sin((this.backpackAnimTimer / 0.72) * Math.PI);
      this.rig.leftArm.rotation.x = THREE.MathUtils.damp(this.rig.leftArm.rotation.x, -1.1 * p, 14, dt);
      this.rig.leftArm.rotation.z = THREE.MathUtils.damp(this.rig.leftArm.rotation.z, 0.32 * p, 14, dt);
      this.rig.leftForearm.rotation.x = THREE.MathUtils.damp(this.rig.leftForearm.rotation.x, -0.95 * p, 14, dt);
      this.rig.umbrellaRig.group.rotation.set(0, 0, 0);
    } else if (this.openDoorTimer > 0) {
      this.rig.leftArm.rotation.x = THREE.MathUtils.damp(this.rig.leftArm.rotation.x, -1.22, 14, dt);
      this.rig.leftArm.rotation.z = THREE.MathUtils.damp(this.rig.leftArm.rotation.z, -0.06, 12, dt);
      this.rig.leftForearm.rotation.x = THREE.MathUtils.damp(this.rig.leftForearm.rotation.x, -0.25, 14, dt);
      this.rig.umbrellaRig.group.rotation.set(0, 0, 0);
    } else if (this.drinkWaterTimer > 0) {
      const sip = Math.sin((this.drinkWaterTimer / 1.15) * Math.PI);
      this.rig.leftArm.rotation.x = THREE.MathUtils.damp(this.rig.leftArm.rotation.x, -0.75 * sip, 12, dt);
      this.rig.leftArm.rotation.z = THREE.MathUtils.damp(this.rig.leftArm.rotation.z, -0.28 * sip, 12, dt);
      this.rig.leftForearm.rotation.x = THREE.MathUtils.damp(this.rig.leftForearm.rotation.x, -1.25 * sip, 12, dt);
      this.rig.umbrellaRig.group.rotation.set(0, 0, 0);
    } else if (this.readingLetterTimer > 0) {
      this.rig.leftArm.rotation.x = THREE.MathUtils.damp(this.rig.leftArm.rotation.x, -0.64, 10, dt);
      this.rig.leftArm.rotation.z = THREE.MathUtils.damp(this.rig.leftArm.rotation.z, -0.24, 10, dt);
      this.rig.leftForearm.rotation.x = THREE.MathUtils.damp(this.rig.leftForearm.rotation.x, -0.92, 10, dt);
      this.rig.umbrellaRig.group.rotation.set(0, 0, 0);
    } else if (this.interactAnimTimer > 0) {
      this.rig.leftArm.rotation.x = THREE.MathUtils.damp(this.rig.leftArm.rotation.x, -0.95, 14, dt);
      this.rig.leftArm.rotation.z = THREE.MathUtils.damp(this.rig.leftArm.rotation.z, 0, 10, dt);
      this.rig.leftForearm.rotation.x = THREE.MathUtils.damp(this.rig.leftForearm.rotation.x, -0.45, 14, dt);
      this.rig.umbrellaRig.group.rotation.set(0, 0, 0);
    } else if (umb > 0.015) {
      // V5.3 Ergonomic Left-Hand Umbrella Hold (right hand stays 100% free for the Hurricane Lantern!)
      const walkBob = moving ? sinC * 0.038 : Math.sin(this.idleTime * 1.45) * 0.014;
      const targetArmX = THREE.MathUtils.lerp(-swing * 0.85, -0.46 + walkBob, umb);
      // Slight inward pull (positive Z on left arm moves hand inward toward chest/shoulder)
      const targetArmZ = THREE.MathUtils.lerp(0.05, -0.11, umb);
      const targetForearmX = THREE.MathUtils.lerp(-0.22, -1.04, umb);
      this.rig.leftArm.rotation.x = THREE.MathUtils.damp(this.rig.leftArm.rotation.x, targetArmX, 11, dt);
      this.rig.leftArm.rotation.z = THREE.MathUtils.damp(this.rig.leftArm.rotation.z, targetArmZ, 11, dt);
      this.rig.leftForearm.rotation.x = THREE.MathUtils.damp(this.rig.leftForearm.rotation.x, targetForearmX, 11, dt);

      // Exact quaternion inverse of parent chain (torso * leftArm * leftForearm) so umbrella shaft
      // stands naturally upright centered over Arif's head & shoulders with subtle monsoon wind cant!
      this._qTorso.setFromEuler(this.rig.torso.rotation);
      this._qArm.setFromEuler(this.rig.leftArm.rotation);
      this._qForearm.setFromEuler(this.rig.leftForearm.rotation);
      this._qParent.copy(this._qTorso).multiply(this._qArm).multiply(this._qForearm).invert();
      const windSwayX = Math.sin(this.idleTime * 2.1) * 0.025 + (moving ? cosC * 0.02 : 0);
      const windSwayZ = Math.cos(this.idleTime * 1.7) * 0.022;
      // Slight rearward pitch (-0.09) + slight rightward tilt (-0.11) centers the dome cleanly over Arif's head
      this._tmpEuler.set(-0.09 + windSwayX, 0, -0.11 + windSwayZ, 'XYZ');
      this._qTarget.setFromEuler(this._tmpEuler);
      this.rig.umbrellaRig.group.quaternion.copy(this._qParent).multiply(this._qTarget);
    } else {
      this.rig.leftArm.rotation.x = -swing * 0.85;
      this.rig.leftArm.rotation.z = THREE.MathUtils.damp(this.rig.leftArm.rotation.z, 0.05 + flinchPulse * 0.18, 10, dt);
      const elbowTarget = this.isRunning ? -0.95 : moving ? -0.32 - Math.max(0, -sinC) * 0.25 : -0.18;
      this.rig.leftForearm.rotation.x = THREE.MathUtils.damp(this.rig.leftForearm.rotation.x, elbowTarget, 11, dt);
      this.rig.umbrellaRig.group.rotation.set(0, 0, 0);
    }

    // Articulated Right Arm + Elbow + Natural Hurricane Lantern Pendulum Inertia
    if (this.backpackAnimTimer > 0 && !lanternOn) {
      const p = Math.sin((this.backpackAnimTimer / 0.72) * Math.PI);
      this.rig.rightArm.rotation.x = THREE.MathUtils.damp(this.rig.rightArm.rotation.x, -0.92 * p, 14, dt);
      this.rig.rightForearm.rotation.x = THREE.MathUtils.damp(this.rig.rightForearm.rotation.x, -0.85 * p, 14, dt);
    } else if (hasLantern && lanternOn) {
      const holdUpper = this.isRunning ? -0.42 : this.isCrouching ? -0.36 : -0.52;
      const holdForearm = this.isRunning ? -0.68 : -0.58;
      const sway = sinC * (this.isRunning ? 0.11 : 0.06);
      const fearTremble = fear > 55 ? Math.sin(this.idleTime * 23) * 0.032 * ((fear - 55) / 45) : 0;
      this.rig.rightArm.rotation.x = THREE.MathUtils.damp(this.rig.rightArm.rotation.x, holdUpper + sway + fearTremble, 10, dt);
      this.rig.rightForearm.rotation.x = THREE.MathUtils.damp(this.rig.rightForearm.rotation.x, holdForearm, 10, dt);
      const totalArmPitch = this.rig.rightArm.rotation.x + this.rig.rightForearm.rotation.x;
      this.rig.lanternRig.group.rotation.x = -totalArmPitch * 0.88 - cosC * 0.07;
      this.rig.lanternRig.group.rotation.z = Math.sin(this.idleTime * 1.9) * 0.035 + fearTremble * 1.4;
    } else {
      this.rig.rightArm.rotation.x = swing * 0.82;
      const rElbow = this.isRunning ? -0.92 : moving ? -0.28 - Math.max(0, sinC) * 0.22 : -0.16;
      this.rig.rightForearm.rotation.x = THREE.MathUtils.damp(this.rig.rightForearm.rotation.x, rElbow, 11, dt);
      const totalPitch = this.rig.rightArm.rotation.x + this.rig.rightForearm.rotation.x;
      this.rig.lanternRig.group.rotation.x = -totalPitch * 0.72;
    }

    // Expressive head look-at (voice reaction -> look-behind -> reading letter -> nearby interactable -> fear/confusion)
    let headYawTarget = Math.sin(this.idleTime * 0.65) * 0.06;
    let headPitchTarget = this.isCrouching ? -0.22 : breath * 0.6;
    let headRollTarget = 0;

    if (this.voiceReactTimer > 0) {
      headYawTarget = this.voiceReactYaw;
      headRollTarget = this.emotion === 'confusion' ? 0.09 : 0;
    } else if (this.lookBehindTimer > 0) {
      headYawTarget = Math.PI * 0.44;
    } else if (this.readingLetterTimer > 0) {
      headPitchTarget = 0.26;
      headYawTarget = -0.1;
    } else if (lookTargetX !== null) {
      const dx = lookTargetX - this.position.x;
      const rel = dx * this.facingDir;
      headYawTarget = THREE.MathUtils.clamp(rel * 0.08, -0.35, 0.35);
    } else if (fear > 65) {
      headYawTarget = Math.sin(this.idleTime * 2.4) * 0.16;
    }

    if (flinchPulse > 0.01) {
      headPitchTarget -= flinchPulse * 0.22;
    } else if (this.emotion === 'sadness') {
      headPitchTarget += 0.14;
    }

    this.rig.head.rotation.y = THREE.MathUtils.damp(this.rig.head.rotation.y, headYawTarget, 6.5, dt);
    this.rig.head.rotation.x = THREE.MathUtils.damp(this.rig.head.rotation.x, headPitchTarget, 8, dt);
    this.rig.head.rotation.z = THREE.MathUtils.damp(this.rig.head.rotation.z, headRollTarget, 6, dt);

    // Contact shadow stays flush on ground under Arif
    const shadowScale = Math.max(0.52, 1 - Math.max(0, this.position.y) * 0.22);
    this.rig.shadowPlane.scale.setScalar(shadowScale);
    this.rig.shadowPlane.position.y = Math.max(0.02, -this.position.y + 0.025);
  }

  private blinkTimer = 2.8;
  private blinkProgress = 0;

  /**
   * Drives subtle blinking and audio-amplitude-driven mouth motion on Arif's sculpted head.
   * CRITICAL: When speakingAloud is false (e.g., internal monologue / inner thoughts),
   * mouth movement is strictly zero so Arif's lips never move during internal thoughts!
   */
  public updateFacialAnimation(dt: number, voiceAmplitude: number, speakingAloud: boolean, fear: number): void {
    const eyelids = this.rig.head.userData.eyelids as THREE.Mesh[] | undefined;
    const mouth = this.rig.head.userData.mouth as THREE.Mesh | undefined;

    if (eyelids && eyelids.length > 0) {
      let lidRot = -0.78;
      if (this.forcedPosture === 'sleeping') {
        lidRot = 0.2; // Eyes gently closed while sleeping
      } else {
        this.blinkTimer -= dt;
        if (this.blinkTimer <= 0 && this.blinkProgress <= 0) {
          this.blinkProgress = 0.16;
          const baseInterval = fear > 60 ? 2.2 : 3.6;
          this.blinkTimer = baseInterval + Math.random() * 2.4;
        }
        if (this.blinkProgress > 0) {
          this.blinkProgress = Math.max(0, this.blinkProgress - dt);
          const phase = Math.sin((this.blinkProgress / 0.16) * Math.PI);
          lidRot = -0.78 + phase * 0.96;
        }
      }
      for (const lid of eyelids) {
        lid.rotation.x = lidRot;
      }
    }

    const targetOpen = speakingAloud && this.forcedPosture !== 'sleeping' ? Math.min(1, voiceAmplitude) : 0;
    if (mouth) {
      const targetScaleY = 1 + targetOpen * 1.45;
      const targetScaleX = 1 - targetOpen * 0.14;
      mouth.scale.x = THREE.MathUtils.damp(mouth.scale.x, targetScaleY, 18, dt);
      mouth.scale.y = THREE.MathUtils.damp(mouth.scale.y, targetScaleX, 18, dt);
    }
    if (this.rig.mouthMorphs && this.rig.mouthMorphs.length > 0) {
      this.rig.updateMouthOpen(targetOpen);
    }
    const fearTier = fear >= 80 ? 'extreme' : fear >= 55 ? 'high' : fear >= 30 ? 'moderate' : 'low';
    this.rig.setEmotionExpression(this.emotion, fearTier);
  }
}
