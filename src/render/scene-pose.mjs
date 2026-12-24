// The pictures of a Tuliko's airing and hop. Her airing plays on the spot (the rules' beat says which): her scales lift one row, then
// every row, ruffled and held, and settle. The tell stands, and a step is a walking frame. (A Wickle's own pictures: wickle-pose.mjs.)
import { BEATS, ROW_AIR, ROW_HOP, habit_row } from '../data/habit.mjs';
import { AIR_FRAME, HOP_LEAN, HOP_AIR, HOP_LAND } from '../data/creature-tuliko.mjs';
import { game_here } from '../state/game.mjs';

// While every scale is up she ruffles: they fall and rise twice, one picture each RUFFLE_MS, her
// body a pixel to one side and then to the other, then stand until RUFFLE_EVERY_MS is over
// and she ruffles again. With less motion they stand.
const RUFFLE_BEAT = 2;
const RUFFLE_MS = 120;
const RUFFLE_EVERY_MS = 2400;
const AIR_DOWN = 2;
function ruffled(pose, beat, now) {
  const part = Math.floor((now % RUFFLE_EVERY_MS) / RUFFLE_MS);
  const down = beat === RUFFLE_BEAT && pose.motion !== 0 && (part === 1 || part === 3);
  pose.dx = down ? part - 2 : 0;
  return down ? AIR_DOWN : AIR_FRAME[Math.min(beat, BEATS - 1)];
}

// Has creature i shaken her drop off: a Tuliko from the beat that ruffles her (the rules dry her, and the others, with the last beat).
export function air_shaken(pl, i) {
  return habit_row(pl.cr_sp[i], pl.cr_hab[i]) === ROW_AIR && pl.cr_hab_n[i] - pl.cr_hab_tell[i] >= RUFFLE_BEAT;
}

// Sets pose.air (-1 for none) of creature i. Returns 1 when it is drawn.
export function air_pose(pose, game, i, now) {
  const pl = game_here(game), beat = pl.cr_hab_n[i] - pl.cr_hab_tell[i], row = habit_row(pl.cr_sp[i], pl.cr_hab[i]);
  pose.air = row === ROW_AIR && pose.step < 0 && beat >= 0 ? ruffled(pose, beat, now) : -1;
  return pose.air >= 0 ? 1 : 0;
}

// The picture of her hop by beat: she leans out at the lip (hop-0), is landed at the foot (hop-2) for the beat that takes her down and the
// next; the tell and her last beat are her idle. While her tile moves down the face (pose.drop: a hop or a fright) she is drawn hop-1.
const HOP_FRAME = [HOP_LEAN, HOP_LAND, HOP_LAND, -1];

// Sets pose.hop (-1 for none) of creature i. Returns 1 when it is drawn.
export function hop_pose(pose, game, i) {
  const pl = game_here(game), beat = pl.cr_hab_n[i] - pl.cr_hab_tell[i];
  const plays = habit_row(pl.cr_sp[i], pl.cr_hab[i]) === ROW_HOP && pose.step < 0 && beat >= 0;
  pose.hop = pose.drop === 1 ? HOP_AIR : plays ? HOP_FRAME[Math.min(beat, BEATS - 1)] : -1;
  return pose.hop >= 0 ? 1 : 0;
}
