/** A tiny store outside React: the game writes it, components subscribe to it. */
export interface Store<T extends object> {
  get: () => T;
  /** Merges the changes. Nobody is told when nothing really changed. */
  set: (changes: Partial<T>) => void;
  subscribe: (listener: () => void) => () => void;
}

const isPlainObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

/** Equal, or two objects whose fields are all identical. */
function same(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (!isPlainObject(a) || !isPlainObject(b)) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((k) => Object.is(a[k], b[k]));
}

export function createStore<T extends object>(initial: T): Store<T> {
  let state = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => state,
    set(changes) {
      const keys = Object.keys(changes) as (keyof T)[];
      const changed = keys.filter((k) => !same(state[k], changes[k]));
      if (!changed.length) return;
      const next = { ...state };
      // Unchanged fields keep their old identity, so their readers do not render again.
      for (const k of changed) next[k] = changes[k] as T[keyof T];
      state = next;
      for (const listener of listeners) listener();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
