import { mulberry } from '../core/random';
import { FONT_STACK } from './fonts';
import { paintFlower, paintPanel, type PanelStyle } from './paint';

/** Extra ways to paint a sign, apart from the flowered panel. */
export type SignKind = 'panel' | 'board' | 'wall' | 'poster' | 'river' | 'menu' | 'flag' | 'stop' | 'warn' | 'round';

/** Everything that decides how a sign looks. Equal looks share one place in the atlas. */
export interface SignLook extends PanelStyle {
  kind?: SignKind;
  /** Smaller second line, or the lines of a menu, separated by |. */
  note?: string;
  /** Height in pixels, when the usual one is not right. */
  pixels?: number;
}
type Pen = CanvasRenderingContext2D;

/** Words in the middle of x, y, shrunk until they fit into w. */
function write(c: Pen, words: string, x: number, y: number, w: number, size: number, ink: string, outline = ''): void {
  let px = size;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  do {
    c.font = `800 ${px}px ${FONT_STACK}`;
    px *= 0.94;
  } while (c.measureText(words).width > w && px > 7);
  if (outline) {
    c.lineJoin = 'round';
    c.lineWidth = px * 0.2;
    c.strokeStyle = outline;
    c.strokeText(words, x, y);
  }
  c.fillStyle = ink;
  c.fillText(words, x, y);
}

/** A printed shop board: two colours, a stripe, large words and a small line. */
function board(c: Pen, w: number, h: number, o: SignLook): void {
  const { bg = '#0f5c8a', edge = '#ffd23c', ink = '#ffffff', words = '', note = '' } = o;
  const shine = c.createLinearGradient(0, 0, 0, h);
  shine.addColorStop(0, 'rgba(255,255,255,0.22)');
  shine.addColorStop(0.5, 'rgba(255,255,255,0)');
  shine.addColorStop(1, 'rgba(0,0,0,0.22)');
  c.fillStyle = bg;
  c.fillRect(0, 0, w, h);
  c.fillStyle = shine;
  c.fillRect(0, 0, w, h);
  c.fillStyle = edge;
  c.fillRect(0, h * 0.9, w, h * 0.1);
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(h * 0.55, 0);
  c.lineTo(0, h * 0.9);
  c.fill();
  write(c, words, w / 2 + h * 0.12, note ? h * 0.36 : h * 0.47, w - h * 0.9, h * (note ? 0.46 : 0.56), ink, '#1c1420');
  if (note) write(c, note, w / 2 + h * 0.12, h * 0.73, w - h * 0.9, h * 0.2, '#fff3c4');
}

/** Words brushed straight onto a whitewashed wall, with worn edges. */
function wall(c: Pen, w: number, h: number, o: SignLook): void {
  const { bg = '#efe6d2', ink = '#b5232f', words = '', note = '' } = o;
  const rand = mulberry(words.length * 31 + 5);
  c.fillStyle = bg;
  c.fillRect(0, 0, w, h);
  write(c, words, w / 2, note ? h * 0.36 : h * 0.5, w * 0.92, h * 0.5, ink);
  if (note) write(c, note, w / 2, h * 0.76, w * 0.86, h * 0.22, '#26547c');
  c.fillStyle = 'rgba(120,96,70,0.28)';
  for (let i = 0; i < 46; i++) {
    const edge = i % 2 ? h * (0.94 + rand() * 0.06) : rand() * h * 0.05;
    c.fillRect(rand() * w, edge, rand() * h * 0.5, h * 0.03);
    c.fillRect(rand() * w, rand() * h, rand() * 5, rand() * 4);
  }
}

/** A pasted bill: a picture in the middle, large words, lines too small to read. */
function poster(c: Pen, w: number, h: number, o: SignLook): void {
  const { bg = '#e2283c', edge = '#fff8e0', ink = '#ffffff', a = '#ffd23c', words = '', note = '' } = o;
  c.fillStyle = edge;
  c.fillRect(0, 0, w, h);
  c.fillStyle = bg;
  c.fillRect(w * 0.05, h * 0.035, w * 0.9, h * 0.93);
  c.save();
  c.beginPath();
  c.arc(w / 2, h * 0.6, w * 0.33, 0, 7);
  c.fillStyle = a;
  c.fill();
  c.clip();
  // Rays, as on an old cinema bill.
  c.fillStyle = 'rgba(255,255,255,0.35)';
  for (let i = 0; i < 10; i++) {
    c.beginPath();
    c.moveTo(w / 2, h * 0.6);
    c.arc(w / 2, h * 0.6, w * 0.4, i * 0.628, i * 0.628 + 0.3);
    c.fill();
  }
  c.restore();
  paintFlower(c, w / 2, h * 0.6, w * 0.2, bg, '#fff3c4');
  write(c, words, w / 2, h * 0.2, w * 0.82, h * 0.19, ink, '#2a1626');
  if (note) write(c, note, w / 2, h * 0.9, w * 0.82, h * 0.08, '#fff3c4');
}

