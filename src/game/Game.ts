import type * as THREE from 'three';
import { LineOfSight } from './ai/LineOfSight';
import { CAST } from './characters/cast';
import { ModelLoader } from './assets/ModelLoader';
import { PersonPool } from './characters/PersonPool';
import { NpcAssets } from './characters/npc/NpcAssets';
import { lacks, PLAYER_MODEL, playerFigure } from './characters/playerModel';
import { SoundSystem } from './audio/SoundSystem';
import { crowdOf, populationConfig } from './config/population';
import { DEFAULT_SEED, tune } from './config/tuning';
import { CameraRig } from './core/CameraRig';
import type { GameContext, LogEntry, SceneName } from './core/context';
import { GameLoop, STEP } from './core/GameLoop';
import { HudPresenter } from './core/HudPresenter';
import type { LaunchOptions } from './core/launchOptions';
import { lerp, lerpAngle, type Moving } from './core/math';
import { mulberry, SeededRandom } from './core/random';
import { Feedback, newRun, type RunState } from './core/RunState';
import { settings, type VolumeKey } from './core/settings';
import { Stage } from './core/Stage';
import { EVENT_LINES } from './dialogue/eventLines';
import { BroomSweep } from './effects/BroomSweep';
import { Sandals } from './effects/Sandals';
import { loadSculptedHeads } from './characters/sculptedHeads';
import { Rallies } from './rally/Rallies';
import { BroomTrail } from './effects/BroomTrail';
import { Particles } from './effects/Particles';
import { SpeechBubbles, type ScreenBox, type Speaker } from './effects/SpeechBubbles';
import { Speech, type Heed } from './dialogue/Speech';
import { LEADERS } from './dialogue/leaders';
import { createEventWorld } from './events/createEventWorld';
import { EVENT_DEFINITIONS } from './events/definitions';
import { RandomEventManager } from './events/engine/RandomEventManager';
import { stockEventProps } from './events/props';
import type { PropStock } from './events/props/PropKit';
import type { Prop } from './events/props/types';
import { InputController } from './input/InputController';
import { Crowd } from './npc/Crowd';
import { PLAYER_RADIUS } from './player/movement';
import { Player, PLAYER_START } from './player/Player';
import { Families } from './rally/Families';
import type { Person } from './characters/Person';
import { disposeNameTags } from './characters/nameTag';
import { NpcFactory } from './population/NpcFactory';
import { NpcPopulation } from './population/NpcPopulation';
import { inSight } from './population/sight';
import { SpawnPlaces } from './population/SpawnPlaces';
import { FiguresScene } from './scenes/FiguresScene';
import { PauseScene } from './scenes/PauseScene';
import { PlayScene } from './scenes/PlayScene';
import { TitleScene } from './scenes/TitleScene';
import { IntroScene } from './scenes/IntroScene';
import type { GameScene } from './scenes/types';
import { buildStreet, type Street } from './world/buildStreet';
import { FONT_FAMILY } from './world/fonts';
import { NavGrid } from './world/NavGrid';
import { AREAS, hullOf } from './world/areas';
import { CoverRegistry } from './world/cover/CoverRegistry';
import { COVER_POINTS } from './world/cover/coverPoints';
import { findCovers, type CoverSource } from './world/cover/findCovers';
import { VisitingCovers } from './world/cover/VisitingCovers';
import { EventBlockers } from './world/sightBlockers';
import { SPAWN_ZONES } from './world/spawnZones';
import { createGameStore, type FrameValues, type GameStore } from '../store/gameStore';

/** Decoration has its own chances, so puffs and paint never change the chase. */
const DECOR_SEED = 99;
/** Nobody waits longer than this for the player's model. It can still come later, in the middle of the game. */
const MODEL_PATIENCE = 8000;

export interface GameHosts {
  /** Holds the canvas. */
  stage: HTMLElement;
  /** Holds the speech bubbles, above the canvas and below the interface. */
  bubbles: HTMLElement;
}

/** The parts of the interface that speech bubbles must not cover. */
export interface InterfaceLayout {
  eventCard: ScreenBox | null;
  ribbon: ScreenBox | null;
  /** The right edge of the title card on a wide screen. */
  titleRight: number | null;
}

