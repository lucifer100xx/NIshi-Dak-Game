import * as THREE from 'three';
import type { ProceduralTextureSet } from '../assets/ProceduralTextures';

export interface RainExclusionZone {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  roofY: number;
}

export interface RoofDripZone {
  minX: number;
  maxX: number;
  z: number;
  roofY: number;
}

export interface WeatherConfig {
  rainIntensity: number; // 0 to 1
  windStrength: number; // 0 to 2
  fogColor: number;
  fogDensity: number;
  lightningEnabled: boolean;
  skyColor: number;
}

interface SplashEntry {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  duration: number;
  maxScale: number;
}

interface LeafEntry {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  phase: number;
  spinX: number;
  spinY: number;
  spinZ: number;
}

export class WeatherSystem {
  // Thin wind-slanted rain streaks (LineSegments — zero floating square points!)
  private rainLines: THREE.LineSegments | null = null;
  private rainPositions: Float32Array | null = null;
  private rainBasePos: Float32Array | null = null;
  private rainLengths: Float32Array | null = null;
  private rainCount = 700;

  // Ground puddle splash rings
  private splashGroup: THREE.Group | null = null;
  private splashes: SplashEntry[] = [];

  // Wind-blown falling leaves
  private leafGroup: THREE.Group | null = null;
  private leaves: LeafEntry[] = [];

  // Soft wispy low-lying mist ribbons
  private mistGroup: THREE.Group | null = null;
  private mistMats: THREE.MeshBasicMaterial[] = [];
  private fallbackMistTex: THREE.CanvasTexture | null = null;

  private lightningLight: THREE.DirectionalLight | null = null;
  private lightningPhase = 0; // Drives realistic double-flicker storm lightning
  private lightningActive = false;
  private lightningMaxIntensity = 0;

  public config: WeatherConfig = {
    rainIntensity: 0.5,
    windStrength: 0.7,
    fogColor: 0x0b1624,
    fogDensity: 0.026,
    lightningEnabled: false,
    skyColor: 0x091320,
  };

  private nextLightningTimer = 7.5;
  public lightningFlashIntensity = 0;
  public justStruckLightning = false;
  private exclusionZones: RainExclusionZone[] = [];
  private roofDripZones: RoofDripZone[] = [];
  private roofDripLines: THREE.LineSegments | null = null;
  private roofDripPositions: Float32Array | null = null;
  private roofDripPhases: Float32Array | null = null;
  private roofDripCount = 36;

  public setExclusionZones(zones: RainExclusionZone[]): void {
    this.exclusionZones = zones ? zones.map((z) => ({ ...z })) : [];
  }

  public setRoofDripZones(zones: RoofDripZone[]): void {
    this.roofDripZones = zones ? zones.map((z) => ({ ...z })) : [];
    if (this.roofDripLines) {
      this.roofDripLines.visible = this.roofDripZones.length > 0 && this.config.rainIntensity > 0.04;
    }
  }

  private isInsideRainExclusion(x: number, y: number, z: number): boolean {
    for (let i = 0; i < this.exclusionZones.length; i++) {
      const zone = this.exclusionZones[i];
      if (x >= zone.minX && x <= zone.maxX && z >= zone.minZ && z <= zone.maxZ && y <= zone.roofY) {
        return true;
      }
    }
    return false;
  }

