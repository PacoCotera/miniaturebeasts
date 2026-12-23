// The pictures of two habits that play on the spot (the rules' beat says which): a Wickle's gaze (her face tips up) and a Tuliko's airing
// (her scales lift one row, then every row, held, and settle; her body stands still). The tell stands, and a step is a walking frame.
import { BEATS, ROW_GAZE, ROW_AIR, GAZE_FRAME, AIR_FRAME, habit_row } from '../data/habit.mjs';
import { game_here } from '../state/game.mjs';

// Sets pose.gaze and pose.air (-1 for none) of creature i. Returns 1 when either is drawn.
export function scene_pose(pose, game, i) {
  const pl = game_here(game), beat = pl.cr_hab_n[i] - pl.cr_hab_tell[i], row = habit_row(pl.cr_sp[i], pl.cr_hab[i]);
  pose.gaze = row === ROW_GAZE && pose.step < 0 ? GAZE_FRAME[Math.max(0, Math.min(beat, BEATS - 1))] : -1;
  pose.air = row === ROW_AIR && pose.step < 0 && beat >= 0 ? AIR_FRAME[Math.min(beat, BEATS - 1)] : -1;
  return Math.max(pose.gaze, pose.air) >= 0 ? 1 : 0;
}