/** People farther from the camera than this are not drawn. */
const PEOPLE_SEEN = 23;

/**
 * The whole game, apart from its interface. It owns the systems, the scenes and the loop.
 * React reads `store` and calls the public methods; the game never imports React.
 */
export class Game implements GameContext {
  readonly store: GameStore;
  readonly layout: InterfaceLayout = { eventCard: null, ribbon: null, titleRight: null };

  readonly stage: Stage;
  readonly random: SeededRandom;
  readonly street: Street;
  readonly nav: NavGrid;
  /** What the street characters can see past, and what not. */
  readonly sight = new LineOfSight();
  /** What the people who stand about can hide behind. */
  readonly covers: CoverRegistry;
  private readonly visitingCovers: VisitingCovers;
  readonly input: InputController;
  readonly people: PersonPool;
  readonly models = new ModelLoader();
  /** The models of the street characters. They are loaded once the player's own is here. */
  readonly npcAssets: NpcAssets;
  readonly particles: Particles;
  readonly bubbles: SpeechBubbles;
  readonly speech: Speech;
  readonly events: RandomEventManager;
  readonly props: PropStock;
  readonly cameraRig = new CameraRig();
  readonly sound = new SoundSystem();
  readonly feedback = new Feedback();
  readonly player: Player = new Player(this);
  readonly crowd: Crowd = new Crowd(this);
  readonly population: NpcPopulation;
  readonly rallies: Rallies = new Rallies(this);
  readonly families: Families;
  readonly sandals: Sandals;
  readonly log: LogEntry[] = [];
  run: RunState = newRun(settings.best);

  private scene: SceneName = 'title';
  private disposed = false;
  /** The start was asked for before the player's model was here. */
  private startWanted: 'start' | 'broadcast' | null = null;
  private readonly scenes: Record<SceneName, GameScene>;
  private readonly intro: IntroScene;
  private readonly sweep: BroomSweep;
  private readonly trail: BroomTrail;
  private readonly marker: Prop<'marker'>;
  private readonly hud: HudPresenter;
  private readonly loop: GameLoop;
  private readonly frameListeners = new Set<(values: FrameValues) => void>();

  constructor(
    hosts: GameHosts,
    readonly options: LaunchOptions,
  ) {
    const touchDevice = matchMedia('(pointer: coarse)').matches;
    this.random = new SeededRandom(this.seed);
    this.stage = new Stage(hosts.stage, {
      cheap: options.cheap,
      touchDevice,
      adaptive: !options.cheap && !options.manual,
      onLost: () => this.pause(),
    });
    const { scene, shadows } = this.stage;
    const decor = mulberry(DECOR_SEED);
    this.street = buildStreet(scene, shadows, decor);
    const { collision } = this.street;
    this.sight.block(...this.street.sightBlockers, new EventBlockers(() => this.events.solids));
    this.nav = new NavGrid(hullOf(AREAS), (x, z) => collision.solidAt(x, z, PLAYER_RADIUS));
    this.nav.seal(PLAYER_START);
    this.nav.settle([...this.street.spots, this.street.tea], PLAYER_START);
    const coverSource = this.coverSource();
    this.covers = new CoverRegistry(findCovers(coverSource));
    this.visitingCovers = new VisitingCovers(this.covers, coverSource);
    this.particles = new Particles(scene, decor);
    this.sweep = new BroomSweep(scene);
    this.sandals = new Sandals(scene, decor);
    this.families = new Families(this, scene);
    this.trail = new BroomTrail(scene);
    this.bubbles = new SpeechBubbles(hosts.bubbles);
    this.speech = new Speech(this.bubbles, this.sound);
    this.people = new PersonPool(scene, shadows);
    loadSculptedHeads();
    this.npcAssets = new NpcAssets(this.models, shadows);
    this.population = this.settlePeople();
    this.props = stockEventProps(scene, shadows);
    this.marker = this.props.take('marker');

    settings.loadVolumes();
    this.sound.mute(settings.muted);
    this.input = new InputController(
      {
        onGesture: () => this.sound.start(),
        canSteer: () => this.scene === 'play',
        onFirstTouch: () => this.store.set({ touch: true }),
        onAway: () => this.pause(),
        onMouseLost: () => this.pause(),
      },
      this.stage.renderer.domElement,
      touchDevice || options.touch,
    );
    this.store = createGameStore({ touch: this.input.touching, muted: settings.muted });
    this.hud = new HudPresenter(this, this.store);
    this.events = new RandomEventManager(
      createEventWorld(this, this.props),
      EVENT_DEFINITIONS,
      EVENT_LINES,
      tune,
      this.random.next,
    );

    const play = new PlayScene(this);
    this.intro = new IntroScene(this);
    this.scenes = {
      title: new TitleScene(this),
      intro: this.intro,
      play,
      pause: new PauseScene(this, play),
      figures: new FiguresScene(this, hosts.bubbles),
    };
    this.loop = new GameLoop({
      frame: (ms) => this.stage.noteFrame(ms),
      step: (dt) => this.step(dt),
      draw: (alpha) => {
        this.sound.updateMusic(this.scene === 'title' || this.scene === 'play');
        this.draw(alpha);
      },
    });
    this.open();
  }

