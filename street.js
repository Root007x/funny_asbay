// PROTOTYPE - NOT FOR PRODUCTION
// Question: Is chasing and tagging still funny after five minutes?
// Date: 2026-12-28
// The neighbourhood: bus stand, tea stall, narrow lane, market corner and campus gate, drawn
// from merged shapes, with the walls to bump into and the places to hide.
'use strict';

const BN = '"Apa Bengali","Noto Sans Bengali","Hind Siliguri","Nirmala UI","Kohinoor Bangla","Bangla Sangam MN","Vrinda",sans-serif';
const BOUNDS = { x0: -38, x1: 38, z0: -24, z1: 17 };

// ---- Painted panels: rickshaw and bus art ---------------------------------------------------
/** Paints one flower in the rickshaw-art manner: layered petals, a ring of dots. */
function paintFlower(c, x, y, r, a, b) {
  for (const [n, k, col] of [[8, 1, a], [8, 0.66, b], [6, 0.38, '#fff3c4']]) {
    c.fillStyle = col;
    for (let i = 0; i < n; i++) {
      c.save(); c.translate(x, y); c.rotate(i / n * Math.PI * 2 + k); c.beginPath();
      c.ellipse(r * k * 0.52, 0, r * k * 0.5, r * k * 0.25, 0, 0, 7); c.fill(); c.restore();
    }
  }
  c.fillStyle = '#e2283c'; c.beginPath(); c.arc(x, y, r * 0.14, 0, 7); c.fill();
}
/** Paints a panel: border, corner flowers, leaves, and words in the middle when given. */
function paintPanel(c, w, h, o = {}) {
  const { bg = '#0b7f86', edge = '#ffd23c', a = '#ff5a8a', b = '#ff9d2e', words = '', ink = '#fff8e0', size = h * 0.42, flowers = true } = o;
  c.fillStyle = bg; c.fillRect(0, 0, w, h);
  c.strokeStyle = edge; c.lineWidth = h * 0.06; c.strokeRect(h * 0.06, h * 0.06, w - h * 0.12, h - h * 0.12);
  c.fillStyle = edge;
  for (let x = h * 0.2; x < w - h * 0.15; x += h * 0.16) for (const y of [h * 0.15, h * 0.85]) { c.beginPath(); c.arc(x, y, h * 0.022, 0, 7); c.fill(); }
  if (flowers) for (const s of [0, 1]) {
    const x = s ? w - h * 0.48 : h * 0.48;
    c.strokeStyle = '#7be08a'; c.lineWidth = h * 0.045;
    for (const d of [-1, 1]) { c.beginPath(); c.moveTo(x, h * 0.5); c.quadraticCurveTo(x + (s ? -1 : 1) * h * 0.4, h * (0.5 + d * 0.08), x + (s ? -1 : 1) * h * 0.56, h * (0.5 + d * 0.27)); c.stroke(); }
    paintFlower(c, x, h * 0.5, h * 0.32, a, b);
  }
  if (words) {
    c.textAlign = 'center'; c.textBaseline = 'middle'; let px = size;
    do { c.font = `800 ${px}px ${BN}`; px *= 0.94; } while (c.measureText(words).width > w - (flowers ? h * 1.7 : h * 0.4) && px > 8);
    c.lineJoin = 'round'; c.lineWidth = px * 0.2; c.strokeStyle = '#2a1626'; c.strokeText(words, w / 2, h * 0.53);
    c.fillStyle = ink; c.fillText(words, w / 2, h * 0.53);
  }
}
function panelCanvas(w, h, o) { const c = document.createElement('canvas'); c.width = w; c.height = h; paintPanel(c.getContext('2d'), w, h, o); return c; }

