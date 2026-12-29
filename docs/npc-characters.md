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
| `NpcCharacter.ts` | One character: `root`, `enter(state)`, `expression`, `mood`, `lookX`, `body`, `update(dt)` |
| `NpcAnimation.ts` | Which clip shows a state; the pace of the steps |
| `PoseBlend.ts` | Goes from any pose over to the next clip |
| `BodyLanguage.ts`, `gestures.ts` | What the body does besides the clip: [see below](#the-personalities) |
| `faces.ts` | The faces, which of them goes with a state, and the six expressions |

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
| `ALERT` | Stops. After a `delay` that depends on the person they start | `idle`, then `reaction` | Once calm again, but not before the clip: `alertNext` (`IDLE`) | `PANIC`, `FLEE`, `IDLE` |
| `PANIC` | Panics on the spot, and turns to where they will run | `panic` | After `panicMin` to `panicMax`: `FLEE` | `FLEE`, `HIDE`, `REACT` |
| `FLEE` | Runs away from the player: [see below](#moving-and-escaping) | `run`, now and then `lookBack` or `panic`, `walk` when slow, `idle` when waiting, `panic` in a corner | Far enough away and calm again: `IDLE` | `HIDE`, `PANIC`, `REACT`, `IDLE` |
| `HIDE` | Runs to a hiding place and crouches there: [see below](#hiding) | as in `FLEE` on the way, then `hide` | Found: `ALERT`, then `FLEE`. The place is no good: `FLEE`. Long enough: `IDLE`, or `FLEE` if the player is near | `ALERT`, `FLEE`, `IDLE` |
| `REACT` | A short start | `reaction` | With the clip, in the state before if the table allows it, else `IDLE` | `IDLE`, `PANIC`, `FLEE` |

`IDLE` and `PATROL` come about by themselves, `ALERT`, `PANIC` and `FLEE` when they notice the player, and `HIDE` when
they find a place while they run. **`REACT` waits** for hits. Each can also be asked for:

```ts
npc.brain.request('ALERT', { next: 'PANIC' }); // at once, or after { delay }; false if the table or the cooldown is against it
npc.brain.request('FLEE', { target: { x, z }, next: 'HIDE' }); // or { direction }; without either, a way of their own
npc.brain.direct({ target: other }); // a new order for the state they are in
npc.brain.request('HIDE', { spot }); // a HidingPlace, which is then reserved, or any { x, z }; without, where they are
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
| lazy | Slow to start, slowest, stops for breath on the way, and stops soonest |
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

## Hiding

Whoever runs away looks for something to hide behind, every 0.6 seconds, and goes there if that is better than running on.

| File | What it does |
| --- | --- |
| `config/hiding.ts` | `COVER`: what can be a cover, and how places lie round it. `HIDING`: how places are weighed and people found |
| `world/SpotBook.ts` | Who has which place. Knows nothing of hiding, so other things to do at a place can use it as well |
| `world/cover/findCovers.ts` | Finds the covers and their places, once, when the street is built |
| `world/cover/coverPoints.ts` | Places by hand |
| `world/cover/CoverRegistry.ts` | `game.covers`: all covers, what is free, and who hides where |
| `world/cover/VisitingCovers.ts` | Makes covers of the large things of an event while they stand still |
| `world/cover/shield.ts` | How much of a body an outline hides from somebody, without a ray |
| `ai/HidingPlanner.ts` | Compares the places near somebody. One for everybody |
| `ai/Hideout.ts` | How one person hides: search, way, crouching, looking out, being found |
| `debug/HidingDebug.ts` | The view with `?hiding=1` |

**What counts as a cover** is worked out from the obstacles and from the shapes that block the view, so nothing is
built twice. Buses, rickshaws, stalls, walls, houses and large furniture count, if they are at least 1.5 long, 1.25 high
and too high to jump over. Poles, trees, the cow and house fronts do not. Along each side there is a place every
1.6 units. It stays only if there is room for a body, a way there, somebody could stand on the other side, it is no place
of the chase, and rays from the other side hit the cover at the height of the face and the knees. If something new should
be a cover, `block` it with the right kind and let its shapes block the view; `blockSight` does that for things made of
many small shapes, such as heaps of fruit. For anything else, add a point to `COVER_POINTS`.

**Which place.** Only free ones within their `reach`, at least 5 units from the player, and with the cover between the two.
One search for ways then tells how far each is without passing the player. The rest is a sum with the `weights` in
`HIDING`: a short or a long walk (`near`), far from the player, not toward them, well covered, there before the player, near
the end of the cover (`open`), some chance, and not beside somebody else. The best three are checked with rays. If none
reaches `picky`, they run on.

**On the way** they run with the same `Escape` and `NpcMover` as always. The place is reserved from `enter` to `exit` of
`HIDE`, so it is free again whatever happens to them. Three times a second they check that the player has not come near or
round the cover; then they choose another place, once, or run on.

**Found.** Hidden people keep their `NpcSenses`, with another `posture`: they are seen when a line from the player reaches
their eyes or knees as they crouch, or their head and trunk while they stand up to look. After `nerve` seconds of that, or
at once within 1.7 units, they start, give up the place and run. A short glimpse is forgotten again.

| Character | How they hide |
| --- | --- |
| nervous | At the first chance, straight out of the panic. Looks out all the time, runs as soon as they are seen |
| overconfident | Late, near the end of the cover. Waves it off first, and stands up to look. Slow to believe they are seen |
| lazy | Only close by, and stays longest |
| dramatic | Despairs beside the cover before crouching, if nobody sees it |
| confused | Looks around first, and is not sure when |
| runner | Far away, and soon off again |

All of it is in `hiding` of their profile. There are no clips for looking out: the head and trunk turn to the nearer end
of the cover, and for standing up the `idle` clip is played.

```ts
game.covers.reserve(place, npc.id); // false if somebody has it. release(id) gives it back
const leave = game.covers.add(cover); // for something large that is put down later; leave() takes it away
npcAiConfig({ hiding: hidingConfig({ enabled: false }) }); // a population that never hides
npc.brain.context.hideout.status; // none, going, arriving, hidden; also place, peek, exposed, considered
```

**To look at it,** open `?hiding=1`: blue are the covers, green the free places, red the taken ones, grey those behind a
cover that is full. For whoever hides, yellow is the way, pink the place, violet what else was weighed, and the line to
the player is red while they are seen. Over each head are the place and its score. **K** hides the view.

## The personalities

What somebody sees and how they run is in the two chapters above. Everything else that makes them who they are is in
their `PersonalityProfile`. It chooses clips, gestures, faces and pauses. It never changes a state by itself, so it can
hold nobody in one.

| File | What it does |
| --- | --- |
| `config/npcPersonality.ts` | `PERSONALITIES`: the six profiles, checked by `personalityConfig()` |
| `ai/Manners.ts` | The manners of one person: what they do when, by their profile |
| `characters/npc/BodyLanguage.ts` | Breathing, swaying, trembling, leaning, looks and gestures, laid over the clip |
| `characters/npc/gestures.ts` | `GESTURES`: twelve small acts in code. The model files have no clips for them |
| `debug/PersonalityDebug.ts` | The view with `?manners=1` |

| Personality | Starts after | Standing about | On the run |
| --- | --- | --- | --- |
| `nervous` | 0 to 0.12 s | Looks about all the time, bites nails | Arms up at once whenever the player is near |
| `overconfident` | 0.9 to 1.5 s, first "come on then" | Spreads the arms, waves it all away | Smiles back at the player; arms up only after about 3.5 s |
| `lazy` | 0.9 to 1.6 s | Stretches, shifts weight, everything slower | Hardly looks back, rarely panics, stops for breath |
| `dramatic` | 0.15 to 0.4 s | Back of the hand on the forehead | The wildest panic, leans far into every turn |
| `confused` | 0.7 to 1.4 s, first a tilt of the head | Scratches and tilts the head, shrugs | Sometimes turns the wrong way first, stops to wonder |
| `fastRunner` | 0.05 to 0.25 s | Runs with the arms alone | Fastest, and looks back most often |

The parts of a profile:

- `reactionDelay`, `noticeGesture`: from noticing the player to the start, and what they do meanwhile. Awareness brings
  nobody to a `PANIC` before that. Whoever is told to be alert by `request()` starts at once.
- `panicIntensity`, `composure`: how near the player must be for arms in the air on the run, how long that lasts and
  how soon it comes again; and for how long they keep their countenance.
- `idleGestures` with weights, `gestures`, `glances`, `lookBacks` (each so many times a minute), `lookBackTime`,
  `headTilt`, and `whims`, the chance of a gesture that is not one of their own.
- `idleSpeed`, `walkSpeed`, `runSpeed`: the last two change how fast they get on as well, so that the feet do not slide.
- `turning`: how far they lean over, the chance of a wrong turn, and whether they turn to the player when they notice.
- `variation`: how far two of a kind differ in their speeds. `faces`: the expression for each occasion.

```ts
npcAiConfig({ personalityOf: { lazy: { gestures: 9 } } }); // for a population
const definition = { ...NPC_DEFINITIONS.lazy, manner: { composure: 7 } }; // for one character
npc.brain.context.manners.profile; // with all changes; also pace, this person's own speeds
npc.character.body.perform('shrug'); // false while they make another gesture
npc.character.body.look(0.8); // to their left; null gives the head back to the clip
npc.character.expression = 'RELIEVED'; // null: the face that goes with the state
```

**Expressions.** `NPC_EXPRESSIONS` has six, each with a Bengali name for later: `FRIGHTENED` (ভয় পাওয়া), `SURPRISED`
(অবাক), `CONFUSED` (বিভ্রান্ত), `CONFIDENT` (আত্মবিশ্বাসী), `DRAMATIC` (নাটকীয়) and `RELIEVED` (স্বস্তি). A `mood` goes
before an `expression`, and that before the face of the state.

**Clip and body language do not fight.** In each update the offsets are taken off, the mixer moves on, `PoseBlend`
fades the last pose out, and the offsets of this moment are laid on top. Nothing adds up, the legs and hips are never
touched, and each works on the joints of one character only. A joint that a model lacks is left out. Without `lookBack`
the head turns by itself, and without `panic` they just run.

**Chance.** Every person has two generators from one seed: one for where they run, one for their manners. A gesture can
therefore never change a way, and with the same seed all of it repeats. Speeds, pauses and lengths are drawn anew each
time, so nobody moves in step with anybody else.

**Far away.** Beyond `detailWithin` figures are moved in every second step only, and where the camera does not look in
every fourth, for the time of all of them (`farSteps`, `unseenSteps` in `config/population.ts`). Their minds go on in
every step.

**To look at it,** open `?manners=1`: over each head are number, personality, state, clip and its speed, speed over the
ground, face and gesture. **T** puts the next of the six before the player: they stand about for six seconds and only
then notice who is there. **H** hides the view.

**To add a personality,** add its name to `Personality` and a profile to `PERSONALITIES`, and give it to a definition.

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
- Hiding places lie 1.25 from their cover, because the hiding clip leans that far forward. In narrow lanes there is
  no room for that. At the market stalls people hide only at the ends: over the goods one would see their faces.
- Hair may show over a low cover. The senses look for the eyes and the knees.
- Signs and hoardings on posts hide nobody: one sees the legs below.
- Whoever runs away knows where the player is, even behind a corner.
- They know events by their solid things only as they are now, and do not guess where those will drive.
- In a lane too narrow to pass the player they stay cornered. The player is faster than all of them.
- Clothes follow the joints and are not simulated. In the deepest crouches a hem or knee presses a little into the
  ground.
- Faces are moved by scale and position of the eyes, pupils, brows and mouth. The models have no morph targets, so
  there are no lip movements, eyelids or wrinkles.
- There is one clip of each kind for each character. Gestures are worked out in code and move only head, trunk and
  arms: hands and fingers stay as the clip has them, and nobody shifts their hips or feet for one.
- `lookBack` always looks over the left shoulder, whichever side the player is on.
- A gesture that does not belong to a character, which `whims` allows, can bring an arm close to wide clothes or hair.
- Skin tones are part of the model and cannot be varied yet.
