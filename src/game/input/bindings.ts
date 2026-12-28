/** Things that happen once per press. */
export type Action = 'jump' | 'swing' | 'start' | 'pause' | 'resume' | 'mute';
/** Things that last for as long as they are held. */
export type HeldAction = 'forward' | 'back' | 'left' | 'right' | 'sprint';

/** Which keys do what, by position on the keyboard (event.code), so any layout works. */
export const KEY_BINDINGS: Readonly<Record<Action | HeldAction, readonly string[]>> = {
  forward: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  sprint: ['ShiftLeft', 'ShiftRight'],
  jump: ['Space'],
  // One for each hand: J beside WASD, F beside the arrows.
  swing: ['KeyF', 'KeyJ'],
  start: ['Enter', 'Space'],
  pause: ['KeyP', 'Escape'],
  resume: ['KeyP', 'Escape', 'Enter'],
  mute: ['KeyM'],
};