/** A mural: the river at sunset, sailing boats, reeds and birds. */
function river(c: Pen, w: number, h: number): void {
  const rand = mulberry(41);
  const sky = c.createLinearGradient(0, 0, 0, h * 0.6);
  sky.addColorStop(0, '#2b8fb8');
  sky.addColorStop(0.6, '#f7b267');
  sky.addColorStop(1, '#f4845f');
  c.fillStyle = sky;
  c.fillRect(0, 0, w, h);
  c.fillStyle = '#ffe08a';
  c.beginPath();
  c.arc(w * 0.68, h * 0.42, h * 0.17, 0, 7);
  c.fill();
  c.fillStyle = '#2f6f4f';
  for (let x = 0; x < w; x += h * 0.1) {
    c.beginPath();
    c.arc(x, h * 0.57, h * (0.05 + rand() * 0.07), Math.PI, 0);
    c.fill();
  }
  c.fillStyle = '#1f7a8c';
  c.fillRect(0, h * 0.57, w, h);
  c.fillStyle = 'rgba(255,226,150,0.6)';
  for (let i = 0; i < 40; i++) c.fillRect(rand() * w, h * (0.6 + rand() * 0.3), h * (0.05 + rand() * 0.2), h * 0.012);
  for (const [x, k, sail] of [
    [0.24, 1, '#e2283c'],
    [0.5, 0.65, '#fff3d6'],
    [0.83, 0.85, '#ff9d2e'],
  ] as const) {
    const [bx, by, r] = [w * x, h * 0.74, h * 0.3 * k];
    c.fillStyle = '#4a2412';
    c.beginPath();
    c.moveTo(bx - r, by - r * 0.18);
    c.quadraticCurveTo(bx, by + r * 0.42, bx + r, by - r * 0.18);
    c.quadraticCurveTo(bx, by + r * 0.12, bx - r, by - r * 0.18);
    c.fill();
    c.fillStyle = sail;
    c.beginPath();
    c.moveTo(bx - r * 0.1, by - r * 1.35);
    c.quadraticCurveTo(bx + r * 0.85, by - r * 0.8, bx + r * 0.45, by);
    c.lineTo(bx - r * 0.1, by);
    c.fill();
  }
  c.strokeStyle = '#2a1626';
  c.lineWidth = h * 0.012;
  for (let i = 0; i < 6; i++) {
    const [x, y, r] = [w * (0.36 + i * 0.05), h * (0.13 + (i % 3) * 0.06), h * 0.035];
    c.beginPath();
    c.arc(x - r, y, r, -2.6, -0.4);
    c.arc(x + r, y, r, -2.7, -0.5);
    c.stroke();
  }
  c.strokeStyle = '#fff8e8';
  for (let i = 0; i < 60; i++) {
    const x = (i % 2 ? 0 : w * 0.86) + rand() * w * 0.14;
    c.beginPath();
    c.moveTo(x, h);
    c.quadraticCurveTo(x, h * 0.86, x + h * 0.06, h * (0.76 + rand() * 0.08));
    c.stroke();
  }
}

/** A blackboard with prices in chalk. */
function menu(c: Pen, w: number, h: number, o: SignLook): void {
  const { words = '', note = '' } = o;
  c.fillStyle = '#8a5a2b';
  c.fillRect(0, 0, w, h);
  c.fillStyle = '#22352f';
  c.fillRect(w * 0.05, h * 0.05, w * 0.9, h * 0.9);
  const lines = note.split('|');
  const each = 0.66 / lines.length;
  write(c, words, w / 2, h * 0.17, w * 0.8, h * 0.17, '#ffd23c');
  lines.forEach((line, i) => write(c, line, w / 2, h * (0.32 + each * (i + 0.5)), w * 0.8, h * each * 0.72, '#f4f1e6'));
}

/** The green flag with the red disc, a little left of the middle. */
function flag(c: Pen, w: number, h: number): void {
  c.fillStyle = '#006a4e';
  c.fillRect(0, 0, w, h);
  c.fillStyle = '#f42a41';
  c.beginPath();
  c.arc(w * 0.45, h / 2, w * 0.2, 0, 7);
  c.fill();
}

/** Traffic signs, cut out: an octagon, a triangle or a round one. */
function traffic(c: Pen, w: number, h: number, { kind, words = '' }: SignLook): void {
  const sides = kind === 'stop' ? 8 : kind === 'warn' ? 3 : 40;
  const turn = kind === 'stop' ? Math.PI / 8 : -Math.PI / 2;
  const [x, y] = [w / 2, kind === 'warn' ? h * 0.62 : h / 2];
  const plate = (r: number, color: string) => {
    c.beginPath();
    for (let i = 0; i < sides; i++) {
      const a = turn + (i / sides) * Math.PI * 2;
      c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    c.fillStyle = color;
    c.fill();
  };
  const r = kind === 'warn' ? h * 0.6 : h * 0.49;
  plate(r, kind === 'stop' ? '#ffffff' : '#d22334');
  plate(r * (kind === 'warn' ? 0.72 : kind === 'stop' ? 0.92 : 0.78), kind === 'stop' ? '#d22334' : '#fffdf5');
  const ink = kind === 'stop' ? '#ffffff' : '#20202a';
  write(c, words, x, kind === 'warn' ? y + h * 0.04 : y, r * (kind === 'warn' ? 0.8 : 1.35), h * 0.34, ink);
}

/** Paints a sign into the corner of the pen, w by h pixels. */
export function paintSign(c: Pen, w: number, h: number, look: SignLook): void {
  switch (look.kind) {
    case 'board':
      return board(c, w, h, look);
    case 'wall':
      return wall(c, w, h, look);
    case 'poster':
      return poster(c, w, h, look);
    case 'river':
      return river(c, w, h);
    case 'menu':
      return menu(c, w, h, look);
    case 'flag':
      return flag(c, w, h);
    case 'stop':
    case 'warn':
    case 'round':
      return traffic(c, w, h, look);
    default:
      return paintPanel(c, w, h, look);
  }
}
