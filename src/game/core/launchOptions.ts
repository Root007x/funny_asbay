/** What the address bar may ask for. Players never need any of it; checks and debugging do. */
export interface LaunchOptions {
  /** ?manual=1 stops the loop: a test steps the game itself. */
  manual: boolean;
  /** ?debug=1 puts a handle on window.game while the loop runs as usual. */
  debug: boolean;
  /** ?collision=1 shows what people bump into and where they can walk; see CollisionDebug. */
  collision: boolean;
  /** ?npcs=1 shows the street characters from the model files; see NpcTestArea. */
  npcs: boolean;
  /** ?population=<n> brings that many street characters out, 0 none. null: as many as usual. */
  population: number | null;
  /** ?spawns=1 shows where they appear and what the population does; see PopulationDebug. */
  spawns: boolean;
  /** ?ai=1 shows what is on their minds; see AiDebug. */
  ai: boolean;
  /** ?senses=1 shows what they see and how aware they are of the player; see SensesDebug. */
  senses: boolean;
  /** ?moves=1 shows how they move and where they run; see MovementDebug. */
  moves: boolean;
  /** ?manners=1 shows their personalities, clips and faces; see PersonalityDebug. */
  manners: boolean;
  /** ?hiding=1 shows what they can hide behind and how they do; see HidingDebug. */
  hiding: boolean;
  /** ?render=cheap draws small and without shadows, for headless runs. */
  cheap: boolean;
  /** ?seed=<n> replays the same chances. */
  seed: number | null;
  /**
   * ?scene=play|figures opens there instead of on the title. ?npcs, ?spawns, ?ai, ?senses, ?moves, ?manners and
   * ?hiding go to the street by themselves.
   */
  scene: string | null;
  /** ?event=<id> starts that random event first. */
  event: string | null;
  /** ?touch shows the phone controls anywhere. */
  touch: boolean;
}

export function readLaunchOptions(search: string): LaunchOptions {
  const params = new URLSearchParams(search);
  const npcs = params.get('npcs') === '1';
  const spawns = params.get('spawns') === '1';
  const ai = params.get('ai') === '1';
  const senses = params.get('senses') === '1';
  const moves = params.get('moves') === '1';
  const manners = params.get('manners') === '1';
  const hiding = params.get('hiding') === '1';
  const people = params.get('population');
  return {
    manual: params.get('manual') === '1',
    debug: params.get('debug') === '1',
    collision: params.get('collision') === '1',
    npcs,
    // The test area has its own people.
    population: people !== null ? Math.max(0, Number(people) || 0) : npcs ? 0 : null,
    spawns,
    ai,
    senses,
    moves,
    manners,
    hiding,
    cheap: params.get('render') === 'cheap',
    seed: Number(params.get('seed')) || null,
    scene: params.get('scene') ?? (npcs || spawns || ai || senses || moves || manners || hiding ? 'play' : null),
    event: params.get('event'),
    touch: params.has('touch'),
  };
}
