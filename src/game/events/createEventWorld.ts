import { RANK } from '../dialogue/Speech';
import * as THREE from 'three';
import { tune } from '../config/tuning';
import type { GameContext } from '../core/context';
import { STARS } from '../effects/Particles';
import { findOpenGround } from '../world/openGround';
import type { EventWorld } from './engine/EventWorld';
import type { PropStock } from './props/PropKit';

/** Lends the street, its people and its props to the random events. */
/** From how far an event is heard, and that it matters. */
const EVENT = { rank: RANK.important, range: 24 };

export function createEventWorld(game: GameContext, props: PropStock): EventWorld {
  const { random, nav, particles, sound, people, bubbles, feedback, player, input } = game;
  return {
    player,
    get touch() {
      return input.touching;
    },
    rand: random.next,
    pick: random.pick,
    blocked: (x, z) => nav.blocked(x, z),
    open: (hw, hd, options) => findOpenGround(nav, random.next, player, hw, hd, options),
    puff: (...args) => particles.puff(...args),
    // What an event says is part of its rules, and carries farther than talk in the street.
    say: (who, words, life) => game.say(who, words, life, EVENT),
    sound: (name) => sound.act(name),

    takeProp: (name) => props.take(name),
    giveProp: (prop) => props.give(prop),
    borrowActor(kind, x, z, yaw, clip, mood) {
      const body = people.borrow(kind);
      body.play(clip, 0);
      body.mood(mood);
      body.root.scale.setScalar(0.001);
      const mouth = new THREE.Vector3(x, 2.4, z);
      return { kind, body, x, z, px: x, pz: z, yaw, size: 1, lift: 0, born: 0, bubble: null, mouth };
    },
    returnActor: (actor) => people.giveBack(actor.body),
    stepActor(actor, dt, outro) {
      actor.born += dt;
      actor.body.root.scale.setScalar(Math.min(1, actor.born * 4) * actor.size * outro);
      actor.body.update(dt);
    },

    announced(e) {
      sound.opening(e.id);
      game.log.push({ t: game.run.t, event: e.id, phase: 'announce' });
    },
    scored(e, x, z) {
      if (e.done < e.need) bubbles.pop(`${e.done} / ${e.need}`, x, 2.5, z, 0.9);
      particles.puff(x, 1.2, z, 8, STARS, 4, 0.16, 0.6, 8);
      if (game.run.combo) game.run.comboT = tune.combo_time;
      if (player.swing >= 0) player.caught = 1;
    },
    finished(e, won, reward) {
      game.addScore(reward.total);
      feedback.reward = { won, ...reward };
      if (won) {
        game.run.eventsWon++;
        sound.prize();
        player.rejoice(1, 1.2);
        particles.puff(player.x, 2.2, player.z, 26, STARS, 6, 0.2, 1.1, 9);
        feedback.shake = Math.max(feedback.shake, 0.2);
      } else {
        sound.pity();
      }
      game.log.push({ t: game.run.t, event: e.id, phase: won ? 'won' : 'lost', pts: reward.total });
    },
  };
}
