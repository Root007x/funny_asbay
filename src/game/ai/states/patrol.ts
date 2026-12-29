import type { NpcAiContext, NpcAiState } from '../types';
import { show } from './show';

/** Sets out for the next point. False if there is none. */
function setOut({ patrol, mover, character }: NpcAiContext): boolean {
  if (patrol.stops.length < 2) return false;
  mover.goTo(patrol.stops[patrol.next], character.animation.speedOf('WALK'));
  return true;
}

/** Walks from point to point to the end of the route. The next walk goes back the same way. */
export const patrol: NpcAiState = {
  enter(context) {
    if (setOut(context)) show(context, 'PATROL');
  },
  update({ patrol, mover, character }) {
    // Of the step before: the mover comes after the mind.
    const { progress } = mover;
    if (progress === 'going') return null;
    if (progress === 'still') return 'IDLE';
    const last = patrol.next;
    const beyond = last + patrol.way;
    const end = beyond < 0 || beyond >= patrol.stops.length;
    if (progress === 'stuck' || end) patrol.way = patrol.way === 1 ? -1 : 1;
    patrol.next = last + patrol.way;
    if (progress === 'stuck' || end) return 'IDLE';
    mover.goTo(patrol.stops[patrol.next], character.animation.speedOf('WALK'));
    return null;
  },
  exit({ mover }) {
    mover.stop();
  },
};
