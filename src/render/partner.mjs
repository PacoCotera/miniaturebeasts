// Does her partner stand on a tile of her own to be drawn: she walks with him, not under his feet? (Her picture is render/world.mjs's:
// her kind's own frames, drawn where the rules put her, rules/partner.mjs; her own coat on the walk is a later art step.)
import { game_here } from '../state/game.mjs';
import { partner_hidden } from '../state/partner-lights.mjs';
import { WICKLE_GRASS_DROP } from './foot-walk.mjs';
import { curl_own, curl_art } from './creaturepose.mjs';
import {
  PARTNER_STAY, PARTNER_AWAY, PARTNER_NOSE_KIND, PARTNER_WATCH_KIND, PARTNER_ALERT_FRAME, PW_NONE, PW_SETTLE,
} from '../data/partner.mjs';
import { WILD_PLANTED_MS, WILD_SETTLED_MS, PARTNER_BOB_MS } from '../data/effects.mjs';
import { partner_weather } from '../state/partner-weather.mjs';
import { dig_help_stage, dig_help_frame, dig_help_walk, WALK_X, WALK_Y, WALK_ODD, WALK_FACE } from './dig.mjs';
import { pawn_step_frame } from './pawnslide.mjs';

export const POSE_IDLE = 0;   // at his heel
export const POSE_CURL = 1;   // waiting at night
export const POSE_WATCH = 2;  // waiting by day, in her kind's alert frame
export const POSE_PLANTED = 4; // planted at his side in rain (her lee): the Azkon's setting frame, then her held frame
export const POSE_SETTLED = 5; // at his heel, weather is coming (the Peplos): her settled frames. From here the poses are the weather's
export const POSE_BOB = 6;     // at his heel, it will clear soon (the Peplos): her bob frames
export const POSE_NOSE = 7;    // the Untuva beside the pod she smelled: her head-down frame (eat 2), turned to it
export const POSE_DIG = 8;     // his Rupar digs a way: her eat frame of the dig with its soil over it (render/dig.mjs)
export const POSE_WAIT = 3;   // waiting by day, a kind with no alert frame, or at night no curl of its own: her idle frame, held

// The tile she is drawn on: where she stands, or the tile of her walk to the bank while it lasts (render/dig.mjs): x, y, walks (1 while
// she walks) and steps (1 when her step frame is on: every other tile of her walk, else with his own steps).
export const TILE_X = WALK_X;
export const TILE_Y = WALK_Y;
export const TILE_WALKS = 4;
export const TILE_STEPS = 5;
const TILE_AT = new Int8Array(6);    // the walk's four numbers (render/dig.mjs), then walks and steps
export function partner_tile(sc) {
  const place = game_here(sc.game);
  TILE_AT[TILE_WALKS] = dig_help_walk(sc.game, sc.now, TILE_AT);
  if (TILE_AT[TILE_WALKS] === 0) {
    TILE_AT[TILE_X] = place.pt_x;
    TILE_AT[TILE_Y] = place.pt_y;
  }
  const own = pawn_step_frame(sc.fx.pl, sc.now, sc.motion) === 1 || sc.fx.pl.settled === 0 ? 1 : 0;
  TILE_AT[TILE_STEPS] = TILE_AT[TILE_WALKS] === 1 ? TILE_AT[WALK_ODD] : own;
  return TILE_AT;
}

// Is she drawn turned: facing left on her walk to the bank, else as her pose turns her.
export function partner_flip(game, tile, pose) {
  const place = game_here(game);
  return tile[TILE_WALKS] === 1 ? tile[WALK_FACE] < 0 : partner_turned(pose, partner_look_x(game, place, pose), place.pt_x);
}

export function partner_drawn(game) {
  const place = game_here(game);
  return game.partner >= 0 && place.pt_x >= 0 && (place.pt_x !== game.x || place.pt_y !== game.y) ? 1 : 0;
}

// How many pixels lower she is drawn: the Wickle's own drop in grass, while she hides him there.
export function partner_drop(game, lv) {
  return partner_hidden(game, lv, game.x, game.y) === 1 ? WICKLE_GRASS_DROP : 0;
}

// Does she hide him now: she is drawn and the Wickle's drop is on her? Then the reed fringe is drawn over each of them.
export function pair_hidden(game, lv) {
  return partner_drawn(game) === 1 && partner_drop(game, lv) !== 0 ? 1 : 0;
}

// Has her kind frames in the pack (a kind with no frames is not drawn, never another kind's)?
export function partner_in_pack(frames) {
  return frames > 0 ? 1 : 0;
}

// Her pose where a help of hers took her: the Untuva has her face down to her pod, the Rupar waits as she stands.
const away_pose = (game, now) => {
  if (dig_help_stage(game, now) > 0) return POSE_DIG;   // only while she is away: called back, she is at his heel
  if (dig_help_walk(game, now, TILE_AT) === 1) return POSE_IDLE;   // going to the bank: her ordinary steps
  return game.dock.mibi_sp[game.partner] === PARTNER_NOSE_KIND ? POSE_NOSE : POSE_WAIT;
};

