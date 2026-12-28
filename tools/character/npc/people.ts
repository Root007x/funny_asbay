/** Six made-up people of the street. Nobody real is meant. */
import { confused } from './people/confused.ts';
import { dramatic } from './people/dramatic.ts';
import { lazy } from './people/lazy.ts';
import { nervous } from './people/nervous.ts';
import { overconfident } from './people/overconfident.ts';
import { runner } from './people/runner.ts';

export const PEOPLE = { nervous, overconfident, lazy, dramatic, confused, runner } as const;
