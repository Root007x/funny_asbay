import type { Action } from './bindings';
import { DragLook, type LookSource } from './DragLook';
import type { InputSource } from './InputSource';
import { KeyboardInput } from './KeyboardInput';
import { MouseInput, type MouseHandlers } from './MouseInput';
import { TouchInput, type TouchHandlers } from './TouchInput';

export interface InputHandlers extends TouchHandlers, MouseHandlers {
  /** The player is somewhere else: another tab, another window. */
  onAway(): void;
}

/** What the player wants, seen from the screen: x to the right, z toward the viewer. */
export interface MoveIntent {
  /** Never longer than 1, so a diagonal is no faster. */
  readonly x: number;
  readonly z: number;
  readonly sprint: boolean;
}

/** Adds up every way to steer. The game asks for actions and never for keys or fingers. */
export class InputController {
  readonly keyboard: KeyboardInput;
  readonly touch: TouchInput;
  readonly mouse: MouseInput;

  private readonly sources: readonly InputSource[];
  private readonly looks: readonly LookSource[];
  private readonly drag: DragLook;
  /** One object, filled anew each time it is read. */
  private readonly intent = { x: 0, z: 0, sprint: false };
  private readonly around = { turn: 0, tilt: 0 };
  private readonly listeners = new AbortController();

  /** street: the canvas, the only place where the mouse belongs to the game. */
  constructor(handlers: InputHandlers, street: HTMLElement, touching: boolean) {
    this.keyboard = new KeyboardInput(() => handlers.onGesture());
    this.touch = new TouchInput(handlers, touching);
    this.mouse = new MouseInput(street, {
      canSteer: () => handlers.canSteer(),
      onMouseLost: () => {
        handlers.onMouseLost();
        // Escape did it. Should the browser also report the key, it must not close the pause menu again.
        this.keyboard.skip('Escape');
      },
    });
    this.sources = [this.keyboard, this.touch, this.mouse];
    const onStreet = (e: PointerEvent) =>
      handlers.canSteer() && !(e.target instanceof Element && e.target.closest('button'));
    // The first finger runs, the next one looks. The stick is asked first, as its listener is older.
    this.drag = new DragLook((e) => e.pointerType !== 'mouse' && !this.touch.owns(e.pointerId) && onStreet(e));
    this.looks = [this.mouse, this.drag];

    const { signal } = this.listeners;
    // A key let go in another window is never reported here, and nobody should be chased who is not looking.
    const onAway = () => {
      this.releaseAll();
      handlers.onAway();
    };
    addEventListener('blur', onAway, { signal });
    const onContextMenu = (e: MouseEvent) => {
      // The right button attacks. On a phone, holding the broom button would open the menu too.
      if (e.target === street || (this.touching && handlers.canSteer())) e.preventDefault();
    };
    addEventListener('contextmenu', onContextMenu, { signal });
    const onVisibility = () => {
      if (document.hidden) onAway();
    };
    document.addEventListener('visibilitychange', onVisibility, { signal });
  }

  /** Whether the player uses touch, which decides the controls and hints shown. */
  get touching(): boolean {
    return this.touch.inUse;
  }

  /** The wanted movement now. Read it, do not keep it. */
  get move(): MoveIntent {
    const { intent } = this;
    intent.x = intent.z = 0;
    intent.sprint = false;
    for (const source of this.sources) {
      intent.x += source.x;
      intent.z += source.z;
      if (source.sprint) intent.sprint = true;
    }
    const length = Math.hypot(intent.x, intent.z);
    if (length > 1) {
      intent.x /= length;
      intent.z /= length;
    }
    return intent;
  }

  /** Degrees to look around since the last step. Read it, do not keep it. */
  get look(): LookSource {
    const { around } = this;
    around.turn = around.tilt = 0;
    for (const { turn, tilt } of this.looks) {
      around.turn += turn;
      around.tilt += tilt;
    }
    return around;
  }

  /** Whether a heavy attack is being held back. */
  get charging(): boolean {
    return this.mouse.charging;
  }

  /** True for one step after the press. */
  pressed(action: Action): boolean {
    for (const source of this.sources) if (source.pressed(action)) return true;
    return false;
  }

  /** Call at the end of every step. */
  endStep(): void {
    for (const source of this.sources) source.endStep();
    this.drag.endStep();
  }

  releaseAll(): void {
    for (const source of this.sources) source.release();
    this.drag.release();
  }

  dispose(): void {
    this.listeners.abort();
    for (const source of this.sources) source.dispose();
    this.drag.dispose();
  }
}
