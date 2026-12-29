# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

APA ASHBE! (আপা আসবে!) is a 3D cartoon chase game set in a Bangladeshi street, a political satire. React is the
interface, plain Three.js is the game. The leading figures are caricatures of real politicians: some of their lines are
reported sayings, the rest are made up. Their voices are ready-made synthetic ones and must not be made to copy
anybody's.

## Commands

```sh
npm run dev                # Vite dev server
npm run build              # type check, then dist/
npm run check              # typecheck, lint, format:check, unit and browser tests, in that order
npm run typecheck
npm run lint
npm run format             # Prettier; docs/ and brief.md are excluded
npm run build:character    # rebuild public/models/*.glb; add `-- lazy` for one figure
npm run build:heads        # sculpt public/models/heads/*.bin
npm run build:voice        # record public/voice/*.mp3 with Gemini; needs GEMINI_API_KEY in .env and ffmpeg
```

Tests:

```sh
npx vitest run tests/unit/core.test.ts -t "readLaunchOptions"   # one unit file, one test
npx playwright test npc                                         # one browser spec, by file name
npx playwright test npc -g "changes nothing about the chase"    # one browser test
npm run test:record                                             # record the replay traces again, see below
```

The browser tests need Google Chrome. They build the game and serve it on port 4317 themselves. The whole suite takes
several minutes, most of it `replay.spec.ts`.

## Architecture

**The game and the interface are two halves.** `src/game` never imports React (ESLint enforces it). `src/app/main.tsx`
makes one `Game` outside React. `HudPresenter` writes snapshots to `src/store`, which components read; values that
change every frame bypass React through `useGameFrame`.

**`Game.ts` owns the systems, the scenes and the loop.** Systems reach each other through `GameContext`
(`core/context.ts`), random events only through the smaller `EventWorld`. The simulation runs in fixed 60 Hz steps;
`draw(alpha)` interpolates between the last two. State changes belong in `step`, never in `draw`.

**Runs must replay exactly.** `tests/e2e/traces` holds recorded runs that `replay.spec.ts` compares second by second.

- Gameplay chance comes only from `SeededRandom` (`Math.random` is a lint error in `src/game`). The order and number of
  calls matter: one extra call changes everything after it. Decoration has its own generator.
- Moving a wall or hiding place, or changing a rule or a number in `config/tuning.ts`, can change the traces. If they fail,
  find out why. Record them again only when the change of behaviour was wanted.

**The world is built in code** (`src/game/world`), district by district. Colliders are given by hand next to the shapes
and are not derived from meshes. `AREAS` in `world/areas.ts` sets the edge of the world.

**Characters come in two kinds.** The people in the chase are simple figures built in code. The player, and the six
street characters in `characters/npc`, are `.glb` files. `population/` brings those six out to stand and walk
about, `ai/` holds their state machine, senses, movement and manners: they notice the player, run away and hide, but have no part in the
chase yet.

**The `.glb` files are generated** by `tools/character`. Change the sculpting code and rebuild, never the files. The same
input gives the same bytes. Node runs these tools directly with type stripping, so they cannot use enums or
constructor parameter properties, and their imports need the `.ts` ending.

**Freeing a Three.js geometry also frees attributes it shares with others** in the graphics card. See `NpcLooks.free`
before sharing or disposing shapes.

## Checking in the browser

Address options are read in `core/launchOptions.ts`; `docs/architecture.md` lists them. The most useful:

- `?scene=play` skips the title, `?seed=<n>` fixes the chances, `?event=<id>` starts with that event.
- `?debug=1` puts the running game on `window.game`.
- `?manual=1` does the same with the loop stopped; `window.game.step(n)` moves it. Browser tests use this through
  `openManual` in `tests/e2e/helpers.ts`.
- `?collision=1` draws the colliders and the walkable squares, `?spawns=1` the spawn zones and the population,
  `?ai=1` the states of the street characters, `?senses=1` what they see of the player,
  `?moves=1` where they run, `?manners=1` their personalities (T brings them one by one),
  `?hiding=1` where they can hide.
- `?population=<n>` sets how many people stand about. `openManual` asks for none unless the test names a number.

## Conventions

- Every new file in `public/` gets an entry in `docs/provenance.yaml`.
- `evidence/` is a record of the old prototype and is not part of the game.

## Where to read more

- `docs/architecture.md`: replays, adding an event, the player, collision, attacks, the camera, and known limits
- `docs/street.md`: building districts
- `docs/player-model.md`, `docs/npc-characters.md`: the models, their clips, and what a replacement has to bring
- `brief.md`: the original idea of the game
