import { FONT_STACK } from './fonts';

export interface PanelStyle {
  bg?: string;
  edge?: string;
  ink?: string;
  /** The two petal colours. */
  a?: string;
  b?: string;
  words?: string;
  /** Largest letter size in canvas pixels; words shrink to fit. */
  size?: number;
  flowers?: boolean;
}
type Pen = CanvasRenderingContext2D;

/** Paints one flower in the rickshaw-art manner: layered petals, a ring of dots. */
export function paintFlower(c: Pen, x: number, y: number, r: number, a: string, b: string): void {
  for (const [n, k, col] of [
    [8, 1, a],
    [8, 0.66, b],
    [6, 0.38, '#fff3c4'],
  ] as const) {
    c.fillStyle = col;
    for (let i = 0; i < n; i++) {
      c.save();
      c.translate(x, y);
      c.rotate((i / n) * Math.PI * 2 + k);
      c.beginPath();
      c.ellipse(r * k * 0.52, 0, r * k * 0.5, r * k * 0.25, 0, 0, 7);
      c.fill();
      c.restore();
    }
  }
  c.fillStyle = '#e2283c';
  c.beginPath();
  c.arc(x, y, r * 0.14, 0, 7);
  c.fill();
}
/** Paints a panel: border, corner flowers, leaves, and words in the middle when given. */
export function paintPanel(c: Pen, w: number, h: number, o: PanelStyle = {}): void {
  const {
    bg = '#0b7f86',
    edge = '#ffd23c',
    a = '#ff5a8a',
    b = '#ff9d2e',
    words = '',
    ink = '#fff8e0',
    size = h * 0.42,
    flowers = true,
  } = o;
  c.fillStyle = bg;
  c.fillRect(0, 0, w, h);
  c.strokeStyle = edge;
  c.lineWidth = h * 0.06;
  c.strokeRect(h * 0.06, h * 0.06, w - h * 0.12, h - h * 0.12);
  c.fillStyle = edge;
  for (let x = h * 0.2; x < w - h * 0.15; x += h * 0.16)
    for (const y of [h * 0.15, h * 0.85]) {
      c.beginPath();
      c.arc(x, y, h * 0.022, 0, 7);
      c.fill();
    }
  if (flowers)
    for (const s of [0, 1]) {
      const x = s ? w - h * 0.48 : h * 0.48;
      c.strokeStyle = '#7be08a';
      c.lineWidth = h * 0.045;
      for (const d of [-1, 1]) {
        c.beginPath();
        c.moveTo(x, h * 0.5);
        c.quadraticCurveTo(
          x + (s ? -1 : 1) * h * 0.4,
          h * (0.5 + d * 0.08),
          x + (s ? -1 : 1) * h * 0.56,
          h * (0.5 + d * 0.27),
        );
        c.stroke();
      }
      paintFlower(c, x, h * 0.5, h * 0.32, a, b);
    }
  if (words) {
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    let px = size;
    do {
      c.font = `800 ${px}px ${FONT_STACK}`;
      px *= 0.94;
    } while (c.measureText(words).width > w - (flowers ? h * 1.7 : h * 0.4) && px > 8);
    c.lineJoin = 'round';
    c.lineWidth = px * 0.2;
    c.strokeStyle = '#2a1626';
    c.strokeText(words, w / 2, h * 0.53);
    c.fillStyle = ink;
    c.fillText(words, w / 2, h * 0.53);
  }
}
/** Returns the 2D pen of a canvas, or says plainly that there is none. */
export function penOf(c: HTMLCanvasElement): Pen {
  const pen = c.getContext('2d');
  if (!pen) throw new Error('This browser cannot draw on a 2D canvas.');
  return pen;
}

export function panelCanvas(w: number, h: number, o: PanelStyle): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  paintPanel(penOf(c), w, h, o);
  return c;
}
