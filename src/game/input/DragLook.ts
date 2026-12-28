import { tune } from '../config/tuning';

/** One way to look around. */
export interface LookSource {
  /** Degrees since the last step: turn to the right, tilt so that the camera rises. */
  readonly turn: number;
  readonly tilt: number;
}

/** Turns the drags of a finger into looking around. */
export class DragLook implements LookSource {
  turn = 0;
  tilt = 0;

  /** The finger that drags, or null. */
  private pointer: number | null = null;
  private lastX = 0;
  private lastY = 0;
  private readonly listeners = new AbortController();

  /** accepts: whether a pointer that goes down is this one's to follow. */
  constructor(private readonly accepts: (e: PointerEvent) => boolean) {
    const { signal } = this.listeners;
    addEventListener('pointerdown', this.onDown, { signal });
    addEventListener('pointermove', this.onMove, { signal });
    addEventListener('pointerup', this.onEnd, { signal });
    addEventListener('pointercancel', this.onEnd, { signal });
  }

  endStep(): void {
    this.turn = this.tilt = 0;
  }

  release(): void {
    this.pointer = null;
    this.endStep();
  }

  dispose(): void {
    this.listeners.abort();
  }

  private readonly onDown = (e: PointerEvent) => {
    if (this.pointer !== null || !this.accepts(e)) return;
    this.pointer = e.pointerId;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
  };

  private readonly onMove = (e: PointerEvent) => {
    if (e.pointerId !== this.pointer) return;
    this.turn += (e.clientX - this.lastX) * tune.touch_turn_speed;
    this.tilt += (e.clientY - this.lastY) * tune.touch_tilt_speed;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
  };

  private readonly onEnd = (e: PointerEvent) => {
    if (e.pointerId === this.pointer) this.pointer = null;
  };
}
