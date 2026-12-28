import { useId, useState } from 'react';
import { settings, type VolumeKey } from '../../game/core/settings';
import { useGame } from '../../hooks/useGame';

interface Props {
  label: string;
  volume: VolumeKey;
}

export function VolumeSlider({ label, volume }: Props) {
  const game = useGame();
  const id = useId();
  const [value, setValue] = useState(() => settings.volume(volume));
  return (
    <>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="range"
        min="0"
        max="1"
        step="0.05"
        value={value}
        onChange={(e) => {
          const next = e.target.valueAsNumber;
          setValue(next);
          game.setVolume(volume, next);
        }}
      />
    </>
  );
}
