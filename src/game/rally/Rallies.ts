import * as THREE from 'three';
import type { Person } from '../characters/Person';
import type { GameContext } from '../core/context';
import { LEADERS, spoken } from '../dialogue/leaders';
import { RANK } from '../dialogue/Speech';
import { STARS } from '../effects/Particles';
import type { Speaker } from '../effects/SpeechBubbles';
import { BEYOND, STAGE_TOP, STAGES } from '../world/districts/rallies';

/** One who stands on a stage and talks. */
interface Orator extends Speaker {
  kind: 'patwari' | 'hasnat' | 'jamaat' | 'fakhrul' | 'apa';
  body: Person | null;
  x: number;
  y: number;
  z: number;
  /** Which of their lines comes next. */
  line: number;
}

/** A party's meeting: its speakers take turns, and near it nothing else is heard. */
interface Meeting {
  x: number;
  z: number;
  orators: Orator[];
  /** Seconds to the next line, and whose turn it is. */
  wait: number;
  turn: number;
}

/** How near the player must be to hear a meeting. */
const HEARING = 12;
/** The least a line stays, and the breath after it. */
const SHORTEST = 3.2;
const BREATH = 0.7;
/** How long the hero's line may wait for a gap. */
const BOAST_WAITS = 5;
/** Seconds between two of the hero's plans. */
const PLAN_EVERY = 13;
/** The knockdowns after which the street hears of the border, and between two of the hero's own lines. */
const RUMOUR_AT = 10;
const BOAST_EVERY = 3;
/** The lady beyond the border: how long she is gone, how near she is heard, how fast and how far she walks. */
const AWAY_FOR = 15;
const APA_HEARING = 17;
const APA_PACE = 1.25;
const APA_GONE = 47;
/** A shoe thrown at her over the barrier: from how near, how long it flies, what it pays. */
const SHOE_RANGE = 16;
const SHOE_FLIGHT = 0.75;
const SHOE_PRIZE = 5;
/** Seconds she stands after being hit. */
const STUNG = 1.4;
/** Speakers are drawn larger than life, to be seen over their crowds. */
const STAGE_SIZE = 1.25;
/** How far a speech and the lady's words carry. */
const SPEECH_RANGE = 16;
const APA_RANGE = APA_HEARING + 2;

function orator(kind: Orator['kind'], x: number, y: number, z: number): Orator {
  return { kind, x, y, z, line: 0, body: null, bubble: null, mouth: new THREE.Vector3() };
}

/**
 * The speakers on their stages, the lady beyond the border, and what the hero says of their plan. None of it touches
 * the chase or the gameplay's chance.
 */
export class Rallies {
  private readonly meetings: Meeting[] = STAGES.map(({ x, z, speakers }) => ({
    ...{ x, z: z + 1.5, wait: 0, turn: 0 },
    orators: speakers.map((kind, i) => {
      const from = i - (speakers.length - 1) / 2;
      return orator(kind, x + from * 1.9, STAGE_TOP, z + 0.1);
    }),
  }));
  private readonly apa = orator('apa', BEYOND.x, 0, BEYOND.z);
  private readonly hero: Speaker = { kind: 'player', bubble: null, mouth: new THREE.Vector3() };
  /** The meeting the player stands at. */
  private near: Meeting | null = null;
  private plan = PLAN_EVERY / 2;
  /** Seconds to her return while she is gone, and to her next line while she is here. */
  private away = 0;
  private apaWait = 0;
  /** Seconds until the thrown shoe arrives, and until she walks on after it. */
  private shoe = 0;
  private stung = 0;
  private told = false;
  /** A line of the hero's that waits to be said. */
  private pending: { words: string; left: number } | null = null;

  constructor(private readonly game: GameContext) {}

  /** Puts everybody in their places. */
  enter(): void {
    this.leave();
    for (const meeting of this.meetings) {
      Object.assign(meeting, { wait: 0, turn: 0 });
      for (const o of meeting.orators) this.stand(o, 0, 'orate', 'angry');
    }
    this.plan = PLAN_EVERY / 2;
    this.shoe = this.stung = 0;
    this.told = false;
    this.pending = null;
    this.appear();
  }

  leave(): void {
    for (const o of [...this.meetings.flatMap((m) => m.orators), this.apa]) this.dismiss(o);
    this.near = null;
  }

