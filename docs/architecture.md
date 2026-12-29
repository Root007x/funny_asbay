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

Speech bubbles are page elements that the game moves itself, for the same reason. What is said goes through
`dialogue/Speech.ts`: one line at a time, written at the foot of the screen with the speaker's name, marked over their
head and played aloud together. It is cut off when the speaker is left behind.

## Inside `src/game`

| Folder | What it does |
| --- | --- |
| `Game.ts` | Builds the systems, owns the scenes and the loop |
| `core` | Loop, camera, renderer, seeded chance, save data, `GameContext` |
| `scenes` | Title, the television clip, play, pause, and `figures` for looking at the models |
| `input`, `player`, `npc` | The keys and stick, the player, everybody who runs away |
| `world` | The street by district, walls, path finding: [street.md](street.md) |
| `debug` | The views of the collision shapes, of the population, of their minds, senses, movement and personalities, and the test area for street characters; loaded only when asked for |
| `assets` | Loads models from files |
| `characters` | The cast, their bodies, faces and animation clips. The player's comes from a file: [player-model.md](player-model.md) |
| `characters/npc` | Six street characters from files: [npc-characters.md](npc-characters.md) |
| `ai` | What is on the minds of the street characters, how they move and escape, and how they carry themselves: [the same page](npc-characters.md#the-mind) |
| `population` | How many of them stand about, where they come and when they go: [the same page](npc-characters.md#the-population) |
| `events/engine` | One random event at a time: choice, phases, lines, rewards |
| `events/definitions` | The twelve events, one file each |
| `events/props` | The things that events bring |
| `effects`, `audio`, `dialogue` | Puffs and bubbles, effects made in code and recorded voices, all spoken lines |
| `config/tuning.ts` | Every number that changes how the game feels |
| `config/population.ts`, `config/npcAi.ts`, `config/npcSenses.ts`, `config/npcMovement.ts`, `config/npcPersonality.ts` | The numbers of the population, their minds, senses, movement and personalities |

A system gets the others through `GameContext`. Events see only `EventWorld`, a smaller set.

## Rules that keep replays exact

- Gameplay chance comes from `SeededRandom` only. ESLint refuses `Math.random` in the game.
- The **order** of calls to it matters. One more call changes everything after it.
- Decoration (puffs, street details) has its own generator, so it cannot disturb a run.
- Movement happens in `step`, never in `draw`.

There is one loop (`core/GameLoop.ts`). In a step of the chase (`PlayScene.update`) come, in this order: input, looking
around, the player with their attack and animation, the camera, the crowd, the event, the population. Then the frame is drawn between the
last two steps. `core/disposeTree.ts` frees whatever a tree of objects keeps in the graphics card.

## Adding a random event

1. Add its id to `EventId` in `events/types.ts`. The compiler then asks for its opening sound.
2. Write `events/definitions/<id>.ts` with `defineEvent`, and add it to `definitions/index.ts`.
3. Add its lines to `dialogue/eventLines.ts`, and new props to `events/props`.
4. Add the id to `EVENT_IDS` in `tests/e2e/helpers.ts`, then run `npm run test:record`.

## Addresses for checking

| Address | What it does |
| --- | --- |
| `?scene=play`, `?scene=figures` | Opens there |
| `?npcs=1` | The street characters stand in front of the player. N: next state, V: other looks |
| `?population=<n>` | That many people stand about, at most 12. 0: none, and their models are not loaded |
| `?spawns=1` | Shows where they appear, their numbers and what happens; also in the console. Z hides it |
| `?ai=1` | Shows what is on their minds; also in the console. X: all states in turn, B hides it |
| `?senses=1` | Shows what they see of the player and how aware they are; also in the console. V hides it |
| `?moves=1` | Shows how they move, where they run and what they feel ahead. G hides it |
| `?manners=1` | Shows their personalities, clips, speeds and faces. T: the next of the six before the player, H hides it |
| `?hiding=1` | Shows what they can hide behind, who hides where, and why there. K hides it |
| `?event=<id>` | That event comes first |
| `?seed=<n>` | The same chances every time |
| `?touch=1` | Phone controls anywhere |
| `?render=cheap` | Small and without shadows |
| `?debug=1` | `window.game` for the console; C shows the collision shapes, Z the spawn zones, B the minds, V the senses, G the movement, H and T the personalities, K the hiding places |
| `?collision=1` | The same, with the collision shapes shown from the start |
| `?manual=1` | The loop stands still; `window.game.step(n)` moves it |

## The player controller

| File | What it does |
| --- | --- |
| `input/bindings.ts` | Which keys do what. Change a key here, and in the words of the title card and the hints |
| `input/KeyboardInput.ts`, `input/TouchInput.ts` | One `InputSource` each; neither knows of the other |
| `input/InputController.ts` | Adds the sources up to one direction, never longer than 1, plus actions such as `jump` |
| `player/movement.ts` | Speed, walls, turning, jumping and falling, as functions without graphics or browser |
| `player/PlayerAnimation.ts` | Picks idle, walk, run, sprint or jump from what the body really does, and the clip of each attack |
| `player/PlayerAttack.ts` | Which attack is being made, and the cooldowns. See below |
| `player/Player.ts` | Ties these together; the light attack tags people |

Speeds, jump height, gravity and the turning rate are in `config/tuning.ts`.

Running is relative to `cameraRig.heading`, a yaw in Three.js terms (0 looks along -z).

**For the phone buttons:** call `game.input.touch.press('jump')` and `game.input.touch.holdSprint(on)`.

### Limits of the player

- Only things built with a `top` can be jumped onto or over: benches, flower beds, rails, tree rings. Everything else
  stops the player at any height, chairs and baskets too.
- Phones cannot jump or sprint until they have buttons for it.
- Only the stick of a phone, pushed a little, makes the player walk. Keys always run.
- A light attack still turns the player to the nearest person at once; the broom's spin covers it.

## Collision, ground and the edge of the world

| File | What it does |
| --- | --- |
| `world/areas.ts` | `AREAS`, the parts of the town one can be in. **This is where the world's edge is set** |
| `world/collision/colliders.ts` | The two shapes, a turned box and a circle, each with a height, and the sums about them |
| `world/collision/SpatialGrid.ts` | Finds what is near without going through everything |
| `world/collision/CollisionWorld.ts` | Moves a circle among them, and knows the height of the ground |
| `world/NavGrid.ts` | Free and blocked squares of 0.5, for finding ways |
| `debug/CollisionDebug.ts` | Draws all of this |

The shapes are given by hand while the street is built (`block`, `blockRound`, `floor`; see [street.md](street.md)) and
have nothing to do with the meshes. The player is a circle of radius 0.5, 2.3 high. `movement.ts` works out the wish,
`collision.move` carries it out: in pieces shorter than half the radius, so that nothing is jumped through, and pushed
straight out of whatever it runs into, which leaves the part of the movement along the wall.

- `statics` never change. `dynamic` are the things of the running event, set in every step. The path grid holds only the
  fixed ones.
- Whoever finds something put down on top of them is let out by at most 0.2 a step.
- The ground is 0, or the highest floor or `top` underfoot that is no more than `STEP_UP` (0.25) above the feet. Lower
  steps are walked up; a larger drop is a fall.
- Whatever belongs to no area is filled with `boundary` shapes. They stand behind visible walls, houses and barriers.

**For people who will find their own way later:** `collision.obstaclesNear(x, z, r, into)`, `solidAt`, `groundAt` and
`floorAt`, `areaAt(x, z)` for the kind of place, and `nav.blocked`, `nav.cellOf` and `nav.flowTo`. None of them needs
graphics.

**In the debug view** red is solid, yellow low enough to jump on, magenta the edge of the world, cyan the things of an
event, and white the player. Green squares are walkable, red ones are not.

### Limits of collision

- Things of random events have no height.
- Only the player feels the ground. Other people walk at height 0, so their feet sink a little into steps and pavements.
- Bushes, flowers and very thin parts are not solid.

## Attacks and the mouse

`PlayerAttack` is in one state at a time: `IDLE`, `LIGHT_ATTACK`, `HEAVY_CHARGE` or `HEAVY_ATTACK`. `request(kind)` asks
for an attack. It starts at once, or within 0.18 seconds if the player is still busy, or not at all. Each kind has its
own cooldown, counted from its start.

**To react to attacks,** listen:

```ts
const stop = game.player.attack.on((phase, kind) => {
  if (phase === 'strike' && kind === 'HEAVY_ATTACK') shakeTheTrees(game.player.attack.power);
});
```

A heavy attack charges while its button is held (`hold`), for at least 0.2 seconds, and starts when it is let go;
`attack.power` is 0 to 1. Pausing calls a charge off.

The phases are `charge` and `charged` (heavy only), `start`, `strike` (the moment the broom would hit) and `end`. A
restart of the game ends an attack without a call. The light attack is the old broom swing and tags people by itself, in
`Player.stepAttack`. For 0.12 seconds after its strike,
the heavy one hits everybody in front of the player within `heavy_attack_reach`: `Crowd.bat` tags them, for the same
points, and `npc/flight.ts` lets them fly, as far as `attack.power` takes them. A shot takes aim at somebody near and in
front. Both attacks count as a swing in the random events.

**To give an attack its own animation,** add a clip to `tools/character/animations.ts`, and one for the simple figure to
`characters/clips.ts`. Name it in `NEEDED` in `characters/playerModel.ts` and in `ATTACK_CLIPS` in
`PlayerAnimation.ts`. It is stretched to the attack's length and laid over the run. The light one plays `swing`. The
heavy one is a cricket shot of three clips, each starting in the last pose of the one before: `backlift` while it
charges, `ready` at full power, and `six` when the button is let go. `effects/BroomTrail.ts` draws the streak along the
way the broom really goes.

**The mouse** belongs to the game only on the canvas and only during the chase. Starting, resuming or clicking the street
captures it (Pointer Lock). When the browser takes it back, as on Escape, the game pauses. Where Pointer Lock is refused,
looking works with the free pointer.

The game also pauses when its tab is hidden, when its window loses the focus, and when the graphics card drops the
picture. A charged shot is called off by any pause.

In Firefox, Shift with the right button always opens the browser's menu; a page cannot prevent that. So do not make
players sprint and bat with exactly those two there.

While the game holds the mouse there is no cursor, so on a desktop Esc or P pauses, not the button on the screen.

**Settings** in `config/tuning.ts`: `light_attack_*`, `heavy_charge_*`, `heavy_attack_*`, `mouse_*_speed` and `touch_*_speed`.

## The camera

| File | What it does |
| --- | --- |
| `input/MouseInput.ts` | Turns the captured mouse into looking around |
| `input/DragLook.ts` | The same for a finger that is not on the stick |
| `core/CameraRig.ts` | Follows, turns, finds the best free place and glides there |
| `world/viewBlockers.ts` | What blocks the view, and the sums about it, without graphics |
| `core/Stage.ts` | Owns the Three.js camera; `setLens` changes its field of view |

It goes one way: input → `cameraRig.turn()` → `heading` → the player's next step → `cameraRig.step(player)`. The rig
knows of the player only `x`, `y` and `z`, and the player of the rig only `heading`.

Each step, the rig:

1. Eases toward where the mouse or finger wants it, and follows the player.
2. Looks for the best place: as far back as it can, and higher up when a wall leaves less than `cam_room` or hides
   the head.
3. Lets the lens glide there on a spring. The lens never enters anything: it slides over roofs and climbs walls.
4. Cuts to the best place only if the player has been hidden for 0.6 seconds.

**What blocks the view** is collected while the street is built: `put` keeps the box round every shape that is large
enough. Shapes that do not go through `put`, such as tree crowns, use `blockView`. Testing about 300 boxes takes some
microseconds; a `THREE.Raycaster` would test every triangle of the merged street. A roof or crown right over the player
does not count, since the figure shows through as a shape, but the lens may not stay inside it.

**Settings** are the `cam_` entries in `config/tuning.ts`: distance, height, look height, field of view, turning and
tilting speed, lowest and highest tilt, how fast it follows and turns, clearance from walls, and how fast it moves back
out. Tall screens also get `Stage.wide`, which moves the camera back.

**Change `heading` in a step, not while drawing,** or replays will differ.

### Limits of the camera

- Things of random events have no height. Those at least 1 wide to each side count as 2.4 high, smaller ones not at all.
- People, thin poles, signs and flags do not block the camera.
- Right against a house and looking away from it, the view is steep, and the roof can hide the legs.
- Phones look around with a second finger only; there is no button or setting for it yet.
