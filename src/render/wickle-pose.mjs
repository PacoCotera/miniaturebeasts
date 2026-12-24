// A Wickle's own pictures while a habit of hers plays (rules/notice.mjs notice_wickle): her gaze (art.creature_wickle_gaze, drawn by
// creaturepose.mjs) and her sway (her idle frame of the beat, data/sway.mjs SWAY_FRAME). Each sets its field of the pose and says so.
import { BEATS, ROW_GAZE, ROW_SWAY, GAZE_FRAME, habit_row } from '../data/habit.mjs';
import { SWAY_FRAME } from '../data/sway.mjs';
import { game_here } from '../state/game.mjs';

// pose.gaze: her gaze picture of the beat (-1 when she does not gaze, or slides).
function gaze_pose(pose, pl, i, beat) {
  pose.gaze = habit_row(pl.cr_sp[i], pl.cr_hab[i]) === ROW_GAZE && pose.step < 0 ? GAZE_FRAME[Math.max(0, Math.min(beat, BEATS - 1))] : -1;
  return pose.gaze >= 0 ? 1 : 0;
}

// While she sways: her idle picture of the beat sets pose.idle, upright for the tell; she stands where she is. Returns 1 when she does.
function sway_pose(pose, pl, i, beat) {
  if (habit_row(pl.cr_sp[i], pl.cr_hab[i]) !== ROW_SWAY || pose.step >= 0) return 0;
  pose.idle = beat < 0 ? 0 : SWAY_FRAME[Math.min(beat, BEATS - 1)];
  pose.dx = pose.dy = 0;
  return 1;
}

// 1 when creature i is in her gaze or her sway pose (set on `pose`), else 0.
export function wickle_pose(pose, game, i) {
  const pl = game_here(game), beat = pl.cr_hab_n[i] - pl.cr_hab_tell[i];
  return gaze_pose(pose, pl, i, beat) === 1 || sway_pose(pose, pl, i, beat) === 1 ? 1 : 0;
}
