import * as THREE from 'three';
import { DialogueController } from './DialogueController';
import { ChapterId, DialogueLine } from './types';

export interface CinematicCameraShot {
  fromPos: { x: number; y: number; z: number };
  toPos: { x: number; y: number; z: number };
  lookAt: { x: number; y: number; z: number };
  fov?: number;
}

export interface CinematicSequenceConfig {
  id: string;
  chapter?: ChapterId;
  lines: DialogueLine[];
  cameraShot?: CinematicCameraShot;
  /** Optional frame-by-frame custom directed camera choreographer (e.g. moving boat journey) */
  updateCamera?: (
    dt: number,
    elapsed: number,
    currentLineIndex: number,
    camera: THREE.PerspectiveCamera,
  ) => void;
  /** Optional callback fired whenever the active dialogue line changes (for head turns, thunder beats, etc.) */
  onLineChange?: (lineIndex: number, line: DialogueLine) => void;
  /** Optional gradual title reveal window inside the 3D cinematic */
  titleReveal?: {
    startSec: number;
    endSec: number;
    main: string;
    sub: string;
    bengali: string;
  };
  /** Optional initial delay before starting dialogue lines (e.g. silent river opening reveal) */
  preDialogueDelaySec?: number;
  /** Optional post-dialogue tail seconds before calling onComplete (e.g. ghat docking step-off) */
  postDialogueTailSec?: number;
  warmFlashbackTint?: boolean;
  onComplete: () => void;
}

/**
 * Reusable In-Engine 3D Cinematic Director (V5.1 Upgraded).
 *
 * Orchestrates smooth directed multi-shot camera choreography, gradual title reveals,
 * black letterbox framing, warm golden memory tint, HUD hiding, and audio-synchronized
 * Bengali dialogue via DialogueController.
 * Skipping ALWAYS executes onComplete so mandatory story flags and chapter transitions never break.
 */
export class CinematicDirector {
  private dialogueController: DialogueController;
  private activeConfig: CinematicSequenceConfig | null = null;
  private elapsed = 0;
  private estimatedDuration = 6.0;
  private warmTintAmount = 0;
  private savedFov = 50;
  private dialogueStarted = false;
  private dialogueFinished = false;
  private postTailElapsed = 0;
  private lastNotifiedLineId: string | null = null;
  private currentLineIndex = -1;

  constructor(dialogueController: DialogueController) {
    this.dialogueController = dialogueController;
  }

  public isActive(): boolean {
    return this.activeConfig !== null;
  }

  public getWarmTint(): number {
    return this.warmTintAmount;
  }

  public getActiveId(): string | null {
    return this.activeConfig?.id ?? null;
  }

  public getElapsed(): number {
    return this.elapsed;
  }

  public getCurrentLineIndex(): number {
    return this.currentLineIndex;
  }

  /** Returns active title reveal overlay + smooth fade-in/fade-out opacity (0..1) if within window */
  public getActiveTitleCard(): { main: string; sub: string; bengali: string; opacity: number } | null {
    const tr = this.activeConfig?.titleReveal;
    if (!tr) return null;
    if (this.elapsed < tr.startSec || this.elapsed > tr.endSec) return null;
    const span = Math.max(0.5, tr.endSec - tr.startSec);
    const local = this.elapsed - tr.startSec;
    const fadeIn = Math.min(1, local / Math.min(1.8, span * 0.32));
    const fadeOut = Math.min(1, (tr.endSec - this.elapsed) / Math.min(1.6, span * 0.28));
    const opacity = Math.max(0, Math.min(fadeIn, fadeOut));
    return {
      main: tr.main,
      sub: tr.sub,
      bengali: tr.bengali,
      opacity,
    };
  }

  public play(config: CinematicSequenceConfig, camera?: THREE.PerspectiveCamera): void {
    if (this.activeConfig) {
      this.finishCurrent(false);
    }

    this.activeConfig = config;
    this.elapsed = 0;
    this.dialogueStarted = false;
    this.dialogueFinished = false;
    this.postTailElapsed = 0;
    this.lastNotifiedLineId = null;
    this.currentLineIndex = -1;
    this.estimatedDuration = Math.max(
      4.5,
      (config.preDialogueDelaySec ?? 0) + config.lines.length * 4.8 + (config.postDialogueTailSec ?? 0),
    );
    if (camera) {
      this.savedFov = camera.fov;
    }

    if (!config.preDialogueDelaySec || config.preDialogueDelaySec <= 0) {
      this.startDialogueQueue(config, camera);
    }
  }

