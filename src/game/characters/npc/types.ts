import type { Manner } from '../../config/npcPersonality';

/** Every clip a street character can bring, by its name in the model file. */
export type NpcClip = 'idle' | 'walk' | 'run' | 'panic' | 'lookBack' | 'reaction' | 'hide';

/** What a street character can be doing, as far as its body is concerned. */
export type NpcState = 'IDLE' | 'WALK' | 'RUN' | 'PANIC' | 'LOOK_BACK' | 'REACTION' | 'HIDE';

export type NpcId = 'nervous' | 'overconfident' | 'lazy' | 'dramatic' | 'confused' | 'runner';

/** What drives a character. config/npcPersonality.ts says what each of them means. */
export type Personality = 'nervous' | 'overconfident' | 'lazy' | 'dramatic' | 'confused' | 'fastRunner';

/** Faces, each on top of the one that is sculpted into the model. */
export type NpcMood =
  | ('plain' | 'worried' | 'terrified' | 'smug' | 'sleepy')
  | ('theatrical' | 'puzzled' | 'eager' | 'startled' | 'relieved');

/** Multiplies the size. 1 is as modelled. */
export interface Proportions {
  height: number;
  /** Also how deep the body is. */
  width: number;
  head: number;
}

/** How one single character looks. */
export interface NpcAppearance {
  /** One of the definition's hairstyles. */
  hair: string;
  /** Any of the definition's accessories. */
  accessories: readonly string[];
  /** New colours by the name of what has them, as '#rrggbb'. Whatever is left out stays as modelled. */
  colors: Readonly<Record<string, string>>;
  mood: NpcMood;
  proportions: Readonly<Proportions>;
}

/** One made-up street character: the file it comes from and everything that may differ between two of its kind. */
export interface NpcDefinition {
  readonly id: NpcId;
  /** Below public/. */
  readonly model: string;
  readonly displayName: string;
  readonly personality: Personality;
  /** Where this character differs from others of the same personality. */
  readonly manner?: Manner;
  /** Of the whole figure. */
  readonly scale: number;
  /** Up to the top of the head, hair not counted, before any scaling. */
  readonly height: number;
  /** The clips that the file has. Checked when it is loaded. */
  readonly clips: readonly NpcClip[];
  /** Exactly one is worn. */
  readonly hairstyles: readonly string[];
  /** Any number can be worn. */
  readonly accessories: readonly string[];
  /** Colours that go well, by what has them. Only these are picked when looks are varied. */
  readonly colorVariations: Readonly<Record<string, readonly string[]>>;
  /** How far the proportions may go from 1 when looks are varied. */
  readonly proportionRange: Readonly<Proportions>;
  readonly defaultAppearance: NpcAppearance;
}
