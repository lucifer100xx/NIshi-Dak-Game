import * as THREE from 'three';
import { LanternRig } from '../assets/ProceduralModels';

export class LanternSystem {
  public fuel = 100; // 0 to 100
  public isOn = false;
  public hasLantern = false;
  public supernaturalFlicker = 0; // 0 to 1 driven by Nishi proximity

  private baseIntensity = 5.4;
  private flickerPhase = 0;

  public configure(hasLantern: boolean, isOn: boolean, fuel: number): void {
    this.hasLantern = hasLantern;
    this.isOn = hasLantern && isOn;
    this.fuel = Math.max(0, Math.min(100, fuel));
  }

  public toggle(): boolean {
    if (!this.hasLantern) return false;
    this.isOn = !this.isOn;
    return this.isOn;
  }

  public addFuel(amount: number): void {
    this.fuel = Math.min(100, this.fuel + amount);
  }

  public update(dt: number, rig: LanternRig, brightnessScale: number, reducedFlashing: boolean): void {
    rig.group.visible = this.hasLantern;

    if (!this.hasLantern || !this.isOn) {
      rig.light.intensity = 0;
      rig.flameMesh.visible = false;
      const gMat = rig.glassMesh.material as THREE.MeshStandardMaterial;
      gMat.emissiveIntensity = 0.04;
      return;
    }

    // Balanced fuel drain (~100% lasts ~5.5 minutes of continuous burn; slows near 8% so player never softlocks)
    const drainRate = this.fuel > 10 ? 0.3 : 0.05;
    this.fuel = Math.max(2, this.fuel - drainRate * dt);

    this.flickerPhase += dt * (8 + this.supernaturalFlicker * 24);
    const organicFlicker =
      Math.sin(this.flickerPhase) * 0.08 +
      Math.sin(this.flickerPhase * 2.37) * 0.05;

    let nishiDrop = 0;
    if (this.supernaturalFlicker > 0.15) {
      const spike = Math.sin(this.flickerPhase * 4.9) > (reducedFlashing ? 0.85 : 0.45) ? 1 : 0;
      nishiDrop = spike * this.supernaturalFlicker * (reducedFlashing ? 0.28 : 0.62);
    }

    const lowFuelFactor = this.fuel < 15 ? 0.55 + (this.fuel / 15) * 0.45 : 1.0;
    const effective = Math.max(0.18, (1 + organicFlicker - nishiDrop) * lowFuelFactor);

    rig.light.intensity = this.baseIntensity * effective * brightnessScale;
    rig.light.distance = 15 + effective * 3.5;

    rig.flameMesh.visible = true;
    rig.flameMesh.scale.set(
      0.85 + effective * 0.25,
      0.7 + effective * 0.45,
      0.85 + effective * 0.25,
    );

    const gMat = rig.glassMesh.material as THREE.MeshStandardMaterial;
    gMat.emissiveIntensity = 0.55 * effective;
  }
}