  // ---- For the interface

  /** Starts a new run, or as soon as the player's model is here. */
  start(): void {
    if (this.store.get().loading) {
      this.startWanted = 'start';
      return;
    }
    this.reset();
    this.sound.click();
    this.go('play');
  }

  broadcast(): void {
    if (this.store.get().loading) {
      this.startWanted = 'broadcast';
      return;
    }
    this.sound.click();
    this.go('intro');
  }

  pause(): void {
    if (this.scene === 'play') this.go('pause');
  }

  resume(): void {
    if (this.scene === 'pause') this.go('play');
  }

  /** The broom button on a phone. */
  swingBroom(): void {
    this.input.touch.press('lightAttack');
  }

  toggleMute(): void {
    const muted = !this.sound.muted;
    this.sound.mute(muted);
    settings.muted = muted;
    this.store.set({ muted });
  }

  /** Changes a volume and plays a sample of it. */
  setVolume(key: VolumeKey, value: number): void {
    settings.setVolume(key, value);
    this.sound.levels();
    if (key === 'voice_volume') this.sound.talk(LEADERS.player.lines[0], 1, 'player');
    else if (key === 'effects_volume') this.sound.click();
  }

  /** Calls back after every drawn frame with the values that move all the time. */
  onFrame(listener: (values: FrameValues) => void): () => void {
    this.frameListeners.add(listener);
    listener(this.hud.frame);
    return () => this.frameListeners.delete(listener);
  }

  dispose(): void {
    this.disposed = true;
    this.loop.stop();
    this.input.dispose();
    this.sound.dispose();
    this.bubbles.dispose();
    this.people.dispose();
    this.population.dispose();
    this.npcAssets.dispose();
    this.intro.dispose();
    disposeNameTags();
    this.models.dispose();
    this.street.dispose();
    this.stage.dispose();
  }

  // ---- For the systems

  get sceneName(): SceneName {
    return this.scene;
  }

  go(scene: SceneName): void {
    if (scene !== this.scene) this.scenes[this.scene].leave?.();
    this.scene = scene;
    // Nobody talks over the pause menu.
    if (scene === 'pause') this.speech.stop();
    this.scenes[scene].enter();
    this.store.set({ scene, touch: this.input.touching });
    // A focused button would keep the keys from the game.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    const { mouse } = this.input;
    if (scene !== 'play') mouse.free();
    // Browsers refuse this unless a click or a key led here.
    else if (!this.input.touching && navigator.userActivation?.isActive) mouse.capture();
  }

  say(who: Speaker, words: string, life = 1.8, heed?: Heed): void {
    // At a party's meeting only its own speakers are heard.
    if (!this.rallies.drowns(who)) this.speech.say(who, words, life, this.player, heed);
  }

  addScore(points: number): void {
    const { run } = this;
    run.score += points;
    if (run.score <= run.best) return;
    run.best = run.score;
    settings.best = run.best;
  }

