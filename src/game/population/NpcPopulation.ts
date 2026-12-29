import type * as THREE from 'three';
import { EscapePlanner } from '../ai/EscapePlanner';
import { HidingPlanner } from '../ai/HidingPlanner';
import type { LineOfSight } from '../ai/LineOfSight';
import type { NpcBody } from '../ai/NpcMover';
import type { PlayerPlace, SenseEvent } from '../ai/NpcSenses';
import type { Change, Refusal } from '../ai/StateMachine';
import type { NpcId } from '../characters/npc/types';
import { npcAiConfig, type AiState, type NpcAiConfig } from '../config/npcAi';
import type { PopulationConfig } from '../config/population';
import type { Point } from '../core/math';
import { mulberry, type Rng } from '../core/random';
import { CoverRegistry } from '../world/cover/CoverRegistry';
import type { NpcFactory, Surroundings } from './NpcFactory';
import type { Misses, SpawnPlaces } from './SpawnPlaces';
import type { StreetNpc } from './StreetNpc';

/** What the population may know of the game around it. It changes nothing there except the scene. */
export interface PopulationHost {
  readonly scene: THREE.Object3D;
  /** Whoever the population is there for: people come and go by where they are. */
  player(): Point;
  /** The same player as somebody to notice, or null while they are not on the street. */
  target(): Readonly<PlayerPlace> | null;
  /** What people cannot see through. */
  readonly sight: LineOfSight;
  /** What they can hide behind. Without it nobody hides. */
  readonly covers?: CoverRegistry;
  /** Other people it must not stand on. */
  others(): readonly Point[];
  /** Whether the player might see what happens at a place. */
  sees(at: Point): boolean;
}

export type PopulationEvent =
  | { type: 'spawn'; id: string; kind: NpcId; zone: string; x: number; z: number }
  /** asked: somebody called despawn() or remove(). */
  | { type: 'despawn'; id: string; reason: 'far' | 'asked' }
  /** full: the maximum is reached. character: none is ready and allowed. place: no free one was found; see misses. */
  | { type: 'failed'; reason: 'full' | 'character' | 'place'; misses?: Misses };

/** Somebody's mind has changed, or was asked for a change that is not allowed. */
export type AiEvent =
  ({ type: 'change'; id: string } & Change<AiState>) | ({ type: 'refused'; id: string } & Refusal<AiState>);

export interface PopulationStats {
  active: number;
  maximum: number;
  spawned: number;
  despawned: number;
  failed: number;
  /** How many stand in each zone, for those that have any. */
  zones: ReadonlyMap<string, number>;
  variants: ReadonlyMap<NpcId, number>;
}

/**
 * The people who stand about in the street: how many there are, who comes, where, and who goes. Each has a mind of their
 * own, an NpcBrain, which is asked once in every step from here.
 * It takes its chances from a generator of its own and only reads from the chase, so it cannot change a recorded run.
 */
export class NpcPopulation {
  private readonly people = new Map<string, StreetNpc>();
  private readonly listeners = new Set<(event: PopulationEvent) => void>();
  private readonly stateListeners = new Set<(event: AiEvent) => void>();
  private readonly senseListeners = new Set<(event: SenseEvent) => void>();
  /** Works out ways to escape, for everybody. */
  readonly planner: EscapePlanner;
  /** What they can hide behind, who hides where, and what chooses for them. */
  readonly covers: CoverRegistry;
  readonly hider: HidingPlanner;
  private readonly around: Surroundings;
  /** Where people who are not of the population stand, in this step. */
  private strangers: readonly Point[] = [];
  private random: Rng = mulberry(0);
  /** Counts the starts, so that one that was called off is recognised. */
  private session = 0;
  private opened = false;
  private clock = 0;
  private disposed = false;
  /** Those who were asked for and have not come yet. */
  private wanted = 0;
  private nextSpawn = 0;
  private nextSweep = 0;
  private readonly totals = { spawned: 0, despawned: 0, failed: 0 };

