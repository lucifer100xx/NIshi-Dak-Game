import { HidingSpotType, LocalizedText } from './types';

export interface ColliderBox {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  topY: number; // height of obstacle; if player feet >= topY - 0.25 they can stand on it
  jumpable?: boolean; // low log/fence that can be vaulted/jumped over
  active: boolean;
}

export interface HidingZone {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface HidingSpot {
  id: string;
  label: LocalizedText;
  type: HidingSpotType;
  triggerX: number;
  triggerZ: number;
  triggerRadius: number;
  hideX: number;
  hideZ: number;
  exitX: number;
  exitZ: number;
  /** Direction camera peeks toward (-1 = left, +1 = right, 0 = center) */
  peekDir: -1 | 0 | 1;
}

export interface WalkableSurface {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  heightY: number;
}

export interface LevelBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export class CollisionSystem {
  public colliders: ColliderBox[] = [];
  public hidingZones: HidingZone[] = [];
  public hidingSpots: HidingSpot[] = [];
  public surfaces: WalkableSurface[] = [];
  public bounds: LevelBounds = { minX: -40, maxX: 40, minZ: -3.5, maxZ: 3.5 };
  public groundHeightFn: (x: number, z: number) => number = () => 0;

  public reset(bounds: LevelBounds, groundFn?: (x: number, z: number) => number): void {
    this.colliders = [];
    this.hidingZones = [];
    this.hidingSpots = [];
    this.surfaces = [];
    this.bounds = { ...bounds };
    this.groundHeightFn = groundFn ?? (() => 0);
  }

  public addCollider(box: ColliderBox): void {
    this.colliders.push(box);
  }

  public setColliderActive(id: string, active: boolean): void {
    const c = this.colliders.find((item) => item.id === id);
    if (c) c.active = active;
  }

  public addHidingZone(zone: HidingZone): void {
    this.hidingZones.push(zone);
  }

  public addHidingSpot(spot: HidingSpot): void {
    this.hidingSpots.push(spot);
    // Also register a compact stealth crouch cover zone around the hiding spot for seamless dual compatibility
    const r = Math.max(1.15, spot.triggerRadius * 0.65);
    this.hidingZones.push({
      id: `${spot.id}_zone`,
      minX: spot.hideX - r,
      maxX: spot.hideX + r,
      minZ: spot.hideZ - r,
      maxZ: spot.hideZ + r,
    });
  }

  public findNearestHidingSpot(x: number, z: number, maxExtraRange = 0): HidingSpot | null {
    let best: HidingSpot | null = null;
    let bestDist = Infinity;
    for (const spot of this.hidingSpots) {
      const dist = Math.hypot(spot.triggerX - x, spot.triggerZ - z);
      if (dist <= spot.triggerRadius + maxExtraRange && dist < bestDist) {
        bestDist = dist;
        best = spot;
      }
    }
    return best;
  }

  public getHidingSpotById(id: string): HidingSpot | null {
    return this.hidingSpots.find((s) => s.id === id) ?? null;
  }

  public addSurface(surface: WalkableSurface): void {
    this.surfaces.push(surface);
  }

  public isInHidingZone(x: number, z: number): boolean {
    for (const h of this.hidingZones) {
      if (x >= h.minX && x <= h.maxX && z >= h.minZ && z <= h.maxZ) {
        return true;
      }
    }
    return false;
  }

  /**
   * 2D Line-of-Sight check (slab intersection) between two world points against tall solid colliders (walls/closed doors).
   * Returns true if unobstructed, false if a solid tall barrier (topY >= 1.6 and non-jumpable) blocks sight.
   */
  public hasLineOfSight(x1: number, z1: number, x2: number, z2: number): boolean {
    const dx = x2 - x1;
    const dz = z2 - z1;
    for (const c of this.colliders) {
      if (!c.active || c.jumpable || c.topY < 1.6) continue;
      if (this.segmentIntersectsAABB(x1, z1, dx, dz, c.minX, c.maxX, c.minZ, c.maxZ)) {
        return false;
      }
    }
    return true;
  }

  private segmentIntersectsAABB(
    ox: number,
    oz: number,
    dx: number,
    dz: number,
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
  ): boolean {
    let tmin = 0;
    let tmax = 1;

    if (Math.abs(dx) < 1e-6) {
      if (ox < minX || ox > maxX) return false;
    } else {
      const invD = 1 / dx;
      let t1 = (minX - ox) * invD;
      let t2 = (maxX - ox) * invD;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return false;
    }

    if (Math.abs(dz) < 1e-6) {
      if (oz < minZ || oz > maxZ) return false;
    } else {
      const invD = 1 / dz;
      let t1 = (minZ - oz) * invD;
      let t2 = (maxZ - oz) * invD;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return false;
    }

    return tmax >= 0 && tmin <= 1;
  }

  public getGroundHeight(x: number, z: number, currentY: number): number {
    let h = this.groundHeightFn(x, z);
    for (const s of this.surfaces) {
      if (x >= s.minX && x <= s.maxX && z >= s.minZ && z <= s.maxZ) {
        if (currentY >= s.heightY - 0.45 && s.heightY > h) {
          h = s.heightY;
        }
      }
    }
    // Check jumpable obstacles that player can land on
    for (const c of this.colliders) {
      if (!c.active || !c.jumpable) continue;
      if (x >= c.minX - 0.15 && x <= c.maxX + 0.15 && z >= c.minZ - 0.15 && z <= c.maxZ + 0.15) {
        if (currentY >= c.topY - 0.28 && c.topY > h) {
          h = c.topY;
        }
      }
    }
    return h;
  }

  public resolveHorizontal(
    prevX: number,
    prevZ: number,
    nextX: number,
    nextZ: number,
    playerY: number,
    radius = 0.34,
  ): { x: number; z: number; hitWall: boolean } {
    let x = Math.max(this.bounds.minX + radius, Math.min(this.bounds.maxX - radius, nextX));
    let z = Math.max(this.bounds.minZ + radius, Math.min(this.bounds.maxZ - radius, nextZ));
    let hitWall = false;

    for (const c of this.colliders) {
      if (!c.active) continue;
      // Player is jumping cleanly over a low obstacle
      if (playerY >= c.topY - 0.18) continue;

      const minX = c.minX - radius;
      const maxX = c.maxX + radius;
      const minZ = c.minZ - radius;
      const maxZ = c.maxZ + radius;

      if (x > minX && x < maxX && z > minZ && z < maxZ) {
        hitWall = true;
        // Resolve along minimum penetration axis
        const penLeft = Math.abs(x - minX);
        const penRight = Math.abs(maxX - x);
        const penFront = Math.abs(z - minZ);
        const penBack = Math.abs(maxZ - z);
        const minPen = Math.min(penLeft, penRight, penFront, penBack);

        if (minPen === penLeft) x = minX;
        else if (minPen === penRight) x = maxX;
        else if (minPen === penFront) z = minZ;
        else z = maxZ;

        // Fallback to previous position if still stuck
        if (x > minX && x < maxX && z > minZ && z < maxZ) {
          x = prevX;
          z = prevZ;
        }
      }
    }

    return { x, z, hitWall };
  }
}
