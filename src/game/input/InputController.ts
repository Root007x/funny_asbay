/** Keys a focused button or slider needs for itself. */
const CONTROL_KEYS = new Set(['Enter', 'Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']);
/** Thumb movement, in pixels, that still counts as resting. */
const DEAD_ZONE = 7;

export interface InputHandlers {
  /** Any key or tap: the moment a browser allows sound. */
  onGesture(): void;
  /** Whether a touch on the street may start the stick. */
  canSteer(): boolean;
  /** The page was hidden. */
  onHidden(): void;
}

/** Keys by position (event.code), plus a stick that appears wherever the thumb lands. */
export class InputController {
  /** Whether the player uses touch, which decides the controls and hints shown. */
  touching: boolean;

  private readonly held = new Set<string>();
  private readonly struck = new Set<string>();
  private readonly stick = { x: 0, y: 0, pointer: null as number | null, originX: 0, originY: 0 };
  private stickElement: HTMLElement | null = null;
  private readonly listeners = new AbortController();

  constructor(
    private readonly handlers: InputHandlers,
    touching: boolean,
  ) {
    this.touching = touching;
    const { signal } = this.listeners;
    addEventListener('keydown', this.onKeyDown, { signal });
    addEventListener('keyup', (e) => this.held.delete(e.code), { signal });
    addEventListener('blur', () => this.releaseAll(), { signal });
    addEventListener('contextmenu', (e) => e.preventDefault(), { signal });
    addEventListener('pointerdown', this.onPointerDown, { signal });
    addEventListener('pointermove', this.onPointerMove, { signal });
    addEventListener('pointerup', this.onPointerEnd, { signal });
    addEventListener('pointercancel', this.onPointerEnd, { signal });
    document.addEventListener('visibilitychange', () => document.hidden && handlers.onHidden(), { signal });
  }

  /** Where to run: x to the right, z toward the camera, never longer than 1. */
  get move(): { x: number; z: number } {
    const key = (...codes: string[]) => (codes.some((c) => this.held.has(c)) ? 1 : 0);
    const x = key('KeyD', 'ArrowRight') - key('KeyA', 'ArrowLeft') + this.stick.x;
    const z = key('KeyS', 'ArrowDown') - key('KeyW', 'ArrowUp') + this.stick.y;
    const length = Math.hypot(x, z);
    return length > 1 ? { x: x / length, z: z / length } : { x, z };
  }

  /** True for one step after the key goes down. */
  pressed(...codes: string[]): boolean {
    return codes.some((c) => this.struck.has(c));
  }

  /** Strikes a key from a button on the screen. */
  press(code: string): void {
    this.struck.add(code);
  }

  hold(code: string, on: boolean): void {
    if (on) this.held.add(code);
    else this.held.delete(code);
  }

  /** Call at the end of every step. */
  endStep(): void {
    this.struck.clear();
  }

  releaseAll(): void {
    this.held.clear();
    this.dropStick();
  }

  /** The element that shows the stick; its first child is the knob. */
  attachStick(element: HTMLElement | null): void {
    this.stickElement = element;
  }

  dispose(): void {
    this.listeners.abort();
  }

  private readonly onKeyDown = (e: KeyboardEvent) => {
    this.handlers.onGesture();
    const focused = document.activeElement;
    const onControl = focused instanceof HTMLButtonElement || focused instanceof HTMLInputElement;
    if (onControl && CONTROL_KEYS.has(e.code)) return;
    if (!e.repeat) {
      this.held.add(e.code);
      this.struck.add(e.code);
    }
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  };

  private readonly onPointerDown = (e: PointerEvent) => {
    this.handlers.onGesture();
    if (e.pointerType === 'touch') this.touching = true;
    const onButton = e.target instanceof Element && e.target.closest('button');
    if (!this.handlers.canSteer() || onButton || this.stick.pointer !== null || e.pointerType === 'mouse') return;
    Object.assign(this.stick, { pointer: e.pointerId, originX: e.clientX, originY: e.clientY, x: 0, y: 0 });
    const element = this.stickElement;
    if (!element) return;
    element.hidden = false;
    element.style.left = `${e.clientX}px`;
    element.style.top = `${e.clientY}px`;
    this.moveKnob('');
  };

  private readonly onPointerMove = (e: PointerEvent) => {
    const { stick } = this;
    if (e.pointerId !== stick.pointer) return;
    // While the stick is hidden its radius is 0, so any drag counts as a full push.
    const radius = (this.stickElement?.offsetWidth ?? 0) * 0.42;
    const dx = e.clientX - stick.originX;
    const dy = e.clientY - stick.originY;
    const d = Math.hypot(dx, dy) || 1;
    const push = Math.min(1, d / radius);
    stick.x = d < DEAD_ZONE ? 0 : (dx / d) * push;
    stick.y = d < DEAD_ZONE ? 0 : (dy / d) * push;
    this.moveKnob(`translate(${(dx / d) * push * radius}px,${(dy / d) * push * radius}px)`);
  };

  private readonly onPointerEnd = (e: PointerEvent) => {
    if (e.pointerId === this.stick.pointer) this.dropStick();
  };

  private dropStick(): void {
    Object.assign(this.stick, { pointer: null, x: 0, y: 0 });
    if (this.stickElement) this.stickElement.hidden = true;
  }

  private moveKnob(transform: string): void {
    const knob = this.stickElement?.firstElementChild;
    if (knob instanceof HTMLElement) knob.style.transform = transform;
  }
}
