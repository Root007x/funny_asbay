# The street characters

Six made-up people, each a rigged `.glb` in `public/models/npc`. Nobody real is meant. No artist made them and nothing
was downloaded: the scripts in `tools/character` build them in code, like the player ([player-model.md](player-model.md)).

They stand and walk about in the street; see [the population](#the-population) and [the mind](#the-mind). They
[notice the player](#the-senses). One can walk through them, and the broom does not hit them. The people who run about in the chase are still the simple figures.

| Id | Name | Looks | Hairstyles | Accessories |
| --- | --- | --- | --- | --- |
| `nervous` | ভীতু ভাই | Thin and stooped, striped shirt | `sidePart`, `bowl` | `glasses`, `sweat`, `bag` |
| `overconfident` | হিরো ভাই | Broad chest, pink jacket, pointed shoes | `pompadour`, `slick` | `sunglasses`, `chain`, `moustache` |
| `lazy` | আলসে ভাই | Round, vest and lungi, sandals | `bedhead`, `balding` | `gamchha`, `eyeMask` |
| `dramatic` | নাটুকে ভাই | Tall, purple panjabi | `waves`, `bun` | `shawl`, `rose` |
| `confused` | ভ্যাবলা ভাই | Small with a huge head, odd socks | `question`, `curls`, `short` | `cap`, `backpack` |
| `runner` | দৌড় ভাই | Long legs, singlet with a number | `swept`, `crop` | `headband`, `medal` |

## Looking at them

Open `?npcs=1`. In front of the player stand the six as designed, with their names, and behind them five in other
looks. **N** shows the next state, **V** dresses the second row anew. One can walk among them. They stop nobody and
cannot be tagged.

## In the game

| File in `src/game/characters/npc` | What it does |
| --- | --- |
| `types.ts` | `NpcDefinition`, `NpcAppearance`, the states and the names of the clips |
| `definitions.ts` | The six: file, name, personality, size, clips, hair, accessories, colours, usual looks |
| `appearance.ts` | `variedAppearance(definition, random)`: other looks out of what a definition allows |
| `NpcAssets.ts` | Loads, checks, makes, takes back and counts. `game.npcAssets` |
| `NpcLooks.ts` | The shapes of a look, shared by all who wear it |
| `NpcCharacter.ts` | One character: `root`, `enter(state)`, `mood`, `lookX`, `update(dt)` |
| `NpcAnimation.ts` | Which clip shows a state; the pace of the steps |
| `PoseBlend.ts` | Goes from any pose over to the next clip |

`debug/NpcTestArea.ts` is the group above. It is loaded only when asked for.

```ts
await game.npcAssets.preload(['lazy', 'runner']); // gives those that are ready; never fails
const npc = game.npcAssets.create('lazy', { hair: 'balding', colors: { lungi: '#2c5fa8' } });
npc.root.position.set(x, game.street.collision.floorAt(x, z), z);
scene.add(npc.root);
npc.enter('RUN'); // false if the model has no such clip
npc.animation.moveAt(speed); // keeps the feet in time with the ground
npc.update(dt); // in every step
game.npcAssets.release(npc);
```

### States

| State | Clip | |
| --- | --- | --- |
| `IDLE`, `HIDE` | `idle`, `hide` | On the spot, over and over |
| `WALK`, `RUN` | `walk`, `run` | `speedOf(state)` tells for how many units a second they are drawn |
| `PANIC`, `LOOK_BACK` | `panic`, `lookBack` | The steps of the run with other arms and heads, so they change over in step |
| `REACTION` | `reaction` | Once, then back to the state before |

No clip moves the body along the ground. Whoever moves `root` decides where it goes.

A change of state does not fade two clips into each other, as the player's `Animator.play` does. It fades out the
difference between the pose now and the new clip. With arms that go from hanging down to straight up, a plain fade
made hands jump by 0.8 units in one frame.

### Loading and memory

- A file is loaded when it is first asked for, and once. A file that is missing, broken or not as its definition says
  gives a warning; `state(id)` is then `failed`, everybody else still comes, and `load(id)` tries again.
- All characters share the materials of the player's model, so no shader is added.
- All of a kind share points, normals, joint weights and clips. A look has its own list of triangles (which hair and
  accessories are drawn) and, if colours differ, its own colours. Equal looks share those too.
- Each character has its own joints, one set for body, face and outline.
- **Freeing a shape frees all its attributes in the graphics card, also shared ones.** `NpcLooks.free` therefore takes
  the shared ones out first, unless it is the last look.
- `release(npc)` gives back what only it used, `unload(id)` a whole model, `game.dispose()` everything.
- A fixed sphere (`REACH`) round everything the clips do decides whether a character is in the picture. A test checks
  that no clip leaves it.

## The population

`NpcPopulation` (`game.population`) decides how many are out, who comes, where, and who goes.

| File | What it does |
| --- | --- |
| `config/population.ts` | Every number, checked for contradictions by `populationConfig()` |
| `world/spawnZones.ts` | `SPAWN_ZONES`: 19 parts of the street, each with a limit, a weight and a way to face |
| `population/SpawnPlaces.ts` | Finds a free place in a zone |
| `population/NpcFactory.ts` | Chooses a character and puts one together from `NpcAssets` |
| `population/StreetNpc.ts` | One person: number, body, mind, age and stage of life |
| `population/NpcPopulation.ts` | The people who are out, their number, replacements and events |
| `population/sight.ts` | Whether a place is ahead of the camera |
| `debug/PopulationDebug.ts` | The view with `?spawns=1` |

```ts
const npc = game.population.spawn('lazy'); // now; null if there is no room, no place or no model
game.population.spawnMany(3); // two in each step; gives how many there is room for
game.population.byId('npc-7');
game.population.despawn('npc-7'); // with the next step; safe while going through npcs
game.population.remove('npc-7'); // at once
const stop = game.population.on((e) => e.type === 'spawn' && greet(e.id));
```

**A run.** `Game.reset()` calls `initialize()`: it waits for the models, which come one after another so that the game does not halt, then lets the first 8 come, two in each step.
From then on one comes every 2.5 seconds while there are fewer than `target`, or two while there are fewer than
`minimum`. There are never more than `maximum`, whoever asks. `Game.clearStreet()` calls `clear()`.

**A place** is a free square of the path grid inside a zone, and a random point in it. Zones are chosen by weight; one
that holds somebody is less likely, a full one is left out. The free squares are worked out once: one can walk there,
nothing solid is within 0.7, and hiding places are 1.3 away. Each point is then checked again, also against the things of
the running event, the player, the crowd and everybody else. After 16 failures nobody comes until the next time.

**Out of sight.** Replacements appear, and people who are far away vanish, only where the camera does not look. Walls
are not taken into account, so this errs on the safe side.

**A life** goes `CREATED`, `INITIALIZED`, `ACTIVE`, `DESPAWNING`, `DISPOSED`, and never back, so nothing is freed twice.
Only `ACTIVE` people are in `npcs`. Taking somebody back is left to `NpcAssets.release`, which keeps what others share.

**Chance.** The population has its own generator and only reads from the chase, so recorded runs do not change. With
`?seed=` the same people stand in the same places if one also plays the same way; otherwise each run has others.

**To add a zone,** add a line to `SPAWN_ZONES` and look at it with `?spawns=1`. A browser test checks that it has enough
free squares and that one can walk to them.

## The mind

Everybody in the population has an `NpcBrain` (`npc.brain`) with a state machine of their own. `NpcPopulation.update`
asks each once in every step. Nothing else does.

| File | What it does |
| --- | --- |
| `config/npcAi.ts` | The states, the table of changes, the clips and all times, checked by `npcAiConfig()` |
| `ai/StateMachine.ts` | One state at a time, checked changes, cooldown, history. Knows nothing of characters |
| `ai/states/*.ts` | One file for each state: `enter`, `update`, `exit` |
| `ai/types.ts` | `NpcAiContext`, what the states may use, and `NpcOrder`, what goes with a change |
| `ai/NpcBrain.ts` | Builds the context and the machine of one person |
| `debug/AiDebug.ts` | The view with `?ai=1` |

| State | What happens | Clip | Ends | May go on to |
| --- | --- | --- | --- | --- |
| `IDLE` | Stands | `idle` | After 4 to 11 seconds in `PATROL`, if there is a route | `PATROL`, `ALERT`, `REACT` |
| `PATROL` | Walks its route | `walk` | At the end of the route, or when something is in the way: `IDLE` | `IDLE`, `ALERT`, `REACT` |
| `ALERT` | Stops, startled | `reaction` | Once calm again, but not before the clip: `alertNext` (`IDLE`) | `PANIC`, `FLEE`, `IDLE` |
| `PANIC` | Panics on the spot, and turns to where they will run | `panic` | After `panicMin` to `panicMax`: `FLEE` | `FLEE`, `HIDE`, `REACT` |
| `FLEE` | Runs away from the player: [see below](#moving-and-escaping) | `run`, `walk` when slow, `idle` when waiting, `panic` in a corner | Far enough away and calm again: `IDLE` | `HIDE`, `PANIC`, `REACT`, `IDLE` |
| `HIDE` | Crouches | `hide` | When told | `ALERT`, `FLEE`, `IDLE` |
| `REACT` | A short start | `reaction` | With the clip, in the state before if the table allows it, else `IDLE` | `IDLE`, `PANIC`, `FLEE` |

`IDLE` and `PATROL` come about by themselves, `ALERT`, `PANIC` and `FLEE` when they notice the player. **`HIDE` and
`REACT` wait** for hiding places and hits:

```ts
npc.brain.request('ALERT', { next: 'PANIC' }); // false if the table or the cooldown is against it
npc.brain.request('FLEE', { target: { x, z }, next: 'HIDE' }); // or { direction }; without either, a way of their own
npc.brain.direct({ target: other }); // a new order for the state they are in
npc.brain.request('HIDE', { spot: { x, z } });
npc.brain.followRoute([a, b, c]); // the points of the next walks
const stop = game.population.onState((e) => e.type === 'change' && e.to === 'PANIC' && scream(e.id));
```

- A refused change changes nothing. `onState` reports it with a reason: `forbidden`, `same`, `soon`, `busy` or `stopped`.
- States keep nothing themselves; what differs lies in the context. `context.data` holds the order of each state.
- If a model lacks a clip, the next one in `shows` is played, and without any the figure goes on as before.
- `context.player()` tells where the player is, or `null` between two runs. `context.senses` is what they noticed.
- A route is made when somebody appears: up to three points in their zone, in straight lines over free ground. Where
  there is no room for one, they stay where they are. Whoever has run away gets a new one, from where they are then.
- With `context.senses.attentive = false` nobody minds the player: `PANIC` and `FLEE` then last until told otherwise.
- The mind of somebody who is about to go is stopped at once, and answers every request with `false`.

**To add a state,** add its name to `AI_STATES`; the compiler then asks for its changes, its clips and its file.

**To look at it,** open `?ai=1`. Over each head are number, state, seconds in it and the state before; changes and
refusals go to the console. **X** leads everybody through all states, with one refusal on the way, **B** hides the view.
Meanwhile they do not notice the player.

## The senses

Everybody has `NpcSenses` (`npc.brain.context.senses`) of their own. They only notice; `NpcAiConfig.notices` says which
state that leads to. They read the player and change nothing about the chase.

| File | What it does |
| --- | --- |
| `config/npcSenses.ts` | All numbers: `NPC_SENSES` for everybody, `SENSES_OF` for what differs by character |
| `ai/NpcSenses.ts` | Range, angle, awareness and events of one person |
| `ai/LineOfSight.ts` | One `THREE.Raycaster` for all, and what blocks the view |
| `world/sightBlockers.ts` | Which shapes of the street do, and the large things of random events |
| `debug/SensesDebug.ts` | The view with `?senses=1` |

A look goes through these, the cheapest first, and ends at the first that fails:

1. **Range:** `range` (12 to 18), or `alertRange` in every state but `IDLE` and `PATROL`; never above `maxRange`.
2. **Angle:** `fov` (100 to 120 degrees) around the way they face, by a dot product. Within `closeRange` on every side.
3. **Line of sight:** one ray from the eyes to the player's chest.

They look every 0.15 seconds, each at a different moment, and less often the farther away the player is, but never too
late for a sprinter. Awareness changes in every step: up by `rise` a second while the player is seen, twice as fast when
close and half as fast at the end of the range, and down by `fall` a second otherwise.

| Awareness | Level | Leads to |
| --- | --- | --- |
| 0 to 20 | `UNAWARE` | |
| 21 to 50 | `SUSPICIOUS` | `IDLE` or `PATROL` to `ALERT` |
| 51 to 80 | `ALERT` | |
| 81 to 100 | `FULLY_AWARE` | `ALERT` to `PANIC` |

```ts
const stop = game.population.onSense((e) => e.type === 'PLAYER_CLOSE' && scream(e.id));
npc.brain.context.senses.configure({ fov: 90 }); // for this one person
npc.brain.context.senses.attentive = false; // looks no more, and forgets
const letThrough = game.sight.block(mesh); // one more thing that blocks the view
```

- Events: `PLAYER_ENTERED_VISION` and `PLAYER_LEFT_VISION` are about range and angle alone, `PLAYER_VISIBLE` and
  `PLAYER_LOST` also about what is in between. `PLAYER_CLOSE`, `AWARENESS_INCREASED` (at every 10) and
  `AWARENESS_LEVEL_CHANGED` tell the rest. Each comes once, when something changes.
- Everything large that goes through `put()` blocks the view with its true shape. The camera's `viewBoxes` are not used:
  the camera may pass through much that is solid. Small things and those from `many()` never block it.
- Nobody calms down from `PANIC` itself. They run first, and calm down where they end up.

**To look at it,** open `?senses=1`: the cone is blue without the player in it, orange when something is in between, green
when the player is seen. The ring is `closeRange`. **V** hides the view.

## Moving and escaping

`NpcMover` is the only thing that moves a body, for walks as well as for running away. The brain updates it once in
every step, after the state. It knows no states and no player.

| File | What it does |
| --- | --- |
| `config/npcMovement.ts` | All numbers: `NPC_MOVEMENT` for everybody, `MOVEMENT_OF` for what differs by character |
| `ai/NpcMover.ts` | Speed, turning, collision, the ground, and the pace of the steps |
| `ai/Escape.ts` | The escape of one person: follows a plan, steers, and says when a new plan is needed |
| `ai/EscapePlanner.ts` | Compares places to run to. One for everybody |
| `ai/steering.ts` | `seek`, `flee`, `avoid`, `separate`, `wander`, and `clearAhead`, the feeler |
| `world/WayFinder.ts` | Ways on the `NavGrid`, only near a place |
| `debug/MovementDebug.ts` | The view with `?moves=1` |

**Where to.** The planner looks at every square within a walk of `reachMax`. Closed are walls, the ground round the
player, things of events, and where they got stuck a moment ago. Of `candidates` places at least `reachMin` away it takes
the best: far from the player, straight away from them (`straightness`), ahead rather than behind, not beside others, and
a little by chance (`whim`). So a place never lies behind a wall or outside the world. If there is none and the player is
near, they try to slip past them. If that is not possible either, they are `cornered` and stay.

**Which way.** Ten times a second the parts of the steering are added up by their `weights`: to the next corner of the
way, away from the player, away from others, to and fro, and to the freer side of three feelers. If the sum points into
something, they go straight along the way instead.

**A new plan** is made when the old one is `replanMin` to `replanMax` old, when the next corner cannot be reached in a
straight line any more or the player is there, when they are stuck, and at the end if the player is still near. Never
sooner than a third of a second after the last.

| Character | What is different |
| --- | --- |
| nervous | Off at once, changes the way all the time, unsteady |
| overconfident | Waits before running, turns in wide curves |
| lazy | Slow to start, slowest, stops soonest |
| dramatic | Swerves widely |
| confused | Often stops to wonder, and does not mind much where away is |
| runner | Quick to start, fastest, looks and runs farthest |

```ts
npc.brain.context.mover.speed; // units a second; also progress, target
npc.brain.context.escape.status; // running, hesitating, waiting, cornered, there; also plan, waypoint, plans, blocked
npcAiConfig({ movementOf: { lazy: { topSpeed: 9 } } }); // other settings for a population
```

**To look at it,** open `?moves=1`: yellow is the way, the pink ring its end, the white one the next corner, blue the
direction and speed, green and red the feelers. Over each head is what they do. **G** hides the view.

## Changing or adding one

```sh
npm run build:character            # all models
npm run build:character -- lazy    # only this one
```

| File in `tools/character` | What it does |
| --- | --- |
| `npc/people/*.ts` | One file each: build, face, clothes, hair, accessories, colours |
| `npc/head.ts`, `npc/wardrobe.ts` | Faces and clothes to choose from |
| `npc/motions.ts` | The seven clips, in everybody's own manner |
| `npc/Sculptor.ts` | Joints and weights for bodies of any build |
| `bake.ts` | Writes the file, with notes on what can be coloured and taken off |

For a new one: write `npc/people/<id>.ts`, add it to `npc/people.ts`, its movements to `npc/motions.ts`, its id to
`NpcId`, and its definition to `definitions.ts`. The tests then cover it.

An artist's model can take the place of one. It needs what [player-model.md](player-model.md) asks for, except `gripR`,
with the seven clips above, `extras: { loop, speed }` on the clips, and on the `Body` primitive
`extras: { slots, pieces }`: ranges of points by colour, and ranges of corners by hairstyle or accessory. Those must
come after everything that is always worn.

`tests/unit/npcModels.test.ts` and `tests/e2e/npc.spec.ts` check all of this.

## Limits

- One level of detail. A crowd of dozens would need lighter versions for the distance.
- A new character is a new body, which takes about half a millisecond. For many that come and go, let
  `NpcFactory.takeBack` keep those that left and `make` use them again.
- With 8 people the heaviest view has 430,000 to 470,000 triangles, 325,000 without. Beyond 20 units they lose their ink
  line, which is half of theirs. Raise `maximum` only with lighter versions for the distance.
- One can walk through them, and so can the people of the chase. They keep apart only from each other and, on the run, from
  the people of the chase.
  Things of an event may be put down where somebody stands.
- One ray to the chest decides whether the player is seen: a head over a wall is not noticed, and a gap in between can be.
- Nobody turns toward the player, and nobody looks for a hiding place yet.
- Whoever runs away knows where the player is, even behind a corner.
- They know events by their solid things only as they are now, and do not guess where those will drive.
- In a lane too narrow to pass the player they stay cornered. The player is faster than all of them.
- Clothes follow the joints and are not simulated. In the deepest crouches a hem or knee presses a little into the
  ground.
- Faces are moved by scale and position; there are no lip movements.
- Skin tones are part of the model and cannot be varied yet.
