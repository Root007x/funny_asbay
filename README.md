# APA ASHBE! (আপা আসবে!)

An endless 3D cartoon chase through a Bangladeshi street. React and TypeScript for the interface, Three.js for the game.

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
npm test           # unit tests
npm run test:e2e   # browser tests; needs Google Chrome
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
| `public`                 | Files served as they are: the font and the models         |
| `tools/character`        | Makes the models of the player and the street characters  |
| `tests`                  | `unit` and `e2e`                                          |

[docs/architecture.md](docs/architecture.md) explains how the parts work together, and
[docs/player-model.md](docs/player-model.md) the player's model and how to replace it.
[docs/npc-characters.md](docs/npc-characters.md) is about the street characters; open `?npcs=1` to see
them side by side, and `?spawns=1` to see where they appear in the street.
