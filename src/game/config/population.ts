/** How many street characters are out, where they may appear and when they go. Lengths in units, times in seconds. */
export interface PopulationConfig {
  /** With fewer than this, replacements come several at a time. */
  minimum: number;
  /** Replacements come one by one until there are this many. */
  target: number;
  /** Never more than this, whoever asks. Everybody costs about 26,000 triangles while in the picture. */
  maximum: number;
  /** How many are there at the start of a run. */
  initial: number;
  /** The most of one character at once. */
  perVariant: number;
  /** The most that are made in one step. */
  perStep: number;
  /** Between two replacements. */
  interval: number;
  /** Places looked at for one person before giving up until the next time. */
  attempts: number;
  /** Between two people. */
  gap: number;
  /** Nobody appears nearer to the player than this, */
  playerGap: number;
  /** nor farther away than this. */
  reach: number;
  /** Whoever is farther from the player than this goes home. */
  despawnAt: number;
  /** For this long after they came, distance does not send people home. */
  protection: number;
  /** Farther away than this, people are drawn without their ink line: half the triangles. */
  detailWithin: number;
  /** Beyond that their figures are moved only in one of so many steps, and in fewer where the camera does not look. */
  farSteps: number;
  unseenSteps: number;
  /** Between two looks at who is far away. */
  sweepEvery: number;
  /** The same seed gives the same people in the same places. null: other ones in every run. */
  seed: number | null;
}

/** For a town of 78 by 68 units and a player who covers 8 to 11 of them in a second. */
export const POPULATION: Readonly<PopulationConfig> = {
  minimum: 5,
  target: 8,
  maximum: 12,
  initial: 8,
  perVariant: 3,
  perStep: 2,
  interval: 2.5,
  attempts: 16,
  gap: 2.4,
  playerGap: 9,
  reach: 40,
  despawnAt: 52,
  protection: 5,
  detailWithin: 20,
  farSteps: 2,
  unseenSteps: 4,
  sweepEvery: 0.5,
  seed: null,
};

const COUNTS = [
  ...(['minimum', 'target', 'maximum', 'initial', 'perVariant', 'perStep'] as const),
  ...(['attempts', 'farSteps', 'unseenSteps'] as const),
];
const POSITIVE = [
  ...(['perVariant', 'perStep', 'attempts', 'interval', 'sweepEvery', 'reach', 'despawnAt'] as const),
  ...(['farSteps', 'unseenSteps'] as const),
];
const AMOUNTS = [
  'interval',
  'gap',
  'playerGap',
  'reach',
  'despawnAt',
  'protection',
  'detailWithin',
  'sweepEvery',
] as const;

/** The usual settings with some changed. Throws when they contradict each other. */
export function populationConfig(changes: Partial<PopulationConfig> = {}): PopulationConfig {
  const c = { ...POPULATION, ...changes };
  const wrong = [
    ...COUNTS.filter((key) => !Number.isInteger(c[key]) || c[key] < 0).map((key) => `${key} is no whole number`),
    ...AMOUNTS.filter((key) => !(c[key] >= 0)).map((key) => `${key} is no amount`),
    ...POSITIVE.filter((key) => c[key] === 0).map((key) => `${key} is 0`),
    c.minimum > c.target && 'minimum is above target',
    c.target > c.maximum && 'target is above maximum',
    c.initial > c.maximum && 'initial is above maximum',
    c.playerGap >= c.reach && 'playerGap is not below reach',
    c.despawnAt <= c.reach && 'despawnAt is not above reach',
  ].filter((problem) => problem !== false);
  if (wrong.length) throw new Error(`The population cannot be set up like this: ${wrong.join(', ')}.`);
  return c;
}

/** Settings for a certain number of people, as far as the maximum allows. With 0 nothing is even loaded. */
export function crowdOf(count: number, changes: Partial<PopulationConfig> = {}): PopulationConfig {
  const { maximum } = populationConfig(changes);
  const wanted = Math.min(Math.max(0, Math.floor(count)), maximum);
  return populationConfig({ ...changes, maximum: wanted && maximum, minimum: wanted, target: wanted, initial: wanted });
}