  reset(): void {
    this.clearStreet();
    this.random.reseed(this.seed);
    this.events.cooldown.reset();
    // An event asked for in the address comes first; see PlayScene.
    if (this.options.event && this.events.has(this.options.event)) this.events.cooldown.wait = 1e9;
    this.run = newRun(settings.best);
    this.player.enter(PLAYER_START, Math.PI);
    this.player.person.play('idle', 0);
    this.feedback.clear();
    this.crowd.openingCast();
    this.rallies.enter();
    this.families.enter();
    this.cameraRig.snapTo(this.player, this.stage.wide);
    // Until then finishLoading() does it, so that nobody holds up the player's model.
    if (!this.store.get().loading) void this.population.initialize();
  }

  clearStreet(): void {
    this.events.reset();
    this.crowd.clear();
    this.population.clear();
    this.rallies.leave();
    this.families.leave();
    this.sandals.clear();
    this.player.leave();
    this.speech.stop();
    this.bubbles.hideAll();
    this.feedback.clearWords();
    this.particles.clear();
  }

  // ---- One step, one frame

  step(dt = STEP): void {
    if (this.input.pressed('mute')) this.toggleMute();
    this.street.collision.dynamic = this.events.solids;
    this.visitingCovers.update(dt, this.events.solids);
    this.scenes[this.scene].update(dt);
    if (this.scene === 'play') this.speech.listen(this.player);
    this.input.endStep();
  }

  /** alpha: how far this frame lies between the last two steps. */
  draw(alpha: number): void {
    const { stage, player, events, run, layout } = this;
    // While the game holds still, so does the picture.
    if (this.scene === 'pause' || this.feedback.freeze > 0) alpha = 1;
    const scene = this.scenes[this.scene];
    const chasing = this.scene === 'play' || this.scene === 'pause';

    this.placeBody(player, player.person.root, alpha, lerp(player.py, player.y, alpha));
    player.person.root.rotation.y = lerpAngle(player.pyaw, player.yaw, alpha);
    for (const n of this.crowd.npcs) {
      const { root, height } = n.body;
      this.placeBody(n, root, alpha, lerp(n.plift, n.lift, alpha));
      // Clear of the name card, where there is one.
      const over = CAST[n.kind].tagged ? 0.62 : 0.15;
      n.mouth.set(root.position.x, root.position.y + height + over, root.position.z);
      if (chasing) n.body.ghost.visible = n.mode === 'running' || n.mode === 'detected';
    }
    for (const a of events.actors) {
      const { root, height } = a.body;
      this.placeBody(a, root, alpha, a.lift);
      a.mouth.set(root.position.x, height * a.size + a.lift + 0.15, root.position.z);
    }

    this.population.draw(alpha);

    scene.aimCamera(alpha);
    this.cull(chasing);
    const { x, y, z } = player.person.root.position;
    const { attack } = player;
    const attacking = this.scene === 'title' ? 'IDLE' : attack.state;
    this.sweep.draw(x, y, z, player.yaw, attacking === 'LIGHT_ATTACK' ? attack.progress : -1);
    this.trail.draw(player.person.broom, attacking === 'HEAVY_ATTACK' ? attack.elapsed : -1, attack.power);
    events.now?.draw(alpha);
    this.drawMarker();
    this.street.update(run.t, stage.camera.position, stage.detail);
    this.particles.draw();
    stage.render();

    const boxes = [layout.eventCard, layout.ribbon].filter((b) => b !== null);
    const besideTitle = stage.camera.aspect >= 1 && layout.titleRight !== null;
    this.bubbles.draw(stage.camera, boxes, besideTitle ? (layout.titleRight ?? 0) + 14 : 8);
    if (chasing) this.hud.present();
    scene.drawExtras?.();
    for (const listener of this.frameListeners) listener(this.hud.frame);
  }

  // ---- Private

  private get seed(): number {
    return this.options.seed ?? DEFAULT_SEED;
  }

