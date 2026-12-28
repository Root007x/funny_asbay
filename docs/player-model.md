# The player's model

`public/models/jharu-bhai.glb` is the player: a skinned body with a skeleton of 29 joints and 11 clips. No artist made
it. The scripts in `tools/character` do, in code, and everything in it is original to this game.

```sh
npm run build:character   # writes public/models/jharu-bhai.glb again; the same input gives the same file
```

| File in `tools/character` | What it does |
| --- | --- |
| `body.ts` | The shapes, colours and clothes, and which joints move them |
| `skeleton.ts` | The joints |
| `animations.ts`, `rig.ts` | The clips as poses; `rig.ts` finds the bend of legs and arms for them |
| `sdf.ts`, `mesher.ts`, `simplify.ts` | Turn the shapes into a smooth mesh with few triangles |
| `glb.ts`, `build.ts` | Write the file. `build.ts` warns when a leg is too short for a pose |

## In the game

| File in `src/game` | What it does |
| --- | --- |
| `assets/ModelLoader.ts` | Loads a `.glb` once, however often it is asked for |
| `characters/playerModel.ts` | Checks the file (`lacks`) and makes a `Figure` from it |
| `characters/Figure.ts` | What any body must offer. `simpleFigure.ts` builds one without a file |
| `characters/Animator.ts` | Plays, blends and overlays clips on one mixer. It knows nothing of the player |
| `characters/Person.ts` | A figure with moods. `wear(figure)` changes its looks in the middle of a movement |
| `characters/attachments.ts` | Fastens things to joints |
| `player/PlayerAnimation.ts` | Which clip plays, the blending times (`BLEND`), and the clip of each attack |

The controller moves `person.root`. The model hangs below it and never moves the player or its collisions.

The title shows "Loading…" until the model is here; a start pressed meanwhile is remembered. If the file is missing,
broken or lacks something, a warning goes to the console and the simple figure plays. After 8 seconds the game stops
waiting, and the model replaces the simple figure when it comes.

An attack is laid over the gait. Its legs count only while the player stands; on the run the legs go on running.

## Holding something

```ts
const held = new Attachment(figure.root, thing, { joint: 'gripR', position: [0, 0, 0], rotation: [0, 0, 0], scale: 1 });
held.adjust({ rotation: [0.2, 0, 0] });
held.detach();
```

The broom's place is `PLAYER_HOLDS.broom` in `attachments.ts`.

## What another model has to bring

To use an artist's model, put it at the same path, or change `PLAYER_MODEL`. It needs:

- **Format:** binary glTF 2.0 (`.glb`), without Draco or Meshopt compression. Best below 750 KB and 22,000 triangles.
- **Size and direction:** 1 unit is the game's metre. About 2.3 high, feet at y = 0, facing +z, in the middle.
- **Two skinned meshes:** `Body`, which gets the dark outline, and `Face` (pupils, brows, mouth), which does not.
- **Colours per vertex.** The game uses its own toon material, so textures are ignored. The fourth value of `Body`'s
  colours is the thickness of the outline, 0 to 1.
- **Joints:** `eyeL`, `eyeR`, `pupilL`, `pupilR`, `browL`, `browR` and `mouth`, which the moods move and scale, and
  `gripR` in the closed right hand, with +y along the handle. For the legs to run on below an attack: `hips`, and
  `thigh`, `shin` and `foot`, each with `L` and `R`. All other joints are free.
- **Clips:** `idle`, `walk`, `run`, `sprint`, `jump`, `land`, `swing`, `backlift`, `ready`, `six`, `cheer`. None of them
  may move the body along the ground or animate the face joints.
- **Speeds:** the feet of `walk`, `run` and `sprint` go back at 3.2, 8.4 and 10.6 units a second. Otherwise change
  `DRAWN_FOR` in `PlayerAnimation.ts`.
- **The cricket shot:** `backlift` ends in the pose in which `ready` and `six` begin.

`tests/unit/playerModel.test.ts` checks most of this.

## Limits

- The clothes follow the joints; they are not simulated. In the widest swings the shirt and the scarf can touch.
- The other characters are still the simple figures.
