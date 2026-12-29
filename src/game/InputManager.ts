export interface InputState {
  moveX: number; // -1 to 1
  moveZ: number; // -1 to 1 (negative = deeper into scene, positive = toward camera)
  run: boolean;
  crouch: boolean;
  peekDir: -1 | 0 | 1;
  jumpJustPressed: boolean;
  interactJustPressed: boolean;
  hideJustPressed: boolean; // keyboard C or dedicated touch hide; no implicit object action
  lanternJustPressed: boolean;
  distractionJustPressed: boolean;
  inventoryJustPressed: boolean;
  pauseJustPressed: boolean;
}

export class InputManager {
  private heldKeys = new Set<string>();
  private justPressed = new Set<string>();
  private jumpBufferTimer = 0;

  // Virtual touch controls state
  public touchMoveX = 0;
  public touchMoveZ = 0;
  public touchRun = false;
  public touchCrouch = false;
  public touchPeekDir: -1 | 0 | 1 = 0;
  public touchSensitivity = 1.0;
  private touchLookDeltaX = 0;
  private touchLookDeltaY = 0;

  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onBlurBound: () => void;
  private onVisibilityBound: () => void;

  constructor() {
    this.onKeyDownBound = this.onKeyDown.bind(this);
    this.onKeyUpBound = this.onKeyUp.bind(this);
    this.onBlurBound = this.onBlur.bind(this);
    this.onVisibilityBound = () => {
      if (document.hidden) this.onBlur();
    };

    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('blur', this.onBlurBound);
    window.addEventListener('orientationchange', this.onBlurBound);
    document.addEventListener('visibilitychange', this.onVisibilityBound);
  }

  private onKeyDown(e: KeyboardEvent): void {
    const code = e.code;
    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Tab'
    ) {
      e.preventDefault();
    }
    if (!this.heldKeys.has(code)) {
      this.justPressed.add(code);
      if (code === 'Space') {
        this.jumpBufferTimer = 0.14;
      }
    }
    this.heldKeys.add(code);
  }

  private onKeyUp(e: KeyboardEvent): void {
    this.heldKeys.delete(e.code);
  }

  private onBlur(): void {
    this.heldKeys.clear();
    this.justPressed.clear();
    this.jumpBufferTimer = 0;
    this.touchMoveX = 0;
    this.touchMoveZ = 0;
    this.touchRun = false;
    this.touchCrouch = false;
    this.touchPeekDir = 0;
    this.touchLookDeltaX = 0;
    this.touchLookDeltaY = 0;
  }

  public addTouchLook(dx: number, dy: number): void {
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
    this.touchLookDeltaX = Math.max(-180, Math.min(180, this.touchLookDeltaX + dx));
    this.touchLookDeltaY = Math.max(-180, Math.min(180, this.touchLookDeltaY + dy));
  }

  public consumeTouchLook(): { dx: number; dy: number } {
    const dx = this.touchLookDeltaX;
    const dy = this.touchLookDeltaY;
    this.touchLookDeltaX = 0;
    this.touchLookDeltaY = 0;
    return { dx, dy };
  }

  public triggerTouchAction(action: 'jump' | 'interact' | 'lantern' | 'inventory' | 'pause' | 'distraction' | 'hide'): void {
    if (action === 'jump') {
      this.justPressed.add('Space');
      this.jumpBufferTimer = 0.16;
    } else if (action === 'interact') {
      this.justPressed.add('KeyE');
    } else if (action === 'hide') {
      this.justPressed.add('TouchHide');
    } else if (action === 'lantern') {
      this.justPressed.add('KeyF');
    } else if (action === 'distraction') {
      this.justPressed.add('KeyG');
    } else if (action === 'inventory') {
      this.justPressed.add('Tab');
    } else if (action === 'pause') {
      this.justPressed.add('Escape');
    }
  }

  public sample(dt: number): InputState {
    if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    }

    let kbX = 0;
    if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) kbX -= 1;
    if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) kbX += 1;

    let kbZ = 0;
    if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) kbZ -= 1;
    if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) kbZ += 1;

    const tx = Math.max(-1, Math.min(1, this.touchMoveX * this.touchSensitivity));
    const tz = Math.max(-1, Math.min(1, this.touchMoveZ * this.touchSensitivity));

    const moveX = Math.abs(kbX) > 0.01 ? kbX : tx;
    const moveZ = Math.abs(kbZ) > 0.01 ? kbZ : tz;

    let kbPeek: -1 | 0 | 1 = 0;
    if (this.heldKeys.has('KeyQ')) kbPeek = -1;
    else if (this.heldKeys.has('KeyR')) kbPeek = 1;

    const peekDir: -1 | 0 | 1 = kbPeek !== 0 ? kbPeek : this.touchPeekDir;

    const state: InputState = {
      moveX,
      moveZ,
      run:
        this.heldKeys.has('ShiftLeft') ||
        this.heldKeys.has('ShiftRight') ||
        this.touchRun,
      crouch:
        this.heldKeys.has('KeyC') ||
        this.heldKeys.has('ControlLeft') ||
        this.heldKeys.has('ControlRight') ||
        this.touchCrouch,
      peekDir,
      jumpJustPressed: this.justPressed.has('Space') || this.jumpBufferTimer > 0,
      interactJustPressed: this.justPressed.has('KeyE') || this.justPressed.has('Enter'),
      hideJustPressed: this.justPressed.has('KeyC') || this.justPressed.has('TouchHide'),
      lanternJustPressed: this.justPressed.has('KeyF'),
      distractionJustPressed: this.justPressed.has('KeyG'),
      inventoryJustPressed: this.justPressed.has('Tab') || this.justPressed.has('KeyI'),
      pauseJustPressed: this.justPressed.has('Escape'),
    };

    return state;
  }

  public consumeJumpBuffer(): void {
    this.jumpBufferTimer = 0;
  }

  public endFrame(): void {
    this.justPressed.clear();
  }

  public clearAll(): void {
    this.onBlur();
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('blur', this.onBlurBound);
    window.removeEventListener('orientationchange', this.onBlurBound);
    document.removeEventListener('visibilitychange', this.onVisibilityBound);
  }
}
