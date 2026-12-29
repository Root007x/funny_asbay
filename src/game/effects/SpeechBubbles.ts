import * as THREE from 'three';
import type { CharacterKind } from '../characters/cast';
import { clamp } from '../core/math';

const MAX_BUBBLES = 15;

export interface Bubble {
  element: HTMLDivElement;
  style: string;
  /** What it floats over. */
  at: { x: number; y: number; z: number };
  life: number;
  age: number;
  w: number;
  h: number;
  /** Kept for one purpose, and never lent out. */
  kept?: boolean;
}

/** Anybody, or anything, with a mouth. */
export interface Speaker {
  kind: CharacterKind;
  bubble: Bubble | null;
  mouth: THREE.Vector3;
}

export type ScreenBox = readonly [left: number, top: number, width: number, height: number];

/**
 * Speech bubbles and score pops: page elements that follow points in the 3D street.
 * They move every frame, so they are written directly and never go through React.
 */
export class SpeechBubbles {
  readonly bubbles: Bubble[] = [];
  /** The words being spoken, at the foot of the screen; made when first wanted. */
  subtitle: Bubble | null = null;
  private mark: Bubble | null = null;
  private readonly projected = new THREE.Vector3();

  constructor(private readonly container: HTMLElement) {}

  /** Shows words over a point, or returns null when the screen is full. */
  show(style: string, words: string, at: Bubble['at'], life: number, color = '#fff'): Bubble | null {
    let bubble = this.bubbles.find((b) => b.life <= 0 && !b.kept);
    if (!bubble) {
      if (this.bubbles.length >= MAX_BUBBLES) return null;
      bubble = { element: document.createElement('div'), style, at, life, age: 0, w: 0, h: 0 };
      this.container.append(bubble.element);
      this.bubbles.push(bubble);
    }
    const { element } = bubble;
    element.className = style;
    element.textContent = words;
    element.style.setProperty('--c', color);
    element.hidden = false;
    return Object.assign(bubble, { style, at, life, age: 0, w: 0, h: 0 });
  }

  /** Writes what is being said, with who says it, and marks them. */
  speak(name: string, words: string, at: Bubble['at'], life: number, color = '#fff', marked = true): Bubble {
    const written = (this.subtitle ??= this.keep('subtitle', at));
    const who = document.createElement('b');
    who.textContent = `${name}: `;
    written.element.replaceChildren(who, words);
    this.mark ??= this.keep('talking', at);
    this.mark.element.textContent = '🔊';
    for (const b of [written, this.mark]) {
      b.element.style.setProperty('--c', color);
      b.element.hidden = false;
      Object.assign(b, { at, life, age: 0, w: 0, h: 0 });
    }
    if (!marked) {
      this.mark.life = 0;
      this.mark.element.hidden = true;
    }
    return written;
  }

  /** Takes the spoken words off the screen. */
  hush(): void {
    for (const b of [this.subtitle, this.mark]) {
      if (!b) continue;
      b.life = 0;
      b.element.hidden = true;
    }
  }

  private keep(style: string, at: Bubble['at']): Bubble {
    const element = document.createElement('div');
    element.className = style;
    this.container.append(element);
    const bubble = { element, style, at, life: 0, age: 0, w: 0, h: 0, kept: true };
    this.bubbles.push(bubble);
    return bubble;
  }

  /** Points won, rising from where they were won. */
  pop(words: string, x: number, y: number, z: number, life: number): void {
    this.show('pop', words, { x, y, z }, life);
  }

  step(dt: number): void {
    for (const b of this.bubbles) {
      if (b.life <= 0) continue;
      b.life -= dt;
      b.age += dt;
      if (b.life <= 0) b.element.hidden = true;
    }
  }

  hideAll(): void {
    for (const b of this.bubbles) {
      b.life = 0;
      b.element.hidden = true;
    }
  }

  /** Places every bubble, clear of the boxes and of one another. */
  draw(camera: THREE.Camera, boxes: readonly ScreenBox[], minLeft: number): void {
    const taken: ScreenBox[] = [...boxes];
    for (const b of this.bubbles) {
      // The subtitle stays where the stylesheet puts it.
      if (b.life <= 0 || b === this.subtitle) continue;
      const { element } = b;
      if (!b.w) {
        b.w = element.offsetWidth;
        b.h = element.offsetHeight;
      }
      const rise = b.style === 'pop' ? b.age * 1.8 : 0;
      const p = this.projected.set(b.at.x, b.at.y + rise, b.at.z).project(camera);
      let x = (p.x * 0.5 + 0.5) * innerWidth;
      let y = (0.5 - p.y * 0.5) * innerHeight - b.h - 12;
      // Pushed in from the side, a bubble would hang over somebody else.
      const off = p.z > 1 || x < minLeft - 8 || x > innerWidth || y < -140 || y > innerHeight + 40;
      element.style.visibility = off ? 'hidden' : 'visible';
      if (off) continue;

      x = clamp(x - b.w / 2, minLeft, Math.max(minLeft, innerWidth - b.w - 8));
      y = clamp(y, 84, innerHeight - b.h - 20);
      for (let tries = 0; tries < 4; tries++) {
        const hit = taken.find(([left, top, w, h]) => x < left + w && x + b.w > left && y < top + h && y + b.h > top);
        if (!hit) break;
        y = hit[1] - b.h - 10;
        if (y < 60) y = hit[1] + hit[3] + 10;
      }
      taken.push([x, y, b.w, b.h]);

      const grow = Math.min(1, b.age * 9 + 0.3) * (1 + Math.max(0, 0.22 - b.age) * 0.9);
      const wobble = b.style.includes('loud') ? Math.sin(b.age * 26) * 3 * Math.max(0, 1 - b.age) : 0;
      element.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${grow.toFixed(3)}) rotate(${wobble.toFixed(2)}deg)`;
    }
  }

  dispose(): void {
    for (const b of this.bubbles) b.element.remove();
    this.bubbles.length = 0;
    this.subtitle = this.mark = null;
  }
}
