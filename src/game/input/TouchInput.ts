import type { Action } from './bindings';
import type { InputSource } from './InputSource';

/** Thumb movement, in pixels, that still counts as resting. */
const DEAD_ZONE = 7;

export interface TouchHandlers {
  /** Any tap: the moment a browser allows sound. */
  onGesture(): void;
  /** Whether a touch on the street may start the stick. */
  canSteer(): boolean;
  /** The first sign of a touch screen in use. */
  onFirstTouch(): void;
}

/**
 * A stick that appears wherever the thumb lands, plus presses from buttons on the screen. Buttons call press()
 * and holdSprint(); they need to know nothing else.
 */
export class TouchInput implements InputSource {
  x = 0;
  z = 0;
  sprint = false;

  /** The finger on the stick, or null. */
  private pointer: number | null = null;
  private originX = 0;
  private originY = 0;
  private element: HTMLElement | null = null;
  private readonly struck = new Set<Action>();
  private readonly listeners = new AbortController();

  constructor(
    private readonly handlers: TouchHandlers,
    /** Whether the player uses touch, which decides the controls and hints shown. */
    public inUse: boolean,
  ) {
    const { signal } = this.listeners;
    addEventListener('pointerdown', this.onPointerDown, { signal });
    addEventListener('pointermove', this.onPointerMove, { signal });
    addEventListener('pointerup', this.onPointerEnd, { signal });
    addEventListener('pointercancel', this.onPointerEnd, { signal });
  }

  /** Whether this finger is the one on the stick. */
  owns(pointerId: number): boolean {
    return pointerId === this.pointer;
  }

  pressed(action: Action): boolean {
    return this.struck.has(action);
  }

  press(action: Action): void {
    this.struck.add(action);
  }

  holdSprint(on: boolean): void {
    this.sprint = on;
  }

  endStep(): void {
    this.struck.clear();
  }

  release(): void {
    this.struck.clear();
    this.sprint = false;
    this.dropStick();
  }

  dispose(): void {
    this.listeners.abort();
  }

  /** The element that shows the stick; its first child is the knob. */
  attachStick(element: HTMLElement | null): void {
    this.element = element;
    // The first touch of all creates the controls, so the thumb is already down.
    if (this.pointer !== null) this.showStick();
  }

  private readonly onPointerDown = (e: PointerEvent) => {
    this.handlers.onGesture();
    if (e.pointerType === 'touch' && !this.inUse) {
      this.inUse = true;
      this.handlers.onFirstTouch();
    }
    const onButton = e.target instanceof Element && e.target.closest('button');
    if (!this.handlers.canSteer() || onButton || this.pointer !== null || e.pointerType === 'mouse') return;
    this.pointer = e.pointerId;
    this.originX = e.clientX;
    this.originY = e.clientY;
    this.x = this.z = 0;
    this.showStick();
  };

  private readonly onPointerMove = (e: PointerEvent) => {
    if (e.pointerId !== this.pointer) return;
    // Without its element the stick has no radius, so any drag counts as a full push.
    const radius = (this.element?.offsetWidth ?? 0) * 0.42;
    const dx = e.clientX - this.originX;
    const dy = e.clientY - this.originY;
    const d = Math.hypot(dx, dy) || 1;
    const push = Math.min(1, d / radius);
    this.x = d < DEAD_ZONE ? 0 : (dx / d) * push;
    this.z = d < DEAD_ZONE ? 0 : (dy / d) * push;
    this.moveKnob(`translate(${(dx / d) * push * radius}px,${(dy / d) * push * radius}px)`);
  };

  private readonly onPointerEnd = (e: PointerEvent) => {
    if (e.pointerId === this.pointer) this.dropStick();
  };

  private showStick(): void {
    if (!this.element) return;
    this.element.hidden = false;
    this.element.style.left = `${this.originX}px`;
    this.element.style.top = `${this.originY}px`;
    this.moveKnob('');
  }

  private dropStick(): void {
    this.pointer = null;
    this.x = this.z = 0;
    if (this.element) this.element.hidden = true;
  }

  private moveKnob(transform: string): void {
    const knob = this.element?.firstElementChild;
    if (knob instanceof HTMLElement) knob.style.transform = transform;
  }
}
