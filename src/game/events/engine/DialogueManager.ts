import type { Rng } from '../../core/random';
import type { RoleLines } from '../../dialogue/eventLines';

/** Hands out lines without repeating one until its bag is empty. */
export class DialogueManager {
  private readonly bags = new Map<string, string[]>();
  private readonly last = new Map<string, string>();

  /** lines: event id → role → words, with `any` as the fallback. */
  constructor(
    private readonly lines: Readonly<Record<string, RoleLines>>,
    private readonly rand: Rng,
  ) {}

  /** The next line of a role, or an empty string when it has none. */
  next(id: string, role: string): string {
    const list = this.lines[id]?.[role] ?? this.lines.any?.[role] ?? [];
    if (!list.length) return '';
    const key = `${id}.${role}`;
    let bag = this.bags.get(key);
    if (!bag?.length) {
      bag = list.length > 1 ? list.filter((line) => line !== this.last.get(key)) : [...list];
      this.bags.set(key, bag);
    }
    const [line] = bag.splice(Math.floor(this.rand() * bag.length), 1);
    this.last.set(key, line);
    return line;
  }
}
