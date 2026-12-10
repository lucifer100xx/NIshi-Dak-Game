export interface InputState {
  moveX: number; // -1 to 1
  moveZ: number; // -1 to 1 (negative = deeper into scene, positive = toward camera)
  run: boolean;
  crouch: boolean;
  jumpJustPressed: boolean;
  interactJustPressed: boolean;
  lanternJustPressed: boolean;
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
  public touchSensitivity = 1.0;

  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onBlurBound: () => void;

  constructor() {
    this.onKeyDownBound = this.onKeyDown.bind(this);
    this.onKeyUpBound = this.onKeyUp.bind(this);
    this.onBlurBound = this.onBlur.bind(this);

    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('blur', this.onBlurBound);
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
    this.touchMoveX = 0;
    this.touchMoveZ = 0;
    this.touchRun = false;
    this.touchCrouch = false;
  }

  public triggerTouchAction(action: 'jump' | 'interact' | 'lantern' | 'inventory' | 'pause'): void {
    if (action === 'jump') {
      this.justPressed.add('Space');
      this.jumpBufferTimer = 0.16;
    } else if (action === 'interact') {
      this.justPressed.add('KeyE');
    } else if (action === 'lantern') {
      this.justPressed.add('KeyF');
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
      jumpJustPressed: this.justPressed.has('Space') || this.jumpBufferTimer > 0,
      interactJustPressed: this.justPressed.has('KeyE') || this.justPressed.has('Enter'),
      lanternJustPressed: this.justPressed.has('KeyF'),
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
  }
}
