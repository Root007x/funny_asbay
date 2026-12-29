import { RANK } from '../dialogue/Speech';
import * as THREE from 'three';
import { CAST, type CharacterKind } from '../characters/cast';
import { REACTIONS, type ClipName, type Reaction } from '../characters/clips';
import { tune } from '../config/tuning';
import type { GameContext } from '../core/context';
import { clamp, markPrevious, TAU, toBengali, type Point } from '../core/math';
import { linesOf } from '../dialogue/leaders';
import { comboCheer, LINES } from '../dialogue/lines';
import { STARS } from '../effects/Particles';
import { BORDER } from '../world/districts/rallies';
import type { HidingSpot } from '../world/types';
import { leaveSpot, stepNpc } from './behaviour';
import { launch } from './flight';
import type { Npc } from './types';

/** This near, a bat hits even what is behind the batter. */
const ALL_ROUND = 1.2;
/** Seconds the game holds still on a hit with full power. */
const SIX_FREEZE = 0.13;
/** A big name is worth so much more. */
const FAMOUS_WORTH = 3;
/** Seconds from the fall of a big name to the next one. */
const NEXT_FAMOUS = 12;
/** Seconds between two who make for the border. */
const DASH_EVERY = 16;

/** Everybody who can be chased: who is out, who comes next, and what a tag does. */
export class Crowd {
  npcs: Npc[] = [];
  /** Seconds until each replacement appears. */
  due: number[] = [];
  /** When the next big name comes out, and the seconds to the next run for the border. */
  private famousAt = 0;
  private dashIn = DASH_EVERY;

  constructor(private readonly game: GameContext) {}

  get active(): number {
    return this.npcs.filter((n) => n.mode !== 'caught').length;
  }

  private get famousOut(): boolean {
    return this.npcs.some((n) => CAST[n.kind].famous && n.mode !== 'caught');
  }

  /** The people of the first minute: small fry close by, and one big name far off. */
  openingCast(): void {
    const { spots, tea } = this.game.street;
    this.spawn('chatro', spots[0]);
    this.spawn('jubo', { x: tea.x, z: tea.z, px: 0, pz: 0, user: null }, 'sip');
    for (let i = 2; i < tune.npc_start; i++) this.spawn('chatro', spots[3 + i * 2] ?? spots[i]);
    this.spawnFamous('neta');
  }

  step(dt: number): void {
    for (const n of this.npcs) stepNpc(this.game, n, dt);
    this.npcs = this.npcs.filter((n) => {
      if (n.gone) this.game.people.giveBack(n.body);
      return !n.gone;
    });
    this.due = this.due.map((d) => d - dt);
    for (const late of this.due.filter((d) => d <= 0)) {
      this.due.splice(this.due.indexOf(late), 1);
      this.spawnNext();
    }
    if (!this.famousOut && this.game.run.t >= this.famousAt) this.spawnFamous();
    this.stepDash(dt);
  }

  clear(): void {
    for (const n of this.npcs) this.game.people.giveBack(n.body);
    this.npcs = [];
    this.due = [];
    this.famousAt = 0;
    this.dashIn = DASH_EVERY;
    for (const s of this.game.street.spots) s.user = null;
  }

  /** The nearest one who can still be caught. any: even one who has only just appeared. */
  nearest(any = false, easy = false): { npc: Npc; distance: number } | null {
    const { player } = this.game;
    let best: { npc: Npc; distance: number } | null = null;
    for (const npc of this.npcs) {
      if (npc.mode === 'caught' || (!any && npc.born <= 0.2)) continue;
      // easy: nobody points the way to a big name who lies low.
      if (easy && CAST[npc.kind].famous && npc.mode === 'hiding') continue;
      const distance = Math.hypot(npc.x - player.x, npc.z - player.z);
      if (!best || distance < best.distance) best = { npc, distance };
    }
    return best;
  }

  /** Hits everybody within reach of a point and says how many that knocked down. swing: the number of the attack. */
  tagAround(at: Point, reach: number, swing: number): number {
    let count = 0;
    for (const n of this.npcs) {
      if (n.mode === 'caught' || n.struck === swing || Math.hypot(n.x - at.x, n.z - at.z) >= reach) continue;
      if (!this.strike(n, swing, 1)) continue;
      this.tag(n);
      count++;
    }
    return count;
  }

