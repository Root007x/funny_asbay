// PROTOTYPE - NOT FOR PRODUCTION
// Question: Is chasing and tagging still funny after five minutes?
// Date: 2026-12-28
// Plays every random event alone, through the game's own keys: once to win it, once left alone.
// Then plays the endless game for some minutes. Needs playwright: PW=<its folder> CHROME=<a Chrome> node evidence/play-events.js
const { chromium } = require(process.env.PW || 'playwright'), path = require('path'), fs = require('fs');
const page0 = 'file://' + path.resolve(__dirname, '../index.html');
const robot = () => {
  window.robot = lazy => { // one step of play
    const g = window.game, e = Events.now, goal = Events.goal, keys = ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp']; for (const k of keys) g.hold(k, false);
    if (!lazy && goal) {
      let x = goal.x, z = goal.z; if (goal.act === 'think') { const p = e.d.pads[e.d.right]; x = p.x; z = p.z; if (e.d.pause > 0) { z += 2.5; } }
      const dx = x - hero.x, dz = z - hero.z, d = Math.hypot(dx, dz), near = goal.act === 'swing' ? 2.2 : goal.act === 'beat' ? 2 : goal.act === 'wait' ? 0.8 : 0.35;
      if (d > near) {
        let vx = dx, vz = dz; let clear = true; for (let i = 0.5; i < d; i += 0.5) if (blocked(hero.x + dx / d * i, hero.z + dz / d * i)) clear = false;
        if (!clear) { const f = flowTo(x, z); let b = 1e9; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const c = cellOf(hero.x + i * CELL, hero.z + j * CELL); if (c >= 0 && f[c] >= 0 && f[c] < b) { b = f[c]; vx = i; vz = j; } } }
        const s = Events.solids.find(o => Math.hypot(o.x - hero.x, o.z - hero.z) < o.r + 0.9 && (o.x - hero.x) * vx + (o.z - hero.z) * vz > 0 && Math.hypot(o.x - x, o.z - z) > 0.3); if (s) { const a = s.x - hero.x, b = s.z - hero.z, side = Math.sign(a * vz - b * vx) || 1; vx = -b * side * 2 + vx * 0.3; vz = a * side * 2 + vz * 0.3; const m = Math.hypot(vx, vz); vx /= m; vz /= m; }
        const m = Math.hypot(vx, vz) || 1; vx /= m; vz /= m; if (vx > 0.35) g.hold(keys[0], true); if (vx < -0.35) g.hold(keys[1], true); if (vz > 0.35) g.hold(keys[2], true); if (vz < -0.35) g.hold(keys[3], true);
      }
      if ((goal.act === 'swing' && d < 3) || (goal.act === 'beat' && d < 3.5 && goal.off < 0.08)) g.press('Space');
    }
    g.step(1, false);
  };
};
(async () => {
  const only = process.argv[2], b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), bad = [], rows = [];
  const open = async q => { const p = await b.newPage({ viewport: { width: 640, height: 360 } }); p.on('pageerror', e => bad.push(q + ' ' + e.message)); p.on('console', m => m.type() === 'error' && bad.push(q + ' ' + m.text())); p.on('request', r => { if (!r.url().startsWith('file:') && !r.url().startsWith('data:')) bad.push('network: ' + r.url()); }); await p.goto(`${page0}?manual=1&render=cheap&scene=play&${q}`); await p.evaluate(robot); return p; };
  const start = await open('seed=1'), ids = (await start.evaluate(() => EVENT_LIST.map(d => d.id))).filter(i => !only || i === only); await start.close();
  const play = ({ lazy }) => { // one event from its start to its end
    let n = 0; const said = new Set(), talk = say; let id = ''; while (n++ < 60 * 45) { robot(lazy); const e = Events.now; if (e) id = e.id; for (const f of floats) if (f.life > 0 && f.cls.startsWith('bubble')) said.add(f.el.textContent); if (id && !e) break; }
    const log = game.events.filter(e => e.event === id), end = log[log.length - 1], bubbleOwn = Object.values(EVENT_LINES[id]).flat(); let left = 0; scene3.traverse(o => { if (o.userData.busy && o.userData.name !== 'marker') left++; });
    return { id, end: end.phase, pts: end.pts, took: +(end.t - log[0].t).toFixed(1), lines: [...said].filter(l => bubbleOwn.includes(l)).length, left, actors: Events.actors.length, solids: Events.solids.length };
  };
  { // every event sound, rendered alone: heard, not clipped, and no two openings alike
    const p = await open('seed=1'), r = await p.evaluate(async () => {
      const out = [], names = [...Object.keys(Sound.events).map(k => ['opening', k]), ...Object.keys(Sound.acts).map(k => ['act', k]), ['prize'], ['pity']];
      for (const [f, k] of names) { const ac = window.GAME_AUDIO = new OfflineAudioContext(1, 44100 * 2, 44100); ac.resume = null; Sound.ac = null; Sound.muted = false; Sound.start(); Sound[f](k); const d = (await ac.startRendering()).getChannelData(0); let peak = 0, sum = 0, cross = 0; for (let i = 0; i < d.length; i++) { peak = Math.max(peak, Math.abs(d[i])); sum += d[i] * d[i]; if (i && d[i] * d[i - 1] < 0) cross++; } out.push([f, k, peak, `${cross}:${sum.toFixed(3)}`]); }
      return { out, missing: EVENT_LIST.filter(d => !Sound.events[d.id]).map(d => d.id) };
    }), quiet = r.out.filter(o => o[2] < 0.02), loud = r.out.filter(o => o[2] >= 1), same = r.out.length - new Set(r.out.map(o => o[3])).size;
    rows.push([!quiet.length && !loud.length && !same && !r.missing.length ? 'ok' : 'FAIL', 'a sounds', `${r.out.length} rendered`, `peaks ${Math.min(...r.out.map(o => o[2])).toFixed(2)} to ${Math.max(...r.out.map(o => o[2])).toFixed(2)}`, `silent: ${quiet.map(o => o[1])}`, `clipped: ${loud.map(o => o[1])}`, `alike: ${same}`, `missing: ${r.missing}`].join('\t')); await p.close();
  }
  const jobs = ids.flatMap(id => [[id, 3, false], [id, 8, false], [id, 21, false], [id, 3, true]]);
  await Promise.all([0, 1, 2, 3].map(async () => { while (jobs.length) { const [id, seed, lazy] = jobs.shift(), p = await open(`event=${id}&seed=${seed}`); await p.evaluate(() => Sound.start()); const r = await p.evaluate(play, { lazy }), ok = r.id === id && r.end === (lazy ? 'lost' : 'won') && !r.left && !r.actors && !r.solids && r.lines > 0; rows.push([ok ? 'ok' : 'FAIL', id, 'seed ' + seed, lazy ? 'left alone' : 'played', r.end, '+' + r.pts, r.took + ' s', r.lines + ' own lines', r.left + ' left behind'].join('\t')); await p.close(); } }));
  rows.sort((a, c) => a.split('\t')[1].localeCompare(c.split('\t')[1]));
  if (!only) {
    const p = await open('seed=11'), r = await p.evaluate(() => { for (let i = 0; i < 60 * 60 * 15; i++) robot(false); const s = game.events.filter(e => e.phase === 'announce'); return { t: state.t, ids: s.map(e => e.event), gaps: s.map((e, i) => +(e.t - (i ? s[i - 1].t : 0)).toFixed(1)), ends: game.events.filter(e => e.phase === 'won' || e.phase === 'lost').map(e => e.phase), score: state.score, tags: state.tags, scene: game.scene, calls: renderer.info.memory }; });
    const ok = r.gaps.every(g => g >= 45 && g <= 61) && new Set(r.ids.slice(0, 12)).size === 12 && r.scene === 'play'; rows.push([ok ? 'ok' : 'FAIL', 'endless', `${Math.round(r.t)} s`, `${r.ids.length} events`, `${r.ends.filter(e => e === 'won').length} won`, `score ${r.score}`, `gaps ${Math.min(...r.gaps)} to ${Math.max(...r.gaps)} s`, r.ids.join(' ')].join('\t'));
  }
  rows.push([bad.length ? 'FAIL' : 'ok', 'errors', bad.length ? [...new Set(bad)].slice(0, 6).join(' | ') : 'none'].join('\t'));
  if (!only) fs.writeFileSync(path.join(__dirname, 'events.tsv'), rows.join('\n') + '\n'); console.log(rows.join('\n')); await b.close();
})();