  constructor(
    private readonly host: PopulationHost,
    private readonly factory: NpcFactory,
    readonly places: SpawnPlaces,
    readonly config: Readonly<PopulationConfig>,
    /** How the minds work. */
    readonly ai: Readonly<NpcAiConfig> = npcAiConfig(),
  ) {
    this.planner = new EscapePlanner(places.ground);
    this.covers = host.covers ?? new CoverRegistry();
    this.hider = new HidingPlanner(this.covers, this.planner, host.sight, ai.hiding);
    this.around = {
      config: ai,
      collision: places.ground.collision,
      ...{ planner: this.planner, covers: this.covers, hider: this.hider },
      player: () => host.target(),
      sight: host.sight,
      clock: () => this.clock,
      inTheWay: (body) => this.inTheWay(body),
      neighbours: (body, within, into) => this.neighbours(body, within, into),
      changed: (id, change) => {
        this.settle(id, change);
        this.tellState({ type: 'change', id, ...change });
      },
      refused: (id, refusal) => this.tellState({ type: 'refused', id, ...refusal }),
      sensed: (event) => this.tellSense(event),
    };
  }

  /** Whether people come by themselves: from the end of initialize() until clear(). */
  get open(): boolean {
    return this.opened;
  }

  /** Seconds since the last initialize(). */
  get time(): number {
    return this.clock;
  }

  /** Everybody who is out and not about to go. A new list each time. */
  get npcs(): StreetNpc[] {
    return [...this.people.values()].filter((n) => n.life === 'ACTIVE');
  }

  get count(): number {
    let count = 0;
    for (const { life } of this.people.values()) if (life === 'ACTIVE') count++;
    return count;
  }

  /** Counts also those who are about to go. This is what must not pass the maximum. */
  get size(): number {
    return this.people.size;
  }

  byId(id: string): StreetNpc | undefined {
    return this.people.get(id);
  }

  /** Loads the models without bringing anybody out, so that a later start need not wait. */
  async preload(): Promise<void> {
    if (!this.disposed && this.config.maximum) await this.load();
  }

  /**
   * Starts over: empties the street, loads what is missing, and lets the first people come with the next steps.
   * clear(), dispose() or another start call it off.
   */
  async initialize(): Promise<void> {
    this.clear();
    if (this.disposed || !this.config.maximum) return;
    const { session } = this;
    // Whoever cannot be loaded has been warned about, and stays at home.
    const ready = await this.load();
    if (session !== this.session || !ready) return;
    const { seed, initial, interval, sweepEvery } = this.config;
    this.random = mulberry(seed ?? Date.now());
    this.opened = true;
    this.clock = 0;
    this.wanted = initial;
    this.nextSpawn = interval;
    this.nextSweep = sweepEvery;
  }

  /** Brings somebody out now, if there is room. kind: only this one. */
  spawn(kind?: NpcId): StreetNpc | null {
    return this.bringOut(false, kind);
  }

  /** Lets several come, a few in each step. Gives how many there is room for; one who finds no place stays away. */
  spawnMany(count: number): number {
    if (!this.opened) return 0;
    const room = Math.max(0, this.config.maximum - this.size - this.wanted);
    const more = Math.min(Math.max(0, Math.floor(count)), room);
    this.wanted += more;
    return more;
  }

  /** Lets somebody go with the next step. False if they are not out. */
  despawn(id: string): boolean {
    return this.sendHome(this.people.get(id), 'asked');
  }

  /** Takes somebody away at once. False if they are not out. */
  remove(id: string): boolean {
    const npc = this.people.get(id);
    if (!npc || !this.sendHome(npc, 'asked')) return false;
    this.finish(npc);
    return true;
  }

