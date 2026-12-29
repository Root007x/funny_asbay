import type { SoundSystem } from '../audio/SoundSystem';
import { CAST, type CharacterKind } from '../characters/cast';
import type { Speaker, SpeechBubbles } from '../effects/SpeechBubbles';

/**
 * How much a line matters. Any line cuts off one that matters less; a hit or what matters most also cuts off its like,
 * so that the newest is heard, while small talk and cries wait for each other.
 */
export const RANK = { chatter: 1, cry: 2, hit: 3, important: 4 } as const;

/** Those whose every word matters. */
const IMPORTANT = new Set<CharacterKind>(['player', 'patwari', 'hasnat', 'jamaat', 'fakhrul', 'apa', 'amma', 'abba', 'khoka']); // prettier-ignore
/** From how far a voice carries, and how far beyond that the speaker may get before it is cut. */
const RANGE = 12;
const LEEWAY = 1.5;
/** The least a line stays, to be read where there is no clip of it. */
const SHORTEST = 1.2;

export interface Heed {
  /** One of RANK; by default it goes by who is speaking. */
  rank?: number;
  /** From how far it is heard. */
  range?: number;
  /** No mark over the speaker's head. */
  unmarked?: boolean;
}

interface Line {
  who: Speaker;
  rank: number;
  range: number;
}

/** Where the listener stands. */
interface Ear {
  x: number;
  z: number;
}

const usual = (who: Speaker) => (IMPORTANT.has(who.kind) ? RANK.important : RANK.chatter);
const away = (who: Speaker, ear: Ear) => Math.hypot(who.mouth.x - ear.x, who.mouth.z - ear.z);

/**
 * The one line that is being spoken. It is written at the foot of the screen with the speaker's name, marked over their
 * head and said aloud, all three together: what is read is always what is heard, and from whom.
 */
export class Speech {
  private line: Line | null = null;

  constructor(
    private readonly bubbles: SpeechBubbles,
    private readonly sound: SoundSystem,
  ) {}

  private get live(): Line | null {
    const { line } = this;
    const written = this.bubbles.subtitle;
    return line && written && written.life > 0 && written.at === line.who.mouth ? line : null;
  }

  /** Whether this one would be listened to now, for those who can wait their turn. */
  free(who: Speaker, rank: number = usual(who)): boolean {
    const line = this.live;
    return !line || rank > line.rank;
  }

  /** Says a line, unless the speaker is too far off or somebody who matters more is talking. */
  say(
    who: Speaker,
    words: string,
    life: number,
    ear: Ear,
    { rank = usual(who), range = RANGE, unmarked = false }: Heed = {},
  ): boolean {
    const line = this.live;
    if (away(who, ear) > range || (line && (rank < line.rank || (rank === line.rank && rank < RANK.hit)))) return false;
    const { name, voice, bubble } = CAST[who.kind];
    const clip = this.sound.lineLength(words, who.kind);
    const seconds = Math.max(life, SHORTEST, clip && clip + 0.2);
    this.line = { who, rank, range };
    who.bubble = this.bubbles.speak(name, words, who.mouth, seconds, bubble, !unmarked);
    this.sound.talk(words, voice, who.kind);
    this.listen(ear);
    return true;
  }

  /** Cuts off a voice that has been left behind, and makes the near ones louder than the far. */
  listen(ear: Ear): void {
    const line = this.live;
    // Its words are gone: so is the voice.
    if (!line) {
      if (this.line) this.stop();
      return;
    }
    const far = away(line.who, ear);
    if (far > line.range + LEEWAY) this.stop();
    else this.sound.nearness(1 - 0.7 * Math.min(1, Math.max(0, (far / line.range - 0.4) / 0.6)));
  }

  /** Whether this speaker is the one talking. */
  speaking(who: Speaker): boolean {
    return this.live?.who === who;
  }

  /** Nobody says anything more. */
  stop(): void {
    this.line = null;
    this.bubbles.hush();
    this.sound.hush();
  }
}