  private open(): void {
    const { stage, options } = this;
    // The signs are painted again once the game's own Bengali letters are here.
    document.fonts
      .load(`800 40px "${FONT_FAMILY}"`, 'আপা')
      .then(() => {
        this.street.repaint();
        this.props.repaint();
      })
      .catch(() => {
        // The phone's own Bengali font stays.
      });
    this.people.hide('player', true);
    void this.loadPlayer();
    // Compiled now, so nothing stutters when an event first shows its things.
    stage.renderer.compile(stage.scene, stage.camera);
    this.reset();
    const wanted = options.scene;
    this.go(wanted && wanted in this.scenes ? (wanted as SceneName) : 'title');
    if (options.manual) this.draw(1);
    else this.loop.start();
  }

  /** Gives the player the looks from the model file. Without it a simple figure plays, and everything else works. */
  private async loadPlayer(): Promise<void> {
    const { stage } = this;
    const patience = setTimeout(() => this.finishLoading(), MODEL_PATIENCE);
    try {
      const model = await this.models.load(PLAYER_MODEL);
      if (this.disposed) return;
      const missing = lacks(model);
      if (missing.length) throw new Error(`It lacks ${missing.join(', ')}.`);
      this.people.dress('player', () => playerFigure(model, stage.shadows));
      stage.renderer.compile(stage.scene, stage.camera);
    } catch (error) {
      if (this.disposed) return;
      console.warn(`${PLAYER_MODEL} cannot be used, so a simple figure plays.`, error);
    } finally {
      clearTimeout(patience);
    }
    this.finishLoading();
  }

  private finishLoading(): void {
    if (this.disposed || !this.store.get().loading) return;
    this.people.hide('player', false);
    this.store.set({ loading: false });
    if (this.options.manual) this.draw(1);
    if (this.startWanted) this[this.startWanted]();
    else if (this.scene === 'play') void this.population.initialize();
    else void this.population.preload();
  }

  private coverSource(): CoverSource {
    const { street, nav } = this;
    const { collision, sightBlockers: shapes, spots, tea, cow } = street;
    return { collision, nav, shapes, keepClear: [...spots, tea, cow], points: COVER_POINTS };
  }

  /** The people who stand about. They see the player and cannot change the chase. */
  private settlePeople(): NpcPopulation {
    const { street, nav, options } = this;
    const changes = { seed: options.seed };
    return new NpcPopulation(
      {
        scene: this.stage.scene,
        player: () => this.player,
        target: () => (this.player.onStreet ? this.player : null),
        ...{ sight: this.sight, covers: this.covers },
        others: () => [...this.crowd.npcs, ...this.events.actors],
        sees: (at) => inSight(this.player, this.cameraRig.heading, at),
      },
      new NpcFactory(this.npcAssets),
      new SpawnPlaces(SPAWN_ZONES, { collision: street.collision, nav }, [...street.spots, street.tea, street.cow]),
      options.population === null ? populationConfig(changes) : crowdOf(options.population, changes),
    );
  }

  private placeBody(o: Moving & { yaw: number }, root: THREE.Object3D, alpha: number, lift = 0): void {
    root.position.set(lerp(o.px, o.x, alpha), lift, lerp(o.pz, o.z, alpha));
    root.rotation.y = o.yaw;
  }

  /** A bouncing pointer over the next thing to hit or reach. */
  /** People cost much to draw; those far from the camera are left out. */
  private cull(chasing: boolean): void {
    const { camera } = this.stage;
    const seen = ({ root }: Person) =>
      !chasing || Math.hypot(root.position.x - camera.position.x, root.position.z - camera.position.z) < PEOPLE_SEEN;
    for (const n of this.crowd.npcs) n.body.hidden = !seen(n.body);
    this.rallies.cull(seen);
    this.families.cull(seen);
  }

  private drawMarker(): void {
    const { goal } = this.events;
    const { group } = this.marker;
    const { t } = this.run;
    group.visible = goal !== null && (goal.act === 'swing' || goal.act === 'go');
    if (!goal || !group.visible) return;
    group.position.set(goal.x, (goal.y ?? 2.6) + Math.abs(Math.sin(t * 5)) * 0.5, goal.z);
    group.rotation.set(-0.5, Math.sin(t * 2.5) * 0.35, 0);
  }
}
