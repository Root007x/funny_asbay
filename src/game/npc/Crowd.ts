import * as THREE from 'three';
import type { CharacterKind } from '../characters/cast';
import { REACTIONS, type ClipName, type Reaction } from '../characters/clips';
import { tune } from '../config/tuning';
import type { GameContext } from '../core/context';
import { clamp, markPrevious, TAU, type Point } from '../core/math';
import { comboCheer, LINES } from '../dialogue/lines';
import { STARS } from '../effects/Particles';
import type { HidingSpot } from '../world/types';
import { leaveSpot, stepNpc } from './behaviour';
import { launch } from './flight';
import type { Npc } from './types';

/** This near, a bat hits even what is behind the batter. */
const ALL_ROUND = 1.2;
/** Seconds the game holds still on a hit with full power. */
const SIX_FREEZE = 0.13;

/** Everybody who can be chased: who is out, who comes next, and what a tag does. */
export class Crowd {
  npcs: Npc[] = [];
  /** Seconds until each replacement appears. */
  due: number[] = [];

  constructor(private readonly game: GameContext) {}

  get active(): number {
    return this.npcs.filter((n) => n.mode !== 'caught').length;
  }

  /** The people of the first minute: a head behind the red bus, a tea drinker and one more. */
  openingCast(): void {
    const { spots, tea } = this.game.street;
    this.spawn('neta', spots[0]);
    this.spawn('chakhor', { x: tea.x, z: tea.z, px: 0, pz: 0, user: null }, 'sip');
    for (let i = 2; i < tune.npc_start; i++) this.spawn('chamcha', spots[3 + i * 2] ?? spots[i]);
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
  }

  clear(): void {
    for (const n of this.npcs) this.game.people.giveBack(n.body);
    this.npcs = [];
    this.due = [];
    for (const s of this.game.street.spots) s.user = null;
  }

  /** The nearest one who can still be caught. any: even one who has only just appeared. */
  nearest(any = false): { npc: Npc; distance: number } | null {
    const { player } = this.game;
    let best: { npc: Npc; distance: number } | null = null;
    for (const npc of this.npcs) {
      if (npc.mode === 'caught' || (!any && npc.born <= 0.2)) continue;
      const distance = Math.hypot(npc.x - player.x, npc.z - player.z);
      if (!best || distance < best.distance) best = { npc, distance };
    }
    return best;
  }

  /** Tags everybody within reach of a point and says how many that was. */
  tagAround(at: Point, reach: number): number {
    let count = 0;
    for (const n of this.npcs) {
      if (n.mode === 'caught' || Math.hypot(n.x - at.x, n.z - at.z) >= reach) continue;
      this.tag(n);
      count++;
    }
    return count;
  }

  /** Hits everybody in front of the batter for as far as power, 0 to 1, takes them, and says how many that was. */
  bat(batter: Point & { yaw: number }, reach: number, power: number): number {
    const aheadX = Math.sin(batter.yaw);
    const aheadZ = Math.cos(batter.yaw);
    let count = 0;
    for (const n of this.npcs) {
      const dx = n.x - batter.x;
      const dz = n.z - batter.z;
      const distance = Math.hypot(dx, dz);
      if (n.mode === 'caught' || distance >= reach) continue;
      // The bat goes past both sides, but not behind the back.
      if (distance > ALL_ROUND && dx * aheadX + dz * aheadZ < 0) continue;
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
    const act = random.next() < pretend ? (kind === 'chakhor' ? 'sip' : 'whistle') : null;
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

  /** A kind that is not out already, if there is one. Later kinds count twice. */
  private nextKind(): CharacterKind {
    const { run, random } = this.game;
    const kinds: CharacterKind[] = ['neta', 'chamcha', 'chakhor'];
    if (run.t > tune.mic_at) kinds.push('mic', 'mic');
    if (run.t > tune.selfie_at) kinds.push('selfie', 'selfie');
    const missing = kinds.filter((k) => !this.npcs.some((n) => n.kind === k && n.mode !== 'caught'));
    return random.pick(missing.length ? missing : kinds);
  }

  /** Never the same twice running. */
  private nextReaction(): Reaction {
    const { run, random } = this.game;
    const others = REACTIONS.filter((r) => r !== run.lastReaction);
    const reaction = run.tags === 1 ? 'faint' : random.pick(others);
    run.lastReaction = reaction;
    return reaction;
  }

  /** The broom lands: points, a combo, a reaction, the shout and a replacement on the way. */
  private tag(n: Npc, how?: 'batted', silent = false): void {
    const { game } = this;
    const { run, random, player, feedback, bubbles, sound, particles } = game;
    leaveSpot(n);
    run.combo++;
    run.comboT = tune.combo_time;
    run.tags++;
    run.bestCombo = Math.max(run.bestCombo, run.combo);
    const factor = Math.min(run.combo, tune.combo_max);
    const points = tune.tag_points * factor;
    game.addScore(points);

    const reaction = how ?? this.nextReaction();
    Object.assign(n, { mode: 'caught', t: 0, vx: 0, vz: 0, excused: false, reaction });
    n.yaw = Math.atan2(player.x - n.x, player.z - n.z);
    n.body.play(reaction, 0.05, reaction !== 'batted');
    n.body.mood(reaction === 'beg' ? 'scared' : 'dizzy');
    n.body.ghost.visible = false;

    // A shout would hide a flight for six.
    if (silent && n.bubble) n.bubble.life = 0;
    if (!silent) game.say(n, LINES.shout, 0.95, 'loud', true);
    bubbles.pop(factor > 1 ? `+${points} (x${factor})` : `+${points}`, n.x, 1.2, n.z, 1.0);
    sound.tag(run.combo);
    particles.puff(n.x, 1.2, n.z, 16, STARS, 5, 0.2, 0.7, 9);
    feedback.shake = 0.28;
    feedback.freeze = 0.06;
    const cheer = comboCheer(run.combo);
    if (cheer) feedback.cheer(cheer);
    if (run.tags % 4 === 0) feedback.news(random.pick(LINES.news), 4);

    this.due.push(tune.respawn_delay);
    const wanted = Math.min(tune.npc_max, tune.npc_start + Math.floor(run.tags / tune.tags_per_extra));
    if (this.active + this.due.length < wanted) this.due.push(tune.respawn_delay + 1);
    game.log.push({ t: run.t, tag: n.kind, pts: points });
  }
}
