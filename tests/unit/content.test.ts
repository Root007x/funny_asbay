import { describe, expect, it } from 'vitest';
import { EVENT_LINES } from '../../src/game/dialogue/eventLines';
import { EVENT_OPENINGS } from '../../src/game/audio/eventSounds';
import { EVENT_DEFINITIONS } from '../../src/game/events/definitions';

describe('random events', () => {
  it('has twelve of them, each with its own name', () => {
    expect(new Set(EVENT_DEFINITIONS.map((d) => d.id)).size).toBe(12);
    expect(new Set(EVENT_DEFINITIONS.map((d) => d.title)).size).toBe(12);
  });

  it.each(EVENT_DEFINITIONS.map((d) => d.id))('%s has an opening sound and its own lines', (id) => {
    const lines = (EVENT_LINES as Record<string, Record<string, readonly string[]>>)[id];
    expect(EVENT_OPENINGS[id]).toBeDefined();
    expect(Object.keys(lines).length).toBeGreaterThan(0);
    expect(Object.values(lines).every((role) => role.length > 0 && role.every((words) => words.trim()))).toBe(true);
  });
});
