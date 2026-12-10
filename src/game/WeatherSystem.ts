import * as THREE from 'three';

export interface WeatherConfig {
  rainIntensity: number; // 0 to 1
  windStrength: number; // 0 to 2
  fogColor: number;
  fogDensity: number;
  lightningEnabled: boolean;
  skyColor: number;
}

export class WeatherSystem {
  private rainPoints: THREE.Points | null = null;
  private rainPositions: Float32Array | null = null;
  private rainCount = 900;

  private mistGroup: THREE.Group | null = null;
  private lightningLight: THREE.DirectionalLight | null = null;

  public config: WeatherConfig = {
    rainIntensity: 0.5,
    windStrength: 0.7,
    fogColor: 0x0b1420,
    fogDensity: 0.036,
    lightningEnabled: false,
    skyColor: 0x0b1420,
  };

  private nextLightningTimer = 7;
  private lightningFlashIntensity = 0;
  public justStruckLightning = false;

  public attachToScene(scene: THREE.Scene, isLowGraphics: boolean): void {
    this.rainCount = isLowGraphics ? 360 : 950;

    // Rain particles
    this.rainPositions = new Float32Array(this.rainCount * 3);
    for (let i = 0; i < this.rainCount; i++) {
      this.rainPositions[i * 3] = (Math.random() - 0.5) * 42;
      this.rainPositions[i * 3 + 1] = Math.random() * 18;
      this.rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 20;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0x8ea9bd,
      size: 0.085,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    this.rainPoints = new THREE.Points(geo, mat);
    this.rainPoints.frustumCulled = false;
    scene.add(this.rainPoints);

    // Drifting low-lying ground mist strips
    this.mistGroup = new THREE.Group();
    const mistCanvas = document.createElement('canvas');
    mistCanvas.width = 128;
    mistCanvas.height = 128;
    const mctx = mistCanvas.getContext('2d')!;
    const grad = mctx.createRadialGradient(64, 64, 8, 64, 64, 62);
    grad.addColorStop(0, 'rgba(119, 138, 142, 0.24)');
    grad.addColorStop(1, 'rgba(119, 138, 142, 0)');
    mctx.fillStyle = grad;
    mctx.fillRect(0, 0, 128, 128);
    const mistTex = new THREE.CanvasTexture(mistCanvas);

    const mistMat = new THREE.MeshBasicMaterial({
      map: mistTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
      side: THREE.DoubleSide,
    });
    const mistGeo = new THREE.PlaneGeometry(14, 4.5);
    const mistCount = isLowGraphics ? 5 : 10;
    for (let i = 0; i < mistCount; i++) {
      const m = new THREE.Mesh(mistGeo, mistMat);
      m.position.set((i - mistCount / 2) * 8, 1.3 + (i % 3) * 0.5, -3.5 - (i % 4) * 2.2);
      this.mistGroup.add(m);
    }
    scene.add(this.mistGroup);

    // Lightning flash directional light
    this.lightningLight = new THREE.DirectionalLight(0xb8d4f0, 0);
    this.lightningLight.position.set(-10, 26, 8);
    scene.add(this.lightningLight);
  }

  public setConfig(scene: THREE.Scene, cfg: WeatherConfig): void {
    this.config = { ...cfg };
    scene.background = new THREE.Color(cfg.skyColor);
    scene.fog = new THREE.FogExp2(cfg.fogColor, cfg.fogDensity);
    if (this.rainPoints) {
      this.rainPoints.visible = cfg.rainIntensity > 0.02;
      (this.rainPoints.material as THREE.PointsMaterial).opacity = 0.2 + cfg.rainIntensity * 0.42;
    }
  }

  public triggerLightning(reducedFlashing: boolean): void {
    this.lightningFlashIntensity = reducedFlashing ? 1.1 : 3.2;
    this.justStruckLightning = true;
  }

  public update(dt: number, anchorX: number, time: number, reducedFlashing: boolean): void {
    this.justStruckLightning = false;

    // Update rain centered around camera/player X
    if (this.rainPoints && this.rainPositions && this.config.rainIntensity > 0.02) {
      const fallSpeed = 14 + this.config.rainIntensity * 8;
      const driftX = -this.config.windStrength * 3.8;
      const posAttr = this.rainPoints.geometry.attributes.position as THREE.BufferAttribute;

      for (let i = 0; i < this.rainCount; i++) {
        let rx = this.rainPositions[i * 3] + driftX * dt;
        let ry = this.rainPositions[i * 3 + 1] - fallSpeed * dt;
        if (ry < 0) {
          ry = 15 + Math.random() * 5;
          rx = anchorX + (Math.random() - 0.5) * 44;
        }
        if (rx < anchorX - 24) rx += 48;
        if (rx > anchorX + 24) rx -= 48;
        this.rainPositions[i * 3] = rx;
        this.rainPositions[i * 3 + 1] = ry;
      }
      posAttr.needsUpdate = true;
    }

    // Drift mist planes near anchorX
    if (this.mistGroup) {
      this.mistGroup.children.forEach((child, idx) => {
        child.position.x -= dt * (0.35 + this.config.windStrength * 0.35);
        if (child.position.x < anchorX - 34) {
          child.position.x = anchorX + 34;
        }
        child.position.y = 1.2 + Math.sin(time * 0.4 + idx) * 0.25;
      });
    }

    // Lightning timer & decay
    if (this.config.lightningEnabled) {
      this.nextLightningTimer -= dt;
      if (this.nextLightningTimer <= 0) {
        this.nextLightningTimer = 8 + Math.random() * 11;
        this.triggerLightning(reducedFlashing);
      }
    }

    if (this.lightningLight) {
      if (this.lightningFlashIntensity > 0.01) {
        this.lightningFlashIntensity = Math.max(0, this.lightningFlashIntensity - dt * 7.5);
        this.lightningLight.intensity = this.lightningFlashIntensity;
      } else {
        this.lightningLight.intensity = 0;
      }
    }
  }
}
