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
      delta -= 9.5;
    } else {
      if (options.inDarkness) {
        delta += 3.2;
      } else {
        delta -= 2.4;
      }

      if (options.enemyActive && options.enemyDistance < 22) {
        const proximity = Math.max(0, 1 - options.enemyDistance / 22);
        delta += proximity * (options.isHiding ? 5.5 : 14.5);
      }
    }

    this.value = Math.max(0, Math.min(100, this.value + delta * dt));

    // Heartbeat cadence speeds up from 0.9Hz at fear 40 to 2.2Hz at fear 100
    if (this.value >= 35) {
      const normalized = (this.value - 35) / 65;
      const rate = 0.85 + normalized * 1.45;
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
