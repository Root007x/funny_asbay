// PROTOTYPE - NOT FOR PRODUCTION
// Question: Is chasing and tagging still funny after five minutes?
// Date: 2026-12-28
// The random events' engine: who may come next, what an event is doing, who says what and what
// it pays. It draws nothing and touches no page, so each part can be tested alone.
'use strict';

/** Hands out lines without repeating one until its bag is empty. */
class DialogueManager {
  /** lines: { eventId: { role: [words] } }, with `any` as the fallback. */
  constructor(lines, rand) { this.lines = lines; this.rand = rand; this.bags = {}; this.lastOf = {}; }
  next(id, role) {
    const list = (this.lines[id] && this.lines[id][role]) || this.lines.any[role] || [];
    if (!list.length) return '';
    const key = `${id}.${role}`; let bag = this.bags[key];
    if (!bag || !bag.length) { bag = this.bags[key] = [...list]; if (bag.length > 1) bag = this.bags[key] = bag.filter(l => l !== this.lastOf[key]); }
    return (this.lastOf[key] = bag.splice(Math.floor(this.rand() * bag.length), 1)[0]);
  }
}

/** Decides when the next event is due and which ones have rested long enough. */
class EventCooldownManager {
  constructor(ids, tune, rand) { this.ids = ids; this.tune = tune; this.rand = rand; this.reset(); }
  reset() { this.count = 0; this.last = {}; this.wait = 0; this.rewind(); }
  /** Starts the wait for the next event: 45 to 60 seconds from this one's start. */
  rewind() { const a = this.tune.event_gap_min, b = Math.max(a, this.tune.event_gap_max); this.wait = a + this.rand() * (b - a); }
  tick(dt) { this.wait -= dt; return this.wait <= 0; }
  used(id) { this.last[id] = ++this.count; }
  /** The kinds in the hat: a few at first, one more after every event. */
  pool() { return this.ids.slice(0, Math.min(this.ids.length, this.tune.event_first_pool + this.count)); }
  rested(id) { return this.last[id] === undefined || this.count - this.last[id] >= Math.min(this.tune.event_rest, this.pool().length - 1); }
  /** A rested kind, one never seen first. */
  choose() {
    const ok = this.pool().filter(id => this.rested(id)), fresh = ok.filter(id => this.last[id] === undefined), from = fresh.length ? fresh : ok;
    return from[Math.floor(this.rand() * from.length)];
  }
}

/** idle, announce, active, then won or lost, and idle again. Any other step is a mistake. */
class EventStateMachine {
  constructor(onEnter) { this.name = 'idle'; this.t = 0; this.onEnter = onEnter || (() => {}); }
  can(to) { return EventStateMachine.NEXT[this.name].includes(to); }
  go(to) { if (!this.can(to)) throw new Error(`event cannot go from ${this.name} to ${to}`); this.name = to; this.t = 0; this.onEnter(to); }
  /** Back to idle from anywhere: a restart. */
  drop() { this.name = 'idle'; this.t = 0; }
}
EventStateMachine.NEXT = { idle: ['announce'], announce: ['active'], active: ['won', 'lost'], won: ['idle'], lost: ['idle'] };

/** Works out what an event pays, and keeps the streak. */
class EventRewardManager {
  constructor(tune) { this.tune = tune; this.reset(); }
  reset() { this.streak = 0; this.won = 0; }
  /** leftShare: the part of the time still left, 0 to 1. */
  award(won, leftShare) {
    if (!won) { this.streak = 0; return { total: this.tune.event_try_points, base: this.tune.event_try_points, quick: 0, streak: 0 }; }
    const base = this.tune.event_points, quick = Math.round(this.tune.event_quick_points * Math.min(1, Math.max(0, leftShare)) / 5) * 5, streak = this.tune.event_streak_points * Math.min(this.streak, this.tune.event_streak_max);
    this.streak++; this.won++;
    return { total: base + quick + streak, base, quick, streak };
  }
}

