import type { SceneName } from '../game/core/context';
import { createStore, type Store } from './createStore';

export interface EventCardState {
  title: string;
  task: string;
  count: string;
  /** Little time is left. */
  late: boolean;
}

export interface RibbonState {
  tone: 'announce' | 'won' | 'lost';
  top: string;
  name: string;
  detail: string;
}

/** What the interface shows. It changes a few times a second at most; motion goes through FrameValues. */
export interface GameSnapshot {
  scene: SceneName;
  /** The player's model is still on its way. */
  loading: boolean;
  /** Whether to show phone controls and hints. */
  touch: boolean;
  muted: boolean;
  score: number;
  tags: number;
  best: number;
  /** The multiplier, or 0 without a combo. */
  combo: number;
  cheer: string;
  news: string;
  hint: string;
  /** The big name to be found, and where to look. */
  wanted: string;
  event: EventCardState | null;
  ribbon: RibbonState | null;
  /** What the arrow at the edge of the screen points to. */
  arrow: 'person' | 'goal' | null;
}

/** Values that move every frame. Components write them straight to their elements, without rendering. */
export interface FrameValues {
  /** Shares of the time left, 0 to 1. */
  comboLeft: number;
  eventLeft: number;
  cheerScale: number;
  ribbonScale: number;
  arrowTransform: string;
}

export type GameStore = Store<GameSnapshot>;

export const createGameStore = (initial: Pick<GameSnapshot, 'touch' | 'muted'>): GameStore =>
  createStore<GameSnapshot>({
    scene: 'title',
    loading: true,
    score: 0,
    tags: 0,
    best: 0,
    combo: 0,
    cheer: '',
    news: '',
    hint: '',
    wanted: '',
    event: null,
    ribbon: null,
    arrow: null,
    ...initial,
  });
