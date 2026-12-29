import type { NpcAiContext, NpcAiState } from '../types';
import { beginRun, showRun } from './running';
import { show } from './show';

/** Small, or up for a look. */
function crouch(context: NpcAiContext): void {
  const style = context.hideout.peek === 'rise' ? 'IDLE' : null;
  if (context.gait === 'HIDE' && style === context.style) return;
  Object.assign(context, { gait: 'HIDE', style });
  show(context, 'HIDE', style);
}

/**
 * Goes to a hiding place, crouches there and stays for a while. The place is the one in `data.HIDE`, or the one that
 * their `hideout` has found; without any they make themselves small where they are. It ends by itself: with a start when
 * they are found, on the run when the place is no good, and otherwise when they have waited long enough.
 */
export const hide: NpcAiState = {
  enter(context) {
    const { hideout, data } = context;
    hideout.begin(data.HIDE.spot);
    if (hideout.status === 'hidden') {
      context.gait = 'IDLE';
      crouch(context);
    } else beginRun(context);
  },
  update(context, dt) {
    const { hideout, config } = context;
    const news = hideout.update(dt);
    if (hideout.status === 'hidden') crouch(context);
    else showRun(context, dt);
    switch (news) {
      case 'found':
        context.handover = { duration: config.hiding.startle, next: 'FLEE' };
        return 'ALERT';
      case 'lost':
        return 'FLEE';
      case 'over':
        return hideout.coastClear ? 'IDLE' : 'FLEE';
      default:
        return null;
    }
  },
  exit({ hideout }) {
    hideout.end();
  },
};