  /** Spares the drawing of those too far off to matter. */
  cull(seen: (body: Person) => boolean): void {
    for (const meeting of this.meetings) for (const o of meeting.orators) if (o.body) o.body.hidden = !seen(o.body);
    if (this.apa.body) this.apa.body.hidden = !seen(this.apa.body);
  }

  /** Whether a speech is being listened to that leaves no room for this one. */
  drowns(who: Speaker): boolean {
    return this.near !== null && !(this.near.orators as Speaker[]).includes(who);
  }

  step(dt: number): void {
    const { player, speech } = this.game;
    for (const meeting of this.meetings) for (const o of meeting.orators) o.body?.update(dt);
    this.stepApa(dt);
    this.stepBoast(dt);

    // The nearest, where two are within hearing.
    const away = (m: Meeting) => Math.hypot(player.x - m.x, player.z - m.z);
    const [closest] = [...this.meetings].sort((a, b) => away(a) - away(b));
    const near = away(closest) <= HEARING ? closest : null;
    if (near !== this.near) {
      // What is left behind is not heard any more, and what is come upon is heard alone.
      if (near || this.near?.orators.some((o) => this.game.speech.speaking(o))) this.game.speech.stop();
      this.near = near;
      if (near) near.wait = 0.2;
    }
    if (!near) {
      // Not while she is speaking: the two would be said over each other.
      if (this.apa.body && Math.hypot(player.x - this.apa.x, player.z - this.apa.z) <= APA_HEARING) return;
      this.plan -= dt;
      if (this.plan <= 0) this.boast(LEADERS.player.lines[0]);
      return;
    }
    near.wait -= dt;
    const o = near.orators[near.turn % near.orators.length];
    // They wait for whoever is talking to finish.
    if (near.wait > 0 || !o.body || !speech.free(o)) return;
    near.turn++;
    near.wait = this.speak(o) + BREATH;
  }

  /** The broom was swung: near the barrier, with her in sight, off goes a shoe as well. */
  throwShoe(): void {
    const { player, sandals, sound } = this.game;
    const { apa } = this;
    if (!apa.body || this.shoe > 0 || Math.hypot(player.x - apa.x, player.z - apa.z) > SHOE_RANGE) return;
    // Where she will be by then.
    const ahead = apa.line >= 2 && this.stung <= 0 ? APA_PACE * SHOE_FLIGHT : 0;
    sandals.toss(
      new THREE.Vector3(player.x, player.y + 1.6, player.z),
      new THREE.Vector3(apa.x + ahead, 1.8, apa.z),
      SHOE_FLIGHT,
    );
    this.shoe = SHOE_FLIGHT;
    sound.swing();
    this.hero.mouth.set(player.x, player.y + player.person.height + 0.4, player.z);
    this.game.say(this.hero, LEADERS.shoe.lines[0], 1.4);
  }

  /** Somebody was knocked down, the tags-th of this run. */
  knockedDown(tags: number): void {
    if (tags === RUMOUR_AT) this.game.feedback.news('বেনাপোল বর্ডারে কে যেন ডাকতেছে! রাস্তার পূর্ব মাথায় যান!', 6);
    if (tags % BOAST_EVERY !== 1) return;
    const { lines } = LEADERS.player;
    this.boast(lines[Math.floor(tags / BOAST_EVERY) % lines.length]);
  }

  /** The shoe lands: she sees stars, then walks on. */
  private stepShoe(dt: number): void {
    const { apa, game } = this;
    const { particles, bubbles, sound, feedback } = game;
    if (this.stung > 0) {
      this.stung -= dt;
      if (this.stung <= 0) apa.body!.play(apa.line >= 2 ? 'waddle' : 'orate', 0.2);
    }
    if (this.shoe <= 0) return;
    this.shoe -= dt;
    if (this.shoe > 0) return;
    this.stung = STUNG;
    apa.body!.play('shock', 0.05, true);
    apa.body!.mood('dizzy');
    bubbles.pop('ঠাস!', apa.x, 2.4, apa.z, 0.9);
    particles.puff(apa.x, 2.2, apa.z, 14, STARS, 4, 0.2, 0.7, 8);
    sound.batKnock(0.6);
    feedback.shake = Math.max(feedback.shake, 0.2);
    game.addScore(SHOE_PRIZE);
    game.say(apa, LEADERS.apaHit.lines[0], 1.4, { range: APA_RANGE });
  }

