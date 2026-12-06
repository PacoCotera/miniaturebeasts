// A cell's settled window (reference gen7/place.mjs lines 595-1051: windowOf): the stages in order on the record win of window.mjs.
// land_window(C, X, Y, win)   the window of the cell (X, Y) of the seed C holds (land_ctx), into win: the terrain, the ways up, the earth
// banks, the falls, the thicket gaps and the tops (the reference's last step, topsOf: tops.mjs).
// The caller has built the pair tables (land_pairs_build).
import { land_win_origin } from './window.mjs';
import { land_win_fields, land_win_ground, land_win_bays } from './window-ground.mjs';
import { land_win_shore, land_win_wide, land_win_smooth, land_win_coast } from './window-shore.mjs';
import { land_win_raised, land_win_cliff } from './window-raised.mjs';
import { land_win_wayups, land_win_banks } from './window-wayups.mjs';
import { land_win_streams } from './window-streams.mjs';
import { land_win_trails } from './window-trails-cell.mjs';
import { land_win_settle_prep, land_win_settle, land_win_off_lane } from './window-settle.mjs';
import { land_win_fade } from './window-fade.mjs';
import { land_win_gates, land_win_gap_rounds } from './window-ways.mjs';
import { land_win_spurs } from './window-spurs.mjs';
import { land_win_run_fords } from './window-fords.mjs';
import { land_win_split_fords } from './window-split.mjs';
import { land_win_tidy } from './window-tidy.mjs';
import { land_win_lips, land_win_wander } from './window-finish.mjs';
import { land_tops } from './tops.mjs';
import { land_win_run_on } from './window-runon.mjs';

export function land_window(C, X, Y, win) {
  win.over = 0;
  land_win_origin(win, X, Y);
  land_win_fields(C, win, X, Y);
  land_win_ground(C, win);
  land_win_bays(win);
  land_win_shore(C, win);
  land_win_wide(C, win);
  land_win_smooth(win);
  land_win_coast(C, win);
  land_win_raised(C, win, X, Y);
  land_win_cliff(win);
  land_win_wayups(C, win, X, Y);
  land_win_streams(C, win, X, Y);
  land_win_trails(C, win, X, Y);
  win.trail_t.set(win.t);   // the land as the trails left it: which ford tiles a trail ran to (land_win_extend reads it)
  land_win_settle_prep(C, win, X, Y);
  land_win_settle(win, false);
  land_win_off_lane(win);
  land_win_fade(win, false);
  land_win_gates(C, win, X, Y);
  land_win_gap_rounds(C, win);
  land_win_spurs(C, win, X, Y);
  land_win_run_fords(C, win);
  land_win_split_fords(C, win);
  land_win_tidy(win);
  land_win_lips(win);
  land_win_wander(C, win);
  land_win_banks(C, win, X, Y);
  land_tops(win);
  land_win_run_on(win);
}
