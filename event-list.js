// PROTOTYPE - NOT FOR PRODUCTION
// Question: Is chasing and tagging still funny after five minutes?
// Date: 2026-12-28
// The twelve random events, in the order they join the hat. Each has setup(e), update(e, dt),
// goal(e) for the pointer, swing(e) when the broom matters, and win or lose. e is an EventRun.
'use strict';

const bn = n => String(n).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]); // Bengali digits
const mouthAt = (x, y, z, kind) => ({ kind, bubble: null, mouth: new THREE.Vector3(x, y, z) }); // a thing that talks
const facing = (a, x, z) => Math.atan2(x - a.x, z - a.z);

const EVENT_LIST = [
  { // 1. Three date reels; the date is never a real one
    id: 'returnDate', title: 'ফেরার তারিখ মেশিন', task: 'Hit the machine 3 times to stop the date.', limit: 20, need: 3,
    setup(e) {
      const c = e.d.c = e.w.open(2.6, 2.4), D = EVENT_LINES.dates; e.d.lists = [D.day, D.month, D.year]; e.d.spin = 0; e.d.kick = 0;
      e.d.p = e.prop('dateMachine', c.x, c.z); e.solid(c.x, c.z, 1.5); e.d.man = e.person('chamcha', c.x - 2.6, c.z + 0.3, 0.6, 'orate', 'happy'); e.say(e.d.man, 'start', 2.4);
    },
    update(e, dt) {
      const u = e.d.p.userData; e.d.kick = Math.max(0, e.d.kick - dt * 3); e.d.spin += dt * 11;
      u.body.rotation.z = Math.sin(e.t * 38) * (0.012 + e.d.kick * 0.06); u.body.scale.set(1 + e.d.kick * 0.07, 1 - e.d.kick * 0.1, 1); u.lever.rotation.x = e.d.kick * 1.7;
      for (let i = e.done; i < 3; i++) { const l = e.d.lists[i]; u.reels[i].write(l[Math.floor(e.d.spin + i * 2) % l.length], { bg: i % 2 ? '#ffe9b8' : '#fff6df', ink: '#ffd23c' }); }
      if (e.live && e.t % 0.4 < dt && e.done < 3) Sound.act('tock');
    },
    goal: e => ({ x: e.d.c.x, z: e.d.c.z + 1.6, act: 'swing' }),
    swing(e) { if (e.reach(e.d.c.x, e.d.c.z + 0.6)) { e.d.kick = 1; e.point(e.d.c.x, e.d.c.z + 1); Sound.act('reel'); if (e.done < 3) e.say(e.d.man, 'hit', 1.4); } },
    win(e) { const l = e.d.lists, d = [0, 1, 2].map(i => l[i][Math.floor(e.w.rng() * l[i].length)]); d.forEach((w, i) => e.d.p.userData.reels[i].write(w, { bg: '#ffd23c' })); e.w.say(e.d.man, `তারিখ: ${d[0]} ${d[1]}, ${d[2]}!`, 3, 'loud'); e.d.man.body.play('shock', 0.1, true); },
  },
  { // 4. A phone that rings, hops and does not want to be answered
    id: 'leaderCall', title: 'নেতা কল দিছে!', task: 'Catch the phone and hit it to answer. 3 calls!', limit: 26, need: 3,
    setup(e) { const c = e.w.open(1.6, 1.6); e.d.x = c.x; e.d.z = c.z; e.d.p = e.prop('phone', c.x, c.z); e.d.v = mouthAt(c.x, 2.9, c.z, 'neta'); e.d.quiet = 0; e.d.ring = 1; e.say(e.d.v, 'start', 2.4, 'loud'); },
    update(e, dt) {
      const d = e.d, u = d.p.userData, far = e.dist(d.x, d.z); d.quiet -= dt; d.ring -= dt; const on = d.quiet <= 0;
      if (on && d.ring < 0) { d.ring = 1.5; if (e.live) Sound.act('ring'); }
      const hop = on ? Math.abs(Math.sin(e.t * 9)) : 0; u.body.position.y = hop * 0.5; u.body.rotation.z = on ? Math.sin(e.t * 45) * 0.12 * (d.ring > 0.9 ? 1 : 0.25) : -0.2; u.screen.write(on ? 'নেতা' : '...', { bg: on ? (Math.floor(e.t * 6) % 2 ? '#35c46b' : '#ffd23c') : '#8b8fa0' });
      if (e.live && on && far < 5.5) { // it hops away, slower than the player
        const h = e.w.hero, a = Math.atan2(d.x - h.x, d.z - h.z); for (const o of [0, 0.7, -0.7, 1.4, -1.4]) { const x = d.x + Math.sin(a + o) * 3.6 * dt, z = d.z + Math.cos(a + o) * 3.6 * dt; if (!e.w.blocked(x + Math.sin(a + o) * 0.8, z + Math.cos(a + o) * 0.8)) { d.x = x; d.z = z; break; } }
      }
      d.p.position.set(d.x, 0, d.z); d.v.mouth.set(d.x, 2.9, d.z);
    },
    goal: e => ({ x: e.d.x, z: e.d.z, act: 'swing' }),
    swing(e) { const d = e.d; if (d.quiet > 0 || !e.reach(d.x, d.z)) return; d.quiet = 1.5; Sound.act('answer'); e.point(d.x, d.z); if (e.done < 3) e.say(d.v, 'answer', 1.7); },
    win(e) { e.d.quiet = 9; e.say(e.d.v, 'won', 3); }, lose(e) { e.d.quiet = 9; e.say(e.d.v, 'lost', 2.6); },
  },
  { // 5. Find the right colour among five, bring it back
    id: 'suitcase', title: 'হারানো স্যুটকেস', task: '', limit: 32, need: 2,
    setup(e) {
      const c = e.w.open(1.8, 1.8), d = e.d; d.c = c; d.want = Math.floor(e.w.rng() * 5); d.carry = null; const k = EVENT_LINES.cases[d.want]; e.task = `Find the ${k[1]} (${k[0]}) suitcase and bring it back.`;
      d.owner = e.person('chamcha', c.x, c.z, 0, 'weep', 'dizzy'); e.w.say(d.owner, `আমার ${k[0]} স্যুটকেস!`, 2.5, 'loud'); d.cases = []; const taken = [c];
      for (let i = 0; i < 5; i++) { const s = e.w.open(1, 1, { from: c, min: 4, max: 13, avoid: taken, gap: 2.8 }); taken.push(s); d.cases.push({ i, x: s.x, z: s.z, p: e.prop('case' + i, s.x, s.z, e.w.rng() * 0.8 - 0.4), open: 0 }); }
    },
    update(e, dt) {
      const d = e.d, h = e.w.hero;
      for (const s of d.cases) {
        const b = s.p.userData.body; if (s.open) { s.open += dt; b.rotation.x = -Math.min(1.4, s.open * 6); b.position.y = Math.max(0, Math.sin(Math.min(1, s.open * 1.6) * Math.PI) * 1.3); if (s.open > 0.9 && !s.gone) { s.gone = true; e.drop(s.p); } continue; }
        if (d.carry === s) { s.p.position.set(h.x, 2.35 + Math.abs(Math.sin(e.t * 12)) * 0.12, h.z); s.p.rotation.y = h.yaw; continue; }
        b.position.y = Math.max(0, Math.sin(e.t * 5 + s.i * 1.7)) * 0.25; b.rotation.z = Math.sin(e.t * 7 + s.i) * 0.08;
        if (e.live && !d.carry && e.dist(s.x, s.z) < 1.35) {
          if (s.i === d.want) { d.carry = s; b.rotation.z = 0; e.point(s.x, s.z); Sound.act('found'); e.say(d.owner, 'found', 1.8, 'loud'); e.task = 'Got it! Take it back to the crying man.'; e.w.retitle(e); }
          else { s.open = 0.01; Sound.act('open'); e.w.puff(s.x, 0.7, s.z, 10, ['#fffaf0', EVENT_LINES.cases[s.i][2], '#ffd23c'], 3, 0.16, 0.7, 7); e.say(mouthAt(s.x, 1.4, s.z, 'selfie'), 'wrong', 1.7); }
        }
      }
      if (e.live && d.carry && e.dist(d.c.x, d.c.z) < 2.1) e.point(d.c.x, d.c.z);
    },
    goal(e) { const d = e.d; if (d.carry) return { x: d.c.x, z: d.c.z, act: 'go' }; let b = null, m = 1e9; for (const s of d.cases) if (!s.open) { const q = e.dist(s.x, s.z); if (q < m) { m = q; b = s; } } return { x: b.x, z: b.z, act: 'go' }; },
    win(e) { const d = e.d; e.drop(d.carry.p); d.carry = { p: null }; d.cases = d.cases.filter(s => s.i !== d.want); e.prop('case' + d.want, d.c.x + 1.2, d.c.z + 0.3); d.owner.body.play('cheer', 0.1); d.owner.body.mood('happy'); e.say(d.owner, 'won', 3); },
    lose(e) { const d = e.d; if (d.carry && d.carry.p) { e.drop(d.carry.p); d.cases = d.cases.filter(s => s !== d.carry); d.carry = null; } e.say(d.owner, 'lost', 2.8); },
  },
  { // 7. A van that throws its news away
    id: 'newsVan', title: 'ব্রেকিং নিউজ গাড়ি', task: 'Run after the van and grab 6 papers.', limit: 30, need: 6,
    setup(e) { const h = e.w.hero, d = e.d; d.s = h.x > 0 ? -1 : 1; d.x = Math.max(-36, Math.min(36, h.x - d.s * 15)); d.z = 2.85; d.van = e.prop('van', d.x, d.z, d.s > 0 ? 0 : Math.PI); d.hit = e.solid(d.x, d.z, 1.25); d.v = mouthAt(d.x, 3.4, d.z, 'mic'); d.papers = []; d.toss = 0.8; d.wait = 0; e.say(d.v, 'start', 2.4, 'loud'); },
    update(e, dt) {
      const d = e.d, u = d.van.userData, over = !e.live && e.phase !== 'announce'; d.wait -= dt;
      if (d.wait <= 0) d.x += d.s * dt * (over ? 12 : 4.6);
      if (!over && Math.abs(d.x) > 34 && Math.sign(d.x) === d.s) { d.s = -d.s; d.wait = 0.6; Sound.act('honk'); }
      d.van.position.x = d.hit.x = d.x; d.van.rotation.y += ((d.s > 0 ? 0 : Math.PI) - d.van.rotation.y) * Math.min(1, dt * 7); u.body.position.y = Math.abs(Math.sin(e.t * 13)) * 0.07; u.body.rotation.x = Math.sin(e.t * 9) * 0.03; u.dish.rotation.y = e.t * 3; d.v.mouth.set(d.x, 3.4, d.z);
      d.toss -= dt; if (!over && d.toss < 0 && d.papers.filter(p => !p.got).length < 7) {
        d.toss = 1.35; let x = 0, z = 0; for (let k = 0; k < 12; k++) { x = d.x - d.s * (2 + e.w.rng() * 2.5); z = -4.5 + e.w.rng() * 11.5; if (!e.w.blocked(x, z)) break; } if (!e.w.blocked(x, z)) { d.papers.push({ x, z, x0: d.x, a: 0, p: e.prop('paper', d.x, d.z, e.w.rng() * 6) }); Sound.act('paper'); }
      }
      for (const p of d.papers) { if (p.got) continue; p.a = Math.min(1, p.a + dt * 1.5); p.p.position.set(p.x0 + (p.x - p.x0) * p.a, Math.sin(p.a * Math.PI) * 2.6 + (p.a === 1 ? 0.12 + Math.sin(e.t * 5 + p.x) * 0.08 : 0), d.z + (p.z - d.z) * p.a); p.p.userData.body.rotation.x = (1 - p.a) * 9;
        if (e.live && p.a === 1 && e.dist(p.x, p.z) < 1.5) { p.got = true; e.drop(p.p); e.point(p.x, p.z); Sound.act('paper'); if (e.done % 2 === 1) e.say(mouthAt(p.x, 1.6, p.z, 'selfie'), 'paper', 1.6); } }
    },
    goal(e) { const d = e.d; let b = null, m = 1e9; for (const p of d.papers) if (!p.got) { const q = e.dist(p.x, p.z); if (q < m) { m = q; b = p; } } return b ? { x: b.x, z: b.z, act: 'go' } : { x: d.x - d.s * 3, z: d.z + 1.6, act: 'go' }; },
    win(e) { e.say(e.d.v, 'won', 2.8); }, lose(e) { e.say(e.d.v, 'lost', 2.8); },
  },
  { // 3. Stand in the ring when the camera flashes
    id: 'press', title: 'জরুরি সংবাদ সম্মেলন', task: 'Be in the yellow ring when the camera flashes. 3 photos!', limit: 26, need: 3,
    setup(e) {
      const c = e.w.open(4.6, 4), d = e.d; d.c = c; d.k = 0; d.beep = 3; d.pod = e.prop('podium', c.x, c.z - 1.9); e.solid(c.x, c.z - 1.9, 1.1); d.cam = e.prop('camera', c.x + 3.5, c.z + 2.6); d.ring = e.prop('ring', c.x, c.z + 1, 0, 1.55);
      d.boss = e.person('neta', c.x, c.z - 2.9, 0, 'orate', 'happy'); d.crew = [e.person('selfie', c.x - 3.4, c.z + 0.8, 1.6, 'snap', 'happy'), e.person('mic', c.x + 3.6, c.z - 0.2, -1.8, 'snap', 'shock')]; d.at = { x: c.x, z: c.z + 1 }; e.say(d.boss, 'start', 2.4);
    },
    update(e, dt) {
      const d = e.d, u = d.cam.userData, r = d.ring.userData; if (e.live) d.k += dt; const T = 2.9, k = d.k % T, left = Math.ceil((T - k) / 0.6);
      u.head.rotation.y = Math.atan2(d.at.x - d.cam.position.x, d.at.z - d.cam.position.z); u.head.position.y = 1.6 + Math.sin(e.t * 6) * 0.04; r.mat.color.set(left <= 3 && Math.floor(k * 8) % 2 ? '#ffffff' : '#ffd23c'); r.fill.scale.setScalar(Math.max(0.01, e.live ? k / T : 0.3)); r.fill.material.opacity = 0.4;
      u.flash.visible = d.pop > 0; if (d.pop > 0) { d.pop -= dt; u.flash.scale.setScalar(0.8 + (0.2 - d.pop) * 3); }
      if (e.live && left <= 3 && left !== d.beep) Sound.act('beep'); d.beep = left;
      if (e.live && Math.floor(d.k / T) > (d.shots || 0)) {
        d.shots = Math.floor(d.k / T); d.pop = 0.2; Sound.act('flash'); e.w.puff(d.at.x, 1.4, d.at.z, 8, ['#ffffff', '#fffbe0'], 3, 0.15, 0.4);
        if (e.dist(d.at.x, d.at.z) < 1.9) { e.point(d.at.x, d.at.z); e.say(d.crew[0], 'photo', 1.6); } else e.say(d.boss, 'talk', 1.7);
        const o = [[-2, 0.7], [2, 0.7], [0, 2.2], [-1.6, 2.6], [1.4, 2.8]].filter(q => Math.hypot(d.c.x + q[0] - d.at.x, d.c.z + q[1] - d.at.z) > 1.5), q = e.w.pick(o); d.at = { x: d.c.x + q[0], z: d.c.z + q[1] };
      }
      d.ring.position.x += (d.at.x - d.ring.position.x) * Math.min(1, dt * 9); d.ring.position.z += (d.at.z - d.ring.position.z) * Math.min(1, dt * 9);
    },
    goal: e => ({ x: e.d.at.x, z: e.d.at.z, act: 'go' }),
    win(e) { e.say(e.d.crew[0], 'won', 3); e.d.boss.body.play('shock', 0.1, true); }, lose(e) { e.say(e.d.boss, 'lost', 2.8); },
  },
  { // 2. A stuck barrier with a mind of its own: run through while it is up
    id: 'gate', title: 'বেনাপোল গেট সমস্যা', task: 'Run through the gate 3 times while the bar is UP.', limit: 28, need: 3,
    setup(e) {
      const c = e.w.open(4.4, 4.6), d = e.d; d.c = c; d.up = 0; d.phase = 0; d.p = e.prop('gate', c.x, c.z + 0.6); d.z = c.z + 0.6; e.solid(c.x, d.z - 2.7, 0.5); e.solid(c.x, d.z - 4.2, 1.0);
      d.man = e.person('guard', c.x + 1.7, d.z - 2.9, 0.2, 'salute', 'calm'); d.line = [e.person('chakhor', c.x - 2.4, d.z + 3.0, 1.6, 'sip', 'innocent'), e.person('neta', c.x - 3.9, d.z + 3.1, 1.6, 'whistle', 'innocent')]; e.say(d.man, 'start', 2.4); d.side = 0;
    },
    update(e, dt) {
      const d = e.d, h = e.w.hero, T = 3.6, k = e.t % T, up = k < 2.1; if (up !== d.want) { d.want = up; Sound.act('creak'); }
      d.up += ((up ? 1 : 0) - d.up) * Math.min(1, dt * (up ? 6 : 9)); d.p.userData.bar.rotation.x = -d.up * 1.25 + Math.sin(e.t * 30) * 0.03 * (up ? 1 : 0.3); d.bonk = Math.max(0, (d.bonk || 0) - dt);
      if (Math.abs(h.x - d.c.x) > 1.8) d.ready = true; // a wiggle on the line is one pass
      const s = Math.sign(h.x - d.c.x) || 1, inside = h.z > d.z - 2.5 && h.z < d.z + 2.9;
      if (d.side && s !== d.side && inside && e.live) {
        if (d.up > 0.45) { if (d.ready) { d.ready = false; e.point(d.c.x, d.z); Sound.act('pass'); if (e.done < 3) e.say(d.man, 'pass', 1.4); } } else if (!d.bonk) { d.bonk = 0.8; Sound.act('bonk'); e.say(d.man, 'closed', 1.6, 'loud'); d.man.body.overlay('shock', 0.6); e.w.puff(d.c.x, 1.4, h.z, 7, ['#ffd23c', '#ffffff'], 3, 0.14, 0.5, 6); }
      }
      d.side = s;
    },
    goal(e) { const d = e.d, h = e.w.hero, s = Math.sign(h.x - d.c.x) || 1; return { x: d.c.x + (d.ready && Math.abs(h.z - d.z) < 2.2 ? -s : s) * 2.4, z: d.z + 0.3, act: 'go' }; }, // through, then clear of the bar, then back
    win(e) { e.say(e.d.man, 'won', 3); }, lose(e) { e.say(e.d.man, 'lost', 2.8); },
  },
  { // 8. Chickens before a very important convoy
    id: 'convoy', title: 'ভিআইপি আসতেছে!', task: 'Shoo 5 chickens off the road with your broom.', limit: 26, need: 5,
    setup(e) {
      const h = e.w.hero, d = e.d; d.s = h.x > 0 ? -1 : 1; const x0 = Math.max(-22, Math.min(22, h.x + d.s * 5)); d.birds = []; d.cars = []; d.honk = 1;
      for (let i = 0; i < 5; i++) { let x = 0, z = 0; for (let k = 0; k < 25; k++) { x = x0 + d.s * (i * 2.3 + e.w.rng()); z = -1.8 + e.w.rng() * 7.6; if (!e.w.blocked(x, z)) break; } d.birds.push({ x, z, p: e.prop('chicken', x, z, e.w.rng() * 6), a: 0, ph: e.w.rng() * 6 }); }
      for (let i = 0; i < 3; i++) { const x = x0 - d.s * (11 + i * 4.3); d.cars.push({ x, p: e.prop('car', x, 2.85, d.s > 0 ? 0 : Math.PI), s: e.solid(x, 2.85, 1.2) }); } d.v = mouthAt(d.cars[1].x, 2.6, 2.85, 'neta'); e.say(d.v, 'start', 2.4, 'loud');
    },
    update(e, dt) {
      const d = e.d, over = e.phase === 'won'; const stop = d.birds.filter(b => !b.a).reduce((m, b) => Math.min(m, (b.x - d.cars[0].x) * d.s), 99), v = over ? 13 : stop > 3.6 && e.phase !== 'lost' ? 2.4 : 0; d.honk -= dt;
      if (!over && v === 0 && d.honk < 0 && e.live) { d.honk = 3.2; Sound.act('honk'); e.say(d.v, 'honk', 1.4); }
      d.cars.forEach((c, i) => { c.x += d.s * v * dt; c.p.position.x = c.s.x = c.x; const u = c.p.userData; u.body.position.y = v ? Math.abs(Math.sin(e.t * 11 + i)) * 0.05 : 0; u.light.rotation.y = e.t * 9; u.light.scale.setScalar(1 + Math.max(0, Math.sin(e.t * 14 + i)) * 0.35); u.flag.rotation.y = Math.sin(e.t * 8 + i) * 0.4; }); d.v.mouth.x = d.cars[1].x;
      for (const b of d.birds) {
        const u = b.p.userData; if (b.a) { b.a += dt; b.p.position.set(b.x + b.vx * b.a, Math.sin(Math.min(1, b.a / 1.3) * Math.PI) * 3 + b.a * 2.4, b.z + b.vz * b.a); u.body.rotation.y = b.a * 9; u.wings.forEach((w, i) => { w.rotation.z = (i ? -1 : 1) * (0.7 + Math.sin(b.a * 50) * 0.9); }); if (b.a > 1.3 && !b.gone) { b.gone = true; e.drop(b.p); } continue; }
        const q = Math.sin(e.t * 3 + b.ph); u.body.rotation.x = q > 0.6 ? 0.8 : 0; u.body.rotation.y = Math.sin(e.t * 1.3 + b.ph) * 1.2; u.wings.forEach((w, i) => { w.rotation.z = (i ? -1 : 1) * Math.max(0, Math.sin(e.t * 9 + b.ph)) * 0.35; });
      }
    },
    goal(e) { let b = null, m = 1e9; for (const c of e.d.birds) if (!c.a) { const q = e.dist(c.x, c.z); if (q < m) { m = q; b = c; } } return b ? { x: b.x, z: b.z, act: 'swing' } : null; },
    swing(e) { const h = e.w.hero; let said = false; for (const b of e.d.birds) if (!b.a && e.reach(b.x, b.z)) { const a = Math.atan2(b.x - h.x, b.z - h.z); b.a = 0.01; b.vx = Math.sin(a) * 6; b.vz = Math.cos(a) * 6; e.point(b.x, b.z); Sound.act('cluck'); e.w.puff(b.x, 0.8, b.z, 9, ['#fffaf0', '#f1dcb4'], 3, 0.15, 0.7, 4); if (!said) { said = true; e.say(mouthAt(b.x, 1.7, b.z, 'chamcha'), 'chicken', 1.5); } } },
    win(e) { e.say(e.d.v, 'won', 2.6); }, lose(e) { e.say(e.d.v, 'lost', 2.8); },
  },
  { // 12. Three loudspeakers that will not stop
    id: 'announce', title: 'শেষ না হওয়া ঘোষণা', task: 'Switch off all 3 loudspeakers before one wakes up again.', limit: 32, need: 3,
    setup(e) { const d = e.d, taken = []; d.box = []; for (let i = 0; i < 3; i++) { const c = e.w.open(1.2, 1.2, { from: i ? taken[0] : null, min: i ? 7 : 5, max: i ? 13 : 11, avoid: taken, gap: 7.5 }); taken.push(c); d.box.push({ x: c.x, z: c.z, off: 0, p: e.prop('speaker', c.x, c.z), v: mouthAt(c.x, 4, c.z, 'mic') }); e.solid(c.x, c.z, 0.5); } d.say = 2.2; d.turn = 0; e.say(d.box[0].v, 'start', 2.4, 'loud'); },
    update(e, dt) {
      const d = e.d; d.say -= dt;
      for (const b of d.box) {
        const u = b.p.userData; if (e.live && b.off > 0) { b.off -= dt; if (b.off <= 0) { b.off = 0; e.done--; e.say(b.v, 'again', 1.6); Sound.act('drone'); } }
        const on = !b.off, soon = b.off > 0 && b.off < 3; u.horn.rotation.y = on ? Math.sin(e.t * 1.7 + b.x) * 0.8 : 0; u.horn.rotation.x = on ? 0 : 0.9; u.horn.scale.setScalar(on ? 1 + Math.max(0, Math.sin(e.t * 16)) * 0.14 : 0.9); u.lamp.material.color.set(on ? '#ff3b3b' : soon && Math.floor(e.t * 8) % 2 ? '#ffd23c' : '#3ddc75');
      }
      if (e.live && d.say < 0) { d.say = 2.1; const on = d.box.filter(b => !b.off); if (on.length) { e.say(on[d.turn++ % on.length].v, 'talk', 2); Sound.act('drone'); } }
    },
    goal(e) { let b = null, m = 1e9; for (const c of e.d.box) if (!c.off) { const q = e.dist(c.x, c.z); if (q < m) { m = q; b = c; } } return b ? { x: b.x, z: b.z, act: 'swing' } : null; },
    swing(e) { let b = null, m = 1e9; for (const c of e.d.box) if (!c.off) { const q = e.dist(c.x, c.z); if (q < m) { m = q; b = c; } } if (b && e.reach(b.x, b.z)) { b.off = 13; Sound.act('unplug'); e.point(b.x, b.z); e.w.puff(b.x, 1.4, b.z, 8, ['#ffd23c', '#ffffff'], 3, 0.14, 0.5, 6); if (e.done < 3) e.say(b.v, 'off', 1.4); } },
    win(e) { e.say(e.d.box[0].v, 'won', 2.8); }, lose(e) { e.say(e.d.box[0].v, 'lost', 2.8); },
  },
  { // 11. Pop the rumours, spare the truth
    id: 'rumour', title: 'গুজবের হাট', task: 'Pop 6 red rumours. Leave the green truths alone!', limit: 28, need: 6,
    setup(e) {
      const c = e.w.open(4.8, 4), d = e.d; d.c = c; d.all = []; e.prop('rumourStall', c.x, c.z - 3); e.solid(c.x, c.z - 3, 1.3); d.man = e.person('selfie', c.x + 2.3, c.z - 2.9, -0.2, 'orate', 'sly'); e.say(d.man, 'start', 2.4);
      for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + e.w.rng() * 0.4, r = i % 3 === 2 ? 1.2 : 3.1; d.all.push({ bad: i % 3 !== 2, x: c.x + Math.cos(a) * r * 1.25, z: c.z + 0.6 + Math.sin(a) * r * 0.85, ph: e.w.rng() * 6, p: e.prop(i % 3 !== 2 ? 'gossip' : 'truth', c.x, c.z) }); }
    },
    update(e, dt) { for (const b of e.d.all) { if (b.pop) continue; b.nx = b.x + Math.sin(e.t * 0.9 + b.ph) * 0.7; b.nz = b.z + Math.cos(e.t * 0.7 + b.ph) * 0.4; const k = Math.min(1, e.t / 1.2); b.p.position.set(e.d.c.x + (b.nx - e.d.c.x) * k, 0, e.d.c.z - 3 + (b.nz - e.d.c.z + 3) * k); const u = b.p.userData.up; u.position.y = 1.7 + Math.sin(e.t * 2.2 + b.ph) * 0.22; u.rotation.z = Math.sin(e.t * 1.8 + b.ph) * 0.14; if (b.bad) u.scale.setScalar(1 + Math.sin(e.t * 6 + b.ph) * 0.05); } },
    goal(e) { let b = null, m = 1e9; for (const c of e.d.all) if (c.bad && !c.pop && c.nx !== undefined) { const q = e.dist(c.nx, c.nz); if (q < m) { m = q; b = c; } } return b ? { x: b.nx, z: b.nz, act: 'swing' } : null; },
    swing(e) { // only the nearest one pops, so where you stand decides
      let b = null, m = e.m.tune.event_reach - 0.4; for (const c of e.d.all) if (!c.pop) { const q = e.dist(c.nx, c.nz); if (q < m) { m = q; b = c; } } if (!b) return; b.pop = true; e.drop(b.p); Sound.act('burst'); e.w.puff(b.nx, 1.7, b.nz, 14, b.bad ? ['#ff5a5a', '#ffd23c', '#ffffff'] : ['#5fd08a', '#ffffff'], 4, 0.16, 0.6, 6);
      if (b.bad) { e.point(b.nx, b.nz); if (e.done % 2) e.say(e.d.man, 'pop', 1.6); } else { e.left = Math.max(1, e.left - 3); e.say(e.d.man, 'truth', 1.8, 'loud'); Sound.act('wrong'); }
    },
    win(e) { e.say(e.d.man, 'won', 3); e.d.man.body.play('weep', 0.1); }, lose(e) { e.say(e.d.man, 'lost', 2.8); },
  },
  { // 6. Guard the clock from people who love to start over
    id: 'countdown', title: 'তারিখ রিসেট!', task: 'Guard the red button until the clock reaches zero. Swing at the sneaks!', limit: 32, need: 14, count: e => bn(Math.ceil(e.d.n)),
    setup(e) { const c = e.w.open(5, 3.6), d = e.d; d.c = c; d.b = { x: c.x, z: c.z + 0.6 }; d.board = e.prop('clockBoard', c.x, c.z - 2.6); d.btn = e.prop('button', d.b.x, d.b.z); e.solid(d.b.x, d.b.z, 0.75); d.v = mouthAt(c.x, 3.7, c.z - 2.6, 'mic'); d.n = 14; d.next = 1.2; d.turn = e.w.rng() < 0.5 ? 1 : -1; e.say(d.v, 'start', 2.4); },
    update(e, dt) {
      const d = e.d, u = d.board.userData, press = d.press = Math.max(0, (d.press || 0) - dt * 2); d.btn.userData.cap.position.y = 0.86 - press * 0.16;
      if (e.live) { const was = Math.ceil(d.n); d.n = Math.max(0, d.n - dt); if (Math.ceil(d.n) !== was) Sound.act('tock'); e.done = d.n <= 0 ? 14 : 14 - Math.ceil(d.n); }
      if (e.phase !== 'won') u.num.write(bn(Math.ceil(d.n)), { ink: d.n < 5 ? '#ffd23c' : '#ff6b5c' }); u.num.scale.setScalar(1 + (d.n % 1) * 0.08); u.body.rotation.z = press * Math.sin(e.t * 40) * 0.05;
      d.next -= dt; if (e.live && !d.who && d.next < 0) { d.turn = -d.turn; d.who = e.person(e.w.pick(['chamcha', 'chakhor']), d.b.x + d.turn * 4.9, d.b.z + (e.w.rng() - 0.3) * 2, 0, 'sneak', 'sly'); e.say(d.who, 'sneak', 1.5, 'quiet'); }
      const w = d.who; if (w && e.live) { const a = facing(w, d.b.x, d.b.z); w.yaw = a; w.x += Math.sin(a) * 2.1 * dt; w.z += Math.cos(a) * 2.1 * dt; if (Math.hypot(w.x - d.b.x, w.z - d.b.z) < 1.15) { d.press = 1; d.n = Math.min(14, d.n + 5); Sound.act('reset'); e.say(w, 'reset', 1.6, 'loud'); w.body.play('cheer', 0.1); w.body.mood('happy'); w.leave = 1.1; d.who = null; d.next = 2; e.w.puff(d.b.x, 1.2, d.b.z, 8, ['#e2283c', '#ffffff'], 3, 0.15, 0.5, 5); } }
    },
    goal(e) { const w = e.d.who; return w ? { x: w.x, z: w.z, act: 'swing' } : { x: e.d.b.x, z: e.d.b.z + 1.8, act: 'wait' }; },
    swing(e) { const w = e.d.who; if (w && e.reach(w.x, w.z)) { e.d.who = null; e.d.next = 1.1; w.leave = 1.5; w.body.play('fly', 0.05, true); w.body.mood('dizzy'); Sound.act('bat'); e.w.say(w, LINES.shout, 1.3, 'loud'); e.w.puff(w.x, 1.2, w.z, 12, ['#ffd23c', '#ff5a8a', '#ffffff'], 4, 0.18, 0.6, 7); } },
    win(e) { e.d.board.userData.num.write('কালকে আসেন', { ink: '#ffd23c', size: 60 }); e.say(e.d.v, 'won', 3); if (e.d.who) e.d.who.leave = 1; }, lose(e) { e.say(e.d.v, 'lost', 2.8); },
  },
  { // 9. A door without walls, and a keeper with riddles
    id: 'gatekeeper', title: 'গেটকিপারের ধাঁধা', task: 'Stand on the right answer. 2 correct!', limit: 34, need: 2,
    setup(e) { const c = e.w.open(4.8, 4), d = e.d; d.c = c; d.door = e.prop('door', c.x, c.z - 3); e.solid(c.x - 1.3, c.z - 3, 0.6); e.solid(c.x + 1.3, c.z - 3, 0.6); d.man = e.person('guard', c.x + 3, c.z - 2.6, -0.2, 'salute', 'angry'); d.man.size = 1.3; d.pads = [-3.1, 0, 3.1].map(x => ({ x: c.x + x, z: c.z + 1.4, p: e.prop('pad', c.x + x, c.z + 1.4) })); d.bag = [...EVENT_LINES.riddles]; d.stand = 0; d.on = -1; d.pause = 0; e.say(d.man, 'start', 2.4, 'loud'); this.ask(e); },
    ask(e) { const d = e.d, r = d.bag.splice(Math.floor(e.w.rng() * d.bag.length), 1)[0]; if (!d.bag.length) d.bag = [...EVENT_LINES.riddles]; const a = [r[1], r[2], r[3]]; for (let i = 2; i > 0; i--) { const j = Math.floor(e.w.rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } d.right = a.indexOf(r[1]); a.forEach((w, i) => d.pads[i].p.userData.word.write(w, { bg: '#26547c' })); e.task = d.tell = r[0]; e.w.retitle(e); },
    update(e, dt) {
      const d = e.d; d.pause -= dt; const i = d.pads.findIndex(p => e.dist(p.x, p.z) < 1.15); if (i !== d.on) { d.on = i; d.stand = 0; }
      d.pads.forEach((p, k) => { p.p.userData.body.position.y = k === d.on ? -0.03 : Math.max(0, Math.sin(e.t * 4 + k)) * 0.05; }); d.door.userData.leaf.rotation.y += (((e.phase === 'won') ? -1.9 : -e.done * 0.35) - d.door.userData.leaf.rotation.y) * Math.min(1, dt * 5);
      if (!e.live || d.pause > 0) return; if (d.tell && !d.next) { e.w.say(d.man, d.tell, 5); d.tell = ''; } if (d.next) { d.next = false; d.stand = 0; this.ask(e); return; }
      if (i < 0) return; d.stand += dt; if (d.stand % 0.2 < dt) Sound.act('beep'); if (d.stand < 0.75) return;
      const ok = i === d.right; d.pads[i].p.userData.word.write(ok ? 'ঠিক!' : 'ভুল!', { bg: ok ? '#1f7a45' : '#e2283c' }); d.stand = 0; d.pause = 1.5; d.next = true; Sound.act(ok ? 'right' : 'wrong'); if (ok) e.point(d.pads[i].x, d.pads[i].z); if (e.done < 2) e.say(d.man, ok ? 'right' : 'wrong', 1.5, 'loud'); d.man.body.overlay(ok ? 'shock' : 'cheer', 0.9);
    },
    goal: e => ({ x: e.d.c.x, z: e.d.c.z + 1.4, act: 'think' }),
    win(e) { e.say(e.d.man, 'won', 3); e.w.puff(e.d.c.x, 1.6, e.d.c.z - 3.4, 12, ['#f1dcb4', '#ffffff'], 2.5, 0.35, 0.9); }, lose(e) { e.say(e.d.man, 'lost', 2.8); },
  },
  { // 10. Clap with the broom, on the beat
    id: 'speech', title: 'ভাষণ প্রতিযোগিতা', task: '', limit: 28, need: 5,
    setup(e) { const c = e.w.open(4.4, 3.6), d = e.d; d.c = c; d.beat = 0; d.n = -1; e.task = e.w.touch ? 'Stand near and tap the broom when the rings meet. 5 claps!' : 'Stand near and press Space when the rings meet. 5 claps!'; d.men = [['neta', -2.6, 0.45], ['mic', 2.6, -0.45]].map(([k, x, y], i) => { e.prop('stage', c.x + x, c.z - 2); e.solid(c.x + x, c.z - 2, 1); const m = e.person(k, c.x + x, c.z - 2.1, y, 'orate', 'happy'); m.lift = 0.65; m.body.action('orate').time = i * 0.5; return m; }); d.still = e.prop('ring', c.x, c.z + 1.3, 0, 1.3); d.move = e.prop('ring', c.x, c.z + 1.3, 0, 1); d.move.userData.fill.visible = false; e.say(d.men[0], 'start', 2.4); },
    /** Seconds from the nearest meeting of the rings. */
    off(e) { const T = 1.7, k = (e.d.beat % T); return k > T / 2 ? T - k : k; },
    update(e, dt) {
      const d = e.d, T = 1.7; if (e.live) d.beat += dt; const k = (d.beat % T) / T, near = e.dist(d.c.x, d.c.z + 1.3) < 4; d.move.userData.body.scale.setScalar(1.3 + (1 - k) * 2.6); const good = this.off(e) < 0.24;
      d.move.userData.mat.color.set(good ? '#ffffff' : '#ff5a8a'); d.still.userData.mat.color.set(good ? '#3ddc75' : near ? '#ffd23c' : '#8b8fa0'); d.still.userData.fill.material.opacity = good ? 0.6 : 0.25;
      const n = Math.floor(d.beat / T); if (e.live && n !== d.n) { d.n = n; d.men.forEach((m, i) => { m.size = i === n % 2 ? 1.18 : 1; }); Sound.act('beat'); if (n % 2 === 0) e.say(d.men[(n / 2) % 2], 'talk', 1.8); }
    },
    goal: e => ({ x: e.d.c.x, z: e.d.c.z + 1.6, act: 'beat', off: e.def.off(e) }),
    swing(e) { const d = e.d, n = Math.round(d.beat / 1.7); if (e.dist(d.c.x, d.c.z + 1.3) > 4) return; const v = mouthAt(e.w.hero.x, 2.6, e.w.hero.z, 'chakhor'); if (this.off(e) < 0.24 && n !== d.last) { d.last = n; Sound.act('clap'); e.point(d.c.x, d.c.z + 1.3); if (e.done < 5) e.say(v, 'clap', 1); e.w.puff(d.c.x, 0.8, d.c.z + 1.3, 10, ['#ffd23c', '#35c4c9', '#ff5a8a'], 4, 0.15, 0.6, 6); } else if (n !== d.last) { Sound.act('boo'); e.say(v, 'boo', 1.1, 'quiet'); } },
    win(e) { for (const m of e.d.men) m.body.play('weep', 0.1); e.say(e.d.men[0], 'won', 3); }, lose(e) { e.say(e.d.men[1], 'lost', 2.8); },
  },
];
