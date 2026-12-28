import * as THREE from 'three';
import type { ClipName } from './clips';

/** What the legs need: their joints, and how high the hips are. An overlay can leave them to the clip underneath. */
const LEGS = /^((thigh|shin|foot)[LR]\.|hips\.position)/;
/** A clip without these does not say what the legs do, so it keeps its hips to itself. */
const FEET = /^foot[LR]\./;
/** Seconds for the legs to change between an overlay and the clip underneath. */
const LEGS_FADE = 0.12;
/** The most an overlay replaces of what plays underneath. */
const COVER = 40 / 41;

/** Finds a clip by its name. N: the names this body knows. */
export type ClipSource<N extends string = ClipName> = (name: N) => THREE.AnimationClip | undefined;

export interface OverlayOptions {
  /** What happens when it is over: it goes, holds its last pose, or starts over. The last two until another overlay
   * or endOverlay(). */
  after?: 'go' | 'hold' | 'repeat';
  /** Seconds to blend in, and out again. */
  fade?: number;
}

interface Overlay<N> {
  name: N;
  body: THREE.AnimationAction;
  /** The same clip's legs, if it has any. */
  legs: THREE.AnimationAction | null;
  /** Seconds until it goes. */
  left: number;
  fade: number;
  /** How much it covers, 0 to 1. */
  share: number;
}

/**
 * Plays the clips of one body: one for the whole body, blended from the last, and at most one laid over it. It keeps
 * a single mixer and makes every action once. It knows nothing of who moves the body, or why.
 */
export class Animator<N extends string = ClipName> {
  /** The clip the whole body is playing, or '' at rest. */
  now: N | '' = '';
  /** Whether an overlay may move the legs. If not, they go on with the clip underneath. */
  legs = true;

  private readonly mixer: THREE.AnimationMixer;
  private readonly actions = new Map<string, THREE.AnimationAction>();
  private over: Overlay<N> | null = null;
  /** The share of the legs that overlays have at the moment. */
  private legShare = 1;
  /** Overlays on their way out. */
  private readonly leaving: Overlay<N>[] = [];

  constructor(
    private readonly root: THREE.Object3D,
    private readonly clips: ClipSource<N>,
  ) {
    this.mixer = new THREE.AnimationMixer(root);
  }

  /** The action of a clip for the whole body. */
  action(name: N): THREE.AnimationAction {
    return this.cached(name, () => this.clip(name));
  }

  /** Seconds a clip takes as it was drawn. */
  duration(name: N): number {
    return this.clip(name).duration;
  }

  /** Blends the whole body to a clip. Asking again for the one that plays changes nothing, unless it plays once. */
  play(name: N, fade = 0.12, once = false): void {
    const action = this.action(name);
    action.timeScale = 1;
    if (this.now === name && !once) return;
    if (this.now && this.now !== name) this.action(this.now).fadeOut(fade);
    action.reset();
    action.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    action.clampWhenFinished = once;
    action.setEffectiveWeight(1);
    if (fade && this.now) action.fadeIn(fade);
    action.play();
    this.now = name;
  }

  /** Lays a clip over whatever the body is doing, stretched to last `seconds`. */
  overlay(name: N, seconds: number, { after = 'go', fade = 0 }: OverlayOptions = {}): Overlay<N> {
    this.dismiss(fade);
    const { body, legs } = this.halves(name);
    // The same clip may still be on its way out.
    const again = this.leaving.findIndex((o) => o.name === name);
    if (again >= 0) this.leaving.splice(again, 1);
    const repeat = after === 'repeat';
    for (const action of legs ? [body, legs] : [body]) {
      action.reset();
      action.setLoop(repeat ? THREE.LoopRepeat : THREE.LoopOnce, repeat ? Infinity : 1);
      action.clampWhenFinished = true;
      action.timeScale = action.getClip().duration / seconds;
      action.play();
    }
    const over = { name, body, legs, left: after === 'go' ? seconds : Infinity, fade, share: fade ? 0 : 1 };
    this.over = over;
    this.weigh(over);
    return over;
  }

  /** The clip laid over the body now. */
  get overlaid(): N | '' {
    return this.over?.name ?? '';
  }

