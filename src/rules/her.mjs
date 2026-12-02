// Her page (the reference's openHer, herKey, drawHer, herState and screenLoika), as rules: writing when and where a Loika was met, which Loika the screen names, and the facts her page says, as plain numbers.
// Writes only through state/ (her_met_put) and the caller's own record (her_new, filled again each time); the ui reads the record and never calls a rule.
import { MAP_W, MAP_CELLS, PHASE_PLACE } from '../data/expedition.mjs';
import { HER_FROM_FLAG, HER_FROM_NORTH, HER_FROM_EAST, HER_FROM_SOUTH, HER_FROM_WEST, HER_STATE_NONE, HER_STATE_FED, HER_STATE_ASLEEP, HER_STATE_CASE, HER_POD_NONE, HER_POD_BED, HER_POD_CASE, HER_POD_HOME } from '../data/her.mjs';
import { MET_MAX } from '../data/night.mjs';
import { her_met_put } from '../state/her.mjs';
import { feed_in_sight } from './feed.mjs';
import { day_part } from './day.mjs';

// Where the cell lies from the flag: at it, else the way of the longer of the two distances (east or west on a tie).
export function her_from(start, cell) {
  const dx = (cell % MAP_W) - (start % MAP_W);
  const dy = ((cell / MAP_W) | 0) - ((start / MAP_W) | 0);
  if (dx === 0 && dy === 0) return HER_FROM_FLAG;
  const ax = dx < 0 ? -dx : dx;
  const ay = dy < 0 ? -dy : dy;
  if (ax >= ay) return dx > 0 ? HER_FROM_EAST : HER_FROM_WEST;
  return dy > 0 ? HER_FROM_SOUTH : HER_FROM_NORTH;
}

// A Loika is met and named, here, now: her page keeps the four facts of it and the turn.
export function her_met(g, id) {
  her_met_put(g.her, id, g.exp_n, g.days + 1, day_part(g.spent), g.cell, her_from(g.start_cell, g.cell));
}

// The Loika the screen names (the reference's screenLoika, in a place): the first named one in sight of the explorer, else none (-1).
export function her_screen(g) {
  if (g.phase !== PHASE_PLACE || g.slot < 0) return -1;
  const here = g.place[g.slot];
  for (let i = 0; i < here.cr_n; i++) {
    if (g.night.named[here.cr_id[i]] !== 0 && feed_in_sight(g, here.cr_x[i], here.cr_y[i]) === 1) return here.cr_id[i];
  }
  return -1;
}

export function her_record_new() {
  return {
    id: -1, n: 0, at: 0, others: new Int16Array(MET_MAX),
    met: 0, day: 0, turn: 0, part: 0, cell: -1, from: 0,
    state: HER_STATE_NONE, pod: HER_POD_NONE,
  };
}

// Where her own pod is: in the Case, lying in a place (at her bed), or gone home in a crate; none when she has made none (or it has not been seen again).
function pod_of(g, id) {
  for (let i = 0; i < g.hold.pod_n; i++) if (g.hold.pod_loika[i] === id) return HER_POD_CASE;
  for (let c = 0; c < MAP_CELLS; c++) {
    const p = g.place[c].pod;
    for (let i = 0; i < p.n; i++) if (p.loika[i] === id) return HER_POD_BED;
  }
  return g.night.home[id] !== 0 ? HER_POD_HOME : HER_POD_NONE;
}

// Her state line: fed today, asleep in her pod in a place, her pod in the Case. Gone home has a day in its words that the rewrite does not keep: no line.
function state_of(g, id, pod) {
  if (pod === HER_POD_CASE) return HER_STATE_CASE;
  if (pod === HER_POD_BED) return HER_STATE_ASLEEP;
  return g.night.fed[id] !== 0 && g.night.home[id] === 0 ? HER_STATE_FED : HER_STATE_NONE;
}

// Fills the record for the page of Loika `id`: her place in the order met, the facts of her meeting, her state and her pod.
export function her_fill(out, g, id) {
  out.id = id;
  out.n = g.night.met_n;
  out.at = 1;
  for (let i = 0; i < g.night.met_n; i++) {
    out.others[i] = g.night.met_id[i];
    if (g.night.met_id[i] === id) out.at = i + 1;
  }
  out.met = g.her.day[id] > 0 ? 1 : 0;
  out.day = g.her.day[id];
  out.turn = g.her.turn[id];
  out.part = g.her.part[id];
  out.cell = g.her.cell[id];
  out.from = g.her.from[id];
  out.pod = pod_of(g, id);
  out.state = state_of(g, id, out.pod);
}

// The ◀▶ of her page: the next Loika met (right) or the one before (left), round; the same one when only she is met.
export function her_other(g, id, dir) {
  const n = g.night.met_n;
  let at = 0;
  for (let i = 0; i < n; i++) if (g.night.met_id[i] === id) at = i;
  if (n < 2) return id;
  return g.night.met_id[(at + (dir > 0 ? 1 : n - 1)) % n];
}
