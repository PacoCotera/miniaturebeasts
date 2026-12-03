// A window's gates and gap rounds (reference gen7/place.mjs lines 919-925, after the fade). Views agree (gates.mjs): the gates are cut once
// the land has settled, a
// gate's path is a lane of its trail, and the land settles again round them; thicket never closes a way (place-walk-1): the gaps are cut in
// three rounds, the land
// settling after each.
//   land_win_gates(C, win, X, Y)   the gates and the pond causeways (win.K.gate); a gate's path joins the lanes; then, where any gate was
//   cut, the settling, the lanes'
//                                  corners and the fade, all keeping the gates' ground
//   land_win_gap_rounds(C, win)    up to three rounds of the thicket gaps (win.K.gaps, and win.K.gate), the land settling after each round
//   that cut one
import { land_open_gates } from './gates.mjs';
import { land_cut_gaps } from './gaps.mjs';
import { TV_PATH } from './terrain-k.mjs';
import { GAP_ROUNDS } from './window-k.mjs';
import { land_win_settle, land_win_off_lane } from './window-settle.mjs';
import { land_win_fade } from './window-fade.mjs';

export function land_win_gates(C, win, X, Y) {
  const K = win.K;
  K.ford = win.mask;
  const gate = land_open_gates(C, K, X, Y);
  let any = false;
  for (let k = 0; k < win.W * win.H; k++) {
    if (!gate[k]) continue;
    any = true;
    if (win.t[k] === TV_PATH) win.lane[k] = 1;
  }
  if (!any) return;
  land_win_settle(win, true);
  land_win_off_lane(win);
  land_win_fade(win, true);
}

export function land_win_gap_rounds(C, win) {
  win.K.ford = win.mask;
  for (let round = 0; round < GAP_ROUNDS; round++) {
    if (!land_cut_gaps(C, win.K, win.wayups)) break;
    land_win_settle(win, true);
  }
}
