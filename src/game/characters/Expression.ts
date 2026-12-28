import type { Face } from './faces';
import type { Figure } from './Figure';

/** Moves the eyes, brows and mouth of a figure from one face to the next, and blinks. */
export class Expression {
  /** Where the pupils look, -1 to 1. */
  lookX = 0;
  /** The face it is changing to. */
  want: Face;

  private readonly face: number[];
  private blink = 1;

  constructor(private readonly start: Face) {
    this.want = start;
    this.face = [...start];
  }

  /** Back to the first face at once. The wanted one stays. */
  rest(): void {
    this.start.forEach((v, i) => (this.face[i] = v));
    this.lookX = 0;
  }

  /** place: any number that differs from person to person, so that they do not all blink together. */
  update(dt: number, figure: Pick<Figure, 'eyes' | 'mouth'>, place: number): void {
    const { face, want } = this;
    const k = 1 - Math.exp(-16 * dt);
    for (let i = 0; i < face.length; i++) face[i] += (want[i] - face[i]) * k;
    this.blink -= dt;
    this.show(figure);
    if (this.blink < 0) this.blink = 1.5 + ((((place * 7.3) % 2) + 2) % 2);
  }

  show({ eyes, mouth }: Pick<Figure, 'eyes' | 'mouth'>): void {
    const [eye, pupil, mouthW, mouthH, lift, tilt, skew] = this.face;
    const lid = this.blink < 0.1 && this.want[0] < 1.3 ? 0.12 : 1;
    for (const e of eyes) {
      e.group.scale.set(eye, eye * lid, eye);
      e.pupil.scale.setScalar(pupil);
      e.pupil.position.x = this.lookX * 0.05;
      e.brow.position.y = e.browY + lift + (eye - 1) * 0.16 + e.side * skew;
      e.brow.rotation.z = e.side * tilt;
    }
    mouth.scale.set(mouthW, mouthH, 1);
  }
}
