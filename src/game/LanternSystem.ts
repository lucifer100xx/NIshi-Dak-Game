import * as THREE from 'three';
import { LanternRig } from '../assets/ProceduralModels';

export class LanternSystem {
  public fuel = 100; // 0 to 100
  public isOn = false;
  public hasLantern = false;
  public supernaturalFlicker = 0; // 0 to 1 driven by Nishi proximity
  public malfunctionTimer = 0; // Temporary supernatural flicker/blackout

  private baseIntensity = 5.6;
  private flickerPhase = 0;

  public configure(hasLantern: boolean, isOn: boolean, fuel: number): void {
    this.hasLantern = hasLantern;
    this.isOn = hasLantern && isOn;
    this.fuel = Math.max(0, Math.min(100, fuel));
    this.malfunctionTimer = 0;
  }

  public toggle(): boolean {
    if (!this.hasLantern) return false;
    this.isOn = !this.isOn;
    if (this.isOn && this.malfunctionTimer > 0) {
      this.malfunctionTimer = 0; // Player manually relit it!
    }
    return this.isOn;
  }

  public addFuel(amount: number): void {
    this.fuel = Math.min(100, this.fuel + amount);
  }

  /**
   * Supernatural interference temporarily dims/extinguishes the lantern for a few seconds
   * before recovering fairly (or player can press [F] to relight immediately).
   */
  public triggerMalfunction(duration = 2.6): void {
    if (!this.hasLantern || !this.isOn) return;
    this.malfunctionTimer = Math.max(this.malfunctionTimer, duration);
  }

  public update(
    dt: number,
    rig: LanternRig,
    brightnessScale: number,
    reducedFlashing: boolean,
    windStrength = 0.7,
    nightmareMode = false,
  ): void {
    rig.group.visible = this.hasLantern;

    if (this.malfunctionTimer > 0) {
      this.malfunctionTimer = Math.max(0, this.malfunctionTimer - dt);
    }

    if (!this.hasLantern || !this.isOn) {
      rig.light.intensity = 0;
      rig.flameMesh.visible = false;
      rig.smokeGroup.visible = false;
      if (rig.haloSprite) {
        rig.haloSprite.visible = false;
      }
      const gMat = rig.glassMesh.material as THREE.MeshStandardMaterial;
      gMat.emissiveIntensity = 0.04;
      return;
    }

    // Balanced fuel drain (~100% lasts ~5.5 min normal, ~4 min Nightmare; slows near 8% to avoid softlock)
    const mult = nightmareMode ? 1.35 : 1.0;
    const drainRate = (this.fuel > 10 ? 0.28 : 0.04) * mult;
    this.fuel = Math.max(2, this.fuel - drainRate * dt);

    const interference = Math.max(this.supernaturalFlicker, this.malfunctionTimer > 0 ? 0.85 : 0);
    this.flickerPhase += dt * (8 + windStrength * 4.5 + interference * 24);
    const organicFlicker =
      Math.sin(this.flickerPhase) * (0.07 + windStrength * 0.04) +
      Math.sin(this.flickerPhase * 2.37) * 0.05;

    let nishiDrop = 0;
    if (this.malfunctionTimer > 0) {
      nishiDrop = reducedFlashing ? 0.55 : 0.84;
    } else if (this.supernaturalFlicker > 0.15) {
      const spike = Math.sin(this.flickerPhase * 4.9) > (reducedFlashing ? 0.85 : 0.45) ? 1 : 0;
      nishiDrop = spike * this.supernaturalFlicker * (reducedFlashing ? 0.28 : 0.62);
    }

    const lowFuelFactor = this.fuel < 15 ? 0.55 + (this.fuel / 15) * 0.45 : 1.0;
    const effective = Math.max(0.14, (1 + organicFlicker - nishiDrop) * lowFuelFactor);

    rig.light.intensity = this.baseIntensity * effective * brightnessScale;
    rig.light.distance = 16.5 + effective * 4.2;

    // Volumetric warm amber halo around hurricane lantern
    if (rig.haloSprite) {
      rig.haloSprite.visible = true;
      const haloMat = rig.haloSprite.material as THREE.SpriteMaterial;
      haloMat.opacity = Math.min(0.68, 0.42 * effective);
      const haloScale = 1.05 + effective * 0.42;
      rig.haloSprite.scale.set(haloScale, haloScale, 1);
    }

    // Animated flame + wind tilt
    rig.flameMesh.visible = true;
    rig.flameMesh.scale.set(
      0.85 + effective * 0.25,
      0.7 + effective * 0.48,
      0.85 + effective * 0.25,
    );
    rig.flameMesh.rotation.z = Math.sin(this.flickerPhase * 0.7) * 0.12 * windStrength;

    // Animate rising warm smoke particles above top cap
    rig.smokeGroup.visible = true;
    rig.smokeGroup.children.forEach((child, idx) => {
      const t = (this.flickerPhase * 0.14 + idx * 0.25) % 1;
      child.position.y = t * 0.34;
      child.position.x = Math.sin(this.flickerPhase * 0.4 + idx) * 0.04 * (1 + windStrength);
      child.scale.setScalar(0.6 + t * 1.15);
    });

    const gMat = rig.glassMesh.material as THREE.MeshStandardMaterial;
    gMat.emissiveIntensity = 0.65 * effective;
  }
}
