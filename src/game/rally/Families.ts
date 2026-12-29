import * as THREE from 'three';
import { nameTag } from '../characters/nameTag';
import type { Person } from '../characters/Person';
import type { GameContext } from '../core/context';
import { toBengali } from '../core/math';
import { LEADERS } from '../dialogue/leaders';
import type { Speaker } from '../effects/SpeechBubbles';

type Member = 'abba' | 'amma' | 'khoka';

/** Who is out together: three of them, or two. */
const HOUSEHOLDS: readonly (readonly Member[])[] = [
  ['abba', 'khoka', 'amma'],
  ['amma', 'khoka'],
  ['abba', 'amma'],
];
/** Open ground, well apart from the stages. */
const SPOTS = [
  [1, 8.4],
  [30, -4.5],
  [18, 8],
  [-30, -13],
  [12, 19],
  [-24, 4],
  [-17, -5],
  [27, 18],
] as const;
/** Families out at once. */
const AT_ONCE = 2;
/** How near the player hands the card over. */
const NEAR = 3.2;
/** Seconds the card flies, the family is glad, and until another one comes. */
const FLIGHT = 0.7;
const GLAD = 4.5;
const AGAIN = 7;
/** No family appears nearer to the player than this. */
const AWAY = 14;
const PRIZE = 25;
const CHILD = 0.62;

interface Family {
  who: readonly Member[];
  bodies: Person[];
  x: number;
  z: number;
  spot: number;
  /** Seconds since the card left the hero's hand; negative while they wait. */
  given: number;
  thanked: boolean;
  speaker: Speaker;
  label: THREE.Sprite | null;
}

/** Families that stand about. Whoever runs past one gives it a family card. */
export class Families {
  private out: Family[] = [];
  /** Seconds until each family that left is replaced. */
  private due: number[] = [];
  private nextSpot = 0;
  private households = 0;
  /** Cards handed out this run. */
  private cards = 0;
  private card: THREE.Sprite | null = null;
  private readonly hero: Speaker = { kind: 'player', bubble: null, mouth: new THREE.Vector3() };

  constructor(
    private readonly game: GameContext,
    private readonly scene: THREE.Scene,
  ) {}

  enter(): void {
    this.leave();
    this.card ??= nameTag('ফ্যামিলি কার্ড', '#ffe27a');
    for (let i = 0; i < AT_ONCE; i++) this.arrive();
  }

  leave(): void {
    for (const family of this.out) this.dismiss(family);
    if (this.card) this.scene.remove(this.card);
    this.out = [];
    this.due = [];
    this.nextSpot = this.households = this.cards = 0;
  }

  step(dt: number): void {
    const { player, particles } = this.game;
    this.due = this.due.map((d) => d - dt);
    for (const late of this.due.filter((d) => d <= 0)) {
      this.due.splice(this.due.indexOf(late), 1);
      this.arrive();
    }
    for (const family of [...this.out]) {
      for (const [i, body] of family.bodies.entries()) {
        body.root.rotation.y = Math.atan2(player.x - body.root.position.x, player.z - body.root.position.z);
        body.root.scale.setScalar(family.who[i] === 'khoka' ? CHILD : 1);
        body.update(dt);
      }
      if (family.given < 0) {
        if (Math.hypot(player.x - family.x, player.z - family.z) < NEAR) this.give(family);
        continue;
      }
      family.given += dt;
      this.fly(family);
      if (family.given >= FLIGHT && !family.thanked) this.thank(family);
      if (family.given < FLIGHT + GLAD) continue;
      particles.puff(family.x, 0.8, family.z, 14, ['#ffffff', '#ffe27a'], 2.4, 0.4, 0.55);
      this.dismiss(family);
      this.out.splice(this.out.indexOf(family), 1);
      this.due.push(AGAIN);
    }
  }

  /** The next household takes the next free spot away from the player. */
  private arrive(): void {
    const { player, people, nav } = this.game;
    for (let tried = 0; tried < SPOTS.length; tried++) {
      const spot = this.nextSpot++ % SPOTS.length;
      const [x, z] = SPOTS[spot];
      if (this.out.some((f) => f.spot === spot) || nav.blocked(x, z) || Math.hypot(player.x - x, player.z - z) < AWAY)
        continue;
      const who = HOUSEHOLDS[this.households++ % HOUSEHOLDS.length];
      const bodies = who.map((kind, i) => {
        const body = people.borrow(kind);
        body.root.position.set(x + (i - (who.length - 1) / 2) * 0.95, 0, z);
        body.play('idle', 0);
        body.mood('innocent');
        return body;
      });
      const speaker: Speaker = { kind: who[0], bubble: null, mouth: new THREE.Vector3(x, 2.9, z) };
      const label = nameTag('পরিবার', '#ffffff');
      if (label) {
        label.position.set(x, 3.1, z);
        this.scene.add(label);
      }
      this.out.push({ who, bodies, x, z, spot, given: -1, thanked: false, speaker, label });
      return;
    }
    this.due.push(AGAIN);
  }

  private give(family: Family): void {
    const { player } = this.game;
    family.given = 0;
    this.hero.mouth.set(player.x, player.y + player.person.height + 0.4, player.z);
    this.game.say(this.hero, LEADERS.card.lines[0], 1.6);
    if (this.card) this.scene.add(this.card);
  }

  /** The card goes from the hero's hand to the family in an arc. */
  private fly(family: Family): void {
    if (!this.card || family.thanked) return;
    const { player } = this.game;
    const share = Math.min(1, family.given / FLIGHT);
    this.card.position.set(
      player.x + (family.x - player.x) * share,
      1.6 + Math.sin(share * Math.PI) * 1.4,
      player.z + (family.z - player.z) * share,
    );
  }

  private thank(family: Family): void {
    const { particles, feedback, sound } = this.game;
    family.thanked = true;
    this.cards++;
    if (this.card) this.scene.remove(this.card);
    for (const body of family.bodies) {
      body.play('cheer', 0.1);
      body.mood('happy');
    }
    // They have their own line: the father if he is there, else the mother, and the child now and then.
    const kind = this.cards % 3 === 0 && family.who.includes('khoka') ? 'khoka' : family.who[0];
    family.speaker.kind = kind;
    this.game.say(family.speaker, LEADERS[kind].lines[0], 2.6);
    this.game.addScore(PRIZE);
    sound.prize();
    particles.puff(family.x, 2.2, family.z, 16, ['#ffe27a', '#ff6b7d', '#7be0ff'], 3.4, 0.16, 0.8, 7);
    feedback.news(`ফ্যামিলি কার্ড পেলো ${toBengali(this.cards)}টা পরিবার! +${toBengali(PRIZE)}`, 3.5);
  }

  /** Spares the drawing of those too far off to matter. */
  cull(seen: (body: Person) => boolean): void {
    for (const family of this.out) for (const body of family.bodies) body.hidden = !seen(body);
  }

  private dismiss(family: Family): void {
    for (const body of family.bodies) {
      body.hidden = false;
      body.root.scale.setScalar(1);
      this.game.people.giveBack(body);
    }
    if (family.label) this.scene.remove(family.label);
  }
}
