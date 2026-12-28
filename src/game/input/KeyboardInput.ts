import { KEY_BINDINGS, type Action, type HeldAction } from './bindings';
import type { InputSource } from './InputSource';

/** Keys a focused button or slider needs for itself. */
const CONTROL_KEYS = new Set(['Enter', 'Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']);

const SKIP_MS = 300;

export class KeyboardInput implements InputSource {
  private readonly held = new Set<string>();
  private readonly struck = new Set<string>();
  /** A key to leave out, and until when. */
  private skipped = '';
  private skippedUntil = 0;
  private readonly listeners = new AbortController();

  /** onGesture: any key, the moment a browser allows sound. */
  constructor(private readonly onGesture: () => void) {
    const { signal } = this.listeners;
    addEventListener('keydown', this.onKeyDown, { signal });
    addEventListener('keyup', this.onKeyUp, { signal });
  }

  get x(): number {
    return Number(this.holds('right')) - Number(this.holds('left'));
  }

  get z(): number {
    return Number(this.holds('back')) - Number(this.holds('forward'));
  }

  get sprint(): boolean {
    return this.holds('sprint');
  }

  pressed(action: Action): boolean {
    for (const code of KEY_BINDINGS[action]) if (this.struck.has(code)) return true;
    return false;
  }

  /** Strikes a key without a keyboard, for checks. */
  press(code: string): void {
    this.struck.add(code);
  }

  /** Holds or lets go of a key without a keyboard, for checks. */
  hold(code: string, on: boolean): void {
    if (on) this.held.add(code);
    else this.held.delete(code);
  }

  /** Ignores a key for a moment, because the browser has already acted on that press. */
  skip(code: string): void {
    this.skipped = code;
    this.skippedUntil = performance.now() + SKIP_MS;
  }

  endStep(): void {
    this.struck.clear();
  }

  release(): void {
    this.held.clear();
    this.struck.clear();
  }

  dispose(): void {
    this.listeners.abort();
  }

  private holds(action: HeldAction): boolean {
    for (const code of KEY_BINDINGS[action]) if (this.held.has(code)) return true;
    return false;
  }

  private readonly onKeyDown = (e: KeyboardEvent) => {
    this.onGesture();
    if (e.code === this.skipped && performance.now() < this.skippedUntil) return;
    // A browser shortcut is not for the game, and its key may never be reported as let go.
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const focused = document.activeElement;
    const onControl = focused instanceof HTMLButtonElement || focused instanceof HTMLInputElement;
    if (onControl && CONTROL_KEYS.has(e.code)) return;
    // A held key repeats, but it is only pressed once.
    if (!e.repeat) {
      this.held.add(e.code);
      this.struck.add(e.code);
    }
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  };

  private readonly onKeyUp = (e: KeyboardEvent) => {
    this.held.delete(e.code);
    // A Mac does not report keys let go while Command is down.
    if (e.key === 'Meta') this.held.clear();
  };
}
