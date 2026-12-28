export interface Trace {
  /** What the address asked for. */
  query: string;
  /** The keys held at every step, as "<mask>x<steps> ...": right 1, left 2, down 4, up 8, swing 16, sprint 32, jump 64. */
  inputs: string;
  /** Once a second: where everybody stands, what they do and say, the score, the event and the camera. */
  samples: string[];
  /** How often each sound was asked for. */
  sounds: Record<string, number>;
  log: Record<string, unknown>[];
}

export interface RunOptions {
  /** Replays these keys. Without them a robot plays. */
  inputs?: string;
  steps?: number;
  /** The robot stands still. */
  lazy?: boolean;
  /** The robot sprints most of the time and jumps every two seconds. */
  restless?: boolean;
  /** Ends once the first event has packed up. */
  stopAfterEvent?: boolean;
}

/** Plays one run inside the page and writes down what happened. It must not use anything from outside itself. */
export function playRun({
  inputs,
  steps = 0,
  lazy = false,
  restless = false,
  stopAfterEvent = false,
}: RunOptions): Omit<Trace, 'query'> {
  const handle = window.game!;
  const { game } = handle;
  const HELD = [
    ['ArrowRight', 1],
    ['ArrowLeft', 2],
    ['ArrowDown', 4],
    ['ArrowUp', 8],
    ['ShiftLeft', 32],
  ] as const;
  const CELL = 0.5;

  // ---- Counting sounds
  const HEARD = [
    ...['step', 'swing', 'tag', 'gasp', 'poof', 'lost', 'arrive', 'moo'],
    ...['opening', 'act', 'prize', 'pity', 'click', 'talk'],
  ];
  const sounds: Record<string, number> = {};
  const sound = game.sound as unknown as Record<string, (...args: unknown[]) => unknown>;
  for (const name of HEARD) {
    const original = sound[name];
    sound[name] = function (this: unknown, ...args: unknown[]) {
      const key = name === 'act' || name === 'opening' ? `${name}:${String(args[0])}` : name;
      sounds[key] = (sounds[key] ?? 0) + 1;
      return original.apply(this, args);
    };
  }

  // ---- Writing down
  const r = (v: number) => Math.round(v * 1000) / 1000;
  type Someone = (typeof game.crowd.npcs)[number] | (typeof game.events.actors)[number];
  const who = (o: Someone) =>
    [o.kind, 'mode' in o ? o.mode : '', r(o.x), r(o.z), r(o.yaw), o.body.now, o.body.currentMood].join(',');
  const sample = () => {
    const { player: p, run, cameraRig: cam, particles, crowd, events, bubbles } = game;
    const e = events.now;
    const score = [run.score, run.tags, run.combo, run.bestCombo, r(run.comboT)];
    const props = e?.props.map(({ prop }) => [prop.name, r(prop.group.position.x), r(prop.group.position.z)].join(':'));
    return [
      [r(p.x), r(p.y), r(p.z), r(p.yaw), r(p.vx), r(p.vz), p.person.now, p.person.currentMood].join(','),
      [...score, r(cam.x), r(cam.z), r(cam.distance), particles.cursor, crowd.due.length].join(','),
      crowd.npcs.map(who).join('|'),
      e
        ? [
            ...[e.id, e.phase, e.done, r(e.left), e.task, e.solids.length],
            props!.join(' '),
            e.actors.map(who).join('|'),
          ].join(';')
        : '',
      bubbles.bubbles
        .filter((b) => b.life > 0)
        .map((b) => b.element.textContent)
        .join('|'),
    ].join(' # ');
  };

  // ---- The robot: runs to the event's goal, or after the nearest person, and swings in reach
  let way = [0, 0];
  const robot = (step: number): number => {
    const { player, events, crowd, nav } = game;
    const { goal, now } = events;
    let target: { x: number; z: number } | null = null;
    let near = 0.35;
    let swing = false;
    if (goal) {
      target = { x: goal.x, z: goal.z };
      if (goal.act === 'think') {
        const { pads, right, pause } = now!.data as { pads: (typeof target)[]; right: number; pause: number };
        target = { x: pads[right].x, z: pads[right].z + (pause > 0 ? 2.5 : 0) };
      }
      const distance = Math.hypot(target.x - player.x, target.z - player.z);
      near = { swing: 2.2, beat: 2, wait: 0.8, go: 0.35, think: 0.35 }[goal.act];
      swing =
        (goal.act === 'swing' && distance < 3) || (goal.act === 'beat' && distance < 3.5 && (goal.off ?? 1) < 0.08);
    } else {
      const nearest = crowd.nearest(true);
      if (nearest) {
        target = nearest.npc;
        near = 1;
        swing = nearest.distance < 2.6;
      }
    }
    let mask = swing ? 16 : 0;
    if (!target) return mask;
    const dx = target.x - player.x;
    const dz = target.z - player.z;
    const distance = Math.hypot(dx, dz);
    if (distance <= near) return mask;

    let clear = true;
    for (let k = 0.5; k < distance; k += 0.5) {
      if (nav.blocked(player.x + (dx / distance) * k, player.z + (dz / distance) * k)) clear = false;
    }
    let vx = dx;
    let vz = dz;
    if (!clear) {
      if (step % 6 === 0) {
        const flow = nav.flowTo(target.x, target.z);
        let best = 1e9;
        way = [0, 0];
        for (let j = -2; j <= 2; j++) {
          for (let i = -2; i <= 2; i++) {
            const cell = nav.cellOf(player.x + i * CELL, player.z + j * CELL);
            if (cell < 0 || flow[cell] < 0 || flow[cell] >= best) continue;
            best = flow[cell];
            way = [i, j];
          }
        }
      }
      [vx, vz] = way;
    }
    // Round an event's thing that stands in the way.
    const inWay = events.solids.find(
      (o) =>
        Math.hypot(o.x - player.x, o.z - player.z) < o.r + 0.9 &&
        (o.x - player.x) * vx + (o.z - player.z) * vz > 0 &&
        Math.hypot(o.x - target.x, o.z - target.z) > 0.3,
    );
    if (inWay) {
      const a = inWay.x - player.x;
      const b = inWay.z - player.z;
      const side = Math.sign(a * vz - b * vx) || 1;
      vx = -b * side * 2;
      vz = a * side * 2;
    }
    const length = Math.hypot(vx, vz) || 1;
    if (vx / length > 0.35) mask |= 1;
    if (vx / length < -0.35) mask |= 2;
    if (vz / length > 0.35) mask |= 4;
    if (vz / length < -0.35) mask |= 8;
    return mask;
  };

  // ---- Playing
  const recorded = inputs?.split(' ').flatMap((run) => {
    const [mask, count] = run.split('x').map(Number);
    return Array<number>(count).fill(mask);
  });
  const total = recorded?.length ?? steps;
  const samples: string[] = [];
  const held: [mask: number, steps: number][] = [];
  let sawEvent = false;
  for (let i = 0; i < total; i++) {
    const mask = recorded
      ? recorded[i]
      : lazy
        ? 0
        : robot(i) | (restless ? (i % 300 < 200 ? 32 : 0) | (i % 120 === 60 ? 64 : 0) : 0);
    const last = held.at(-1);
    if (last?.[0] === mask) last[1]++;
    else held.push([mask, 1]);
    for (const [key, bit] of HELD) handle.hold(key, (mask & bit) !== 0);
    if (mask & 16) handle.press('KeyF');
    if (mask & 64) handle.press('Space');
    handle.step(1, false);
    if (i % 60 === 59) samples.push(sample());
    if (game.events.now) sawEvent = true;
    else if (stopAfterEvent && sawEvent) break;
  }
  samples.push(sample());
  return {
    inputs: held.map((h) => h.join('x')).join(' '),
    samples,
    sounds,
    log: game.log.map((entry) => ({ ...entry, t: r(entry.t) })),
  };
}