  /**
   * Hits everybody in front of the batter. A full charge counts as two hits. Whoever it knocks down flies as far as
   * power, 0 to 1, takes them; the answer is how many did.
   */
  bat(batter: Point & { yaw: number }, reach: number, power: number, swing: number): number {
    const aheadX = Math.sin(batter.yaw);
    const aheadZ = Math.cos(batter.yaw);
    let count = 0;
    for (const n of this.npcs) {
      const dx = n.x - batter.x;
      const dz = n.z - batter.z;
      const distance = Math.hypot(dx, dz);
      if (n.mode === 'caught' || n.struck === swing || distance >= reach) continue;
      // The bat goes past both sides, but not behind the back.
      if (distance > ALL_ROUND && dx * aheadX + dz * aheadZ < 0) continue;
      if (!this.strike(n, swing, power === 1 ? 2 : 1)) continue;
      this.tag(n, 'batted', power === 1);
      launch(n, batter.yaw, power);
      count++;
    }
    const { feedback, sound } = this.game;
    if (count && power === 1) {
      feedback.freeze = SIX_FREEZE;
      feedback.cheer(LINES.six);
      sound.six();
    }
    return count;
  }

  /** A free hiding place, best between near and far from the player. */
  freeSpot(near: number, far: number): HidingSpot | undefined {
    const { street, player, random } = this.game;
    const distance = (s: Point) => Math.hypot(s.x - player.x, s.z - player.z);
    const free = street.spots.filter((s) => !s.user && this.npcs.every((n) => Math.hypot(n.x - s.x, n.z - s.z) > 3));
    const good = free.filter((s) => distance(s) > near && distance(s) < far);
    if (good.length) return random.pick(good);
    const miss = (s: Point) => Math.abs(distance(s) - near - 4);
    return free.sort((a, b) => miss(a) - miss(b))[0];
  }

  /** Adds somebody at rest; scenes that only show people use it directly. */
  add(kind: CharacterKind, at: Point, fields: Partial<Npc> = {}): Npc {
    const n: Npc = {
      kind,
      body: this.game.people.borrow(kind),
      x: at.x,
      z: at.z,
      px: at.x,
      pz: at.z,
      yaw: 0,
      mode: 'caught',
      spot: null,
      act: null,
      t: 0,
      born: 0,
      vx: 0,
      vz: 0,
      dir: 0,
      think: 0,
      talk: 1,
      cries: 0,
      run: 0,
      away: 0,
      stuck: 0,
      foot: 0,
      peek: 0,
      flow: null,
      reaction: null,
      lift: 0,
      plift: 0,
      vy: 0,
      excused: false,
      hits: 0,
      struck: 0,
      gone: false,
      bubble: null,
      mouth: new THREE.Vector3(),
      ...fields,
    };
    this.npcs.push(n);
    return n;
  }

  private spawn(kind: CharacterKind, spot: HidingSpot, act: ClipName | null = null): Npc {
    const { random } = this.game;
    const n = this.add(kind, spot, {
      spot,
      act,
      mode: act ? 'innocent' : 'hiding',
      yaw: act ? 0 : Math.atan2(spot.px, spot.pz + 0.8),
      dir: random.next() * TAU,
      talk: 1 + random.next() * 3,
      cries: 0,
      peek: random.next() * 2,
    });
    spot.user ??= n;
    n.body.play(act ?? 'peek', 0);
    n.body.mood(act ? 'innocent' : 'sly');
    return n;
  }

  private spawnNext(): void {
    const { random, nav, run } = this.game;
    const spot = this.freeSpot(11, 25);
    if (!spot) return;
    const kind = this.nextKind();
    const pretend = tune.fake_chance + (tune.fake_chance_late - tune.fake_chance) * clamp(run.t / 120, 0, 1);
    const act = random.next() < pretend ? (kind === 'jubo' ? 'sip' : 'whistle') : null;
    const n = this.spawn(kind, spot, act);
    if (!act) return;
    // An innocent stands in the open, just in front of the hiding place.
    const x = spot.x + spot.px * 1.1;
    const z = spot.z + spot.pz * 1.1;
    if (nav.blocked(x, z)) return;
    n.x = x;
    n.z = z;
    markPrevious(n);
  }

  private nextKind(): CharacterKind {
    return this.game.random.pick(['chatro', 'jubo'] as const);
  }

  /** A big name takes cover far from the player, and the street hears of it. */
  private spawnFamous(who?: CharacterKind): void {
    const { run, random, feedback } = this.game;
    const spot = this.freeSpot(20, 60);
    if (!spot) return;
    const kinds: CharacterKind[] = ['neta', 'chamcha', 'chakhor', 'mic'];
    if (run.t > tune.selfie_at) kinds.push('selfie', 'selfie');
    const kind = who ?? random.pick(kinds);
    this.spawn(kind, spot);
    if (run.t > 1) feedback.news(`খবর আছে! ${CAST[kind].name} কোথাও লুকায় আছে!`, 4);
  }

