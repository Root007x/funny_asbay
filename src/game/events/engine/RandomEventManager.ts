import type { Tune } from '../../config/tuning';
import type { Rng } from '../../core/random';
import type { RoleLines } from '../../dialogue/eventLines';
import type { Solid } from '../../world/types';
import type { AnyEventDefinition, EventActor, EventGoal, EventId } from '../types';
import { DialogueManager } from './DialogueManager';
import { EventCooldownManager } from './EventCooldownManager';
import { EventRewardManager } from './EventRewardManager';
import { EventRun, OUTRO_SECONDS } from './EventRun';
import { EventStateMachine } from './EventStateMachine';
import type { EventWorld } from './EventWorld';

/** Seconds an event is announced before its clock starts. */
const ANNOUNCE_SECONDS = 2.6;
/** The least quiet time after an event, in seconds. */
const BREATHER = 5;

const NOBODY: readonly EventActor[] = [];
const NOTHING: readonly Solid[] = [];

/** Runs one event at a time. */
export class RandomEventManager {
  readonly cooldown: EventCooldownManager<EventId>;
  readonly machine = new EventStateMachine();
  /** The event that is playing, if any. */
  now: EventRun | null = null;

  private readonly reward: EventRewardManager;
  private readonly talk: DialogueManager;
  private readonly defs: ReadonlyMap<string, AnyEventDefinition>;

  constructor(
    private readonly world: EventWorld,
    definitions: readonly AnyEventDefinition[],
    lines: Readonly<Record<string, RoleLines>>,
    private readonly tune: Tune,
    rand: Rng,
  ) {
    this.defs = new Map(definitions.map((d) => [d.id, d]));
    this.cooldown = new EventCooldownManager(
      definitions.map((d) => d.id),
      tune,
      rand,
    );
    this.reward = new EventRewardManager(tune);
    this.talk = new DialogueManager(lines, rand);
  }

  get actors(): readonly EventActor[] {
    return this.now?.actors ?? NOBODY;
  }

  get solids(): readonly Solid[] {
    return this.now?.solids ?? NOTHING;
  }

  /** Where the player should go next, or null. */
  get goal(): EventGoal | null {
    return this.now?.live ? this.now.def.goal(this.now) : null;
  }

  has(id: string): boolean {
    return this.defs.has(id);
  }

  reset(): void {
    this.clean();
    this.machine.drop();
    this.cooldown.reset();
    this.reward.reset();
  }

  /** Starts an event now. False when another one is playing, or when there is no such event. */
  start(id: string): boolean {
    const def = this.defs.get(id);
    if (!def || this.machine.phase !== 'idle') return false;
    this.cooldown.used(def.id);
    this.cooldown.rewind();
    const { world, tune, talk, machine } = this;
    const run: EventRun = new EventRun({ world, tune, talk, machine }, def);
    this.now = run;
    machine.go('announce');
    const data: unknown = def.setup(run as EventRun<undefined>);
    run.data = data;
    world.announced(run);
    return true;
  }

  update(dt: number): void {
    const { machine, now } = this;
    const due = this.cooldown.tick(dt);
    machine.t += dt;
    if (!now) {
      if (due) this.start(this.cooldown.choose());
      return;
    }
    now.t += dt;
    if (machine.phase === 'announce' && machine.t >= ANNOUNCE_SECONDS) machine.go('active');
    if (now.live) now.left -= dt;
    now.step(dt);
    if (now.live && now.done >= now.need) this.finish(now, true);
    else if (now.live && now.left <= 0) this.finish(now, false);
    else if (machine.over && machine.t >= OUTRO_SECONDS) {
      machine.go('idle');
      this.clean();
      this.cooldown.wait = Math.max(this.cooldown.wait, BREATHER);
    }
  }

  /** The player swung the broom. */
  swing(): void {
    if (this.now?.live) this.now.def.swing?.(this.now);
  }

  private finish(run: EventRun, won: boolean): void {
    const reward = this.reward.award(won, run.left / run.limit);
    this.machine.go(won ? 'won' : 'lost');
    if (won) run.def.win?.(run);
    else run.def.lose?.(run);
    this.world.finished(run, won, reward);
  }

  private clean(): void {
    this.now?.clear();
    this.now = null;
  }
}
