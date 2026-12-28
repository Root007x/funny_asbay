// PROTOTYPE - NOT FOR PRODUCTION
// Question: Is chasing and tagging still funny after five minutes?
// Date: 2026-12-28
// Unit tests of the random events' engine. Run: node --test evidence/event-engine.test.js
const test = require('node:test'), assert = require('node:assert');
const E = require('../event-engine.js');
const T = { event_gap_min: 45, event_gap_max: 60, event_rest: 6, event_first_pool: 4, event_time: 1, event_reach: 3, event_points: 60, event_quick_points: 40, event_streak_points: 20, event_streak_max: 5, event_try_points: 10 };
const seeded = (s = 1) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const IDS = Array.from({ length: 12 }, (_, i) => 'e' + i);

test('gaps stay between 45 and 60 seconds', () => { const c = new E.EventCooldownManager(IDS, T, seeded()); for (let i = 0; i < 500; i++) { c.rewind(); assert.ok(c.wait >= 45 && c.wait <= 60); } });
test('the first twelve events are twelve different ones, then six rest between repeats', () => {
  const c = new E.EventCooldownManager(IDS, T, seeded(5)), seen = []; for (let i = 0; i < 300; i++) { const id = c.choose(); assert.ok(id); c.used(id); seen.push(id); }
  assert.equal(new Set(seen.slice(0, 12)).size, 12); seen.forEach((id, i) => assert.ok(!seen.slice(Math.max(0, i - 6), i).includes(id), `repeat at ${i}`));
});
test('the hat grows by one kind an event', () => { const c = new E.EventCooldownManager(IDS, T, seeded()); assert.equal(c.pool().length, 4); c.used('e0'); assert.equal(c.pool().length, 5); for (let i = 0; i < 20; i++) c.used('e1'); assert.equal(c.pool().length, 12); });
test('the state machine refuses a wrong step', () => { const m = new E.EventStateMachine(); assert.throws(() => m.go('won')); m.go('announce'); m.go('active'); assert.throws(() => m.go('announce')); m.go('won'); m.go('idle'); });
test('rewards: base, time left, streak, and a consolation', () => {
  const r = new E.EventRewardManager(T); assert.deepEqual(r.award(true, 0.5), { total: 80, base: 60, quick: 20, streak: 0 }); assert.equal(r.award(true, 0).total, 80);
  for (let i = 0; i < 9; i++) r.award(true, 0); assert.equal(r.award(true, 0).streak, 100); assert.equal(r.award(false, 0).total, 10); assert.equal(r.award(true, 1).total, 100);
});
test('dialogue uses every line before repeating, never twice running', () => {
  const d = new E.DialogueManager({ any: { won: ['x'] }, a: { hit: ['1', '2', '3'] } }, seeded(3)); let last = ''; for (let i = 0; i < 60; i++) { const l = d.next('a', 'hit'); assert.notEqual(l, last); last = l; }
  assert.equal(d.next('a', 'won'), 'x'); assert.equal(d.next('a', 'nothing'), '');
});
