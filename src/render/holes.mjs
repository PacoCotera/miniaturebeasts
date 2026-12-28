// A Rupar's fresh holes, ground decals under every sprite (the picture is the fourth of her go-to-ground pictures: the empty hole that
// stays). While she goes down the first three play on the hole, one each WILD_GROUND_MS from when she went (hole_event keeps the time per
// tile, from the event of the press), then the fourth is held: after a reload, after he comes back, and with less motion asked for it
// shows at once, with no going down before it. Fixed arrays.
import { TILE, APRON, PAWN_DX, PAWN_DY, PAWN_SIZE } from '../data/walk.mjs';
import { DUG_HOLE } from '../data/dug.mjs';
import { EV_DUG } from '../data/codes.mjs';
import { WILD_GROUND_MS } from '../data/effects.mjs';
import { pic_of, port_blit } from './blit.mjs';
import { creature_hole_lut } from './ember.mjs';
import { dig_going, ways_draw } from './dig.mjs';
import { SP_RUPAR } from '../data/species.mjs';
import { PLACE_DEN } from '../data/round.mjs';
import { round_places_thing } from '../rules/round.mjs';
import { game_here } from '../state/game.mjs';
import { dug_at } from '../state/dug.mjs';

const PLAY_MAX = 4;   // the holes whose going-down is on show at once
const play_x = new Uint8Array(PLAY_MAX);
const play_y = new Uint8Array(PLAY_MAX);
const play_at = new Int32Array(PLAY_MAX).fill(-1);   // when (ms) the going-down began, -1 for a free place
const GOING_PICTURES = 3;   // the pictures that play before the hole that stays
let going_was = 0;   // 1 when a going-down was playing at the last ask

// A press's event: a Rupar went down a hole on tile (x, y) at `now` (ms), and motion is asked for: her pictures play there from now, in the
// free place or the oldest one's.
export function hole_event(kind, x, y, now, motion) {
  if (kind !== EV_DUG || motion === 0) return;
  let slot = 0;
  for (let i = 1; i < PLAY_MAX; i++) if (play_at[i] < play_at[slot]) slot = i;
  play_x[slot] = x;
  play_y[slot] = y;
  play_at[slot] = now;
}

// 1 while a going-down is playing on some hole at `now` (ms), and once more when it has just ended (the last picture is drawn once more, as
// a beat's is), and while a dig is on show (render/dig.mjs); 0 otherwise, and always 0 when nothing was started (less motion asked for).
export function hole_going(now) {
  let live = 0;
  for (let i = 0; i < PLAY_MAX; i++) {
    if (play_at[i] >= 0 && now >= play_at[i] && now - play_at[i] < GOING_PICTURES * WILD_GROUND_MS) live = 1;
  }
  const moves = live === 1 || going_was === 1 || dig_going() === 1 ? 1 : 0;
  going_was = live;
  return moves;
}

// Which of her `frames` pictures shows on tile (x, y) at `now` (ms).
export function hole_frame(frames, x, y, now) {
  for (let i = 0; i < PLAY_MAX; i++) {
    const gone = Math.floor((now - play_at[i]) / WILD_GROUND_MS);
    if (play_at[i] >= 0 && play_x[i] === x && play_y[i] === y) return Math.min(frames - 1, Math.max(0, gone));
  }
  return frames - 1;
}

// The den tile of each wild Rupar of the place, her hole, drawn as a left hole is (the last picture) unless a dug one stands there.
function dens_draw(port, art, sc, seen, frames) {
  const here = game_here(sc.game);
  for (let i = 0; i < here.cr_n; i++) {
    const den = here.cr_sp[i] === SP_RUPAR ? round_places_thing(sc.lv, here.cr_id[i], PLACE_DEN) : -1;
    const x = den & 255, y = den >> 8;
    if (den < 0 || dug_at(sc.game.dug, DUG_HOLE, sc.game.cell, x, y) >= 0 || seen(sc, x + APRON, y + APRON) === 0) continue;
    const picture = pic_of(frames[frames.length - 1], PAWN_SIZE, PAWN_SIZE, false);
    port_blit(port, (x + APRON) * TILE + PAWN_DX, (y + APRON) * TILE + PAWN_DY, picture, creature_hole_lut(art, sc.light));
  }
}

// The holes a Rupar left on this expedition in this place that `seen` (a tile with the apron) says are in sight, and the den tile of each
// wild Rupar of the place (her hole, the thing a cassette 'by her hole' lies beside): each drawn as a creature standing there is (the
// pawn's size), through the light of the creature's table; then the ways she dug (render/dig.mjs).
export function holes_draw(port, art, sc, seen) {
  const frames = art.creature_rupar_ground;
  const dug = sc.game.dug;
  ways_draw(port, art, sc, seen);
  if (frames === null || frames === undefined) return;
  for (let i = 0; i < dug.count; i++) {
    if (dug.kind[i] !== DUG_HOLE || dug.cell[i] !== sc.game.cell || seen(sc, dug.x[i] + APRON, dug.y[i] + APRON) === 0) continue;
    const picture = pic_of(frames[hole_frame(frames.length, dug.x[i], dug.y[i], sc.now)], PAWN_SIZE, PAWN_SIZE, false);
    port_blit(port, (dug.x[i] + APRON) * TILE + PAWN_DX, (dug.y[i] + APRON) * TILE + PAWN_DY, picture, creature_hole_lut(art, sc.light));
  }
  dens_draw(port, art, sc, seen, frames);
}