  private boast(words: string): void {
    this.plan = PLAN_EVERY;
    this.pending = { words, left: BOAST_WAITS };
  }

  /** The hero keeps a line back until nobody else is talking, and drops it when it has grown stale. */
  private stepBoast(dt: number): void {
    const { player, speech } = this.game;
    const { pending, hero } = this;
    // The mark over him goes where he goes.
    hero.mouth.set(player.x, player.y + player.person.height + 0.4, player.z);
    if (!pending) return;
    pending.left -= dt;
    if (speech.free(hero, RANK.hit) && speech.free(hero)) {
      this.pending = null;
      this.game.say(hero, pending.words, 1.8);
    } else if (pending.left <= 0) this.pending = null;
  }

  /** Says the speaker's next line and answers how long it lasts. */
  private speak(o: Orator): number {
    const lines = spoken(o.kind);
    const words = lines[o.line++ % lines.length];
    const seconds = Math.max(SHORTEST, this.game.sound.lineLength(words, o.kind));
    this.game.say(o, words, seconds, { range: o.kind === 'apa' ? APA_RANGE : SPEECH_RANGE });
    return seconds;
  }

  private stand(o: Orator, yaw: number, clip: 'orate' | 'waddle', mood: 'angry' | 'scared'): void {
    const body = this.game.people.borrow(o.kind);
    body.root.position.set(o.x, o.y, o.z);
    body.root.rotation.y = yaw;
    const size = o.kind === 'apa' ? 1 : STAGE_SIZE;
    body.root.scale.setScalar(size);
    body.play(clip, 0);
    body.mood(mood);
    o.body = body;
    o.mouth.set(o.x, o.y + body.height * size + 0.45, o.z);
  }

  private dismiss(o: Orator): void {
    if (o.body) o.body.hidden = false;
    o.body?.root.scale.setScalar(1);
    if (o.body) this.game.people.giveBack(o.body);
    o.body = null;
  }

  /** She stands at the barrier again, facing home. */
  private appear(): void {
    Object.assign(this.apa, { x: BEYOND.x, z: BEYOND.z, line: 0 });
    this.stand(this.apa, -Math.PI / 2, 'orate', 'scared');
    this.apaWait = 0.4;
  }

  /** She waits to be heard, says her piece walking off to Delhi, is gone, and comes back. */
  private stepApa(dt: number): void {
    const { apa, game } = this;
    const { player, feedback, particles } = game;
    if (!apa.body) {
      this.away -= dt;
      if (this.away <= 0) this.appear();
      return;
    }
    apa.body.update(dt);
    this.stepShoe(dt);
    const distance = Math.hypot(player.x - apa.x, player.z - apa.z);
    const heard = distance <= APA_HEARING;
    if (!this.told && distance <= SHOE_RANGE) {
      this.told = true;
      feedback.news('চাইলে ঝাড়ুর বাটন চেপে জুতা ছুঁড়ে মারেন!', 4);
    }
    // Once she has begun, she goes through with it.
    if (!apa.line && !heard) return;
    this.apaWait -= dt;
    const lines = spoken('apa');
    if (this.apaWait <= 0 && apa.line < lines.length && game.speech.free(apa)) {
      this.apaWait = this.speak(apa) + BREATH;
      // The first is said to our faces; then she turns and goes.
      if (apa.line === 2) {
        apa.body.root.rotation.y = Math.PI / 2;
        apa.body.play('waddle', 0.2);
      }
    }
    if (apa.line < 2 || this.stung > 0) return;
    apa.x = Math.min(APA_GONE, apa.x + APA_PACE * dt);
    apa.body.root.position.x = apa.x;
    apa.mouth.x = apa.x;
    if (apa.x < APA_GONE || apa.line < lines.length) return;
    particles.puff(apa.x, 1.2, apa.z, 14, ['#ffffff', '#ffd9e6'], 2.4, 0.42, 0.6);
    if (game.speech.speaking(apa)) game.speech.stop();
    this.dismiss(apa);
    this.away = AWAY_FOR;
    if (heard) feedback.news('আপা হাঁটতে হাঁটতে দিল্লি চলে গেলেন!', 4);
  }
}
