import { FearTier } from './types';

export class FearSystem {
  public value = 0; // 0 to 100
  private heartbeatAccum = 0;

  public reset(initial = 0): void {
    this.value = Math.max(0, Math.min(100, initial));
    this.heartbeatAccum = 0;
  }

  public addSpike(amount: number): void {
    this.value = Math.min(100, this.value + amount);
  }

  public calm(amount: number): void {
    this.value = Math.max(0, this.value - amount);
  }

  /**
   * Four graduated psychological fear tiers (never chaotic or screen-obscuring):
   * - low      (0..29)  : calm exploration
   * - moderate (30..54) : elevated awareness, subtle pulse
   * - high     (55..79) : rapid breathing, noticeable lantern tremor, peripheral tension
   * - extreme  (80..100): pounding heartbeat, heightened tremor & cold audio focus
   */
  public getTier(): FearTier {
    if (this.value >= 80) return 'extreme';
    if (this.value >= 55) return 'high';
    if (this.value >= 30) return 'moderate';
    return 'low';
  }

  public getTremorAmount(): number {
    if (this.value < 30) return 0;
    if (this.value < 55) return ((this.value - 30) / 25) * 0.2;
    if (this.value < 80) return 0.2 + ((this.value - 55) / 25) * 0.45;
    return 0.65 + ((this.value - 80) / 20) * 0.35;
  }

  public getBreathRate(): number {
    return 1.8 + (this.value / 100) * 3.8;
  }

  /**
   * Returns true on the exact frame a heartbeat thump should fire.
   */
  public update(
    dt: number,
    options: {
      inDarkness: boolean;
      enemyDistance: number;
      enemyActive: boolean;
      isHiding: boolean;
      inSafeZone: boolean;
    },
  ): boolean {
    let delta = 0;

    if (options.inSafeZone) {
      delta -= 10.5;
    } else {
      if (options.inDarkness) {
        delta += 3.1;
      } else {
        delta -= 2.6;
      }

      if (options.enemyActive && options.enemyDistance < 22) {
        const proximity = Math.max(0, 1 - options.enemyDistance / 22);
        delta += proximity * (options.isHiding ? 5.2 : 14.2);
      }
    }

    this.value = Math.max(0, Math.min(100, this.value + delta * dt));

    // Heartbeat cadence scales smoothly across moderate -> high -> extreme tiers
    if (this.value >= 32) {
      const normalized = (this.value - 32) / 68;
      const rate = 0.85 + normalized * 1.48;
      this.heartbeatAccum += dt * rate;
      if (this.heartbeatAccum >= 1) {
        this.heartbeatAccum -= 1;
        return true;
      }
    } else {
      this.heartbeatAccum = 0;
    }
    return false;
  }
}
