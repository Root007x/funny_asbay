import { TUNING } from '../config/tuning';
import { clamp } from './math';
import { saveStore } from './SaveStore';

export type VolumeKey = 'music_volume' | 'effects_volume' | 'voice_volume';
const VOLUME_KEYS: readonly VolumeKey[] = ['music_volume', 'effects_volume', 'voice_volume'];

/** The player's own settings, kept between visits. */
export const settings = {
  loadVolumes(): void {
    for (const key of VOLUME_KEYS) {
      const saved = parseFloat(saveStore.get(key, ''));
      if (Number.isFinite(saved)) TUNING[key].value = clamp(saved, 0, 1);
    }
  },
  volume: (key: VolumeKey): number => TUNING[key].value,
  setVolume(key: VolumeKey, value: number): void {
    TUNING[key].value = clamp(value, 0, 1);
    saveStore.set(key, String(value));
  },
  get muted(): boolean {
    return saveStore.get('muted', '') === '1';
  },
  set muted(muted: boolean) {
    saveStore.set('muted', muted ? '1' : '');
  },
  get best(): number {
    return Number(saveStore.get('best', '0')) || 0;
  },
  set best(best: number) {
    saveStore.set('best', String(best));
  },
};
