/** One way to look around: a drag of the mouse, or of a finger. */
export interface LookSource {
  /** Pixels dragged since the last step: x to the right, y down. */
  readonly x: number;
  readonly y: number;
  endStep(): void;
  release(): void;
  dispose(): void;
}

/** Turns the drags of one kind of pointer into looking around. */
export class DragLook implements LookSource {
  x = 0;
  y = 0;

  /** The pointer that drags, or null. */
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
    this.x = this.y = 0;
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
    // Let go outside the window, where nobody told us.
    if (e.pointerType === 'mouse' && e.buttons === 0) {
      this.pointer = null;
      return;
    }
    this.x += e.clientX - this.lastX;
    this.y += e.clientY - this.lastY;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
  };

  private readonly onEnd = (e: PointerEvent) => {
    if (e.pointerId === this.pointer) this.pointer = null;
  };
}
