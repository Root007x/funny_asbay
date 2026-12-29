# The street

A made-up quarter of a Bangladeshi city, built in code from `src/game/world`. No model files and no picture files: the
shapes, the surfaces and the signs are all made as the game starts.

## Layout

The map goes from x −38.9 to 38.9 and from z −32.2 to 36; its parts are listed in `AREAS` in `areas.ts`. North is −z.

| Where (x, z) | What | File in `districts/` |
|---|---|---|
| all, −20.8..−31 | Residential street: flats, an old brick house, cricket in the road | `residential.ts` |
| −38..−13, −20..−6 | Bus stand | `busStand.ts` |
| −9..−1, −12..−6 | Tea stall | `teaStall.ts` |
| −10..21, −20..−8.8 | Low houses with shops, lanes between them | `lane.ts` |
| 22..38, −20..−7.6 | University | `campus.ts` |
| all, −6.2..9.8 | Main street | `mainStreet.ts` |
| −38..9, 9.8..20 | Rickshaw stand, road works, snack cart, backs of the kiosks | `southSide.ts` |
| 9.6..38, 10..31 | Market | `market.ts` |
| −38..9, 19.6..29 | Commercial street: kiosks, a bank, offices over shops | `commercial.ts` |
| outside | Houses at both ends, the town in the haze, trees, paper flags | `scenery.ts` |

`ground.ts` lays roads, pavements, markings, drains and puddles. `buildStreet.ts` calls them all.

Three things to keep when changing it:

- Events look for open ground in x −34..34, z −5..9 (`openGround.ts`). Leave the carriageway free.
- People stand about in the zones of `spawnZones.ts`. After moving a wall, look at them with `?spawns=1`.
- The title and the line-up are filmed from about (−18, 14). Keep that corner low.

## Building with it

A district gets a `Place` and never touches Three.js scenes itself:

```ts
const stall = s.at(12, 0, 12.6, Math.PI); // its own origin; its front looks along its +z
stall.put(box(3, 0.7, 1.3), '#96602f', 0, 0.36, 0, { of: 'wood' }); // merged into the street
stall.many('basket', -1, 0, 1, { color: '#4f8fd0' }); // instanced
stall.sign({ words: 'ফলের দোকান', bg: '#7a1f4d' }, 0, 2, 1.1, 2.3, 0.44); // painted
stall.block(0, 0, 3.1, 1.7, { as: 'stall' }); // solid for people
stall.block(3, 0, 2, 0.5, { top: 0.59 }); // a bench: solid from the side, can be jumped onto
stall.blockSight({ x0: -1.5, x1: 1.5, y0: 0, y1: 1.3, z0: -0.7, z1: 0.65 }); // nobody sees through these heaps
stall.blockRound(2, 2, 0.2, { as: 'pole' });
stall.floor(0, 1.5, 3, 0.6, 0.15); // a step, 0.15 high
stall.hide(2, -1, 0.8, 0); // a hiding place, and which way to lean out
```

- `small: true` is for what does not matter from afar: no shadow, and left out beyond some distance.
- Large shapes keep the camera out by themselves. `view: false` lets it through.
- `block` turns with its place. Fit it to what one sees; `?collision=1` shows both.
- Chairs, stools, baskets and the like from `kit/prefabs.ts` are solid by themselves (`solid`) when on the ground.
- An edge of the world needs something visible in front of it, or people run into thin air.

Ready-made: `kit/building.ts` (a house from a plan: floors, bays, shops, roof), `kit/vehicles.ts` (bus, rickshaw,
CNG, motorcycle, bicycle, van, flat van), `kit/furniture.ts` (poles, wires, lamps, signs, benches, walls, trees),
`kit/prefabs.ts` (the instanced things) and `kit/shapes.ts`.

## How it is drawn

- **One material** (`surfaces.ts`). Colour is stored per point; brick, plaster, tin and the rest are layers of one small
  texture array, laid over the world's own coordinates. The layer number is in the colour's alpha.
- **Merged** (`Batch.ts`) in squares of 26, so that what is out of the picture is skipped. Small things have their own
  mesh in each square.
- **Instanced** per kind in squares of 40.
- **Signs** (`SignAtlas.ts`, `signPainter.ts`) share pages of 2048², one mesh for each page. They are painted twice:
  at once, and again when the Bengali font (`public/fonts`) has loaded.
- **Detail**: `Stage.detail` shortens the distance at which small things are drawn: on phones from the start, and
  further on a device that is too slow, before resolution and shadows go.

## Tests

`tests/unit/street.test.ts` checks the shapes. `tests/e2e/street.spec.ts` checks, in the running game, that every part
can be reached with room for two side by side, that there are no sealed corners, that one can walk to each part with the
real controls, and that drawing stays within a budget.

Moving a wall or a hiding place changes the recorded runs. Record them again with
`RECORD_TRACES=1 npx playwright test replay`.