/** Runs one event at a time. world: what the game lends to events (see index.html). */
class RandomEventManager {
  constructor(world, defs, lines, tune, rand) {
    this.world = world; this.tune = tune; this.rand = rand; this.defs = Object.fromEntries(defs.map(d => [d.id, d]));
    this.cooldown = new EventCooldownManager(defs.map(d => d.id), tune, rand); this.reward = new EventRewardManager(tune); this.talk = new DialogueManager(lines, rand);
    this.machine = new EventStateMachine(); this.now = null;
  }
  get actors() { return this.now ? this.now.actors : []; }
  get solids() { return this.now ? this.now.solids : []; }
  /** Where the player should go next, or null. */
  get goal() { return this.now && this.machine.name === 'active' ? this.now.def.goal(this.now) : null; }
  reset() { this.clean(); this.machine.drop(); this.cooldown.reset(); this.reward.reset(); }
  start(id) {
    const def = this.defs[id]; if (!def || this.machine.name !== 'idle') return false;
    this.cooldown.used(id); this.cooldown.rewind();
    const limit = def.limit * this.tune.event_time;
    this.now = new EventRun(this, def, limit); this.machine.go('announce'); def.setup(this.now); this.world.announced(this.now); return true;
  }
  update(dt) {
    const due = this.cooldown.tick(dt), m = this.machine; m.t += dt;
    if (m.name === 'idle') { if (due) this.start(this.cooldown.choose()); return; }
    const e = this.now; e.t += dt;
    if (m.name === 'announce' && m.t >= RandomEventManager.ANNOUNCE) m.go('active');
    if (m.name === 'active') e.left -= dt;
    e.step(dt);
    if (m.name === 'active' && e.done >= e.need) this.finish(true); else if (m.name === 'active' && e.left <= 0) this.finish(false);
    else if ((m.name === 'won' || m.name === 'lost') && m.t >= RandomEventManager.OUTRO) { m.go('idle'); this.clean(); this.cooldown.wait = Math.max(this.cooldown.wait, 5); }
  }
  finish(won) {
    const e = this.now, pay = this.reward.award(won, e.left / e.limit); this.machine.go(won ? 'won' : 'lost');
    if (won && e.def.win) e.def.win(e); if (!won && e.def.lose) e.def.lose(e); this.world.finished(e, won, pay);
  }
  /** The player swung the broom. */
  swing() { if (this.machine.name === 'active' && this.now.def.swing) this.now.def.swing(this.now); }
  clean() { if (this.now) { this.now.clear(); this.now = null; this.world.cleared(); } }
}
RandomEventManager.ANNOUNCE = 2.6; RandomEventManager.OUTRO = 3.2;

/** One event as it plays: its props, its people, its count and its clock. */
class EventRun {
  constructor(manager, def, limit) { Object.assign(this, { m: manager, w: manager.world, def, id: def.id, limit, left: limit, need: def.need, done: 0, t: 0, d: {}, task: def.task, actors: [], props: [], solids: [] }); }
  get live() { return this.m.machine.name === 'active'; }
  get phase() { return this.m.machine.name; }
  /** Borrows a prop and stands it at x, z. */
  prop(name, x, z, yaw = 0, size = 1) { const p = this.w.prop(name); p.position.set(x, 0, z); p.rotation.set(0, yaw, 0); p.scale.setScalar(0.001); this.props.push({ p, size, born: this.t, was: null, at: null }); return p; }
  /** Gives one prop back early. */
  drop(p) { const i = this.props.findIndex(o => o.p === p); if (i >= 0) { this.props.splice(i, 1); this.w.unprop(p); } }
  person(kind, x, z, yaw = 0, clip = 'idle', mood = 'calm') { const a = this.w.person(kind, x, z, yaw, clip, mood); this.actors.push(a); return a; }
  dismiss(a) { const i = this.actors.indexOf(a); if (i >= 0) { this.actors.splice(i, 1); this.w.unperson(a); } }
  solid(x, z, r) { const s = { x, z, r }; this.solids.push(s); return s; }
  /** Somebody, or something with a mouth, says a line of this event. */
  say(who, role, life = 1.9, cls = '') { const words = this.m.talk.next(this.id, role); if (words) this.w.say(who, words, life, cls); return words; }
  /** Counts one step toward the end, with its pop. */
  point(x, z, n = 1) { if (!this.live) return false; this.done = Math.min(this.need, this.done + n); this.w.ticked(this, x, z); return true; }
  dist(x, z) { return Math.hypot(this.w.hero.x - x, this.w.hero.z - z); }
  reach(x, z) { return this.dist(x, z) < this.m.tune.event_reach; }
  step(dt) {
    for (const o of this.props) if (o.at) { o.p.position.copy(o.at); o.was.copy(o.at); }
    for (const a of this.actors) this.w.stepPerson(a, dt, true);
    this.def.update(this, dt);
    for (const a of [...this.actors]) { this.w.stepPerson(a, dt, false); if (a.leave !== undefined && (a.leave -= dt) <= 0) this.dismiss(a); }
    const out = (this.phase === 'won' || this.phase === 'lost') ? Math.max(0, (this.m.machine.t - (RandomEventManager.OUTRO - 0.35)) / 0.35) : 0;
    for (const o of this.props) { const a = Math.min(1, (this.t - o.born) * 2.6), pop = a < 1 ? 1 - Math.pow(1 - a, 3) * Math.cos(a * 7) : 1; o.p.scale.setScalar(Math.max(0.001, o.size * pop * (1 - out))); if (o.at) o.at.copy(o.p.position); else { o.at = o.p.position.clone(); o.was = o.at.clone(); } }
  }
  /** Shows moving props between the last two steps, as the game does its people. */
  draw(alpha) { for (const o of this.props) if (o.at) o.p.position.lerpVectors(o.was, o.at, alpha); }
  clear() { for (const a of [...this.actors]) this.dismiss(a); for (const o of this.props) this.w.unprop(o.p); this.props = []; this.solids = []; }
}
if (typeof module !== 'undefined') module.exports = { DialogueManager, EventCooldownManager, EventStateMachine, EventRewardManager, RandomEventManager };
