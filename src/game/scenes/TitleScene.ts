import { CAST, type CharacterKind } from '../characters/cast';
import type { GameContext } from '../core/context';
import { SHOW_LENS } from '../core/Stage';
import { markPrevious, type Moving } from '../core/math';
import { LINES } from '../dialogue/lines';
import { markBody } from '../player/movement';
import type { GameScene } from './types';

const RUNNERS: readonly CharacterKind[] = ['selfie', 'mic', 'chakhor', 'chamcha', 'neta'];
/** Seconds each runner's shout lasts. */
const SHOUT_EVERY = 2.2;

/** Behind the title: the player chases the whole cast round in circles. */
export class TitleScene implements GameScene {
  constructor(private readonly game: GameContext) {}

  enter(): void {
    const { game } = this;
    game.reset();
    game.clearStreet();
    const { player, crowd } = game;
    player.enter({ x: 0, z: 0 }, 0);
    player.person.play('run', 0);
    player.person.mood('angry');
    player.person.overlay('cheer', 1e9);
    for (const kind of RUNNERS) {
      const { body } = crowd.add(kind, { x: 0, z: 0 });
      body.play(CAST[kind].gait, 0);
      body.mood('scared');
    }
  }

  update(dt: number): void {
    const { run, player, crowd, bubbles, random, input } = this.game;
    run.t += dt;
    const start = run.t * 0.9;
    markBody(player);
    this.circle(player, start);
    player.person.update(dt);
    crowd.npcs.forEach((n, i) => {
      this.circle(n, start + 0.62 + i * 0.5);
      n.body.update(dt);
    });
    if (run.t % SHOUT_EVERY < dt) {
      const speaker = crowd.npcs[Math.floor(run.t / SHOUT_EVERY) % crowd.npcs.length];
      this.game.speech.stop();
      this.game.say(speaker, random.pick(LINES.run), 1.9, { range: Infinity });
    }
    bubbles.step(dt);
    if (input.pressed('start')) this.game.broadcast();
  }

  aimCamera(): void {
    const { stage, run } = this.game;
    const { camera, sun } = stage;
    stage.setLens(SHOW_LENS.fov, SHOW_LENS.near);
    const tall = camera.aspect < 1;
    const sway = Math.sin(run.t * 0.25) * 1.5;
    camera.position.set(-15.5 + sway - (tall ? 0 : 3), tall ? 7.5 : 4.4, tall ? 21 : 13.2);
    camera.lookAt(-15.5 - (tall ? 0 : 3.6), tall ? 4.4 : 1.7, 0);
    sun.target.position.set(-15, 0, 0);
  }

  private circle(o: Moving & { yaw: number }, angle: number): void {
    const at = (a: number) => ({ x: -15.5 + Math.cos(a) * 5.6, z: 0.9 + Math.sin(a) * 2.7 });
    const ahead = at(angle + 0.05);
    markPrevious(o);
    Object.assign(o, at(angle));
    o.yaw = Math.atan2(ahead.x - o.x, ahead.z - o.z);
  }
}
