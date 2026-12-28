/** One simulation step in seconds. Motion is per second, never per frame. */
export const STEP = 1 / 60;
/** A stall never fast-forwards the game by more than this many seconds. */
const MAX_GAP = 0.25;
/** With no animation frame for this long, a timer ticks instead (headless or throttled pages). */
const QUIET_SECONDS = 0.1;

export interface LoopHandlers {
  /** The real time since the last frame, in milliseconds. */
  frame(ms: number): void;
  step(dt: number): void;
  /** alpha: how far this frame lies between the last two steps, 0 to 1. */
  draw(alpha: number): void;
}

const seconds = () => performance.now() / 1000;

/** Fixed simulation steps, drawn as often as the screen allows. */
export class GameLoop {
  private last = 0;
  private pending = 0;
  private request = 0;
  private timer = 0;

  constructor(private readonly handlers: LoopHandlers) {}

  start(): void {
    this.last = seconds();
    this.request = requestAnimationFrame(this.onFrame);
    this.timer = window.setInterval(this.onTimer, 50);
  }

  stop(): void {
    cancelAnimationFrame(this.request);
    clearInterval(this.timer);
  }

  private readonly onFrame = () => {
    // Asked for first, so an error in one frame can never end the loop.
    this.request = requestAnimationFrame(this.onFrame);
    this.tick();
  };

  private readonly onTimer = () => {
    if (document.visibilityState === 'visible' && seconds() - this.last > QUIET_SECONDS) this.tick();
  };

  private tick(): void {
    const now = seconds();
    const gap = now - this.last;
    this.last = now;
    this.pending = Math.min(this.pending + gap, MAX_GAP);
    this.handlers.frame(gap * 1000);
    while (this.pending >= STEP) {
      this.handlers.step(STEP);
      this.pending -= STEP;
    }
    this.handlers.draw(this.pending / STEP);
  }
}
