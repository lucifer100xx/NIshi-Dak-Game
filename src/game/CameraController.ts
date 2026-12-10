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
  private time = 0;

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(this.baseFov, aspect, 0.15, 160);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentTarget);
  }

  public setBounds(bounds: Partial<CameraBounds>): void {
    this.bounds = { ...this.bounds, ...bounds };
  }

  public snapTo(x: number, y: number, z: number): void {
    const cx = THREE.MathUtils.clamp(x, this.bounds.minX, this.bounds.maxX);
    this.currentPos.set(cx, y + this.bounds.offsetY, z + this.bounds.offsetZ);
    this.currentTarget.set(cx, y + this.bounds.lookOffsetY, z * 0.4);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentTarget);
  }

  public addShake(amount: number): void {
    this.shakeIntensity = Math.min(1.0, this.shakeIntensity + amount);
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    facingDir: number,
    options: {
      isChased: boolean;
      fear: number;
      cameraShakeEnabled: boolean;
      overridePos?: THREE.Vector3 | null;
      overrideLookAt?: THREE.Vector3 | null;
    },
  ): void {
    this.time += dt;

    if (options.overridePos && options.overrideLookAt) {
      this.currentPos.x = THREE.MathUtils.damp(this.currentPos.x, options.overridePos.x, 3.2, dt);
      this.currentPos.y = THREE.MathUtils.damp(this.currentPos.y, options.overridePos.y, 3.2, dt);
      this.currentPos.z = THREE.MathUtils.damp(this.currentPos.z, options.overridePos.z, 3.2, dt);

      this.currentTarget.x = THREE.MathUtils.damp(this.currentTarget.x, options.overrideLookAt.x, 3.6, dt);
      this.currentTarget.y = THREE.MathUtils.damp(this.currentTarget.y, options.overrideLookAt.y, 3.6, dt);
      this.currentTarget.z = THREE.MathUtils.damp(this.currentTarget.z, options.overrideLookAt.z, 3.6, dt);

      this.camera.position.copy(this.currentPos);
      this.camera.lookAt(this.currentTarget);
      return;
    }

    // Look-ahead along movement direction
    const desiredLookAhead = facingDir * (options.isChased ? 2.6 : 1.65);
    this.lookAheadX = THREE.MathUtils.damp(this.lookAheadX, desiredLookAhead, 2.8, dt);

    const desiredX = THREE.MathUtils.clamp(
      playerPos.x + this.lookAheadX,
      this.bounds.minX,
      this.bounds.maxX,
    );
    const desiredY = playerPos.y + this.bounds.offsetY + (options.isChased ? 0.25 : 0);
    const desiredZ = playerPos.z * 0.45 + this.bounds.offsetZ + (options.isChased ? 1.15 : 0);

    const smooth = options.isChased ? 6.5 : 4.2;
    this.currentPos.x = THREE.MathUtils.damp(this.currentPos.x, desiredX, smooth, dt);
    this.currentPos.y = THREE.MathUtils.damp(this.currentPos.y, desiredY, smooth, dt);
    this.currentPos.z = THREE.MathUtils.damp(this.currentPos.z, desiredZ, smooth, dt);

    const targetX = THREE.MathUtils.clamp(
      playerPos.x + this.lookAheadX * 0.65,
      this.bounds.minX - 2,
      this.bounds.maxX + 2,
    );
    this.currentTarget.x = THREE.MathUtils.damp(this.currentTarget.x, targetX, 6.2, dt);
    this.currentTarget.y = THREE.MathUtils.damp(
      this.currentTarget.y,
      playerPos.y + this.bounds.lookOffsetY,
      5.5,
      dt,
    );
    this.currentTarget.z = THREE.MathUtils.damp(this.currentTarget.z, playerPos.z * 0.55, 5.5, dt);

    // FOV widens slightly during chase for speed & tension
    this.targetFov = options.isChased ? 54 : 46;
    if (Math.abs(this.camera.fov - this.targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, this.targetFov, 4.0, dt);
      this.camera.updateProjectionMatrix();
    }

    // Decay impact/thunder shake + subtle fear handheld sway
    this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 1.9);
    let sx = 0;
    let sy = 0;
    if (options.cameraShakeEnabled) {
      const fearSway = Math.max(0, (options.fear - 30) / 70) * 0.055;
      const totalShake = this.shakeIntensity * 0.24 + (options.isChased ? 0.065 : 0);
      sx =
        Math.sin(this.time * 19.3) * totalShake +
        Math.sin(this.time * 1.8) * fearSway;
      sy =
        Math.cos(this.time * 23.1) * totalShake +
        Math.cos(this.time * 2.4) * fearSway;
    }

    this.camera.position.set(
      this.currentPos.x + sx,
      this.currentPos.y + sy,
      this.currentPos.z,
    );
    this.camera.lookAt(this.currentTarget);
  }

  public setAspect(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }
}
