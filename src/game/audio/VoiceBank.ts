import { LEADERS } from '../dialogue/leaders';
import { VOICE_CLIPS } from './voiceClips';

/** A line being said: how long it lasts, and how to cut it short. */
export interface Utterance {
  seconds: number;
  stop(): void;
}

/** The spoken lines: fetched once. Who may speak when is for the sound system to say. */
export class VoiceBank {
  private readonly clips = new Map<string, AudioBuffer>();

  /** Fetches and unpacks every clip. One that fails is left out. */
  load(context: BaseAudioContext): void {
    // The television speaks first, so its lines are fetched first.
    const soon = new Set<string>(LEADERS.tv.lines.map((words) => `apa|${words}`));
    const clips = Object.entries(VOICE_CLIPS).sort(([a], [b]) => Number(soon.has(b)) - Number(soon.has(a)));
    for (const [id, { file }] of clips) {
      void fetch(`${import.meta.env.BASE_URL}voice/${file}`)
        .then((response) => (response.ok ? response.arrayBuffer() : Promise.reject(new Error(response.statusText))))
        .then((bytes) => context.decodeAudioData(bytes))
        .then((buffer) => this.clips.set(id, buffer))
        .catch(() => undefined);
    }
  }

  /** Seconds a line takes to say; 0 while there is no clip of it. */
  lengthOf(words: string, who = ''): number {
    return this.clips.get(this.idOf(words, who))?.duration ?? 0;
  }

  /** A speaker's own reading of a line, or else the one anybody may use. */
  private idOf(words: string, who: string): string {
    const own = `${who}|${words}`;
    return own in VOICE_CLIPS ? own : words;
  }

  /**
   * Says a line if there is a clip of it, or answers null. pitch moves only the lines that everybody shares.
   */
  say(context: BaseAudioContext, to: AudioNode, words: string, pitch: number, who = ''): Utterance | null {
    const id = this.idOf(words, who);
    const buffer = this.clips.get(id);
    if (!buffer) return null;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = VOICE_CLIPS[id].own ? 1 : Math.min(1.22, Math.max(0.85, 0.5 + pitch * 0.5));
    source.connect(to);
    source.start();
    return { seconds: buffer.duration / source.playbackRate.value, stop: () => source.stop() };
  }
}