  private startDialogueQueue(config: CinematicSequenceConfig, camera?: THREE.PerspectiveCamera): void {
    this.dialogueStarted = true;
    if (config.lines.length === 0) {
      this.dialogueFinished = true;
      if (!config.postDialogueTailSec || config.postDialogueTailSec <= 0) {
        this.finishCurrent(true, camera);
      }
      return;
    }

    this.dialogueController.enqueue({
      sequenceId: `cin_${config.id}`,
      chapter: config.chapter,
      mode: 'blocking',
      lines: config.lines.map((l) => ({ ...l, blocking: true })),
      onComplete: () => {
        if (this.activeConfig?.id === config.id) {
          this.dialogueFinished = true;
          this.postTailElapsed = 0;
          if (!config.postDialogueTailSec || config.postDialogueTailSec <= 0) {
            this.finishCurrent(true, camera);
          }
        }
      },
    });
  }

  public skip(camera?: THREE.PerspectiveCamera): void {
    if (!this.activeConfig) return;
    this.dialogueController.skipSequence();
    if (this.activeConfig) {
      this.finishCurrent(true, camera);
    }
  }

  public cancel(camera?: THREE.PerspectiveCamera): void {
    if (!this.activeConfig) return;
    this.activeConfig = null;
    this.warmTintAmount = 0;
    if (camera && Math.abs(camera.fov - this.savedFov) > 0.1) {
      camera.fov = this.savedFov;
      camera.updateProjectionMatrix();
    }
  }

  public update(dt: number, camera: THREE.PerspectiveCamera): void {
    if (!this.activeConfig) {
      this.warmTintAmount = Math.max(0, this.warmTintAmount - dt * 2.2);
      return;
    }

    const cfg = this.activeConfig;
    this.elapsed += dt;
    const targetWarm = cfg.warmFlashbackTint ? 1 : 0;
    this.warmTintAmount += (targetWarm - this.warmTintAmount) * Math.min(1, dt * 2.5);

    // Kick off dialogue once optional silent pre-dialogue reveal finishes
    if (!this.dialogueStarted && this.elapsed >= (cfg.preDialogueDelaySec ?? 0)) {
      this.startDialogueQueue(cfg, camera);
    }

    // Track current dialogue line index and fire optional onLineChange hook
    if (this.dialogueStarted && !this.dialogueFinished) {
      const activeLine = this.dialogueController.getCurrentLine();
      if (activeLine) {
        const lineKey = activeLine.id || activeLine.text.bn;
        if (lineKey !== this.lastNotifiedLineId) {
          this.lastNotifiedLineId = lineKey;
          const idx = cfg.lines.findIndex((l) => (l.id && l.id === activeLine.id) || l.text.bn === activeLine.text.bn);
          if (idx >= 0) {
            this.currentLineIndex = idx;
            cfg.onLineChange?.(idx, activeLine);
          }
        }
      }
    }

    // Handle optional post-dialogue arrival tail (e.g. Arif standing up, picking up backpack & stepping onto ghat)
    if (this.dialogueFinished && cfg.postDialogueTailSec && cfg.postDialogueTailSec > 0) {
      this.postTailElapsed += dt;
      if (this.postTailElapsed >= cfg.postDialogueTailSec) {
        this.finishCurrent(true, camera);
        return;
      }
    }

    // Drive camera via custom choreographer or smooth dolly shot
    if (cfg.updateCamera) {
      cfg.updateCamera(dt, this.elapsed, this.currentLineIndex, camera);
    } else if (cfg.cameraShot) {
      const shot = cfg.cameraShot;
      const t = Math.min(1, this.elapsed / Math.max(3.5, this.estimatedDuration));
      const ease = t * t * (3 - 2 * t);
      const tx = shot.fromPos.x + (shot.toPos.x - shot.fromPos.x) * ease;
      const ty = shot.fromPos.y + (shot.toPos.y - shot.fromPos.y) * ease;
      const tz = shot.fromPos.z + (shot.toPos.z - shot.fromPos.z) * ease;
      camera.position.lerp(new THREE.Vector3(tx, ty, tz), Math.min(1, dt * 3.8));
      camera.lookAt(shot.lookAt.x, shot.lookAt.y, shot.lookAt.z);

      if (shot.fov && Math.abs(camera.fov - shot.fov) > 0.1) {
        camera.fov += (shot.fov - camera.fov) * Math.min(1, dt * 2.4);
        camera.updateProjectionMatrix();
      }
    }
  }

  private finishCurrent(runCallback: boolean, camera?: THREE.PerspectiveCamera): void {
    const cfg = this.activeConfig;
    this.activeConfig = null;
    if (camera && Math.abs(camera.fov - this.savedFov) > 0.1) {
      camera.fov = this.savedFov;
      camera.updateProjectionMatrix();
    }
    if (runCallback && cfg) {
      cfg.onComplete();
    }
  }
}
