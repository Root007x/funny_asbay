const PREFIX = 'apa-ashbe-';

/** Small values kept between visits. In private mode they last for this visit only. */
export const saveStore = {
  get(key: string, fallback: string): string {
    try {
      return localStorage.getItem(PREFIX + key) ?? fallback;
    } catch {
      return fallback;
    }
  },
  set(key: string, value: string): void {
    try {
      localStorage.setItem(PREFIX + key, value);
    } catch {
      // Storage is blocked or full: the game plays on without saving.
    }
  },
};
