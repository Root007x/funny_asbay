/** Every tuning value lives here, each with its value, range and step. The game reads them live through `tune`. */
export interface TuningEntry {
  value: number;
  min: number;
  max: number;
  step: number;
}

/** Used unless the address holds ?seed=. */
export const DEFAULT_SEED = 1;

export const TUNING = {
  // the chase
  walk_speed: { value: 8.4, min: 4, max: 14, step: 0.2 }, // units a second: the player's normal pace
  sprint_speed: { value: 10.6, min: 4, max: 18, step: 0.2 }, // the same with Shift
  player_accel: { value: 11, min: 3, max: 25, step: 0.5 }, // how fast the player reaches speed
  player_decel: { value: 11, min: 3, max: 25, step: 0.5 }, // how fast the player slows down
  turn_rate: { value: 13, min: 3, max: 30, step: 0.5 }, // how fast the player turns to where they run
  jump_height: { value: 1.5, min: 0.3, max: 5, step: 0.1 }, // units
  gravity: { value: 30, min: 5, max: 80, step: 1 }, // units a second, each second: higher is a snappier jump
  tag_radius: { value: 2.7, min: 1, max: 5, step: 0.1 }, // units: how forgiving the broom is
  light_attack_time: { value: 0.42, min: 0.2, max: 1, step: 0.02 }, // seconds it lasts
  light_attack_cooldown: { value: 0.42, min: 0, max: 3, step: 0.02 }, // seconds from its start until the next one
  heavy_charge_time: { value: 0.8, min: 0.2, max: 3, step: 0.05 }, // seconds to hold the button for full power
  heavy_charge_pace: { value: 0.85, min: 0, max: 1, step: 0.05 }, // the share of their speed the player keeps meanwhile
  heavy_attack_time: { value: 0.8, min: 0.3, max: 2, step: 0.02 }, // seconds from letting go to the end
  heavy_attack_cooldown: { value: 1.1, min: 0, max: 6, step: 0.05 },
  heavy_attack_pace: { value: 0.6, min: 0, max: 1, step: 0.05 },
  heavy_attack_reach: { value: 3.6, min: 1, max: 6, step: 0.1 }, // units: how far the bat hits
  hurt_time: { value: 0.55, min: 0.1, max: 2, step: 0.05 }, // seconds somebody stumbles after a hit
  hurt_push: { value: 2.6, min: 0, max: 8, step: 0.2 }, // units a second they are shoved back meanwhile
  npc_speed: { value: 5.9, min: 2, max: 12, step: 0.1 }, // units a second, before each kind's own factor
  npc_ramp: { value: 0.0011, min: 0, max: 0.01, step: 0.0001 }, // extra speed share per second played
  npc_ramp_max: { value: 0.22, min: 0, max: 0.6, step: 0.01 }, // the ramp never adds more than this
  panic_boost: { value: 1.3, min: 1, max: 2, step: 0.05 }, // speed factor in the first moment of running
  stamina: { value: 5.5, min: 1, max: 20, step: 0.5 }, // seconds before a runner tires
  tired_factor: { value: 0.72, min: 0.3, max: 1, step: 0.02 }, // speed factor once tired
  // noticing and hiding
  notice_radius: { value: 7.5, min: 3, max: 15, step: 0.5 }, // units
  react_time: { value: 0.55, min: 0.1, max: 1.5, step: 0.05 }, // seconds of shock before running
  escape_radius: { value: 17, min: 8, max: 40, step: 1 }, // units: gets away and hides again
  bolt_radius: { value: 3.9, min: 1.5, max: 7, step: 0.1 }, // units: a fake innocent gives up the act
  // who is out there
  npc_start: { value: 3, min: 1, max: 5, step: 1 }, // active characters at the start
  npc_max: { value: 5, min: 3, max: 8, step: 1 }, // the most active at once
  tags_per_extra: { value: 8, min: 1, max: 30, step: 1 }, // tags before one more joins
  respawn_delay: { value: 0.7, min: 0, max: 5, step: 0.1 }, // seconds after a tag
  selfie_at: { value: 70, min: 0, max: 300, step: 5 }, // seconds: the sprinter joins
  fake_chance: { value: 0.18, min: 0, max: 1, step: 0.02 }, // chance to act innocent, early on
  fake_chance_late: { value: 0.4, min: 0, max: 1, step: 0.02 }, // the same after two minutes
  leader_chance: { value: 0.28, min: 0, max: 1, step: 0.02 }, // chance a runner calls the leader
  leader_radius: { value: 13, min: 0, max: 30, step: 1 }, // units: who else panics at that call
  // score
  tag_points: { value: 10, min: 1, max: 100, step: 1 },
  combo_time: { value: 8, min: 2, max: 20, step: 0.5 }, // seconds to tag again
  combo_max: { value: 10, min: 2, max: 50, step: 1 }, // the highest multiplier
  // random events
  event_gap_min: { value: 45, min: 10, max: 180, step: 5 }, // seconds from one event's start to the next, at least
  event_gap_max: { value: 60, min: 10, max: 240, step: 5 }, // and at most
  event_rest: { value: 6, min: 0, max: 11, step: 1 }, // other events before the same one may come back
  event_first_pool: { value: 4, min: 1, max: 12, step: 1 }, // how many kinds are in the hat at first; each event adds one
  event_time: { value: 1, min: 0.5, max: 2, step: 0.05 }, // factor on every event's time limit
  event_reach: { value: 3.2, min: 1.5, max: 6, step: 0.1 }, // units: how near a swing must be to an event's thing
  event_points: { value: 60, min: 0, max: 500, step: 10 }, // for finishing one
  event_quick_points: { value: 40, min: 0, max: 500, step: 10 }, // more for time left, up to this
  event_streak_points: { value: 20, min: 0, max: 200, step: 5 }, // more for each event finished in a row
  event_streak_max: { value: 5, min: 0, max: 20, step: 1 }, // the streak bonus stops growing here
  event_try_points: { value: 10, min: 0, max: 100, step: 5 }, // for a failed try
  // the view
  cam_distance: { value: 9.5, min: 4, max: 25, step: 0.5 }, // units from the player
  cam_height: { value: 5.4, min: 1, max: 20, step: 0.1 }, // units above the street, until the player tilts the view
  cam_look_height: { value: 1.9, min: 1, max: 4, step: 0.1 }, // units: how high on the player the camera looks
  cam_fov: { value: 55, min: 30, max: 90, step: 1 }, // degrees, from top to bottom
  mouse_turn_speed: { value: 0.14, min: 0.02, max: 1, step: 0.01 }, // degrees to the side for each pixel of the mouse
  mouse_tilt_speed: { value: 0.1, min: 0.02, max: 1, step: 0.01 }, // degrees up or down for each pixel of the mouse
  touch_turn_speed: { value: 0.28, min: 0.05, max: 1, step: 0.01 }, // the same for a finger
  touch_tilt_speed: { value: 0.2, min: 0.05, max: 1, step: 0.01 },
  cam_tilt_min: { value: 3, min: 0, max: 40, step: 1 }, // degrees: the lowest the camera may go
  cam_tilt_max: { value: 70, min: 20, max: 85, step: 1 }, // degrees: the highest
  cam_follow: { value: 10, min: 2, max: 30, step: 0.5 }, // how fast the camera follows; higher is stiffer
  cam_turn_ease: { value: 20, min: 3, max: 60, step: 1 }, // how fast looking around takes effect
  cam_clearance: { value: 0.35, min: 0.3, max: 1, step: 0.05 }, // units to keep from walls
  cam_room: { value: 4.5, min: 1, max: 9, step: 0.5 }, // units: with less room behind the player, the camera rises
  cam_return: { value: 3.5, min: 0.5, max: 15, step: 0.5 }, // how fast it moves back out once there is room
  // sound
  volume: { value: 0.7, min: 0, max: 1, step: 0.05 },
  music_volume: { value: 0.25, min: 0, max: 1, step: 0.05 },
  effects_volume: { value: 0.8, min: 0, max: 1, step: 0.05 },
  voice_volume: { value: 1, min: 0, max: 1, step: 0.05 },
} satisfies Record<string, TuningEntry>;

export type TuningKey = keyof typeof TUNING;
export type Tune = Readonly<Record<TuningKey, number>>;

/** Live values: tune.player_speed is TUNING.player_speed.value. */
export const tune: Tune = Object.defineProperties(
  {},
  Object.fromEntries(
    (Object.keys(TUNING) as TuningKey[]).map((key) => [key, { enumerable: true, get: () => TUNING[key].value }]),
  ),
) as Tune;