  /** only: leaves other clips alone. */
  endOverlay(only?: readonly N[]): void {
    if (this.over && (!only || only.includes(this.over.name))) this.dismiss(this.over.fade);
  }

  update(dt: number): void {
    const { over, leaving } = this;
    const step = dt / LEGS_FADE;
    this.legShare = this.legs ? Math.min(1, this.legShare + step) : Math.max(0, this.legShare - step);
    if (over) {
      over.left -= dt;
      over.share = over.fade ? Math.min(1, over.share + dt / over.fade) : 1;
      this.weigh(over);
      if (over.left <= 0) this.dismiss(over.fade);
    }
    for (let i = leaving.length - 1; i >= 0; i--) {
      const o = leaving[i];
      o.share -= dt / o.fade;
      if (o.share > 0) this.weigh(o);
      else {
        stop(o);
        leaving.splice(i, 1);
      }
    }
    this.mixer.update(dt);
  }

  /** Back to rest, at once. */
  stop(): void {
    this.mixer.stopAllAction();
    this.now = '';
    this.over = null;
    this.leaving.length = 0;
    this.legs = true;
    this.legShare = 1;
  }

  /** Goes on where another animator was, for a body that changes its looks in the middle of a movement. */
  resume(from: Animator<N>): void {
    const { now, over } = from;
    this.legs = from.legs;
    this.legShare = from.legShare;
    if (now) {
      const was = from.action(now);
      this.play(now, 0, was.loop === THREE.LoopOnce);
      const action = this.action(now);
      action.timeScale = was.timeScale;
      action.time = (was.time / was.getClip().duration) * action.getClip().duration;
    }
    if (!over) return;
    const { duration } = over.body.getClip();
    const after = over.body.loop === THREE.LoopRepeat ? 'repeat' : over.left === Infinity ? 'hold' : 'go';
    const { fade, left, share } = over;
    const mine = this.overlay(over.name, duration / over.body.timeScale, { after, fade });
    Object.assign(mine, { left, share });
    for (const action of [mine.body, mine.legs]) {
      if (action) action.time = (over.body.time / duration) * action.getClip().duration;
    }
    this.weigh(mine);
  }

  /** Frees what the mixer keeps. The animator is of no use afterwards. */
  dispose(): void {
    this.stop();
    this.mixer.uncacheRoot(this.root);
    this.actions.clear();
  }

  private clip(name: N): THREE.AnimationClip {
    const clip = this.clips(name);
    if (!clip) throw new Error(`This body has no clip "${name}".`);
    return clip;
  }

  private cached(key: string, clip: () => THREE.AnimationClip): THREE.AnimationAction {
    let action = this.actions.get(key);
    if (!action) {
      action = this.mixer.clipAction(clip());
      this.actions.set(key, action);
    }
    return action;
  }

  /** A clip as two actions, so that the legs can be left out and come back in the middle of it. */
  private halves(name: N): Pick<Overlay<N>, 'body' | 'legs'> {
    const { duration, tracks } = this.clip(name);
    const walks = tracks.some((t) => FEET.test(t.name));
    const part = (legs: boolean) => {
      const key = `${name} ${legs ? 'legs' : 'body'}`;
      const mine = () => tracks.filter((t) => (walks && LEGS.test(t.name)) === legs);
      return this.cached(key, () => new THREE.AnimationClip(key, duration, mine()));
    };
    return { body: part(false), legs: walks ? part(true) : null };
  }

  private dismiss(fade: number): void {
    const { over } = this;
    this.over = null;
    if (!over) return;
    if (fade <= 0) {
      stop(over);
      return;
    }
    over.fade = fade;
    this.leaving.push(over);
  }

  /** Whatever plays underneath weighs 1, so this weight covers the wanted share of it. */
  private weigh(o: Overlay<N>): void {
    const weight = (share: number) => (share * COVER) / (1 - share * COVER);
    const eased = o.share * o.share * (3 - 2 * o.share);
    o.body.setEffectiveWeight(weight(eased));
    o.legs?.setEffectiveWeight(weight(eased * this.legShare));
  }
}

function stop({ body, legs }: Overlay<unknown>): void {
  body.stop();
  legs?.stop();
}