  public attachToScene(
    scene: THREE.Scene,
    quality: 'low' | 'medium' | 'high' | 'cinematic',
    textures?: ProceduralTextureSet | null,
  ): void {
    this.rainCount = quality === 'low' ? 280 : quality === 'medium' ? 680 : quality === 'high' ? 1150 : 1550;

    // 1. Wind-slanted rain streaks (2 vertices per drop)
    this.rainPositions = new Float32Array(this.rainCount * 6);
    this.rainBasePos = new Float32Array(this.rainCount * 3);
    this.rainLengths = new Float32Array(this.rainCount);

    for (let i = 0; i < this.rainCount; i++) {
      const rx = (Math.random() - 0.5) * 48;
      const ry = Math.random() * 19;
      const rz = -12 + Math.random() * 20; // Spread from foreground to mid-background
      this.rainBasePos[i * 3] = rx;
      this.rainBasePos[i * 3 + 1] = ry;
      this.rainBasePos[i * 3 + 2] = rz;
      this.rainLengths[i] = 0.55 + Math.random() * 0.55;

      const idx6 = i * 6;
      this.rainPositions[idx6] = rx;
      this.rainPositions[idx6 + 1] = ry;
      this.rainPositions[idx6 + 2] = rz;
      this.rainPositions[idx6 + 3] = rx - 0.14;
      this.rainPositions[idx6 + 4] = ry - this.rainLengths[i];
      this.rainPositions[idx6 + 5] = rz;
    }

    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    const rainMat = new THREE.LineBasicMaterial({
      color: 0x9ebcd6,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    this.rainLines = new THREE.LineSegments(rainGeo, rainMat);
    this.rainLines.frustumCulled = false;
    scene.add(this.rainLines);

    // 2. Pooled ground rain splash rings
    this.splashes = [];
    this.splashGroup = new THREE.Group();
    const splashCount = quality === 'low' ? 12 : quality === 'medium' ? 24 : quality === 'high' ? 38 : 54;
    const splashGeo = new THREE.PlaneGeometry(0.42, 0.42);
    splashGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < splashCount; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: textures?.splashRing ?? null,
        color: 0xa6c4de,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const mesh = new THREE.Mesh(splashGeo, mat);
      mesh.position.set((Math.random() - 0.5) * 32, 0.032, (Math.random() - 0.5) * 8);
      this.splashGroup.add(mesh);
      this.splashes.push({
        mesh,
        mat,
        age: Math.random() * 0.65,
        duration: 0.35 + Math.random() * 0.32,
        maxScale: 0.7 + Math.random() * 0.9,
      });
    }
    scene.add(this.splashGroup);

    // 3. Wind-blown monsoon falling leaves
    this.leaves = [];
    this.leafGroup = new THREE.Group();
    const leafCount = quality === 'low' ? 8 : quality === 'medium' ? 18 : quality === 'high' ? 28 : 38;
    const leafGeo = new THREE.PlaneGeometry(0.18, 0.08);
    const leafMat = new THREE.MeshStandardMaterial({
      map: textures?.fallingLeaf ?? null,
      color: 0x5c6a43,
      roughness: 0.85,
      alphaTest: textures?.fallingLeaf ? 0.25 : 0,
      transparent: !textures?.fallingLeaf,
      opacity: 0.9,
      side: THREE.DoubleSide,
    });
    for (let i = 0; i < leafCount; i++) {
      const mesh = new THREE.Mesh(leafGeo, leafMat);
      mesh.position.set((Math.random() - 0.5) * 38, 1.5 + Math.random() * 9, -6 + Math.random() * 11);
      mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
      this.leafGroup.add(mesh);
      this.leaves.push({
        mesh,
        vx: -(0.7 + Math.random() * 1.4),
        vy: -(0.35 + Math.random() * 0.65),
        phase: Math.random() * Math.PI * 2,
        spinX: (Math.random() - 0.5) * 3.0,
        spinY: (Math.random() - 0.5) * 2.4,
        spinZ: (Math.random() - 0.5) * 2.8,
      });
    }
    scene.add(this.leafGroup);

    // 4. Soft wispy low-lying mist ribbons (tinted to scene fog color!)
    const mistTex = textures?.mistPuff ?? this.getFallbackMistTexture();
    this.mistGroup = new THREE.Group();
    this.mistMats = [];
    const mistCount = quality === 'low' ? 6 : quality === 'medium' ? 11 : quality === 'high' ? 16 : 20;
    const mistGeo = new THREE.PlaneGeometry(18, 4.4);
    for (let i = 0; i < mistCount; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: mistTex,
        color: 0x3b5875,
        transparent: true,
        depthWrite: false,
        opacity: 0.16 + (i % 3) * 0.04,
        side: THREE.DoubleSide,
      });
      this.mistMats.push(mat);
      const m = new THREE.Mesh(mistGeo, mat);
      const depthLayer = -4.2 - (i % 4) * 3.1;
      m.position.set((i - mistCount / 2) * 7.5, 1.35 + (i % 3) * 0.55, depthLayer);
      m.scale.set(0.85 + (i % 3) * 0.28, 0.8 + (i % 2) * 0.32, 1);
      this.mistGroup.add(m);
    }
    scene.add(this.mistGroup);

