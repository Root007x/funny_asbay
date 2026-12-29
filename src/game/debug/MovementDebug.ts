import * as THREE from 'three';
import { FAN } from '../ai/Escape';
import { disposeTree } from '../core/disposeTree';
import type { Game } from '../Game';
import type { StreetNpc } from '../population/StreetNpc';
import { drawLine, line, mark, put } from './drawing';
import { NpcTags } from './NpcTags';

/** Shows or hides the view. Works only where installMovementDebug() was called. */
const KEY = 'KeyG';
/** Height above the feet at which everything is drawn. */
const LIFT = 0.18;
/** The most corners of a way that are drawn. */
const CORNERS = 24;

const COLORS = {
  way: '#ffd23c',
  goal: '#ff4fa3',
  waypoint: '#ffffff',
  velocity: '#4fd8ff',
  free: '#2fd36b',
  blocked: '#ff3b30',
} as const;

/** How one person moves: the way, its end, the next corner, how fast and where to, and what they feel ahead. */
class Trail {
  readonly group = new THREE.Group();
  private readonly way = line(CORNERS + 1, COLORS.way);
  private readonly goal = mark(0.55, COLORS.goal);
  private readonly waypoint = mark(0.3, COLORS.waypoint);
  private readonly velocity = line(2, COLORS.velocity);
  private readonly feelers = [line(2, COLORS.free), line(2, COLORS.free), line(2, COLORS.free)];

  constructor() {
    this.group.add(this.way, this.goal, this.waypoint, this.velocity, ...this.feelers);
  }

  follow({ brain, character }: StreetNpc): void {
    const { escape, mover, movement } = brain.context;
    const { position: at, rotation } = character.root;
    const y = at.y + LIFT;
    const { plan, waypoint, feelers } = escape;
    const corners = plan ? plan.way.slice(plan.way.indexOf(waypoint ?? plan.to), CORNERS) : [];
    const goal = plan?.to ?? mover.target;
    this.way.visible = goal !== null;
    if (goal) drawLine(this.way, y, [at, ...(corners.length ? corners : [goal])]);
    put(this.goal, y, goal);
    put(this.waypoint, y, waypoint);

    // As long as the way of half a second.
    const ahead = (yaw: number, length: number) => ({
      x: at.x + Math.sin(yaw) * length,
      z: at.z + Math.cos(yaw) * length,
    });
    this.velocity.visible = mover.speed > 0;
    drawLine(this.velocity, y, [at, ahead(rotation.y, mover.speed / 2)]);
    const looks = [[feelers.left, FAN], [feelers.ahead, 0], [feelers.right, -FAN]]; // prettier-ignore
    this.feelers.forEach((feeler, i) => {
      const [free, aside] = looks[i];
      feeler.visible = escape.status === 'running';
      drawLine(feeler, y, [at, ahead(escape.heading + aside, Math.max(0.2, free * movement.lookAhead))]);
      feeler.material.color.set(free < 1 ? COLORS.blocked : COLORS.free);
    });
  }

  dispose(): void {
    this.group.removeFromParent();
    disposeTree(this.group);
  }
}

/**
 * Shows how everybody moves and where they run to. In the words over their heads: what they are doing, how fast they
 * are, how often they made a plan and how often they were blocked. It only reads, and nothing of it exists while it is
 * hidden.
 */
export class MovementDebug {
  private shown = false;
  private readonly trails = new Map<StreetNpc, Trail>();
  private readonly tags: NpcTags;

  constructor(
    private readonly game: Game,
    container: HTMLElement,
  ) {
    // Above the lines of the other views.
    this.tags = new NpcTags(game, container, 'moves-tag', 1.95);
  }

  toggle(): void {
    if (this.shown) this.hide();
    else this.show();
  }

  show(): void {
    this.shown = true;
    this.update();
  }

  hide(): void {
    this.shown = false;
    this.tags.clear();
    for (const trail of this.trails.values()) trail.dispose();
    this.trails.clear();
  }

  /** Call it once a frame; it does nothing while hidden. */
  update(): void {
    if (!this.shown) return;
    const { trails, game } = this;
    const { npcs } = game.population;
    for (const [npc, trail] of trails) {
      if (npcs.includes(npc)) continue;
      trail.dispose();
      trails.delete(npc);
    }
    for (const npc of npcs) {
      let trail = trails.get(npc);
      if (!trail) {
        trails.set(npc, (trail = new Trail()));
        trail.group.name = `moves of ${npc.id}`;
        game.stage.scene.add(trail.group);
      }
      trail.follow(npc);
    }
    this.tags.update(({ id, brain }) => {
      const { escape, mover } = brain.context;
      const doing = escape.status === 'none' ? mover.progress : escape.status;
      return `${id} ${doing} ${mover.speed.toFixed(1)}/s, plans ${escape.plans}, blocked ${escape.blocked}`;
    });
  }
}

/** Lets the G key show and hide the view. shown: from the start. */
export function installMovementDebug(game: Game, container: HTMLElement, shown: boolean): MovementDebug {
  const view = new MovementDebug(game, container);
  window.addEventListener('keydown', (e) => {
    if (e.code === KEY && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) view.toggle();
  });
  game.onFrame(() => view.update());
  if (shown) view.show();
  return view;
}