// Which of her poses she shows on her tile.
export function partner_pose(game, night, lee, now) {
  if (lee === 1) return POSE_PLANTED;
  const place = game_here(game);
  // gone to a pod she smelled she has her face down toward it, on her way and where she waits; the Rupar who dug a way waits as she stands
  if (place.pt_stay === PARTNER_AWAY) return away_pose(game, now);
  if (place.pt_stay !== PARTNER_STAY) {
    const reading = partner_weather(game);
    return reading === PW_NONE ? POSE_IDLE : reading === PW_SETTLE ? POSE_SETTLED : POSE_BOB;
  }
  const kind = game.dock.mibi_sp[game.partner];
  if (night && curl_own(kind) === 1) return POSE_CURL;
  return kind === PARTNER_WATCH_KIND ? POSE_WATCH : POSE_WAIT;
}

// Her lee: the Azkon's setting frame for WILD_PLANTED_MS from when she planted herself, then her held frame (with less motion: the held
// frame only), as the wild one's (wild-motion.mjs planted_pose). The clock is the render's own, restarted by his next step and by every
// time she is not planted, so each planting sets first.
const PARTNER_BOB_FRAMES = [1, 2, 3, 0];   // her bob frames in the order of her bounce (render/wild-motion.mjs): hops, then landed
let planted_since = -1, planted_moves = -1;

const PARTNER_BOB_LIFT = 2;   // her hop on the bob's up frames, in pixels (the wild bounce's own lift, render/wild-motion.mjs)
function bob_beat(sc) { return Math.floor(sc.now / PARTNER_BOB_MS) % 4; }

// Her lift while she bobs: two pixels up on the hop frames of her bounce, her own height on the landed one; with less motion none.
export function partner_lift(pose, sc) {
  return pose === POSE_BOB && sc.motion !== 0 && PARTNER_BOB_FRAMES[bob_beat(sc)] !== 0 ? PARTNER_BOB_LIFT : 0;
}

// Her frame as the Peplos reads the weather (her two settled frames or her four bob frames in a loop; with less motion the first of each),
// or as the Untuva sniffs her pod (her head-down frame).
function held_frame(pose, art, idle, sc) {
  if (pose === POSE_DIG) return dig_help_frame(art, dig_help_stage(sc.game, sc.now));
  if (pose === POSE_NOSE) return sniff_frame(art, idle);
  if (pose === POSE_SETTLED) return art.creature_peplos_settled[sc.motion !== 0 ? Math.floor(sc.now / WILD_SETTLED_MS) % 2 : 0];
  return art.creature_peplos_bob[sc.motion !== 0 ? PARTNER_BOB_FRAMES[bob_beat(sc)] : 0];
}

// The Untuva's head-down frame, held still: the third of her four eat frames (art.creature_untuva_eat[2], pack entry 98, untuva_eat_2),
// never cycled (cycling the four is eating); her idle frame when the pack lacks it.
const NOSE_EAT_FRAME = 2;
function sniff_frame(art, idle) {
  return art.creature_untuva_eat === null ? idle : art.creature_untuva_eat[NOSE_EAT_FRAME];
}

// Her frame: planted, curled (waiting at night), her alert frame (waiting by day) or `idle` (at heel, or waiting without one).
export function partner_frame(pose, art, idle, sc) {
  if (pose !== POSE_PLANTED) planted_since = -1;
  if (pose === POSE_CURL) return curl_art(art, sc.game.dock.mibi_sp[sc.game.partner], false)[0];
  if (pose === POSE_WATCH) return art.creature_alert[PARTNER_ALERT_FRAME];
  if (pose >= POSE_SETTLED) return held_frame(pose, art, idle, sc);
  if (pose !== POSE_PLANTED) return idle;
  if (planted_since < 0 || planted_moves !== sc.game.moves) { planted_since = sc.now; planted_moves = sc.game.moves; }
  return art.creature_azkon_planted[sc.motion !== 0 && sc.now - planted_since < WILD_PLANTED_MS ? 0 : 1];
}

// The tile column she looks to: the nearest shown buried pod when she sniffs, else him.
export function partner_look_x(game, place, pose) {
  if (pose !== POSE_NOSE) return game.x;
  let [best, best_far] = [place.pt_x, -1];
  for (let i = 0; i < place.pod.count; i++) {
    const far = Math.abs(place.pod.x[i] - place.pt_x) + Math.abs(place.pod.y[i] - place.pt_y);
    if (place.pod.hid[i] === 0 && place.pod.bur[i] === 1 && (best_far < 0 || far < best_far)) { best = place.pod.x[i]; best_far = far; }
  }
  return best;
}

// Is she drawn turned to what she looks at (him; the pod when she sniffs it): she watches, is planted or sniffs, and it is west of her?
export function partner_turned(pose, look_x, partner_x) {
  return (pose === POSE_WATCH || pose === POSE_PLANTED || pose === POSE_NOSE) && look_x < partner_x;
}
