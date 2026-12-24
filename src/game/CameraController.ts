import * as THREE from 'three';

export interface CameraBounds {
  minX: number;
  maxX: number;
  offsetY: number;
  offsetZ: number;
  lookOffsetY: number;
}

export class CameraController {
  public camera: THREE.PerspectiveCamera;
  public bounds: CameraBounds = {
    minX: -34,
    maxX: 34,
    offsetY: 3.1,
    offsetZ: 9.6,
    lookOffsetY: 1.45,
  };

  private currentPos = new THREE.Vector3(0, 3.1, 9.6);
  private currentTarget = new THREE.Vector3(0, 1.45, 0);
  private lookAheadX = 0;
  private shakeIntensity = 0;
  private baseFov = 46;
  private targetFov = 46;
  private aspect = 16 / 9;
  private manualLookX = 0;
  private manualLookY = 0;
  private manualLookIdleTimer = 0;
  private time = 0;

  // Temporary cinematic focus (e.g. pond reflection horror, hallway lightning reveal)
  private focusTimer = 0;
  private focusPos = new THREE.Vector3();
  private focusLook = new THREE.Vector3();

  constructor(aspect: number) {
    this.aspect = Math.max(0.4, aspect);
    this.camera = new THREE.PerspectiveCamera(this.getAspectAdjustedFov(this.baseFov), this.aspect, 0.15, 260);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentTarget);
  }

  public getAspectAdjustedFov(baseFov: number): number {
    if (this.aspect < 1.0) {
      // Portrait phones need extra vertical FOV so characters and path stay horizontally legible
      const portraitBoost = THREE.MathUtils.clamp((1.15 - this.aspect) * 20, 0, 14);
      return baseFov + portraitBoost;
    }
    if (this.aspect > 2.2) {
      // Short landscape viewports (e.g., 800x240 with browser toolbars) benefit from mild vertical headroom
      const ultraWideBoost = THREE.MathUtils.clamp((this.aspect - 2.2) * 5.2, 0, 7.5);
      return baseFov + ultraWideBoost;
    }
    return baseFov;
  }

  public applyTouchLook(dx: number, dy: number, sensitivity = 1.0, invertY = false): void {
    if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) return;
    const sens = THREE.MathUtils.clamp(sensitivity, 0.3, 2.5);
    const ySign = invertY ? -1 : 1;
    this.manualLookX = THREE.MathUtils.clamp(this.manualLookX + dx * 0.012 * sens, -3.2, 3.2);
    this.manualLookY = THREE.MathUtils.clamp(this.manualLookY - dy * 0.008 * sens * ySign, -1.05, 1.25);
    this.manualLookIdleTimer = 2.6;
  }

  public resetManualLook(): void {
    this.manualLookX = 0;
    this.manualLookY = 0;
    this.manualLookIdleTimer = 0;
  }

  public setBounds(bounds: Partial<CameraBounds>): void {
    this.bounds = { ...this.bounds, ...bounds };
  }

  public snapTo(x: number, y: number, z: number): void {
    const cx = THREE.MathUtils.clamp(x, this.bounds.minX, this.bounds.maxX);
    this.currentPos.set(cx, y + this.bounds.offsetY, z + this.bounds.offsetZ);
    this.currentTarget.set(cx, y + this.bounds.lookOffsetY, z * 0.4);
    this.focusTimer = 0;
    this.resetManualLook();
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentTarget);
  }

  public addShake(amount: number): void {
    this.shakeIntensity = Math.min(1.0, this.shakeIntensity + amount);
  }

  public triggerCinematicFocus(pos: THREE.Vector3, lookAt: THREE.Vector3, duration: number): void {
    this.focusPos.copy(pos);
    this.focusLook.copy(lookAt);
    this.focusTimer = duration;
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    facingDir: number,
    options: {
      isChased: boolean;
      isIndoor?: boolean;
      isHiding?: boolean;
      isPeeking?: boolean;
      hidingPeekDir?: -1 | 0 | 1;
      umbrellaOpen?: boolean;
      fear: number;
      cameraShakeEnabled: boolean;
      overridePos?: THREE.Vector3 | null;
      overrideLookAt?: THREE.Vector3 | null;
    },
  ): void {
    this.time += dt;

    if (this.focusTimer > 0) {
      this.focusTimer = Math.max(0, this.focusTimer - dt);
    }

    // Gently relax manual touch look offset after idle period or during high-stress hiding/chases
    if (options.isHiding || options.isChased) {
      this.manualLookX = THREE.MathUtils.damp(this.manualLookX, 0, 4.0, dt);
      this.manualLookY = THREE.MathUtils.damp(this.manualLookY, 0, 4.0, dt);
      this.manualLookIdleTimer = 0;
    } else if (this.manualLookIdleTimer > 0) {
      this.manualLookIdleTimer = Math.max(0, this.manualLookIdleTimer - dt);
    } else if (Math.abs(this.manualLookX) > 0.005 || Math.abs(this.manualLookY) > 0.005) {
      this.manualLookX = THREE.MathUtils.damp(this.manualLookX, 0, 1.35, dt);
      this.manualLookY = THREE.MathUtils.damp(this.manualLookY, 0, 1.35, dt);
    }

    const activeOverridePos = options.overridePos ?? (this.focusTimer > 0 ? this.focusPos : null);
    const activeOverrideLook = options.overrideLookAt ?? (this.focusTimer > 0 ? this.focusLook : null);

    if (activeOverridePos && activeOverrideLook) {
      this.currentPos.x = THREE.MathUtils.damp(this.currentPos.x, activeOverridePos.x, 3.0, dt);
      this.currentPos.y = THREE.MathUtils.damp(this.currentPos.y, activeOverridePos.y, 3.0, dt);
      this.currentPos.z = THREE.MathUtils.damp(this.currentPos.z, activeOverridePos.z, 3.0, dt);

      this.currentTarget.x = THREE.MathUtils.damp(this.currentTarget.x, activeOverrideLook.x, 3.4, dt);
      this.currentTarget.y = THREE.MathUtils.damp(this.currentTarget.y, activeOverrideLook.y, 3.4, dt);
      this.currentTarget.z = THREE.MathUtils.damp(this.currentTarget.z, activeOverrideLook.z, 3.4, dt);

      this.camera.position.copy(this.currentPos);
      this.camera.lookAt(this.currentTarget);
      return;
    }

    // Context-aware look-ahead & framing distance (with active limited peek when tucked in a hiding spot)
    const peekStrength = options.isPeeking ? 3.85 : 1.75;
    const hidingPeek = options.isHiding && options.hidingPeekDir ? options.hidingPeekDir * peekStrength : 0;
    const desiredLookAhead = options.isHiding
      ? hidingPeek
      : facingDir * (options.isChased ? 3.0 : options.isIndoor ? 1.15 : 1.85);
    this.lookAheadX = THREE.MathUtils.damp(this.lookAheadX, desiredLookAhead, options.isPeeking ? 4.8 : 2.9, dt);

    // Gradually move camera closer as fear rises, or tighter indoors, wider during calm exploration or chases
    const fearZoom = Math.max(0, (options.fear - 25) / 75) * 1.15;
    const indoorZoom = options.isIndoor ? 1.25 : 0;
    const hidingZoom = options.isHiding ? (options.isPeeking ? 0.55 : 1.15) : 0;
    const chasePullBack = options.isChased ? 1.3 : 0;
    const umbrellaHeadroom = options.umbrellaOpen && !options.isIndoor ? 0.18 : 0;

    // Aspect pull-back keeps full-body visibility intact on ultra-short mobile landscape & portrait screens
    const aspectPullBack =
      this.aspect > 2.2
        ? THREE.MathUtils.clamp((this.aspect - 2.2) * 0.95, 0, 1.45)
        : this.aspect < 1.0
          ? THREE.MathUtils.clamp((1.0 - this.aspect) * 2.1, 0, 1.35)
          : 0;

    const desiredX = THREE.MathUtils.clamp(
      playerPos.x + this.lookAheadX + this.manualLookX * 0.72,
      this.bounds.minX,
      this.bounds.maxX,
    );
    const rawDesiredY =
      playerPos.y +
      this.bounds.offsetY +
      umbrellaHeadroom +
      this.manualLookY * 0.45 +
      (options.isChased ? 0.28 : 0) -
      (options.isIndoor ? 0.28 : 0) -
      (options.isHiding ? (options.isPeeking ? 0.22 : 0.44) : 0);
    // Clamp camera height cleanly above ground and below indoor tin roof / hallway ceiling so it never clips!
    const minCamY = playerPos.y + 1.45;
    const maxCamY = options.isIndoor ? playerPos.y + 3.45 : playerPos.y + 7.5;
    const desiredY = THREE.MathUtils.clamp(rawDesiredY, minCamY, maxCamY);

    const desiredZ = Math.max(
      5.2,
      playerPos.z * 0.42 +
        this.bounds.offsetZ +
        chasePullBack +
        aspectPullBack -
        fearZoom -
        indoorZoom -
        hidingZoom,
    );

    const smooth = options.isChased ? 6.6 : 4.2;
    this.currentPos.x = THREE.MathUtils.damp(this.currentPos.x, desiredX, smooth, dt);
    this.currentPos.y = THREE.MathUtils.damp(this.currentPos.y, desiredY, smooth, dt);
    this.currentPos.z = THREE.MathUtils.damp(this.currentPos.z, desiredZ, smooth, dt);

    const targetX = THREE.MathUtils.clamp(
      playerPos.x + this.lookAheadX * (options.isHiding ? 0.85 : 0.65) + this.manualLookX,
      this.bounds.minX - 2.5,
      this.bounds.maxX + 2.5,
    );
    this.currentTarget.x = THREE.MathUtils.damp(this.currentTarget.x, targetX, 6.2, dt);
    this.currentTarget.y = THREE.MathUtils.damp(
      this.currentTarget.y,
      playerPos.y +
        this.bounds.lookOffsetY +
        umbrellaHeadroom * 0.45 +
        this.manualLookY * 0.85 -
        (options.isHiding ? 0.25 : 0),
      5.5,
      dt,
    );
    this.currentTarget.z = THREE.MathUtils.damp(this.currentTarget.z, playerPos.z * 0.55, 5.5, dt);

    // Dynamic FOV: wider during chase, tighter during tense moments, adapted for mobile aspect ratios
    const baseTargetFov = options.isChased ? 55 : options.isIndoor ? 44 : 46 - fearZoom * 1.6;
    this.targetFov = this.getAspectAdjustedFov(baseTargetFov);
    if (Math.abs(this.camera.fov - this.targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, this.targetFov, 4.0, dt);
      this.camera.updateProjectionMatrix();
    }

    // Impact/thunder shake + subtle nervous breathing handheld sway
    this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 1.9);
    let sx = 0;
    let sy = 0;
    if (options.cameraShakeEnabled) {
      const fearSway = Math.max(0, (options.fear - 28) / 72) * 0.055;
      const totalShake = this.shakeIntensity * 0.24 + (options.isChased ? 0.068 : 0);
      sx = Math.sin(this.time * 19.3) * totalShake + Math.sin(this.time * 1.8) * fearSway;
      sy = Math.cos(this.time * 23.1) * totalShake + Math.cos(this.time * 2.4) * fearSway;
    }

    this.camera.position.set(this.currentPos.x + sx, this.currentPos.y + sy, this.currentPos.z);
    this.camera.lookAt(this.currentTarget);
  }

  public setAspect(aspect: number): void {
    this.aspect = Math.max(0.4, aspect);
    this.camera.aspect = this.aspect;
    this.camera.fov = this.getAspectAdjustedFov(this.baseFov);
    this.camera.updateProjectionMatrix();
  }
}