    // 5. Storm lightning directional flash
    this.lightningLight = new THREE.DirectionalLight(0xc8e2ff, 0);
    this.lightningLight.position.set(-14, 28, 10);
    scene.add(this.lightningLight);

    // 6. Lightweight rainwater dripping from tin roof eaves
    this.roofDripCount = quality === 'low' ? 14 : quality === 'medium' ? 28 : quality === 'high' ? 44 : 60;
    this.roofDripPositions = new Float32Array(this.roofDripCount * 6);
    this.roofDripPhases = new Float32Array(this.roofDripCount);
    for (let i = 0; i < this.roofDripCount; i++) {
      this.roofDripPhases[i] = Math.random();
    }
    const dripGeo = new THREE.BufferGeometry();
    dripGeo.setAttribute('position', new THREE.BufferAttribute(this.roofDripPositions, 3));
    const dripMat = new THREE.LineBasicMaterial({
      color: 0xa9c7e0,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.roofDripLines = new THREE.LineSegments(dripGeo, dripMat);
    this.roofDripLines.frustumCulled = false;
    this.roofDripLines.visible = false;
    scene.add(this.roofDripLines);
  }

  private getFallbackMistTexture(): THREE.CanvasTexture {
    if (!this.fallbackMistTex) {
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 64;
      const ctx = c.getContext('2d')!;
      const g = ctx.createRadialGradient(64, 34, 6, 64, 34, 58);
      g.addColorStop(0, 'rgba(200, 220, 238, 0.38)');
      g.addColorStop(0.6, 'rgba(180, 204, 224, 0.12)');
      g.addColorStop(1, 'rgba(160, 188, 210, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 64);
      this.fallbackMistTex = new THREE.CanvasTexture(c);
      this.fallbackMistTex.colorSpace = THREE.SRGBColorSpace;
    }
    return this.fallbackMistTex;
  }

  public setConfig(scene: THREE.Scene, cfg: WeatherConfig): void {
    this.config = { ...cfg };
    scene.background = new THREE.Color(cfg.skyColor);
    scene.fog = new THREE.FogExp2(cfg.fogColor, cfg.fogDensity);

    const hasRain = cfg.rainIntensity > 0.02;
    if (this.rainLines) {
      this.rainLines.visible = hasRain;
      const mat = this.rainLines.material as THREE.LineBasicMaterial;
      mat.opacity = 0.16 + cfg.rainIntensity * 0.34;
    }
    if (this.splashGroup) {
      this.splashGroup.visible = hasRain;
    }
    if (this.leafGroup) {
      this.leafGroup.visible = cfg.windStrength > 0.25;
    }
    // Tint low-lying mist slightly brighter than fogColor for seamless layered depth
    const fogTint = new THREE.Color(cfg.fogColor).lerp(new THREE.Color(0x6d90b3), 0.32);
    for (let i = 0; i < this.mistMats.length; i++) {
      this.mistMats[i].color.copy(fogTint);
      this.mistMats[i].opacity = Math.min(0.28, 0.08 + cfg.fogDensity * 4.2 + (i % 3) * 0.025);
    }
  }

  public triggerLightning(reducedFlashing: boolean): void {
    this.lightningActive = true;
    this.lightningPhase = 0;
    this.lightningMaxIntensity = reducedFlashing ? 1.35 : 3.85;
    this.lightningFlashIntensity = this.lightningMaxIntensity;
    this.justStruckLightning = true;
  }

  public update(dt: number, anchorX: number, time: number, reducedFlashing: boolean): void {
    this.justStruckLightning = false;

    const rainOn = this.config.rainIntensity > 0.02;

    // 1. Update wind-slanted rain streaks
    if (this.rainLines && this.rainPositions && this.rainBasePos && this.rainLengths && rainOn) {
      const fallSpeed = 16.5 + this.config.rainIntensity * 10.5;
      const windX = -this.config.windStrength * 4.4;
      const slantRatio = windX / fallSpeed; // Physically slanted streak angle
      const streakScale = 0.75 + this.config.rainIntensity * 0.5;
      const posAttr = this.rainLines.geometry.attributes.position as THREE.BufferAttribute;

      for (let i = 0; i < this.rainCount; i++) {
        const i3 = i * 3;
        let rx = this.rainBasePos[i3] + windX * dt;
        let ry = this.rainBasePos[i3 + 1] - fallSpeed * dt;
        const rz = this.rainBasePos[i3 + 2];

        if (ry < 0) {
          ry = 15.5 + Math.random() * 5.5;
          rx = anchorX + (Math.random() - 0.5) * 48;
        }
        if (rx < anchorX - 25) rx += 50;
        if (rx > anchorX + 25) rx -= 50;

        this.rainBasePos[i3] = rx;
        this.rainBasePos[i3 + 1] = ry;

        const len = this.rainLengths[i] * streakScale;
        const dx = len * slantRatio;
        const idx6 = i * 6;
        // Strictly block rain streaks from falling inside covered building interiors!
        if (this.isInsideRainExclusion(rx, ry, rz) || this.isInsideRainExclusion(rx + dx, ry - len, rz)) {
          this.rainPositions[idx6] = 0;
          this.rainPositions[idx6 + 1] = -50;
          this.rainPositions[idx6 + 2] = 0;
          this.rainPositions[idx6 + 3] = 0;
          this.rainPositions[idx6 + 4] = -50;
          this.rainPositions[idx6 + 5] = 0;
        } else {
          this.rainPositions[idx6] = rx;
          this.rainPositions[idx6 + 1] = ry;
          this.rainPositions[idx6 + 2] = rz;
          this.rainPositions[idx6 + 3] = rx + dx;
          this.rainPositions[idx6 + 4] = ry - len;
          this.rainPositions[idx6 + 5] = rz;
        }
      }
      posAttr.needsUpdate = true;
    }

    // 2. Update ground rain splash rings (skipping indoor exclusion zones)
    if (this.splashGroup && rainOn) {
      const intensityOpacity = 0.16 + this.config.rainIntensity * 0.34;
      for (let i = 0; i < this.splashes.length; i++) {
        const s = this.splashes[i];
        s.age += dt;
        if (s.age >= s.duration) {
          s.age = 0;
          s.duration = 0.32 + Math.random() * 0.34;
          s.maxScale = 0.55 + Math.random() * 0.85;
          const sx = anchorX + (Math.random() - 0.5) * 30;
          const sz = -4.5 + Math.random() * 7.8;
          s.mesh.position.set(sx, 0.032, sz);
        }
        if (this.isInsideRainExclusion(s.mesh.position.x, 0.1, s.mesh.position.z)) {
          s.mat.opacity = 0;
          s.mesh.visible = false;
          continue;
        }
        const t = s.age / s.duration;
        const sc = 0.18 + t * s.maxScale;
        s.mesh.scale.set(sc, sc, sc);
        s.mat.opacity = Math.sin(t * Math.PI) * intensityOpacity;
        s.mesh.visible = s.mat.opacity > 0.005;
      }
    }

    // 2b. Update rainwater dripping off corrugated tin roof eaves
    if (this.roofDripLines && this.roofDripPositions && this.roofDripPhases) {
      const showDrips = rainOn && this.roofDripZones.length > 0;
      this.roofDripLines.visible = showDrips;
      if (showDrips) {
        const posAttr = this.roofDripLines.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < this.roofDripCount; i++) {
          const zDef = this.roofDripZones[i % this.roofDripZones.length];
          const frac = ((i * 0.37) % 1 + 1) % 1;
          this.roofDripPhases[i] = (this.roofDripPhases[i] + dt * (0.95 + this.config.rainIntensity * 0.9)) % 1;
          const p = this.roofDripPhases[i];
          const dx = zDef.minX + frac * Math.max(0.2, zDef.maxX - zDef.minX);
          const yTop = zDef.roofY * (1 - p * p);
          const idx = i * 6;
          this.roofDripPositions[idx] = dx;
          this.roofDripPositions[idx + 1] = yTop;
          this.roofDripPositions[idx + 2] = zDef.z;
          this.roofDripPositions[idx + 3] = dx;
          this.roofDripPositions[idx + 4] = Math.max(0.02, yTop - 0.16);
          this.roofDripPositions[idx + 5] = zDef.z;
        }
        posAttr.needsUpdate = true;
      }
    }

    // 3. Update wind-blown falling leaves
    if (this.leafGroup && this.leafGroup.visible) {
      const windMult = Math.max(0.4, this.config.windStrength);
      for (let i = 0; i < this.leaves.length; i++) {
        const leaf = this.leaves[i];
        const m = leaf.mesh;
        m.position.x += leaf.vx * windMult * dt + Math.sin(time * 2.1 + leaf.phase) * 0.35 * dt;
        m.position.y += (leaf.vy + Math.cos(time * 2.6 + leaf.phase) * 0.18) * dt;
        m.rotation.x += leaf.spinX * dt;
        m.rotation.y += leaf.spinY * dt;
        m.rotation.z += leaf.spinZ * dt;

        m.visible = !this.isInsideRainExclusion(m.position.x, m.position.y, m.position.z);

        if (m.position.y < 0.08 || m.position.x < anchorX - 22) {
          m.position.set(
            anchorX + 12 + Math.random() * 14,
            4.5 + Math.random() * 6.5,
            -5.5 + Math.random() * 10,
          );
        }
      }
    }

    // 4. Drift low-lying atmospheric mist layers
    if (this.mistGroup) {
      const drift = dt * (0.28 + this.config.windStrength * 0.38);
      for (let i = 0; i < this.mistGroup.children.length; i++) {
        const child = this.mistGroup.children[i];
        child.position.x -= drift * (0.75 + (i % 3) * 0.2);
        if (child.position.x < anchorX - 38) {
          child.position.x = anchorX + 38;
        }
        child.position.y = 1.25 + (i % 3) * 0.45 + Math.sin(time * 0.38 + i * 1.1) * 0.22;
      }
    }

    // 5. Storm double-flicker lightning
    if (this.config.lightningEnabled) {
      this.nextLightningTimer -= dt;
      if (this.nextLightningTimer <= 0) {
        this.nextLightningTimer = 8.0 + Math.random() * 11.5;
        this.triggerLightning(reducedFlashing);
      }
    }

    if (this.lightningLight) {
      if (this.lightningActive) {
        this.lightningPhase += dt;
        const p = this.lightningPhase;
        // Sharp primary strike -> brief trough -> secondary double-flash -> smooth decay
        let envelope = 0;
        if (p < 0.07) {
          envelope = p / 0.07;
        } else if (p < 0.16) {
          envelope = 1.0 - ((p - 0.07) / 0.09) * 0.72;
        } else if (p < 0.23) {
          envelope = 0.28 + ((p - 0.16) / 0.07) * 0.65;
        } else if (p < 0.62) {
          envelope = Math.max(0, 0.93 * (1 - (p - 0.23) / 0.39));
        } else {
          this.lightningActive = false;
          envelope = 0;
        }
        this.lightningFlashIntensity = envelope * this.lightningMaxIntensity;
        this.lightningLight.intensity = this.lightningFlashIntensity;
        this.lightningLight.position.x = anchorX - 14;
      } else {
        this.lightningFlashIntensity = 0;
        this.lightningLight.intensity = 0;
      }
    }
  }

  public dispose(): void {
    this.fallbackMistTex?.dispose();
    this.fallbackMistTex = null;
    this.mistMats = [];
    this.splashes = [];
    this.leaves = [];
  }
}
