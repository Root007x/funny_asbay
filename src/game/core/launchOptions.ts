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
  /** ?render=cheap draws small and without shadows, for headless runs. */
  cheap: boolean;
  /** ?seed=<n> replays the same chances. */
  seed: number | null;
  /** ?scene=play|figures opens there instead of on the title. ?npcs=1 goes to the street by itself. */
  scene: string | null;
  /** ?event=<id> starts that random event first. */
  event: string | null;
  /** ?touch shows the phone controls anywhere. */
  touch: boolean;
}

export function readLaunchOptions(search: string): LaunchOptions {
  const params = new URLSearchParams(search);
  const npcs = params.get('npcs') === '1';
  return {
    manual: params.get('manual') === '1',
    debug: params.get('debug') === '1',
    collision: params.get('collision') === '1',
    npcs,
    cheap: params.get('render') === 'cheap',
    seed: Number(params.get('seed')) || null,
    scene: params.get('scene') ?? (npcs ? 'play' : null),
    event: params.get('event'),
    touch: params.has('touch'),
  };
}
