import { NPC_DEFINITIONS, NPC_IDS } from '../characters/npc/definitions';
import type { Personality } from '../characters/npc/types';
import { PERSONALITIES, PERSONALITY_IDS } from '../config/npcPersonality';
import type { Game } from '../Game';
import type { StreetNpc } from '../population/StreetNpc';
import { NpcTags } from './NpcTags';

/** Shows or hides the view, and brings the next personality. Work only where installPersonalityDebug() was called. */
const KEY = 'KeyH';
const NEXT_KEY = 'KeyT';
/** So far from the player they are put, and for so many seconds they do not notice them. */
const AWAY = 6;
const AT_EASE = 6;
/** And so far from everybody else. */
const ROOM = 1.5;
/** Where else to try when there is no room ahead, in radians from there. */
const ROUND = [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 2, -2, Math.PI];

/**
 * Shows how everybody carries themselves: over each head their number, personality, state, clip, how fast it plays, how
 * fast they move, their face, and their gesture if they make one. Nothing of it exists while it is hidden.
 */
export class PersonalityDebug {
  private visible = false;
  private readonly tags: NpcTags;
  /** Who was brought before the player, and when they may notice. */
  private readonly guests = new Map<StreetNpc, number>();
  private turn = 0;

  constructor(
    private readonly game: Game,
    container: HTMLElement,
  ) {
    // Above the words about how they move.
    this.tags = new NpcTags(game, container, 'manners-tag', 2.45);
  }

  toggle(): void {
    if (this.visible) this.hide();
    else this.show();
  }

  show(): void {
    this.visible = true;
    this.update();
  }

  hide(): void {
    this.visible = false;
    this.tags.clear();
  }

  /** Brings the next of the six before the player. */
  next(): StreetNpc | null {
    return this.bring(PERSONALITY_IDS[this.turn++ % PERSONALITY_IDS.length]);
  }

  /**
   * Puts somebody of a personality a few steps ahead of the player. They stand about for a while, and only then notice
   * who is there. null if nobody could come out or there is no room.
   */
  bring(id: Personality): StreetNpc | null {
    const { population, player, cameraRig, street } = this.game;
    const mine = (n: StreetNpc) => n.brain.context.manners.profile.id === id;
    const kind = NPC_IDS.find((name) => NPC_DEFINITIONS[name].personality === id);
    let npc = population.npcs.find((n) => mine(n) && !this.guests.has(n)) ?? population.npcs.find(mine);
    if (!npc && population.size >= population.config.maximum) population.remove(population.npcs[0].id);
    npc ??= population.spawn(kind) ?? undefined;
    const ahead = cameraRig.heading;
    const taken = (x: number, z: number) =>
      population.npcs.some((n) => n !== npc && Math.hypot(n.body.x - x, n.body.z - z) < ROOM);
    const place = ROUND.map((round) => ({
      x: player.x - Math.sin(ahead + round) * AWAY,
      z: player.z - Math.cos(ahead + round) * AWAY,
    })).find(({ x, z }) => !street.collision.solidAt(x, z, 0.6) && !taken(x, z));
    if (!npc || !place) return null;
    const { x, z } = place;
    const y = street.collision.floorAt(x, z);
    const yaw = Math.atan2(player.x - x, player.z - z);
    const { brain, body } = npc;
    brain.context.senses.attentive = false;
    if (brain.state !== 'IDLE') brain.request('IDLE');
    brain.context.mover.stop();
    brain.followRoute([]);
    Object.assign(body, { x, z, px: x, pz: z, y, py: y, yaw, pyaw: yaw });
    this.guests.set(npc, population.time + AT_EASE);
    console.log(`[manners] ${npc.id}: ${id}, ${PERSONALITIES[id].displayName}`);
    return npc;
  }

  /** Call it once a frame. */
  update(): void {
    const { time } = this.game.population;
    for (const [npc, until] of this.guests) {
      if (npc.life === 'ACTIVE' && time < until) continue;
      npc.brain.context.senses.attentive = true;
      this.guests.delete(npc);
    }
    if (!this.visible) return;
    this.tags.update(({ id, character, brain }) => {
      const { animation, state, expression, face, body } = character;
      const { manners, mover } = brain.context;
      return [
        ...[id, manners.profile.id, brain.state, state, `x${animation.playback.toFixed(2)}`],
        ...[`${mover.speed.toFixed(1)}/s`, expression ?? face, body.gesture && `(${body.gesture})`],
      ]
        .filter(Boolean)
        .join(' ');
    });
  }
}

/** Lets the H key show and hide the view and the T key bring the next personality. shown: from the start. */
export function installPersonalityDebug(game: Game, container: HTMLElement, shown: boolean): PersonalityDebug {
  const view = new PersonalityDebug(game, container);
  window.addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === KEY) view.toggle();
    if (e.code === NEXT_KEY) view.next();
  });
  game.onFrame(() => view.update());
  if (shown) view.show();
  return view;
}
