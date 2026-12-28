# How the game is put together

## Two halves

- **The game** (`src/game`) is plain TypeScript and Three.js. It never imports React; ESLint enforces that.
- **The interface** (`src/components`) is React. It reads the game's store and calls a few methods on `Game`.

`src/app/main.tsx` makes one `Game`, outside React, so rendering can never restart it.

### Why not React Three Fiber

The game runs its own fixed 60 Hz steps and is mostly pooled objects that move every frame. Passing those through
React would add work to each frame and make replays harder to keep exact.

## From the game to the screen

1. `HudPresenter` turns the state into a `GameSnapshot` after each frame.
2. The store passes on only real changes, so components render a few times a second at most.
3. Values that move every frame (time bars, the arrow, growing words) go through `useGameFrame`, which writes to the
   element directly.
4. `useLayoutReport` goes the other way: it tells the game where cards are, so speech bubbles keep clear of them.

Speech bubbles are page elements that the game moves itself, for the same reason.

## Inside `src/game`

| Folder | What it does |
| --- | --- |
| `Game.ts` | Builds the systems, owns the scenes and the loop |
| `core` | Loop, camera, renderer, seeded chance, save data, `GameContext` |
| `scenes` | Title, play, pause, and `figures` for looking at the models |
| `input`, `player`, `npc` | The keys and stick, the player, everybody who runs away |
| `world` | The street by district, walls, path finding |
| `characters` | The cast, their bodies, faces and animation clips |
| `events/engine` | One random event at a time: choice, phases, lines, rewards |
| `events/definitions` | The twelve events, one file each |
| `events/props` | The things that events bring |
| `effects`, `audio`, `dialogue` | Puffs and bubbles, sound made in code, all spoken lines |
| `config/tuning.ts` | Every number that changes how the game feels |

A system gets the others through `GameContext`. Events see only `EventWorld`, a smaller set.

## Rules that keep replays exact

- Gameplay chance comes from `SeededRandom` only. ESLint refuses `Math.random` in the game.
- The **order** of calls to it matters. One more call changes everything after it.
- Decoration (puffs, street details) has its own generator, so it cannot disturb a run.
- Movement happens in `step`, never in `draw`.

## Adding a random event

1. Add its id to `EventId` in `events/types.ts`. The compiler then asks for its opening sound.
2. Write `events/definitions/<id>.ts` with `defineEvent`, and add it to `definitions/index.ts`.
3. Add its lines to `dialogue/eventLines.ts`, and new props to `events/props`.
4. Add the id to `EVENT_IDS` in `tests/e2e/helpers.ts`, then run `npm run test:record`.

## Addresses for checking

| Address | What it does |
| --- | --- |
| `?scene=play`, `?scene=figures` | Opens there |
| `?event=<id>` | That event comes first |
| `?seed=<n>` | The same chances every time |
| `?touch=1` | Phone controls anywhere |
| `?render=cheap` | Small and without shadows |
| `?debug=1` | `window.game` for the console |
| `?manual=1` | The loop stands still; `window.game.step(n)` moves it |

## The player controller

| File | What it does |
| --- | --- |
| `input/bindings.ts` | Which keys do what. Change a key here, and in the words of the title card and the hints |
| `input/KeyboardInput.ts`, `input/TouchInput.ts` | One `InputSource` each; neither knows of the other |
| `input/InputController.ts` | Adds the sources up to one direction, never longer than 1, plus actions such as `jump` |
| `player/movement.ts` | Speed, walls, turning, jumping and falling, as functions without graphics or browser |
| `player/PlayerAnimation.ts` | Picks idle, walk, run, sprint or jump from what the body really does |
| `player/Player.ts` | Ties these together, and swings the broom |

Speeds, jump height, gravity and the turning rate are in `config/tuning.ts`.

**For the camera step:** running is relative to `cameraRig.heading`, a yaw in Three.js terms (0 looks along -z). It
stays 0 until a camera turns it. The camera must set it in a step, not while drawing, or replays will differ.

**For the phone buttons:** call `game.input.touch.press('jump')` and `game.input.touch.holdSprint(on)`.

### Limits

- The street is flat and walls have no height: a jump does not clear obstacles, and nothing can be stood on.
- Phones cannot jump or sprint until they have buttons for it.
- A swing still turns the player to the nearest person at once; the broom's spin covers it.
