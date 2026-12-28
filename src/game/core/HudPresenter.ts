import * as THREE from 'three';
import { tune } from '../config/tuning';
import type { FrameValues, GameSnapshot, GameStore, RibbonState } from '../../store/gameStore';
import type { GameContext } from './context';
import { clamp, type Point } from './math';
import { CHEER_SECONDS } from './RunState';

/** Seconds the ribbon shows what an event paid. */
const RESULT_SECONDS = 2.6;
const FIRST_HINT = 'Someone is hiding behind the red bus. Get close!';
const CHASE_HINT = {
  keys: 'Chase! Left-click when you are near.',
  touch: 'Chase! Tap the broom when you are near.',
};

/** Turns the state of the game into what the interface shows. */
export class HudPresenter {
  readonly frame: FrameValues = { comboLeft: 0, eventLeft: 0, cheerScale: 1, ribbonScale: 1, arrowTransform: '' };
  private readonly projected = new THREE.Vector3();

  constructor(
    private readonly game: GameContext,
    private readonly store: GameStore,
  ) {}

  present(): void {
    const { run, feedback, events } = this.game;
    const { frame } = this;
    const { now, machine } = events;
    const ribbon = this.ribbon();

    frame.comboLeft = clamp(run.comboT / tune.combo_time, 0, 1);
    frame.eventLeft = now ? clamp(now.left / now.limit, 0, 1) : 0;
    frame.cheerScale = Math.min(1, (CHEER_SECONDS - feedback.cheerT) * 7 + 0.2);
    frame.ribbonScale = Math.min(1, machine.t * 6 + 0.2) * (1 + Math.max(0, 0.3 - machine.t) * 0.5);

    this.store.set({
      score: run.score,
      tags: run.tags,
      best: run.best,
      combo: run.combo >= 2 ? Math.min(run.combo, tune.combo_max) : 0,
      cheer: feedback.cheerT > 0 ? feedback.cheerWords : '',
      news: feedback.newsT > 0 ? feedback.newsWords : '',
      hint: this.hint(),
      event:
        now && !machine.over
          ? {
              title: now.def.title,
              task: now.task,
              count: now.def.count?.(now) ?? `${now.done} / ${now.need}`,
              late: now.left < 6,
            }
          : null,
      ribbon,
      arrow: this.arrow(),
    });
  }

  private hint(): string {
    const { run, events, crowd, input } = this.game;
    if (run.tags || events.now) return '';
    if (crowd.npcs.some((n) => n.mode === 'running')) return input.touching ? CHASE_HINT.touch : CHASE_HINT.keys;
    return FIRST_HINT;
  }

  private ribbon(): RibbonState | null {
    const { events, feedback } = this.game;
    const { machine, now } = events;
    if (now && machine.phase === 'announce') {
      return { tone: 'announce', top: 'Random event!', name: now.def.title, detail: '' };
    }
    const { reward } = feedback;
    if (!machine.over || !reward || machine.t >= RESULT_SECONDS) return null;
    const name = `+${reward.total}`;
    if (!reward.won) return { tone: 'lost', top: 'Time is up!', name, detail: 'for trying' };
    const extras = [reward.quick && `quick +${reward.quick}`, reward.streak && `streak +${reward.streak}`];
    return { tone: 'won', top: 'Event done!', name, detail: extras.filter(Boolean).join(', ') };
  }

  /** Points to an event's next thing, or to the nearest person when nobody can be seen. */
  private arrow(): GameSnapshot['arrow'] {
    const { events, crowd } = this.game;
    const { goal } = events;
    if (goal) {
      if (this.onScreen(goal, 1)) return null;
      this.aim(goal);
      return 'goal';
    }
    const near = crowd.nearest(true);
    if (!near || crowd.npcs.some((n) => n.mode !== 'caught' && this.onScreen(n, 1.2))) return null;
    this.aim(near.npc);
    return 'person';
  }

  private onScreen({ x, z }: Point, y: number): boolean {
    const p = this.projected.set(x, y, z).project(this.game.stage.camera);
    // Behind the camera, a point would land on the screen mirrored.
    return p.z <= 1 && Math.abs(p.x) <= 0.95 && Math.abs(p.y) <= 0.92;
  }

  /** Puts the arrow at the edge of the screen, toward a point. */
  private aim({ x, z }: Point): void {
    const { player, run, cameraRig } = this.game;
    // As seen from the camera: to the right of the player is right, nearer to the camera is down.
    const angle = Math.atan2(z - player.z, x - player.x) + cameraRig.heading;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const k = Math.min(
      (innerWidth / 2 - 60) / Math.max(0.01, Math.abs(cos)),
      // Lower down is the hint.
      (innerHeight / 2 - (sin > 0 ? 160 : 110)) / Math.max(0.01, Math.abs(sin)),
    );
    const beat = 1 + Math.sin(run.t * 8) * 0.1;
    this.frame.arrowTransform = `translate(${innerWidth / 2 + cos * k}px,${innerHeight / 2 + sin * k}px) rotate(${angle}rad) scale(${beat})`;
  }
}
