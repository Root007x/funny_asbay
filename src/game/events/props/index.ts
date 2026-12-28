import type * as THREE from 'three';
import { addConvoyProps } from './convoy';
import { addCountdownProps } from './countdown';
import { addDateMachine } from './dateMachine';
import { addGate } from './gate';
import { addGatekeeperProps } from './gatekeeper';
import { addNewsVanProps } from './newsVan';
import { addPhone } from './phone';
import { addPressProps } from './press';
import { PropStock } from './PropKit';
import { addRumourProps } from './rumour';
import { addSharedProps } from './shared';
import { addSpeakers } from './speaker';
import { addStages } from './stage';
import { addSuitcases } from './suitcases';

/** Builds everything the random events bring. */
export function stockEventProps(scene: THREE.Scene, shadows: boolean): PropStock {
  const stock = new PropStock(scene, shadows);
  for (const add of [
    addDateMachine,
    addGate,
    addPressProps,
    addPhone,
    addSuitcases,
    addCountdownProps,
    addNewsVanProps,
    addConvoyProps,
    addGatekeeperProps,
    addStages,
    addRumourProps,
    addSpeakers,
    addSharedProps,
  ])
    add(stock.kit);
  return stock;
}
