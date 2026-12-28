// PROTOTYPE - NOT FOR PRODUCTION
// Question: Is chasing and tagging still funny after five minutes?
// Date: 2026-12-28
// The things the random events bring: each is a few merged shapes with named moving parts,
// built once at the start and hidden until an event borrows it.
'use strict';

/** Builds the props. Returns { take(name), give(prop), repaint() }. */
function buildEventProps(scene, shadows) {
  const stock = {}, painters = [];
  const solid = (parts, parent, ink = true) => { const g = parts.build ? parts.build() : parts, m = new THREE.Mesh(g, skinMat); m.castShadow = shadows; m.renderOrder = 2; parent.add(m); if (ink) { const o = new THREE.Mesh(g, inkMat); o.renderOrder = 2; parent.add(o); } return m; };
  const joint = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  /** A flat face whose words can change: face.write(words, options). */
  const face = (parent, w, h, x, y, z, o = {}) => {
    const c = document.createElement('canvas'); c.height = o.px || 96; c.width = Math.round(c.height * w / h);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, side: o.both ? THREE.DoubleSide : THREE.FrontSide })); m.position.set(x, y, z); m.rotation.x = o.rx || 0; m.renderOrder = 2; parent.add(m);
    let now = null; m.write = (words, more = {}, force = false) => { const key = words + (more.bg || ''); if (key === now && !force) return; now = key; m.last = [words, more]; paintPanel(c.getContext('2d'), c.width, c.height, { flowers: false, ...o, ...more, words }); tex.needsUpdate = true; };
    m.write(o.words || ''); painters.push(m); return m;
  };
  const make = (name, n, build) => { stock[name] = []; for (let i = 0; i < n; i++) { const g = new THREE.Group(), p = joint(g); g.visible = false; g.userData = { name, busy: false, body: p }; build(g.userData, p, i); scene.add(g); stock[name].push(g); } };
  const share = {}; const once = (k, f) => share[k] || (share[k] = f().build());

  make('dateMachine', 1, (u, g) => {
    solid(new Parts().add(rbox(3, 2.5, 1.2, 0.25), '#d6336c', 0, 1.35, 0).add(rbox(3.3, 0.3, 1.5, 0.1), '#7a1f4d', 0, 0.15, 0).add(rbox(3.3, 0.36, 1.4, 0.14), '#ffd23c', 0, 2.72, 0).add(rbox(2.7, 1.0, 0.1, 0.05), '#2a1626', 0, 1.55, 0.6)
      .add(ball(0.18), '#ff9d2e', -1.35, 3.0, 0).add(ball(0.18), '#35c4c9', 1.35, 3.0, 0).add(rbox(1.2, 0.3, 0.5, 0.1), '#2a1626', 0, 0.62, 0.6), g);
    u.reels = [-0.86, 0, 0.86].map(x => face(g, 0.82, 0.86, x, 1.55, 0.67, { bg: '#fff6df', edge: '#ffd23c', px: 128, size: 60 }));
    u.sign = face(g, 2.9, 0.62, 0, 3.12, 0.1, { bg: '#0b7f86', words: 'ফেরার তারিখ মেশিন' });
    u.lever = joint(g, 1.62, 1.4, 0); solid(new Parts().add(tube(0.07, 0.07, 1.2, 8), '#c9d3de', 0, 0.6, 0).add(ball(0.22), '#e2283c', 0, 1.25, 0), u.lever);
  });
  make('gate', 1, (u, g) => { // the bar crosses the road from north to south
    const p = new Parts().add(rbox(0.7, 1.5, 0.7, 0.12), '#0b7f86', 0, 0.75, -2.6).add(rbox(0.5, 1.1, 0.5, 0.1), '#0b7f86', 0, 0.55, 2.6).add(rbox(0.8, 0.2, 0.8, 0.08), '#ffd23c', 0, 1.55, -2.6);
    p.add(rbox(1.5, 2.1, 1.4, 0.12), '#fff3d6', -0.1, 1.05, -4.3).add(rbox(1.8, 0.24, 1.7, 0.1), '#e2283c', -0.1, 2.2, -4.3).add(rbox(0.9, 0.8, 0.06, 0.04), '#27435f', -0.1, 1.35, -3.58); solid(p, g);
    u.sign = face(g, 2.6, 0.66, -0.1, 2.72, -3.9, { bg: '#26547c', words: 'বেনাপোল গেট' });
    u.bar = joint(g, 0, 1.35, -2.6); const b = new Parts(); for (let i = 0; i < 8; i++) b.add(rbox(0.2, 0.22, 0.68, 0.05), i % 2 ? '#fffaf0' : '#e2283c', 0, 0, 0.3 + i * 0.66); b.add(rbox(0.4, 0.5, 0.6, 0.1), '#2a1626', 0, 0, -0.35); solid(b, u.bar);
  });
  make('podium', 1, (u, g) => {
    const p = new Parts().add(rbox(1.5, 1.05, 0.7, 0.12), '#a5642a', 0, 0.52, 0).add(rbox(1.75, 0.16, 0.95, 0.06), '#7d4a1e', 0, 1.1, 0);
    ['#e2283c', '#ffd23c', '#35c4c9', '#7b3fa0', '#2e9e4f'].forEach((c, i) => p.add(tube(0.03, 0.03, 0.5, 6), '#5c606e', (i - 2) * 0.27, 1.35, 0.2, { rx: -0.4 }).add(ball(0.12, 10, 8), c, (i - 2) * 0.27, 1.6, 0.1));
    solid(p, g); solid(new Parts().add(rbox(0.12, 3, 0.12, 0.04), '#8b8fa0', -2.4, 1.5, -1.9).add(rbox(0.12, 3, 0.12, 0.04), '#8b8fa0', 2.4, 1.5, -1.9), g);
    face(g, 5, 1.5, 0, 2.3, -1.85, { bg: '#7a1f4d', words: 'জরুরি কথা (কিছু না)', flowers: true, px: 128 }); face(g, 1.3, 0.5, 0, 0.62, 0.37, { bg: '#0b7f86', words: 'প্রশ্ন নিষেধ' });
  });
  make('camera', 1, (u, g) => {
    const p = new Parts(); for (const a of [0, 2.1, 4.2]) p.add(tube(0.045, 0.045, 1.5, 6), '#2a1626', Math.sin(a) * 0.3, 0.7, Math.cos(a) * 0.3, { rx: -Math.cos(a) * 0.4, rz: Math.sin(a) * 0.4 }); solid(p, g);
    u.head = joint(g, 0, 1.6, 0); solid(new Parts().add(rbox(0.8, 0.6, 0.55, 0.1), '#4b4f5c', 0, 0, 0).add(tube(0.22, 0.27, 0.4, 14), '#2a1626', 0, 0, 0.42, { rx: Math.PI / 2 }).add(tube(0.17, 0.17, 0.05, 14), '#7be0ff', 0, 0, 0.63, { rx: Math.PI / 2 }).add(rbox(0.5, 0.26, 0.2, 0.05), '#fff6df', 0, 0.44, 0.1), u.head);
    const star = new THREE.Shape(); for (let i = 0; i < 24; i++) { const r = i % 2 ? 0.28 : i % 4 ? 0.62 : 1, a = i / 24 * Math.PI * 2; star[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
    u.flash = new THREE.Mesh(new THREE.ShapeGeometry(star), new THREE.MeshBasicMaterial({ color: '#fffbe0', side: THREE.DoubleSide })); u.flash.rotation.x = -0.7; u.flash.position.set(0, 2.1, 0.5); u.flash.visible = false; g.add(u.flash);
  });
  make('phone', 1, (u, g) => {
    solid(new Parts().add(rbox(1.15, 2.1, 0.34, 0.16), '#1d1a2b', 0, 1.15, 0).add(tube(0.07, 0.07, 0.5, 8), '#1d1a2b', 0.4, 2.35, 0).add(ball(0.1), '#e2283c', 0.4, 2.62, 0).add(rbox(0.3, 0.09, 0.05, 0.03), '#8b8fa0', 0, 2.02, 0.17)
      .add(rbox(0.3, 0.2, 0.08, 0.05), '#2ecf6b', -0.3, 0.38, 0.18).add(rbox(0.3, 0.2, 0.08, 0.05), '#ff4b4b', 0.3, 0.38, 0.18).add(rbox(0.36, 0.22, 0.5, 0.08), '#ffd23c', -0.3, 0.05, 0.08).add(rbox(0.36, 0.22, 0.5, 0.08), '#ffd23c', 0.3, 0.05, 0.08), g);
    u.screen = face(g, 0.95, 1.2, 0, 1.24, 0.2, { bg: '#35c46b', edge: '#1d1a2b', px: 160, size: 40, words: 'নেতা' });
  });
  EVENT_LINES.cases.forEach(([, key, col], i) => make('case' + i, 1, (u, g) => {
    solid(new Parts().add(rbox(1.15, 0.72, 0.42, 0.12), col, 0, 0.44, 0).add(rbox(0.12, 0.74, 0.45, 0.04), '#5a3218', -0.32, 0.44, 0).add(rbox(0.12, 0.74, 0.45, 0.04), '#5a3218', 0.32, 0.44, 0).add(new THREE.TorusGeometry(0.17, 0.045, 6, 12, Math.PI), '#2a1626', 0, 0.8, 0).add(ball(0.06), '#ffd23c', 0, 0.55, 0.22), g);
    face(g, 0.4, 0.28, 0, 0.34, 0.225, { words: EVENT_LINES.cases[i][0], bg: '#fff6df', edge: '#2a1626', ink: '#ffd23c', px: 64, size: 40 });
  }));
  make('clockBoard', 1, (u, g) => {
    solid(new Parts().add(rbox(4.2, 2.1, 0.3, 0.12), '#26547c', 0, 2.2, 0).add(rbox(0.22, 1.3, 0.22, 0.05), '#8b8fa0', -1.6, 0.6, 0).add(rbox(0.22, 1.3, 0.22, 0.05), '#8b8fa0', 1.6, 0.6, 0), g);
    u.num = face(g, 3.7, 1.1, 0, 1.95, 0.17, { bg: '#1d1420', edge: '#e2283c', ink: '#ff6b5c', px: 160, size: 110 }); face(g, 3.7, 0.46, 0, 2.85, 0.17, { bg: '#7a1f4d', words: 'আর মাত্র...' });
  });
  make('button', 1, (u, g) => { solid(new Parts().add(tube(0.55, 0.7, 0.75, 16), '#ffd23c', 0, 0.38, 0).add(tube(0.57, 0.57, 0.1, 16), '#2a1626', 0, 0.76, 0), g); u.cap = joint(g, 0, 0.86, 0); solid(new Parts().add(tube(0.42, 0.44, 0.24, 16), '#e2283c', 0, 0, 0), u.cap); face(g, 0.9, 0.34, 0, 0.42, 0.68, { words: 'রিসেট', bg: '#e2283c', px: 64, rx: -0.2 }); });
  make('van', 1, (u, g) => { // drives toward +x
    const p = new Parts().add(rbox(3.7, 1.3, 1.6, 0.25), '#fffaf0', -0.1, 1.05, 0).add(rbox(1.1, 0.75, 1.5, 0.2), '#e2283c', 1.55, 0.85, 0).add(rbox(0.9, 0.55, 1.4, 0.1), '#27435f', 1.25, 1.4, 0).add(rbox(3.75, 0.3, 1.66, 0.06), '#e2283c', -0.1, 0.62, 0).add(tube(0.06, 0.08, 0.6, 8), '#8b8fa0', -0.7, 1.95, 0).add(ball(0.16), '#fff2b0', 2.08, 0.8, 0.5).add(ball(0.16), '#fff2b0', 2.08, 0.8, -0.5);
    for (const x of [-1.2, 1.2]) for (const z of [-0.72, 0.72]) p.add(tube(0.38, 0.38, 0.26, 14), '#22212b', x, 0.38, z, { rx: Math.PI / 2 }); solid(p, g);
    u.dish = joint(g, -0.7, 2.25, 0); solid(new Parts().add(ball(0.62, 14, 8), '#c9d3de', 0, 0.2, 0, { sz: 0.35, rx: -0.6 }).add(tube(0.03, 0.03, 0.6, 6), '#5c606e', 0, 0.35, 0.3, { rx: 1.0 }).add(ball(0.09), '#e2283c', 0, 0.5, 0.52), u.dish);
    for (const s of [1, -1]) { const f = face(g, 2.5, 0.66, -0.45, 1.25, s * 0.82, { bg: '#26547c', words: 'ব্রেকিং নিউজ ২৫/৭' }); if (s < 0) f.rotation.y = Math.PI; }
  });
  make('paper', 8, (u, g) => { solid(once('paper', () => { const p = new Parts().add(rbox(0.95, 0.08, 0.7, 0.03), '#fffaf0', 0, 0.1, 0).add(rbox(0.8, 0.02, 0.12, 0.01), '#e2283c', 0, 0.15, -0.22).add(rbox(0.32, 0.02, 0.3, 0.01), '#7a8194', -0.23, 0.15, 0.08); for (let i = 0; i < 3; i++) p.add(rbox(0.38, 0.02, 0.05, 0.01), '#4b4f5c', 0.2, 0.15, -0.02 + i * 0.11); return p; }), g); });
  make('car', 3, (u, g, i) => {
    solid(once('car', () => { const p = new Parts().add(rbox(3.4, 0.72, 1.55, 0.24), '#23202e', 0, 0.68, 0).add(rbox(1.8, 0.62, 1.35, 0.22), '#23202e', -0.15, 1.22, 0).add(rbox(1.5, 0.4, 1.4, 0.08), '#7d9cc0', -0.15, 1.26, 0).add(rbox(3.45, 0.1, 1.6, 0.04), '#c9d3de', 0, 0.55, 0).add(ball(0.15), '#fff2b0', 1.68, 0.78, 0.5).add(ball(0.15), '#fff2b0', 1.68, 0.78, -0.5);
      for (const x of [-1.05, 1.05]) for (const z of [-0.7, 0.7]) p.add(tube(0.34, 0.34, 0.24, 14), '#111018', x, 0.34, z, { rx: Math.PI / 2 }).add(tube(0.16, 0.16, 0.26, 10), '#d5d8e2', x, 0.34, z, { rx: Math.PI / 2 }); return p; }), g);
    u.light = joint(g, -0.15, 1.62, 0); solid(new Parts().add(rbox(0.3, 0.22, 0.44, 0.08), '#e2283c', 0, 0, 0.24).add(rbox(0.3, 0.22, 0.44, 0.08), '#2c63d6', 0, 0, -0.24), u.light);
    u.flag = joint(g, 1.3, 1.0, 0.65); solid(new Parts().add(tube(0.03, 0.03, 0.9, 6), '#d5d8e2', 0, 0.45, 0).add(rbox(0.5, 0.3, 0.03, 0.01), ['#ff5a8a', '#ffd23c', '#35c4c9'][i], -0.26, 0.74, 0), u.flag);
    if (i === 1) face(g, 1.2, 0.44, 0, 0.72, 0.8, { bg: '#7a1f4d', words: 'ভিআইপি' });
  });
  make('chicken', 5, (u, g) => {
    solid(once('chicken', () => new Parts().add(ball(0.36, 12, 10), '#fffaf0', 0, 0.55, 0, { sz: 1.2 }).add(ball(0.22, 10, 8), '#fffaf0', 0, 0.98, 0.3).add(new THREE.ConeGeometry(0.08, 0.2, 6), '#ff9d2e', 0, 0.96, 0.56, { rx: Math.PI / 2 }).add(ball(0.09), '#e2283c', 0, 1.2, 0.3).add(ball(0.08), '#e2283c', 0, 1.18, 0.18).add(ball(0.07), '#e2283c', 0, 0.84, 0.48)
      .add(ball(0.05, 6, 5), INK, 0.13, 1.02, 0.45).add(ball(0.05, 6, 5), INK, -0.13, 1.02, 0.45).add(new THREE.ConeGeometry(0.2, 0.45, 6), '#e3d3b0', 0, 0.75, -0.45, { rx: -0.9 }).add(tube(0.03, 0.03, 0.3, 5), '#ff9d2e', 0.12, 0.15, 0).add(tube(0.03, 0.03, 0.3, 5), '#ff9d2e', -0.12, 0.15, 0)), g);
    u.wings = [1, -1].map(s => { const w = joint(g, s * 0.32, 0.65, 0); solid(once('wing' + s, () => new Parts().add(ball(0.24, 8, 6), '#f1dcb4', s * 0.14, -0.08, 0, { sx: 0.6, sz: 1.1 })), w); return w; });
  });
  make('door', 1, (u, g) => {
    solid(new Parts().add(rbox(0.5, 3.6, 0.7, 0.1), '#c9573f', -1.35, 1.8, 0).add(rbox(0.5, 3.6, 0.7, 0.1), '#c9573f', 1.35, 1.8, 0).add(rbox(3.6, 0.5, 0.9, 0.12), '#ffd23c', 0, 3.75, 0).add(ball(0.24), '#ffd23c', -1.5, 4.2, 0).add(ball(0.24), '#ffd23c', 1.5, 4.2, 0).add(rbox(3.6, 0.14, 1.2, 0.05), '#8b8fa0', 0, 0.07, 0), g);
    face(g, 3, 0.46, 0, 3.75, 0.47, { bg: '#7a1f4d', words: 'প্রবেশ নিষেধ (আসেন)' }); u.leaf = joint(g, -1.1, 0.1, 0.05);
    solid(new Parts().add(rbox(2.2, 3.3, 0.18, 0.06), '#0b7f86', 1.1, 1.7, 0).add(rbox(1.5, 1.1, 0.24, 0.05), '#0f9aa2', 1.1, 2.45, 0).add(rbox(1.5, 1.1, 0.24, 0.05), '#0f9aa2', 1.1, 1.0, 0).add(ball(0.13), '#ffd23c', 1.95, 1.7, 0.14), u.leaf);
  });
  make('pad', 3, (u, g, i) => { solid(once('pad' + i, () => new Parts().add(tube(1.15, 1.2, 0.08, 24), ['#ff9d2e', '#35c4c9', '#ff5a8a'][i], 0, 0.06, 0).add(tube(0.95, 0.95, 0.09, 24), '#fff6df', 0, 0.065, 0).add(tube(0.05, 0.05, 1.3, 6), '#7d4a1e', 0, 0.65, -1.15).add(rbox(1.9, 0.75, 0.1, 0.04), '#7d4a1e', 0, 1.5, -1.17)), g, false); u.word = face(g, 1.8, 0.66, 0, 1.5, -1.11, { bg: '#26547c', px: 96, size: 56 }); });
  make('stage', 2, (u, g, i) => { solid(new Parts().add(rbox(1.7, 0.6, 1.5, 0.1), ['#7b3fa0', '#1f9a9a'][i], 0, 0.3, 0).add(rbox(1.8, 0.12, 1.6, 0.05), '#ffd23c', 0, 0.62, 0).add(tube(0.035, 0.035, 1.5, 6), '#5c606e', 0.0, 1.35, 0.68).add(ball(0.14, 10, 8), '#2a1626', 0, 2.1, 0.66), g); face(g, 1.5, 0.4, 0, 0.3, 0.77, { bg: '#7a1f4d', words: ['বক্তা ১', 'বক্তা ২'][i], px: 64 }); });
  make('rumourStall', 1, (u, g) => { const p = new Parts().add(rbox(2.8, 0.9, 1.1, 0.1), '#7b3fa0', 0, 0.45, 0); for (const s of [-1, 1]) p.add(tube(0.06, 0.06, 2.6, 7), '#7d4a1e', s * 1.35, 1.3, -0.45); for (let i = 0; i < 5; i++) p.add(rbox(0.6, 0.1, 1.9, 0.04), i % 2 ? '#fff3d6' : '#ff5a8a', -1.2 + i * 0.6, 2.62, 0, { rx: 0.2 }); solid(p, g); face(g, 2.6, 0.56, 0, 2.15, 0.98, { bg: '#26547c', words: 'গুজবের হাট' }); });
  const balloonGeo = col => new Parts().add(rbox(1.7, 0.95, 0.4, 0.3), col, 0, 0, 0).add(new THREE.ConeGeometry(0.2, 0.42, 8), col, -0.35, -0.6, 0, { rx: Math.PI, rz: 0.35 });
  make('gossip', 6, (u, g) => { u.up = joint(g, 0, 1.7, 0); solid(once('gossip', () => balloonGeo('#ff5a5a')), u.up); face(u.up, 1.25, 0.56, 0, 0.02, 0.21, { words: 'গুজব', bg: '#e2283c', edge: '#e2283c', px: 72, size: 44 }); });
  make('truth', 3, (u, g) => { u.up = joint(g, 0, 1.7, 0); solid(once('truth', () => balloonGeo('#5fd08a')), u.up); face(u.up, 1.25, 0.56, 0, 0.02, 0.21, { words: 'সত্যি', bg: '#1f7a45', edge: '#1f7a45', px: 72, size: 44 }); });
  make('speaker', 3, (u, g) => { solid(new Parts().add(tube(0.1, 0.13, 3, 8), '#8b8fa0', 0, 1.5, 0).add(tube(0.5, 0.6, 0.25, 12), '#4b4f5c', 0, 0.12, 0).add(rbox(0.6, 0.6, 0.4, 0.08), '#ffd23c', 0, 1.1, 0.14), g); u.horn = joint(g, 0, 3, 0); solid(new Parts().add(tube(0.72, 0.13, 0.95, 18), '#ff9d2e', 0, 0.1, 0.45, { rx: 1.35 }).add(tube(0.6, 0.6, 0.05, 18), '#7a1f4d', 0, 0.2, 0.9, { rx: 1.35 }).add(tube(0.17, 0.17, 0.4, 10), '#4b4f5c', 0, 0, -0.1, { rx: 1.35 }), u.horn); u.lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshBasicMaterial({ color: '#ff3b3b' })); u.lamp.position.set(0, 1.55, 0.22); g.add(u.lamp); });
  const ringGeo = new THREE.RingGeometry(0.86, 1, 48), disc = new THREE.CircleGeometry(0.86, 40);
  make('ring', 2, (u, g) => { u.mat = new THREE.MeshBasicMaterial({ color: '#ffd23c', transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false }); const m = new THREE.Mesh(ringGeo, u.mat); m.rotation.x = -Math.PI / 2; m.position.y = 0.1; g.add(m); u.fill = new THREE.Mesh(disc, new THREE.MeshBasicMaterial({ color: '#ffd23c', transparent: true, opacity: 0.25, depthWrite: false })); u.fill.rotation.x = -Math.PI / 2; u.fill.position.y = 0.09; g.add(u.fill); });
  make('marker', 1, (u, g) => { solid(new Parts().add(new THREE.ConeGeometry(0.62, 0.75, 4), '#e2283c', 0, 0, 0, { rx: Math.PI, sz: 0.35 }).add(rbox(0.42, 0.6, 0.26, 0.05), '#e2283c', 0, 0.6, 0), g); });
  return {
    take(name) { const g = stock[name].find(o => !o.userData.busy); if (!g) throw new Error(`no free ${name}`); g.userData.busy = true; g.visible = true; g.userData.body.position.set(0, 0, 0); g.userData.body.rotation.set(0, 0, 0); g.userData.body.scale.setScalar(1); return g; },
    give(g) { g.userData.busy = false; g.visible = false; },
    repaint() { for (const m of painters) m.write(...m.last, true); },
  };
}
