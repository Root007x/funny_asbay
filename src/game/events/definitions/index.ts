import type { AnyEventDefinition } from '../types';
import { announce } from './announce';
import { convoy } from './convoy';
import { countdown } from './countdown';
import { gate } from './gate';
import { gatekeeper } from './gatekeeper';
import { leaderCall } from './leaderCall';
import { newsVan } from './newsVan';
import { press } from './press';
import { returnDate } from './returnDate';
import { rumour } from './rumour';
import { speech } from './speech';
import { suitcase } from './suitcase';

/** The twelve random events, in the order they join the hat. */
export const EVENT_DEFINITIONS: readonly AnyEventDefinition[] = [
  returnDate,
  leaderCall,
  suitcase,
  newsVan,
  press,
  gate,
  convoy,
  announce,
  rumour,
  countdown,
  gatekeeper,
  speech,
];
