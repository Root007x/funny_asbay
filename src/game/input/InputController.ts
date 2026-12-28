import type { Action } from './bindings';
import type { InputSource } from './InputSource';
import { KeyboardInput } from './KeyboardInput';
import { TouchInput, type TouchHandlers } from './TouchInput';

export interface InputHandlers extends TouchHandlers {
  /** The page was hidden. */
  onHidden(): void;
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

  private readonly sources: readonly InputSource[];
  /** One object, filled anew each time it is read. */
  private readonly intent = { x: 0, z: 0, sprint: false };
  private readonly listeners = new AbortController();

  constructor(handlers: InputHandlers, touching: boolean) {
    this.keyboard = new KeyboardInput(() => handlers.onGesture());
    this.touch = new TouchInput(handlers, touching);
    this.sources = [this.keyboard, this.touch];

    const { signal } = this.listeners;
    // A key let go in another window is never reported here.
    addEventListener('blur', () => this.releaseAll(), { signal });
    addEventListener('contextmenu', (e) => e.preventDefault(), { signal });
    const onVisibility = () => {
      if (!document.hidden) return;
      this.releaseAll();
      handlers.onHidden();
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

  /** True for one step after the press. */
  pressed(action: Action): boolean {
    for (const source of this.sources) if (source.pressed(action)) return true;
    return false;
  }

  /** Call at the end of every step. */
  endStep(): void {
    for (const source of this.sources) source.endStep();
  }

  releaseAll(): void {
    for (const source of this.sources) source.release();
  }

  dispose(): void {
    this.listeners.abort();
    for (const source of this.sources) source.dispose();
  }
}
