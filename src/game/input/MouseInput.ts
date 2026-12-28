import { tune } from '../config/tuning';
import { clamp } from '../core/math';
import type { Action } from './bindings';
import type { LookSource } from './DragLook';
import type { InputSource } from './InputSource';

/** The right button in PointerEvent.buttons. */
const HEAVY_BIT = 2;
/** What each mouse button does: its number, and its bit while it is down. */
const BUTTONS: readonly { button: number; bit: number; action: Action }[] = [
  { button: 0, bit: 1, action: 'lightAttack' },
  { button: 2, bit: HEAVY_BIT, action: 'heavyAttack' },
];
/** Browsers now and then report one huge jump of the mouse. No hand moves further than this, in pixels, at once. */
const LONGEST_MOVE = 200;

export interface MouseHandlers {
  /** Whether the chase is on, so that the mouse is the game's. */
  canSteer(): boolean;
  /** The browser took the mouse back during the chase, as on Escape. */
  onMouseLost(): void;
}

/**
 * The mouse: moving it looks around, its buttons attack. A click on the street captures it (Pointer Lock), so it
 * cannot run into the edge of the screen. Where a browser refuses that, looking works with the free pointer.
 */
export class MouseInput implements InputSource, LookSource {
  /** The mouse never steers. */
  readonly x = 0;
  readonly z = 0;
  readonly sprint = false;
  turn = 0;
  tilt = 0;
  /** Whether the right button is down since a press on the street. */
  charging = false;

  private captured = false;
  /** The browser refused to capture the mouse the last time. */
  private refused = false;
  private readonly struck = new Set<Action>();
  private readonly listeners = new AbortController();

  /** street: the canvas. Only there does the mouse belong to the game. */
  constructor(
    private readonly street: HTMLElement,
    private readonly handlers: MouseHandlers,
  ) {
    const { signal } = this.listeners;
    street.addEventListener('pointerdown', this.onButton, { signal });
    street.addEventListener('pointermove', this.onMove, { signal });
    // Anywhere, as the button may be let go over something else.
    for (const type of ['pointerup', 'pointermove', 'pointercancel'] as const)
      addEventListener(type, this.onRelease, { signal });
    document.addEventListener('pointerlockchange', this.onLockChange, { signal });
    document.addEventListener('pointerlockerror', this.onLockError, { signal });
  }

  /** Asks for the mouse. Browsers grant it only shortly after a click or a key. */
  capture(): void {
    if (this.captured) return;
    if (!('requestPointerLock' in this.street)) {
      this.refused = true;
      return;
    }
    // Older browsers return nothing, so both answers are also heard as events. Those come a frame late, though: too
    // late to notice a mouse that is lost again at once.
    const asked = this.street.requestPointerLock() as Promise<void> | undefined;
    asked?.then(this.onLockChange, this.onLockError);
  }

  /** Gives the pointer back, for the menus. */
  free(): void {
    // Whoever lets go has not lost it.
    this.captured = false;
    if (document.pointerLockElement === this.street) document.exitPointerLock();
  }

  pressed(action: Action): boolean {
    return this.struck.has(action);
  }

  endStep(): void {
    this.struck.clear();
    this.turn = this.tilt = 0;
  }

  release(): void {
    this.charging = false;
    this.endStep();
  }

  dispose(): void {
    this.listeners.abort();
    this.free();
  }

  /** Every press arrives once: the first button as pointerdown, a second one as a pointermove that names it. */
  private readonly onButton = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || !this.handlers.canSteer()) return;
    const pressed = BUTTONS.find(({ button, bit }) => e.button === button && e.buttons & bit);
    if (!pressed) return;
    this.struck.add(pressed.action);
    if (pressed.action === 'heavyAttack') this.charging = true;
    this.capture();
  };

  private readonly onRelease = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' && !(e.buttons & HEAVY_BIT)) this.charging = false;
  };

  private readonly onMove = (e: PointerEvent) => {
    if (e.button !== -1) this.onButton(e);
    if (e.pointerType !== 'mouse' || !this.handlers.canSteer() || !(this.captured || this.refused)) return;
    this.turn += clamp(e.movementX, -LONGEST_MOVE, LONGEST_MOVE) * tune.mouse_turn_speed;
    this.tilt += clamp(e.movementY, -LONGEST_MOVE, LONGEST_MOVE) * tune.mouse_tilt_speed;
  };

  private readonly onLockChange = () => {
    const had = this.captured;
    this.captured = document.pointerLockElement === this.street;
    if (this.captured) {
      this.refused = false;
      // Granted late, when a menu is already open.
      if (!this.handlers.canSteer()) this.free();
    } else if (had && this.handlers.canSteer()) this.handlers.onMouseLost();
  };

  private readonly onLockError = () => {
    this.refused = !this.captured;
  };
}
