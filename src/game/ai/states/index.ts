import type { AiState } from '../../config/npcAi';
import type { NpcAiState } from '../types';
import { alert } from './alert';
import { flee } from './flee';
import { hide } from './hide';
import { idle } from './idle';
import { panic } from './panic';
import { patrol } from './patrol';
import { react } from './reaction';

/** They keep nothing themselves, so everybody shares them. */
export const STATES: Readonly<Record<AiState, NpcAiState>> = {
  IDLE: idle,
  PATROL: patrol,
  ALERT: alert,
  PANIC: panic,
  FLEE: flee,
  HIDE: hide,
  REACT: react,
};
