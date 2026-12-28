import { panelCanvas } from '../../game/world/paint';

let painted: string | null = null;

/** The strip of rickshaw art, painted once. */
const bandImage = () => (painted ??= `url(${panelCanvas(420, 100, { bg: '#0b7f86' }).toDataURL()})`);

export function PaintedBand() {
  return <div className="band" style={{ backgroundImage: bandImage() }} />;
}