  /** Call it in every step of the game. */
  update(dt: number): void {
    if (!this.opened) return;
    this.clock += dt;
    this.strangers = this.host.others();
    for (const npc of this.people.values()) {
      if (npc.life === 'DESPAWNING') this.finish(npc);
      else npc.update(dt);
    }
    this.nextSweep -= dt;
    if (this.nextSweep <= 0) {
      this.nextSweep = this.config.sweepEvery;
      this.sweep();
    }
    if (this.wanted) this.letCome();
    else this.maintain(dt);
  }

  /** Calls back for everybody who comes, goes or cannot come. Call the result to stop. */
  on(listener: (event: PopulationEvent) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Calls back whenever the mind of anybody changes, or refuses to. Call the result to stop. */
  onState(listener: (event: AiEvent) => void): () => void {
    this.stateListeners.add(listener);
    return () => this.stateListeners.delete(listener);
  }

  /** Calls back for what anybody notices of the player. Call the result to stop. */
  onSense(listener: (event: SenseEvent) => void): () => void {
    this.senseListeners.add(listener);
    return () => this.senseListeners.delete(listener);
  }

  /** Puts everybody between their last two steps. alpha: how far. */
  draw(alpha: number): void {
    for (const npc of this.people.values()) npc.draw(alpha);
  }

  stats(): PopulationStats {
    const { count, totals, config } = this;
    return { active: count, maximum: config.maximum, ...totals, ...this.census() };
  }

  /** Empties the street. Nobody comes until the next initialize(). */
  clear(): void {
    this.session++;
    this.opened = false;
    this.wanted = 0;
    for (const npc of this.people.values()) this.finish(npc);
  }

  /** Call it before NpcAssets.dispose(). */
  dispose(): void {
    this.disposed = true;
    this.clear();
    this.listeners.clear();
    this.stateListeners.clear();
    this.senseListeners.clear();
  }

  // ---- Private

  private load(): Promise<number> {
    return this.factory.load(() => !this.disposed);
  }

  /** Those who were asked for. The player has not looked round yet, or whoever asked wants them now. */
  private letCome(): void {
    const { perStep } = this.config;
    for (let i = 0; i < perStep && this.wanted > 0; i++) {
      this.wanted--;
      this.bringOut(false);
    }
  }

  /** Replaces those who are gone. */
  private maintain(dt: number): void {
    const { interval, minimum, target, perStep } = this.config;
    this.nextSpawn -= dt;
    if (this.nextSpawn > 0) return;
    this.nextSpawn = interval;
    const missing = target - this.size;
    if (missing <= 0) return;
    const batch = this.size < minimum ? Math.min(perStep, missing) : 1;
    for (let i = 0; i < batch; i++) this.bringOut(true);
  }

  private sweep(): void {
    const { despawnAt, protection } = this.config;
    const player = this.host.player();
    for (const npc of this.people.values()) {
      const { x, z } = npc.body;
      const distance = Math.hypot(x - player.x, z - player.z);
      this.detail(npc, distance);
      if (distance > despawnAt && npc.age >= protection && !this.host.sees({ x, z })) this.sendHome(npc, 'far');
    }
  }

  /** How much is spent on somebody so far away. */
  private detail(npc: StreetNpc, distance: number): void {
    const { detailWithin, farSteps, unseenSteps } = this.config;
    const near = distance < detailWithin;
    npc.character.outlined = near;
    // Close behind the camera their shadows may still be in the picture.
    npc.every = near ? 1 : this.host.sees(npc.body) ? farSteps : unseenSteps;
  }

  /** unseen: only where the player does not look. */
  private bringOut(unseen: boolean, kind?: NpcId): StreetNpc | null {
    const { host, factory, config, random } = this;
    if (!this.opened) return null;
    if (this.size >= config.maximum) return this.fail('full');
    const { zones, variants } = this.census();
    const allowed = kind === undefined || (factory.ready(kind) && (variants.get(kind) ?? 0) < config.perVariant);
    const chosen = allowed ? (kind ?? factory.choose(variants, config.perVariant, random)) : null;
    if (!chosen) return this.fail('character');
    const player = host.player();
    const { place, misses } = this.places.find(
      {
        player,
        others: [...host.others(), ...[...this.people.values()].map((n) => n.body)],
        standing: zones,
        unseen: unseen ? (at) => !host.sees(at) : null,
      },
      config,
      random,
    );
    if (!place) return this.fail('place', misses);

    let npc: StreetNpc | null = null;
    try {
      npc = factory.make(chosen, place, random, this.around);
      this.detail(npc, Math.hypot(place.x - player.x, place.z - player.z));
      host.scene.add(npc.character.root);
    } catch (error) {
      if (npc) factory.takeBack(npc);
      console.warn(`"${chosen}" could not come out on the street.`, error);
      return this.fail('character');
    }
    // Only now is there somebody to speak of.
    npc.brain.followRoute(this.places.route(place, this.ai, npc.brain.context.random));
    npc.advance('ACTIVE');
    this.people.set(npc.id, npc);
    this.totals.spawned++;
    this.tell({ type: 'spawn', id: npc.id, kind: chosen, zone: place.zone, x: place.x, z: place.z });
    return npc;
  }

  private sendHome(npc: StreetNpc | undefined, reason: 'far' | 'asked'): boolean {
    if (!npc?.advance('DESPAWNING')) return false;
    this.totals.despawned++;
    this.tell({ type: 'despawn', id: npc.id, reason });
    return true;
  }

  private finish(npc: StreetNpc): void {
    this.people.delete(npc.id);
    this.factory.takeBack(npc);
  }

  private fail(reason: 'full' | 'character' | 'place', misses?: Misses): null {
    this.totals.failed++;
    this.tell({ type: 'failed', reason, ...(misses && { misses }) });
    return null;
  }

  private tell(event: PopulationEvent): void {
    for (const listener of this.listeners) listener(event);
  }

  private tellState(event: AiEvent): void {
    for (const listener of this.stateListeners) listener(event);
  }

  private tellSense(event: SenseEvent): void {
    for (const listener of this.senseListeners) listener(event);
  }

  /** Whether somebody of the population stands close ahead of a body. */
  private inTheWay(body: NpcBody): boolean {
    const [aheadX, aheadZ] = [Math.sin(body.yaw), Math.cos(body.yaw)];
    for (const { body: other } of this.people.values()) {
      if (other === body) continue;
      const [dx, dz] = [other.x - body.x, other.z - body.z];
      const distance = Math.hypot(dx, dz);
      if (distance < this.ai.personalSpace && dx * aheadX + dz * aheadZ > distance * 0.5) return true;
    }
    return false;
  }

  /** Fills a list with everybody else, of the chase as well, who is within a distance of a body. */
  private neighbours(body: NpcBody, within: number, into: Readonly<Point>[]): void {
    into.length = 0;
    const note = (o: Readonly<Point>) => Math.hypot(o.x - body.x, o.z - body.z) < within && into.push(o);
    for (const { body: other } of this.people.values()) if (other !== body) note(other);
    for (const stranger of this.strangers) note(stranger);
  }

  /** Whoever has run away goes for walks where they are now. The old ways may be on the other side of a house. */
  private settle(id: string, { from, to }: Change<AiState>): void {
    const npc = this.people.get(id);
    if (to !== 'IDLE' || !npc || (from !== 'FLEE' && from !== 'HIDE')) return;
    const { body, place, brain } = npc;
    brain.followRoute(this.places.route({ ...place, x: body.x, z: body.z }, this.ai, brain.context.random));
  }

  /** Who is where. Those about to go still take up their place. */
  private census(): Pick<PopulationStats, 'zones' | 'variants'> {
    const zones = new Map<string, number>();
    const variants = new Map<NpcId, number>();
    for (const { place, character } of this.people.values()) {
      const { id } = character.definition;
      zones.set(place.zone, (zones.get(place.zone) ?? 0) + 1);
      variants.set(id, (variants.get(id) ?? 0) + 1);
    }
    return { zones, variants };
  }
}