/** Builds the street into a scene. Returns { boxes, spots, tea, moo, update }. */
function buildStreet(scene, shadows, rand) {
  const chunks = new Map(), boxes = [], spots = [], signs = [];
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const at = x => { const k = Math.floor((x + 70) / 24); if (!chunks.has(k)) chunks.set(k, new Parts()); return chunks.get(k); };
  const put = (geo, col, x, y, z, o) => at(x).add(geo, col, x, y, z, o);
  const block = (x, z, w, d) => boxes.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 });
  /** A hiding place at x, z; whoever is there leans out by px, pz to look. */
  const hide = (x, z, px, pz) => spots.push({ x, z, px, pz, user: null });
  const sign = (words, x, y, z, w, h, o = {}) => {
    const tex = new THREE.CanvasTexture(panelCanvas(Math.round(128 * w / h), 128, { words, ...o }));
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; signs.push([tex, { words, ...o }]);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.rotation.set(o.rx || 0, o.ry || 0, 0); scene.add(m); return m;
  };

  // Ground: calm colours, so the people stand out
  const flat = (x, z, w, d, col, y = 0) => { // cut into chunks, so each lights and culls well
    for (let a = x - w / 2; a < x + w / 2 - 0.01; a += 24) { const ww = Math.min(24, x + w / 2 - a); put(new THREE.BoxGeometry(ww + 0.04, 0.1, d), col, a + ww / 2, y - 0.05, z); }
  };
  flat(0, 0, 144, 110, '#c2a37c', -0.03);
  flat(0, 2, 144, 10, '#737887', 0.0);
  flat(0, -4.6, 144, 3.2, '#d6c3a3', 0.03); flat(0, 8.4, 144, 2.8, '#d6c3a3', 0.03);
  for (let x = -70; x < 70; x += 1.6) for (const z of [-3.05, 7.05]) put(new THREE.BoxGeometry(1.5, 0.16, 0.2), Math.round(x / 1.6) % 2 ? '#f2e2b6' : '#5a5f70', x, 0.02, z);
  for (let x = -68; x < 70; x += 5) put(new THREE.BoxGeometry(2.4, 0.02, 0.22), '#f4e9c8', x, 0.012, 2);
  for (let x = -69; x < 70; x += 2) for (const z of [-4.6, 8.4]) put(new THREE.BoxGeometry(0.05, 0.02, 2.7), '#bda985', x, 0.035, z);
  flat(-26, -13, 24, 13.6, '#b3a89a', 0.012); flat(30, -14, 16.5, 12, '#7fae5a', 0.012); flat(30, -14, 2.6, 12.4, '#d9c6a0', 0.022);
  flat(20, 13.7, 27, 7.6, '#cdb089', 0.012); flat(12.5, -14, 3.2, 11, '#c9b594', 0.012); flat(13, -21.8, 50, 4, '#c9b594', 0.01);
  for (const [x, z, r] of [[-12, 4.6, 1.1], [9, -0.6, 0.9], [-29, 0.4, 0.8], [26, 4.4, 1.2]]) put(tube(r, r, 0.02, 18), '#8fb4cf', x, 0.012, z, { sz: 0.6 });

  // A bus: long along x, or along z when turned
  function bus(x, z, len, col, roof, name, words, turned) {
    const w = 2.7, h = 1.95, o = turned ? { ry: Math.PI / 2 } : {}, P = (g, c, a, y, b, e = {}) => put(g, c, turned ? x + b : x + a, y, turned ? z - a : z + b, { ...e, ry: (e.ry || 0) + (o.ry || 0) });
    P(rbox(len, h, w, 0.32), col, 0, 0.5 + h / 2, 0); P(rbox(len - 0.3, 0.26, w - 0.25, 0.12), roof, 0, 2.52, 0);
    P(rbox(len + 0.04, 0.2, w + 0.06, 0.06), '#ffd23c', 0, 1.42, 0); P(rbox(len + 0.1, 0.22, w + 0.1, 0.08), '#3b3947', 0, 0.55, 0);
    const n = Math.floor((len - 1.6) / 1.05);
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) P(rbox(0.86, 0.62, 0.06, 0.05), '#27435f', -len / 2 + 1.25 + i * 1.05, 1.92, s * (w / 2 + 0.01));
    P(rbox(0.06, 0.85, w - 0.5, 0.05), '#9fd4ea', len / 2 + 0.01, 1.85, 0); P(rbox(0.06, 0.6, w - 0.8, 0.05), '#27435f', -len / 2 - 0.01, 1.9, 0);
    for (const s of [-1, 1]) {
      P(ball(0.17, 10, 8), '#fff2b0', len / 2, 0.98, s * 0.95); P(rbox(0.05, 0.22, 0.3, 0.04), '#e2283c', -len / 2 - 0.02, 0.98, s * 0.95);
      for (const a of [-len * 0.31, len * 0.31]) { P(tube(0.46, 0.46, 0.34, 16), '#22212b', a, 0.46, s * (w / 2 - 0.1), { rx: Math.PI / 2 }); P(tube(0.2, 0.2, 0.36, 10), '#d5d8e2', a, 0.46, s * (w / 2 - 0.1), { rx: Math.PI / 2 }); }
    }
    for (let i = 0; i < 3; i++) P(rbox(0.9, 0.42, 1.0, 0.12), ['#c8553d', '#4f7cac', '#e0a93b'][i], -len / 4 + i * 1.15, 2.82, (i % 2 - 0.5) * 0.8);
    const y = 1.02, hgt = 0.62;
    if (turned) { sign(name, x, 1.22, z + len / 2 + 0.06, 2.1, 0.5, { bg: '#7a1f4d' }); block(x, z, w, len); }
    else { sign(name, x, y, z + w / 2 + 0.075, len * 0.56, hgt, { bg: roof }); if (words) sign(words, x, 2.62, z + w / 2 - 0.02, len * 0.5, 0.4, { bg: '#fff3c9', edge: '#e2283c', ink: '#ffd23c', flowers: false, rx: -0.35 }); block(x, z, len, w); }
  }
  // 1. Bus stand
  bus(-27, -9.4, 8.4, '#e63950', '#0b7f86', 'উড়াল পরিবহন', 'বিরতিহীন (সব জায়গায় থামে)');
  bus(-20.5, -15.6, 7.8, '#2f8f5b', '#a83279', 'ঝাঁকুনি পরিবহন', 'ধাক্কা দিয়ে চালু করুন');
  bus(-34.6, -14.6, 7.2, '#f08c1d', '#26547c', 'ধীরে চলো', '', true);
  hide(-23.4, -11.6, 1.35, 0.1); hide(-31.4, -11.5, -1.0, 0); hide(-16.2, -17.6, 1.2, 0.3); hide(-24.8, -17.6, -1.2, 0.2); hide(-36.6, -9.8, 0.4, 1.0);
  for (const x of [-18.2, -13.8]) for (const z of [-8.4, -6.7]) put(tube(0.09, 0.09, 2.5, 8), '#e9edf2', x, 1.25, z);
  put(rbox(5.2, 0.18, 2.5, 0.08), '#ff9d2e', -16, 2.58, -7.6, { rx: 0.1 }); put(rbox(4.8, 1.5, 0.2, 0.06), '#7ec8c9', -16, 0.85, -8.5); put(rbox(3.8, 0.16, 0.6, 0.06), '#a5642a', -16, 0.55, -7.9);
  sign('যাত্রী ছাউনি', -16, 2.42, -6.32, 3.6, 0.56, { bg: '#26547c' }); block(-16, -8.35, 5, 0.9); hide(-14.6, -9.5, 1.5, 0.2); hide(-17.6, -9.6, -1.4, 0.2);

  // 2. Tea stall
  const tx = -4, tz = -9;
  put(rbox(4.2, 1.0, 1.0, 0.1), '#1f9a9a', tx, 0.5, tz + 0.7); put(rbox(4.5, 0.14, 1.25, 0.05), '#a5642a', tx, 1.05, tz + 0.7);
  put(rbox(4.2, 2.1, 0.2, 0.05), '#d9814b', tx, 1.05, tz - 1.2);
  for (const s of [-1, 1]) for (const z of [tz - 1.1, tz + 1.35]) put(tube(0.07, 0.07, 2.4, 8), '#8b5a2b', tx + s * 2.15, 1.2, z);
  for (let i = 0; i < 8; i++) put(rbox(0.64, 0.12, 3.3, 0.05), i % 2 ? '#fff3d6' : '#e2283c', tx - 2.24 + i * 0.64, 2.5, tz + 0.15, { rx: 0.16 });
  sign('মামার চা স্টল', tx, 2.05, tz + 1.8, 3.4, 0.62, { bg: '#7a1f4d' });
  put(ball(0.32, 14, 10), '#c9d3de', tx - 1.2, 1.38, tz + 0.7, { sy: 0.85 }); put(tube(0.04, 0.07, 0.42, 8), '#aeb9c6', tx - 0.85, 1.44, tz + 0.7, { rz: -0.9 }); put(ball(0.08), '#3b3947', tx - 1.2, 1.68, tz + 0.7);
  for (let i = 0; i < 5; i++) { put(tube(0.075, 0.06, 0.18, 8), '#d5efff', tx - 0.2 + i * 0.24, 1.21, tz + 0.95); put(tube(0.066, 0.055, 0.12, 8), '#b4581c', tx - 0.2 + i * 0.24, 1.2, tz + 0.95); }
  for (let i = 0; i < 3; i++) { put(tube(0.14, 0.14, 0.42, 10), '#bfe3d6', tx + 1.1 + i * 0.33, 1.33, tz + 0.5); put(tube(0.15, 0.15, 0.07, 10), '#e2283c', tx + 1.1 + i * 0.33, 1.56, tz + 0.5); }
  for (let i = 0; i < 6; i++) put(ball(0.13, 8, 6), '#ffd23c', tx - 1.9 + i * 0.09, 2.0 - i * 0.05, tz + 1.5, { sy: 1.7 });
  put(rbox(2.6, 0.12, 0.5, 0.05), '#a5642a', tx - 0.6, 0.5, tz + 2.6); for (const s of [-1, 1]) put(rbox(0.12, 0.45, 0.42, 0.04), '#7d4a1e', tx - 0.6 + s, 0.23, tz + 2.6);
  block(tx, tz + 0.05, 4.4, 2.7); block(tx - 0.6, tz + 2.6, 2.6, 0.5);
  hide(tx - 2.9, tz - 1.7, -0.9, 0.5); hide(tx + 2.8, tz - 1.7, 0.9, 0.5);
  const tea = { x: tx + 2.0, z: tz + 2.9 };

  // 3. Houses and the narrow lane
  function house(x, z, w, d, col, trim, words) {
    const h = 2.7; put(rbox(w, h, d, 0.08), col, x, h / 2, z); put(rbox(w + 0.3, 0.22, d + 0.3, 0.06), trim, x, h + 0.08, z); put(rbox(w - 0.3, 0.06, d - 0.3, 0.02), '#cdbfae', x, h + 0.2, z);
    put(rbox(1.0, 1.9, 0.1, 0.05), '#6b3a1c', x - w * 0.28, 0.95, z + d / 2 + 0.02); put(rbox(1.1, 0.9, 0.1, 0.04), '#3a5470', x + w * 0.25, 1.5, z + d / 2 + 0.02);
    for (let i = 0; i < 4; i++) put(rbox(0.05, 0.9, 0.05, 0.02), '#f1e7d0', x + w * 0.25 - 0.4 + i * 0.27, 1.5, z + d / 2 + 0.09);
    put(tube(0.62, 0.62, 1.1, 14), '#23232e', x + w * 0.2, h + 0.75, z - d * 0.15); put(tube(0.3, 0.62, 0.2, 14), '#2e2e3b', x + w * 0.2, h + 1.4, z - d * 0.15);
    if (words) sign(words, x, h - 0.12, z + d / 2 + 0.2, w * 0.75, 0.62, { bg: trim, rx: -0.1 });
    block(x, z, w, d);
  }
  house(-5.5, -16.2, 9, 5.6, '#f1c27d', '#c0563b', 'বাকি চাহিয়া লজ্জা দিবেন না');
  house(7.4, -14, 7, 10.4, '#8ec5b6', '#b8405e', 'টেইলার্স: কাল আসেন'); house(17.4, -14, 6.4, 10.4, '#e79a8b', '#3f6c9b', 'মোবাইল ঠিক করি (মনে হয়)');
  hide(3.2, -19.8, -0.9, 0.3); hide(11.9, -19.9, 0.8, 0.4); hide(13.3, -8.4, -0.4, 0.9); hide(-10.8, -19.6, -0.9, 0.4); hide(21.4, -19.8, 0.7, 0.4); hide(-0.2, -19.9, 0.9, 0.3);
  for (let i = 0; i < 2; i++) { // washing over the lane
    const z = -11 - i * 4; put(rbox(3.4, 0.03, 0.03, 0.01), '#fff8e8', 12.55, 2.6, z);
    for (let k = 0; k < 4; k++) put(rbox(0.6, 0.75 - (k % 2) * 0.2, 0.05, 0.02), ['#ff6fa8', '#ffd23c', '#4f7cac', '#fffaf0'][(k + i) % 4], 11.4 + k * 0.76, 2.22 + (k % 2) * 0.1, z);
  }
  const poster = (x, z, a, words) => sign(words, x, 1.35, z, 0.9, 1.1, { bg: a, edge: '#fff8e0', flowers: false, size: 34 });
  for (const [x, c] of [[5.3, '#e2283c'], [6.4, '#0b7f86'], [15.6, '#7b3fa0']]) poster(x + 1.2, -8.74, c, 'মামা ভাই');

  // 4. Campus gate and lawn
  const wall = (x, z, w, d) => { put(rbox(w, 1.5, d, 0.05), '#c9573f', x, 0.75, z); put(rbox(w + 0.1, 0.18, d + 0.14, 0.05), '#f7e6c4', x, 1.56, z); block(x, z, w, d); };
  wall(25, -7.6, 6.6, 0.5); wall(35, -7.6, 6.6, 0.5); wall(21.7, -14, 0.4, 10); 
  for (const s of [-1, 1]) { put(rbox(1.0, 3.4, 1.0, 0.1), '#f7e6c4', 30 + s * 2.2, 1.7, -7.6); put(rbox(1.25, 0.3, 1.25, 0.08), '#c9573f', 30 + s * 2.2, 3.45, -7.6); put(ball(0.36), '#ffd23c', 30 + s * 2.2, 3.85, -7.6); block(30 + s * 2.2, -7.6, 1, 1); }
  put(new THREE.TorusGeometry(2.2, 0.2, 8, 20, Math.PI), '#c9573f', 30, 3.3, -7.6, { sy: 0.55 });
  sign('গোলমাল বিশ্ববিদ্যালয়', 30, 3.55, -7.2, 4.3, 0.72, { bg: '#26547c' });
  put(rbox(3, 1.4, 0.18, 0.05), '#7d4a1e', 34.6, 1.35, -14); put(rbox(2.7, 1.15, 0.2, 0.03), '#f1e2b8', 34.6, 1.35, -13.98); block(34.6, -14, 3, 0.4); hide(35.0, -15, 1.4, 0.2);
  sign('ক্লাস বাতিল!', 34.6, 1.4, -13.85, 2.2, 0.8, { bg: '#e2283c', flowers: false });
  hide(24, -8.9, 0.6, 0); hide(36.4, -8.9, -0.8, 0); hide(26.6, -17.4, -0.7, 0.5);

  // 5. Market corner: canopies from above, baskets in front
  const stall = (x, z, a, b, words) => {
    put(rbox(3, 0.85, 1.4, 0.08), '#a5642a', x, 0.43, z);
    for (const s of [-1, 1]) for (const d of [-0.9, 0.9]) put(tube(0.06, 0.06, 2.1, 7), '#7d4a1e', x + s * 1.5, 1.05, z + d);
    for (let i = 0; i < 6; i++) put(rbox(0.58, 0.1, 2.3, 0.04), i % 2 ? '#fff3d6' : a, x - 1.45 + i * 0.58, 2.12, z, { rx: 0.18 });
    for (let i = 0; i < 3; i++) for (let k = 0; k < 5; k++) put(ball(0.17, 8, 6), b[i], x - 0.95 + i * 0.95 + ((k % 3) - 1) * 0.24, 0.98 + (k > 2 ? 0.16 : 0), z + 0.4 + (k > 2 ? 0 : (k % 2) * 0.18));
    if (words) sign(words, x, 1.86, z + 1.24, 2.6, 0.5, { bg: '#7a1f4d', flowers: false });
    block(x, z, 3.1, 1.7);
  };
  stall(12, 12.6, '#ff8a1f', ['#e2283c', '#7be08a', '#ffd23c'], 'তাজা সবজি'); stall(18.4, 12.6, '#1f9a9a', ['#ff8a1f', '#e2283c', '#a4d65e'], 'আম (সিজন শেষ)'); stall(24.8, 12.6, '#d6336c', ['#c9d3de', '#aeb9c6', '#c9d3de'], 'মাছ কথা বলে');
  stall(15.2, 16.2, '#4f7cac', ['#7b3fa0', '#7be08a', '#ff8a1f']); stall(21.6, 16.2, '#e0a93b', ['#fff3d6', '#fff3d6', '#e2283c']);
  hide(10, 11.3, -0.9, 0); hide(15.2, 14.2, 0, -1.2); hide(21.6, 14.2, 0, -1.2); hide(27.3, 13.2, 0.8, -0.4); hide(15.2, 11.4, 0, -0.9);

  // South-west: pipes, rickshaws, a green three-wheeler
  for (const [x, y, z] of [[-31, 0.8, 12.6], [-31, 0.8, 14.3], [-31, 2.15, 13.45]]) { put(tube(0.85, 0.85, 4.4, 18), '#b9b4ac', x, y, z, { rz: Math.PI / 2 }); for (const s of [-1, 1]) put(tube(0.62, 0.62, 0.04, 16), '#4a4752', x + s * 2.2, y, z, { rz: Math.PI / 2 }); }
  block(-31, 13.45, 4.5, 3.5); hide(-28.0, 14.6, 0.7, -0.9); hide(-34.0, 14.4, -0.6, -0.9);
  function rickshaw(x, z, f = 1) {
    put(rbox(1.1, 0.6, 1.2, 0.18), '#e2283c', x, 0.85, z); put(rbox(0.3, 0.8, 1.2, 0.12), '#7b3fa0', x - f * 0.5, 1.25, z);
    put(new THREE.CylinderGeometry(0.85, 0.85, 1.3, 14, 1, false, 0, Math.PI), '#0b7f86', x - f * 0.1, 1.45, z, { rx: Math.PI / 2, rz: f > 0 ? Math.PI : 0, ry: 0 });
    for (const s of [-1, 1]) { put(new THREE.TorusGeometry(0.48, 0.06, 6, 18), '#22212b', x - f * 0.1, 0.52, z + s * 0.72); for (let i = 0; i < 4; i++) put(rbox(0.9, 0.03, 0.03, 0.01), '#d5d8e2', x - f * 0.1, 0.52, z + s * 0.72, { rz: i * Math.PI / 4 }); }
    put(new THREE.TorusGeometry(0.48, 0.06, 6, 18), '#22212b', x + f * 1.75, 0.52, z); put(tube(0.04, 0.04, 1.8, 6), '#ffd23c', x + f * 0.95, 0.75, z, { rz: Math.PI / 2 }); put(tube(0.04, 0.04, 0.9, 6), '#ffd23c', x + f * 1.6, 0.95, z); put(rbox(0.06, 0.06, 0.7, 0.02), '#d5d8e2', x + f * 1.55, 1.4, z); put(rbox(0.3, 0.1, 0.22, 0.04), '#22212b', x + f * 0.95, 1.1, z);
    sign('', x - f * 0.67, 0.95, z, 1.1, 0.6, { ry: -f * Math.PI / 2, bg: '#ffd23c', edge: '#e2283c' }); block(x + f * 0.45, z, 3, 1.4);
  }
  rickshaw(-9, 9.6); rickshaw(-4.6, 11.4, -1); rickshaw(25.5, -0.6, -1); hide(-10.8, 11.2, -0.8, -0.7); hide(-2.6, 12.9, 0.9, -0.6);
  put(rbox(2.5, 1.0, 1.4, 0.28), '#2e9e4f', 2.4, 0.82, 11); put(rbox(1.7, 0.75, 1.36, 0.25), '#2e9e4f', 2.2, 1.6, 11); put(rbox(1.2, 0.5, 1.4, 0.05), '#27435f', 2.2, 1.6, 11); put(rbox(1.75, 0.12, 1.42, 0.06), '#ffd23c', 2.2, 1.98, 11);
  for (const [a, b] of [[-0.7, 0.6], [-0.7, -0.6], [1.05, 0]]) put(tube(0.3, 0.3, 0.2, 12), '#22212b', 2.4 + a, 0.3, 11 + b, { rx: Math.PI / 2 }); block(2.4, 11, 2.7, 1.6); hide(4.6, 12.3, 0.5, -0.8);
  bus(15.5, 5.1, 7.4, '#4263eb', '#e8590c', 'আসি আসি পরিবহন', 'হর্ন বাজাবেন না, চালক ঘুমায়'); hide(10.9, 3.4, -0.9, 0.2); hide(20.2, 3.5, 0.9, 0.2);
  for (const [x, z] of [[-17, 12.8], [-24.6, 11.6], [32.5, 11.4]]) { for (let i = 0; i < 5; i++) put(rbox(1.05, 0.5, 0.75, 0.2), i % 2 ? '#d9c08c' : '#c7ab72', x + (i % 3 - 1) * 0.95 * (i < 3 ? 1 : 0.6), 0.27 + (i > 2 ? 0.46 : 0), z + (i > 2 ? 0 : 0.05)); block(x, z, 3, 0.9); hide(x + 0.8, z + 1.1, 1.3, -0.1); }

  // Trees (instanced crowns), a low wall and the far town
  const trees = [[-36.5, 9.8], [-21, 14.5], [-13, 14.6], [-37, -20.5], [8, 15.4], [34.5, 15], [24, -11.5], [36, -18.5], [31.8, -18.6], [-11.5, -11.5], [36.6, 9.8], [-28, -20.6]];
  const crown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ flatShading: true }), trees.length * 4);
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), c3 = new THREE.Color(); let ci = 0;
  for (const [x, z] of trees) {
    put(tube(0.2, 0.3, 2.2, 8), '#7d4a1e', x, 1.1, z); put(tube(0.62, 0.7, 0.4, 10), '#e9dcc0', x, 0.2, z); block(x, z, 1, 1);
    for (let i = 0; i < 4; i++) { const a = i * 1.7 + x, r = i ? 0.75 : 0, s = (i ? 0.85 : 1.2) + rand() * 0.2; crown.setMatrixAt(ci, M.compose(new THREE.Vector3(x + Math.cos(a) * r, 2.9 + (i ? 0 : 0.6), z + Math.sin(a) * r), q, new THREE.Vector3(s, s * 0.85, s))); crown.setColorAt(ci++, c3.set(['#4f9d45', '#66b34e', '#3f8a4a', '#7cc158'][i])); }
  }
  crown.castShadow = shadows; crown.frustumCulled = false; scene.add(crown); hide(-21.2, 15.9, 1.0, -0.2); hide(-28, -21.9, 0.9, 0.3);
  for (let x = -40; x < 42; x += 4) { put(rbox(4, 0.8, 0.35, 0.05), '#d98f5c', x, 0.4, 18.1); put(rbox(4.05, 0.14, 0.45, 0.04), '#f7e6c4', x, 0.84, 18.1); }
  const cols = ['#e8b17a', '#d98d7c', '#9cc3b9', '#c7a4cf', '#e9cf8c', '#8fb0d0'];
  const tower = (x, z, w, h, d, i) => {
    put(new THREE.BoxGeometry(w, h, d), cols[i % 6], x, h / 2, z); put(new THREE.BoxGeometry(w + 0.3, 0.3, d + 0.3), '#f3e4c8', x, h, z);
    for (let y = 1.4; y < h - 1; y += 2.1) for (let a = -w / 2 + 0.9; a < w / 2 - 0.4; a += 1.6) { put(new THREE.BoxGeometry(0.8, 1.0, 0.08), rand() < 0.2 ? '#ffe49a' : '#4b6680', x + a, y + 0.4, z + d / 2 + 0.03); if (rand() < 0.3) put(new THREE.BoxGeometry(1.1, 0.35, 0.5), ['#e2283c', '#0b7f86', '#ffd23c'][Math.floor(rand() * 3)], x + a, y - 0.2, z + d / 2 + 0.25); }
  };
  let i = 0; for (let x = -60; x < 62; x += 6.4) { tower(x, -30, 5.8, 4.5 + rand() * 7, 6, i++); }
  for (const s of [-1, 1]) for (const z of [-20, -11, 12, 21]) tower(s * 45, z, 9, 3 + rand() * 4, 7.6, i++);
  for (let z = -22; z < 17; z += 3) if (z < -4 || z > 7) for (const s of [-1, 1]) put(rbox(0.35, 1.2, 3, 0.05), '#d98f5c', s * 39, 0.6, z);
  for (const s of [-1, 1]) { put(rbox(0.5, 0.9, 9.4, 0.1), '#ffd23c', s * 39.2, 0.5, 2); for (let k = -4; k < 5; k++) put(rbox(0.54, 0.92, 0.5, 0.05), '#2a1626', s * 39.2, 0.5, 2 + k, { rx: 0.3 }); }

  // Paper flags across the road (instanced)
  const lines = [[-37, -6.2, -23, -6.2], [-12.4, 9.4, 0.6, -5.8], [8.4, -7.6, 21, -7.6], [21, 9.6, 36, -5.6], [-36, 10.4, -24, 9.4]], per = 20;
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-0.2, 0, 0, 0.2, 0, 0, 0, -0.42, 0], 3)); tri.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0.6, 0.8, 0, 0.6, 0.8, 0, 0.6, 0.8], 3));
  const flags = new THREE.InstancedMesh(tri, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), lines.length * per); let fi = 0;
  for (const [x0, z0, x1, z1] of lines) {
    for (const [x, z] of [[x0, z0], [x1, z1]]) put(tube(0.08, 0.1, 4.4, 7), '#8b8fa0', x, 2.2, z);
    const a = Math.atan2(x1 - x0, z1 - z0); q.setFromEuler(new THREE.Euler(0, a - Math.PI / 2, 0));
    for (let k = 0; k < per; k++) { const t = (k + 0.5) / per; flags.setMatrixAt(fi, M.compose(new THREE.Vector3(x0 + (x1 - x0) * t, 4.3 - Math.sin(t * Math.PI) * 0.9, z0 + (z1 - z0) * t), q, new THREE.Vector3(1, 1, 1))); flags.setColorAt(fi++, c3.set(['#ff5a8a', '#ffd23c', '#35c4c9', '#ff8a1f', '#a4d65e'][k % 5])); }
  }
  flags.frustumCulled = false; scene.add(flags); q.identity();

  // The cow, who saw nothing
  const cow = new THREE.Group(); cow.position.set(4, 0, 1.4);
  const cowMesh = (p, x, y, z) => { const m = new THREE.Mesh(p.build(), skinMat); m.castShadow = shadows; m.position.set(x, y, z); cow.add(m); const o = new THREE.Mesh(m.geometry, inkMat); m.add(o); return m; };
  const body = new Parts().add(rbox(1.9, 0.95, 0.95, 0.35), '#fff6e6', 0, 1.05, 0).add(ball(0.32), '#8b4a2b', 0.45, 1.25, 0.32, { sz: 0.6 }).add(ball(0.4), '#8b4a2b', -0.4, 1.2, 0.26, { sz: 0.65 }).add(ball(0.35), '#8b4a2b', -0.1, 1.4, -0.2).add(ball(0.2), '#ffb3b8', -0.4, 0.6, 0);
  for (const [a, b] of [[0.65, 0.3], [0.65, -0.3], [-0.65, 0.3], [-0.65, -0.3]]) body.add(tube(0.13, 0.11, 0.7, 8), '#fff6e6', a, 0.38, b).add(tube(0.13, 0.14, 0.14, 8), '#3b2418', a, 0.07, b);
  cowMesh(body, 0, 0, 0);
  const cowHead = cowMesh(new Parts().add(rbox(0.7, 0.55, 0.55, 0.2), '#fff6e6', 0.25, 0, 0).add(rbox(0.3, 0.42, 0.5, 0.15), '#ffb3b8', 0.6, -0.08, 0).add(ball(0.05), INK, 0.76, -0.05, 0.12).add(ball(0.05), INK, 0.76, -0.05, -0.12)
    .add(ball(0.13), '#ffffff', 0.38, 0.2, 0.25).add(ball(0.07), INK, 0.45, 0.2, 0.34).add(ball(0.13), '#ffffff', 0.38, 0.2, -0.25).add(ball(0.07), INK, 0.45, 0.2, -0.34)
    .add(new THREE.ConeGeometry(0.08, 0.36, 7), '#e8d6ad', 0.02, 0.42, 0.24, { rx: 0.35 }).add(new THREE.ConeGeometry(0.08, 0.36, 7), '#e8d6ad', 0.02, 0.42, -0.24, { rx: -0.35 })
    .add(ball(0.17), '#8b4a2b', -0.05, 0.15, 0.4, { sy: 0.5, sx: 0.6 }).add(ball(0.17), '#8b4a2b', -0.05, 0.15, -0.4, { sy: 0.5, sx: 0.6 })
    .add(new THREE.TorusGeometry(0.33, 0.06, 6, 14), '#ff5a8a', -0.2, -0.2, 0, { ry: Math.PI / 2 }), 1.05, 1.5, 0);
  const cowTail = cowMesh(new Parts().add(pill(0.04, 0.65, 6), '#fff6e6', 0, -0.35, 0).add(ball(0.11), '#3b2418', 0, -0.75, 0), -0.95, 1.35, 0);
  scene.add(cow); block(4.1, 1.4, 2.6, 1.1);

  for (const p of chunks.values()) { const m = new THREE.Mesh(p.build(), mat); m.castShadow = m.receiveShadow = shadows; scene.add(m); }
  /** Paints every sign again, once the game's own Bengali font has loaded. */
  const repaint = () => { for (const [tex, o] of signs) { paintPanel(tex.image.getContext('2d'), tex.image.width, tex.image.height, o); tex.needsUpdate = true; } };
  return { boxes, spots, tea, repaint, cow: { x: 4.1, z: 1.4 }, update(t) { cowHead.rotation.z = Math.sin(t * 1.3) * 0.12; cowHead.rotation.y = Math.sin(t * 0.7) * 0.3; cowTail.rotation.x = Math.sin(t * 3) * 0.6; } };
}
