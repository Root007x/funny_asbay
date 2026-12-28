import type { CharacterKind } from '../cast';
import type { FigureSpec } from '../types';
import { buildChakhor } from './chakhor';
import { buildChamcha } from './chamcha';
import { buildGuard } from './guard';
import { buildMic } from './mic';
import { buildNeta } from './neta';
import { buildPlayer } from './player';
import { buildSelfie } from './selfie';

export const FIGURES: Record<CharacterKind, (p: FigureSpec) => void> = {
  player: buildPlayer,
  neta: buildNeta,
  chamcha: buildChamcha,
  chakhor: buildChakhor,
  mic: buildMic,
  selfie: buildSelfie,
  guard: buildGuard,
};
