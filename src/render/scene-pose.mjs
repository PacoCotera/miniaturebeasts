// The pictures of two habits that play on the spot (the rules' beat says which): a Wickle's gaze (her face tips up) and a Tuliko's airing
// (her scales lift one row, then every row, ruffled and held, and settle; her body stands still). The tell stands, and a step is a
// walking frame.
import { BEATS, ROW_GAZE, ROW_AIR, GAZE_FRAME, AIR_FRAME, habit_row } from '../data/habit.mjs';
import { game_here } from '../state/game.mjs';

// While every scale is up she ruffles: they fall and rise twice, one picture each RUFFLE_MS, her
// body a pixel to one side and then to the other, then stand until RUFFLE_EVERY_MS is over
// and she ruffles again. With less motion they stand.
const RUFFLE_BEAT = 2;
const RUFFLE_MS = 120;
const RUFFLE_EVERY_MS = 1800;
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

// Sets pose.gaze and pose.air (-1 for none) of creature i. Returns 1 when either is drawn.
export function scene_pose(pose, game, i, now) {
  const pl = game_here(game), beat = pl.cr_hab_n[i] - pl.cr_hab_tell[i], row = habit_row(pl.cr_sp[i], pl.cr_hab[i]);
  pose.gaze = row === ROW_GAZE && pose.step < 0 ? GAZE_FRAME[Math.max(0, Math.min(beat, BEATS - 1))] : -1;
  pose.air = row === ROW_AIR && pose.step < 0 && beat >= 0 ? ruffled(pose, beat, now) : -1;
  return Math.max(pose.gaze, pose.air) >= 0 ? 1 : 0;
}
