# The street characters

Six made-up people, each a rigged `.glb` in `public/models/npc`. Nobody real is meant. No artist made them and nothing
was downloaded: the scripts in `tools/character` build them in code, like the player ([player-model.md](player-model.md)).

They stand about in the street; see [the population](#the-population). **They have no senses, no mind and no collision
yet**, and the broom does not hit them. The people who run about in the chase are still the simple figures.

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
| `population/StreetNpc.ts` | One person: number, place, age and stage of life |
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
- With 8 people the heaviest view has about 430,000 triangles, 325,000 without. Beyond 20 units they lose their ink
  line, which is half of theirs. Raise `maximum` only with lighter versions for the distance.
- One can walk through them, and so can everybody else. Things of an event may be put down where somebody stands.
- Clothes follow the joints and are not simulated. In the deepest crouches a hem or knee presses a little into the
  ground.
- Faces are moved by scale and position; there are no lip movements.
- Skin tones are part of the model and cannot be varied yet.