  /** Every so often one of the league loses heart and makes for the border. */
  private stepDash(dt: number): void {
    this.dashIn -= dt;
    if (this.dashIn > 0) return;
    this.dashIn = DASH_EVERY;
    const { random, nav, feedback } = this.game;
    const calm = this.npcs.filter(
      (n) => n.born > 1 && (n.mode === 'hiding' || n.mode === 'innocent' || n.mode === 'returning'),
    );
    if (!calm.length) return;
    const n = random.pick(calm);
    leaveSpot(n);
    const flow = nav.flowTo(BORDER.x - 1.2, clamp(n.z, -1, 5));
    Object.assign(n, { mode: 'border', t: 0, flow, talk: 0.3 });
    n.body.play(CAST[n.kind].gait, 0.1);
    n.body.mood('scared');
    if (CAST[n.kind].famous) feedback.news(`${CAST[n.kind].name} বর্ডারের দিকে দৌড় দিছে!`, 4);
  }

  /** Never the same twice running. */
  private nextReaction(): Reaction {
    const { run, random } = this.game;
    const others = REACTIONS.filter((r) => r !== run.lastReaction);
    const reaction = run.tags === 1 ? 'faint' : random.pick(others);
    run.lastReaction = reaction;
    return reaction;
  }

  /** Counts a hit. True when it is the last one they can take; before that they only stumble. */
  private strike(n: Npc, swing: number, force: number): boolean {
    const { game } = this;
    const { run, random, feedback, bubbles, sound, particles } = game;
    const needed = CAST[n.kind].hits;
    n.struck = swing;
    n.hits += force;
    // Landing any hit keeps the combo alive.
    if (run.combo) run.comboT = tune.combo_time;
    if (n.hits >= needed) return true;

    leaveSpot(n);
    Object.assign(n, { mode: 'hurt', t: 0, vx: 0, vz: 0 });
    n.body.play('shock', 0.05, true);
    n.body.mood('dizzy');
    game.say(n, random.pick(linesOf(LINES.hurt, n.kind)), 0.9, { rank: RANK.hit });
    bubbles.pop(`${toBengali(n.hits)}/${toBengali(needed)}`, n.x, 1.2, n.z, 0.7);
    sound.batKnock(0.2);
    particles.puff(n.x, 1.4, n.z, 7, STARS, 3, 0.16, 0.45, 7);
    feedback.shake = Math.max(feedback.shake, 0.14);
    return false;
  }

  /** The last hit: points, a combo, a reaction, the shout and a replacement on the way. */
  private tag(n: Npc, how?: 'batted', silent = false): void {
    const { game } = this;
    const { run, random, player, feedback, bubbles, sound, particles } = game;
    leaveSpot(n);
    run.combo++;
    run.comboT = tune.combo_time;
    run.tags++;
    run.bestCombo = Math.max(run.bestCombo, run.combo);
    const factor = Math.min(run.combo, tune.combo_max);
    const famous = CAST[n.kind].famous ?? false;
    const points = tune.tag_points * factor * (famous ? FAMOUS_WORTH : 1);
    if (famous) this.famousAt = run.t + NEXT_FAMOUS;
    game.addScore(points);

    const reaction = how ?? this.nextReaction();
    Object.assign(n, { mode: 'caught', t: 0, vx: 0, vz: 0, excused: false, reaction });
    n.yaw = Math.atan2(player.x - n.x, player.z - n.z);
    n.body.play(reaction, 0.05, reaction !== 'batted');
    n.body.mood(reaction === 'beg' ? 'scared' : 'dizzy');
    n.body.ghost.visible = false;

    // A shout would hide a flight for six.
    if (silent && game.speech.speaking(n)) game.speech.stop();
    if (!silent) game.say(n, LINES.shout, 0.95, { rank: RANK.hit });
    game.sandals.fly(n.x, n.z);
    game.rallies.knockedDown(run.tags);
    bubbles.pop(factor > 1 ? `+${points} (x${factor})` : `+${points}`, n.x, 1.2, n.z, 1.0);
    sound.tag(run.combo);
    particles.puff(n.x, 1.2, n.z, 16, STARS, 5, 0.2, 0.7, 9);
    feedback.shake = 0.28;
    feedback.freeze = 0.06;
    const cheer = comboCheer(run.combo);
    if (cheer) feedback.cheer(cheer);
    else if (famous) feedback.cheer('বড় মাছ!');
    if (run.tags % 4 === 0) feedback.news(random.pick(LINES.news), 4);

    // Big names come on their own; see spawnFamous.
    if (!famous) this.due.push(tune.respawn_delay);
    const wanted = Math.min(tune.npc_max, tune.npc_start + Math.floor(run.tags / tune.tags_per_extra));
    const small = this.npcs.filter((o) => !CAST[o.kind].famous && o.mode !== 'caught').length;
    if (small + this.due.length < wanted) this.due.push(tune.respawn_delay + 1);
    game.log.push({ t: run.t, tag: n.kind, pts: points });
  }
}
