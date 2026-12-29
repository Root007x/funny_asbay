import { CAST, type CharacterKind } from '../characters/cast';
import { tune } from '../config/tuning';
import type { GameContext } from '../core/context';
import { clamp } from '../core/math';
import { LINES } from '../dialogue/lines';
import type { ViewBlockers } from '../world/viewBlockers';
import type { GameScene } from './types';

/** Seconds between two moos. */
const MOO_EVERY = 9;

/** The endless chase. */
export class PlayScene implements GameScene {
  private cowRest = 0;
  private readonly blockers: ViewBlockers = { boxes: [], solids: [] };

  constructor(private readonly game: GameContext) {}

  enter(): void {
    // Resuming and starting are the same here: Game.start() resets the street first.
    // The button was let go in the menu; that is no strike.
    this.game.player.attack.cancel();
  }

  update(dt: number): void {
    const { game } = this;
    const { input, particles, bubbles, feedback, player, cameraRig, crowd, events, population, run, sound } = game;
    if (input.pressed('pause')) {
      game.go('pause');
      return;
    }
    particles.step(dt);
    game.sandals.step(dt);
    bubbles.step(dt);
    feedback.step(dt);
    player.listen();
    cameraRig.turn(input.look);
    if (feedback.freeze > 0) {
      feedback.freeze -= dt;
      return;
    }

    run.t += dt;
    this.stepCombo(dt);
    player.step(dt);
    this.blockers.boxes = game.street.viewBoxes;
    this.blockers.solids = events.solids;
    cameraRig.step(player, this.blockers, game.stage.wide, dt);
    crowd.step(dt);
    game.rallies.step(dt);
    game.families.step(dt);
    this.announceNewcomers();
    this.startRequestedEvent();
    events.update(dt);
    population.update(dt);
    this.stepCow(dt);
    sound.heat = clamp(run.combo, 0, 8);
  }

  aimCamera(alpha: number): void {
    const { cameraRig, stage, run, feedback } = this.game;
    cameraRig.draw(stage, alpha, run.t, feedback.shake);
  }

  private stepCombo(dt: number): void {
    const { run, feedback, sound } = this.game;
    if (!run.combo) return;
    run.comboT -= dt;
    if (run.comboT > 0) return;
    if (run.combo > 2) {
      feedback.news(LINES.comboLost, 1.6);
      sound.lost();
    }
    run.combo = 0;
  }

  private announceNewcomers(): void {
    const { run, feedback, sound } = this.game;
    const newcomers: [CharacterKind, number][] = [['selfie', tune.selfie_at]];
    for (const [kind, at] of newcomers) {
      if (run.met.has(kind) || run.t <= at) continue;
      run.met.add(kind);
      feedback.news(`সাবধান! ${CAST[kind].name} মাঠে নামছে!`, 3);
      sound.arrive();
    }
  }

  /** ?event=<id>: that one comes first. */
  private startRequestedEvent(): void {
    const { events, options, run } = this.game;
    if (events.cooldown.wait > 1e8 && run.t > 1 && options.event) events.start(options.event);
  }

  private stepCow(dt: number): void {
    const { player, street, sound } = this.game;
    this.cowRest -= dt;
    if (this.cowRest >= 0 || Math.hypot(player.x - street.cow.x, player.z - street.cow.z) >= 3.2) return;
    this.cowRest = MOO_EVERY;
    sound.moo();
  }
}
