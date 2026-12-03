// The stages of the port's window, each between two marks of the reference (rewrite-land-terrain-2-3): `from` is the mark whose state is
// laid in (every mark up to it), `to`
// the mark the stage's answer is compared with. The reference's marks are check-terrain-2-taps.mjs's. A stage not yet written is not in
// the list: the next stage's
// `from` mark then lays the reference's window in, so every stage is checked alone.
import { land_win_origin } from '../../src/land/window.mjs';
import { land_win_fields, land_win_ground, land_win_bays } from '../../src/land/window-ground.mjs';
import { land_win_shore, land_win_wide, land_win_smooth, land_win_coast } from '../../src/land/window-shore.mjs';
import { land_win_raised, land_win_cliff } from '../../src/land/window-raised.mjs';
import { land_win_wayups, land_win_banks } from '../../src/land/window-wayups.mjs';
import { land_win_streams } from '../../src/land/window-streams.mjs';
import { land_win_trails } from '../../src/land/window-trails-cell.mjs';
import { land_win_settle_prep, land_win_settle, land_win_off_lane } from '../../src/land/window-settle.mjs';
import { land_win_fade } from '../../src/land/window-fade.mjs';
import { land_win_gates, land_win_gap_rounds } from '../../src/land/window-ways.mjs';
import { land_win_spurs } from '../../src/land/window-spurs.mjs';
import { land_win_run_fords } from '../../src/land/window-fords.mjs';
import { land_win_split_fords } from '../../src/land/window-split.mjs';
import { land_win_tidy } from '../../src/land/window-tidy.mjs';
import { land_win_lips, land_win_wander } from '../../src/land/window-finish.mjs';

// [name, from, to, run(C, win, X, Y)]
export const STEPS = [
  ['fields', 'start', 'fields', (C, win, X, Y) => land_win_fields(C, win, X, Y)],
  ['ground', 'fields', 'ground', (C, win) => land_win_ground(C, win)],
  ['bays', 'ground', 'pools+bays', (C, win) => land_win_bays(win)],
  ['shore', 'pools+bays', 'shore', (C, win) => land_win_shore(C, win)],
  ['wide-water shore', 'shore', 'wide-water shore', (C, win) => land_win_wide(C, win)],
  ['smooth', 'wide-water shore', 'majority+minFeature', (C, win) => land_win_smooth(win)],
  ['coast', 'majority+minFeature', 'coast', (C, win) => land_win_coast(C, win)],
  ['raised', 'coast', 'raised', (C, win, X, Y) => land_win_raised(C, win, X, Y)],
  ['cliff', 'raised', 'cliff minFeature', (C, win) => land_win_cliff(win)],
  ['streams', 'cliff minFeature', 'streams', (C, win, X, Y) => {
    land_win_wayups(C, win, X, Y);
    land_win_streams(C, win, X, Y);
  }],
  ['trails', 'streams', 'trails+gates', (C, win, X, Y) => land_win_trails(C, win, X, Y)],
  ['settle', 'trails+gates', 'settle', (C, win, X, Y) => {
    land_win_settle_prep(C, win, X, Y);
    land_win_settle(win, false);
  }],
  ['fade', 'settle', 'fade', (C, win, X, Y) => {
    land_win_settle_prep(C, win, X, Y);
    land_win_off_lane(win);
    land_win_fade(win, false);
  }],
  ['gates', 'fade', 'gates', (C, win, X, Y) => {
    land_win_settle_prep(C, win, X, Y);
    land_win_gates(C, win, X, Y);
  }],
  ['gap rounds', 'gates', 'gap rounds', (C, win, X, Y) => {
    land_win_settle_prep(C, win, X, Y);
    land_win_gap_rounds(C, win);
  }],
  ['spurs', 'gap rounds', 'spurs', (C, win, X, Y) => {
    land_win_settle_prep(C, win, X, Y);
    land_win_spurs(C, win, X, Y);
  }],
  ['fords+tidy', 'spurs', 'gaps+spurs', (C, win) => {
    land_win_run_fords(C, win);
    land_win_split_fords(C, win);
    land_win_tidy(win);
  }],
  ['lips+wander', 'gaps+spurs', 'tops', (C, win) => {
    land_win_lips(win);
    land_win_wander(C, win);
  }],
];

export function origin_run(win, X, Y) {
  land_win_origin(win, X, Y);
}
