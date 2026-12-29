import type { CharacterKind } from '../cast';
import type { FigureSpec } from '../types';
import { buildGuard } from './guard';
import {
  buildAbba,
  buildAmma,
  buildApa,
  buildChakhor,
  buildChamcha,
  buildChatro,
  buildFakhrul,
  buildHasnat,
  buildJamaat,
  buildJubo,
  buildKhoka,
  buildMic,
  buildNeta,
  buildPatwari,
  buildSelfie,
} from './leaders';
import { buildPlayer } from './player';

export const FIGURES: Record<CharacterKind, (p: FigureSpec) => void> = {
  player: buildPlayer,
  neta: buildNeta,
  chamcha: buildChamcha,
  chakhor: buildChakhor,
  mic: buildMic,
  selfie: buildSelfie,
  guard: buildGuard,
  patwari: buildPatwari,
  hasnat: buildHasnat,
  jamaat: buildJamaat,
  apa: buildApa,
  fakhrul: buildFakhrul,
  chatro: buildChatro,
  jubo: buildJubo,
  abba: buildAbba,
  amma: buildAmma,
  khoka: buildKhoka,
};
