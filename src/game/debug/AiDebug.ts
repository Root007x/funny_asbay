import type { AiState } from '../config/npcAi';
import type { Game } from '../Game';
import type { AiEvent } from '../population/NpcPopulation';
import type { StreetNpc } from '../population/StreetNpc';
import { NpcTags } from './NpcTags';

/** Shows or hides the view, and leads everybody through the sequence. Work only where installAiDebug() was called. */
const KEY = 'KeyB';
const SEQUENCE_KEY = 'KeyX';

/**
 * One change after another, for looking at them: only ALERT and PANIC come about by themselves. HIDE to PANIC is not in
 * the table and is refused.
 */
export const SEQUENCE: readonly AiState[] = [
  'ALERT',
  'PANIC',
  'FLEE',
  'HIDE',
  'PANIC',
  'ALERT',
  'FLEE',
  'REACT',
  'IDLE',
];
/** Seconds in each state. Less than any clip that plays once lasts. */
const HOLD = 1;

/** What happened, in words. */
function words(e: AiEvent): string {
  if (e.type === 'change') return `${e.id}: ${e.from} to ${e.to} after ${e.after.toFixed(1)} s`;
  return `${e.id}: ${e.from ?? 'nothing'} to ${e.to} refused, ${e.reason}`;
}

/**
 * Shows what is on everybody's mind: over each head their number, state, how long they have been in it and the state
 * before. Every change and every refusal goes to the console. Nothing of it exists while it is hidden.
 */
export class AiDebug {
  private stop: (() => void) | null = null;
  private readonly tags: NpcTags;
  /** How far everybody is in the sequence. */
  private readonly parts = new Map<StreetNpc, number>();

  constructor(
    private readonly game: Game,
    container: HTMLElement,
  ) {
    // Above the numbers of the population's view.
    this.tags = new NpcTags(game, container, 'ai-tag', 0.95);
  }

  get shown(): boolean {
    return this.stop !== null;
  }

  toggle(): void {
    if (this.shown) this.hide();
    else this.show();
  }

  show(): void {
    this.stop ??= this.game.population.onState((e) => console.log(`[ai] ${words(e)}`));
    this.update();
  }

  hide(): void {
    this.stop?.();
    this.stop = null;
    this.tags.clear();
  }

  /** Leads everybody who is out through the sequence, each in their own time. Meanwhile they do not notice the player. */
  play(): void {
    for (const npc of this.game.population.npcs) {
      this.parts.set(npc, 0);
      npc.brain.context.senses.attentive = false;
    }
  }

  /** Call it once a frame. */
  update(): void {
    for (const [npc, part] of this.parts) this.lead(npc, part);
    if (!this.shown) return;
    this.tags.update(({ id, brain: { state, elapsed, previous } }) => {
      return `${id} ${state} ${elapsed.toFixed(1)}${previous ? ` (${previous})` : ''}`;
    });
  }

  private lead(npc: StreetNpc, part: number): void {
    const { brain } = npc;
    if (npc.life !== 'ACTIVE' || part >= SEQUENCE.length) {
      this.parts.delete(npc);
      brain.context.senses.attentive = true;
      return;
    }
    // A reaction finds its own way back; that is a part of what there is to see.
    if (brain.elapsed >= HOLD && brain.state !== 'REACT') {
      brain.request(SEQUENCE[part]);
      this.parts.set(npc, part + 1);
    }
  }
}

/** Lets the B key show and hide the view and the X key start the sequence. shown: from the start. */
export function installAiDebug(game: Game, container: HTMLElement, shown: boolean): AiDebug {
  const view = new AiDebug(game, container);
  window.addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === KEY) view.toggle();
    if (e.code === SEQUENCE_KEY) view.play();
  });
  game.onFrame(() => view.update());
  if (shown) view.show();
  return view;
}
