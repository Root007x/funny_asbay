# APA ASHBE! (আপা আসবে!)

An endless 3D cartoon chase through a Bangladeshi street. React and TypeScript for the interface, Three.js for the game.

It is a political satire: the leading figures are cartoon caricatures of real politicians. Some of their lines are
reported sayings, the rest are made up for the game.

## Run it

Needs Node 22 or newer.

```sh
npm install
npm run dev        # play while you work on it
npm run build      # the finished game, in dist/ (host that folder anywhere)
npm run preview    # look at the build
```

The game no longer runs by opening `index.html` from the disk: it needs one of the servers above, or a host.

## Controls

| Key                      | What it does             |
| ------------------------ | ------------------------ |
| WASD or arrows           | Run                      |
| Mouse                    | Look around              |
| Left click               | Light attack             |
| Hold right click, let go | Charge, then bat for six |
| Shift                    | Sprint                   |
| Space                    | Jump                     |
| F or J                   | Light attack             |
| P or Esc                 | Pause                    |
| M                        | Sound on or off          |

Up always runs away from the camera. The game takes the mouse when you start or click the street; Esc gives it back
and pauses. The light attack tags people. Hold the right button longer for a stronger shot
(full power after 0.8 seconds): it tags everybody in front of you and sends them flying.

On a phone: drag anywhere to run, drag with a second finger to look around, tap the broom to swing.

## Check it

```sh
npm run check      # everything below, in one go
npm run typecheck
npm run lint
npm run format:check # npm run format puts it right
npm test           # unit tests
npm run test:e2e   # browser tests; needs Google Chrome and takes several minutes
```

`tests/e2e/replay.spec.ts` replays recorded runs and compares them second by second. After a **wanted** change to
movement or rules it fails by design: look at the change, then run `npm run test:record` and commit the new traces.

## Where things are

| Folder                   | What it holds                                             |
| ------------------------ | --------------------------------------------------------- |
| `src/app`                | The entry point and the choice of screens                 |
| `src/components`         | The interface: `title`, `pause`, `hud`, `touch`, `common` |
| `src/hooks`, `src/store` | How React reads the game                                  |
| `src/game`               | The game itself, without React                            |
| `src/styles`             | The style sheets                                          |
| `public`                 | Files served as they are: the font, models and voices     |
| `tools/character`        | Makes the models of the player and the street characters  |
| `tools/voice`            | Records the spoken lines                                  |
| `tests`                  | `unit` and `e2e`                                          |

## Voices

The lines are read by ready-made synthetic voices. None copies a real person's voice, and none must be made to.
`npm run build:voice` records them; it needs `GEMINI_API_KEY` in `.env` and ffmpeg. A clip from Gemini is used only when
the right words are heard in it. What is left is read by edge-tts, if `EDGE_TTS` holds the path to it.

A recording of your own takes the place of a synthetic one: see `recordings/lines.md`.

## The street characters

Six people of their own stand and walk about in the street: a nervous one, an overconfident one, a lazy one, a dramatic
one, a confused one and a runner. They notice the player, panic and run away, each in their own way. On the run they
hide behind buses, stalls, walls and houses, look out now and then, and run on when they are found. They have no part in
the chase yet: they cannot be tagged and give no points.

Add these to the address to see how it works. All but the last two go straight to the street; for those, add
`&scene=play`. The key shows and hides the view:

| Address        | Shows                                          | Key |
| -------------- | ---------------------------------------------- | --- |
| `?npcs=1`      | The six side by side                           |     |
| `?spawns=1`    | Where they appear                              | Z   |
| `?ai=1`        | What is on their minds                         | B   |
| `?senses=1`    | What they see of the player                    | V   |
| `?moves=1`     | How they move and where they run               | G   |
| `?manners=1`   | Their personalities; T brings the next one     | H   |
| `?hiding=1`    | What they can hide behind, and who hides where | K   |
| `?collision=1` | What people bump into                          | C   |
| `?debug=1`     | Nothing at first, but all the keys above work  |     |

`?population=<n>` sets how many are out, from 0 to 12. [docs/architecture.md](docs/architecture.md) lists all addresses.

## Read more

- [docs/architecture.md](docs/architecture.md): how the parts work together, and how to add a random event
- [docs/street.md](docs/street.md): building the districts
- [docs/player-model.md](docs/player-model.md): the player's model and how to replace it
- [docs/npc-characters.md](docs/npc-characters.md): the street characters, their minds, and how to add one
