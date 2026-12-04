// Her page (the reference's openHer, herKey, drawHer, herState and screenLoika), as rules: writing when and where a Loika was met, which
// Loika the screen names, and the facts her page says, as plain numbers. Writes only through state/ (her_met_put) and the caller's own
// record (her_new, filled again each time); the ui reads the record and never calls a rule.
import { MAP_W, MAP_CELLS } from '../data/expedition.mjs';
import {
  HER_FROM_FLAG, HER_FROM_NORTH, HER_FROM_EAST, HER_FROM_SOUTH, HER_FROM_WEST, HER_STATE_NONE, HER_STATE_FED, HER_STATE_ASLEEP,
  HER_STATE_CASE, HER_POD_NONE, HER_POD_BED, HER_POD_CASE, HER_POD_HOME
} from '../data/her.mjs';
import { MET_MAX } from '../data/night.mjs';
import { DAY_PART_N } from '../data/day.mjs';
import { her_met_put } from '../state/her.mjs';
import { day_part } from '../state/night.mjs';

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

// A Loika is met and named, here, now: her page keeps the four facts of it and the turn (realm: the realm's lands, for the word
// of the place).
export function her_met(game, realm, id) {
  const from = her_from(game.start_cell, game.cell);
  her_met_put(game.her, id, { day: game.exp_n, turn: game.days + 1, part: day_part(game.spent), land: realm.land[game.cell], from });
}

export function her_record_new() {
  return {
    id: -1, name_no: 0, n: 0, at: 0, others: new Int16Array(MET_MAX),
    met: 0, day: 0, turn: 0, part: 0, land: 0, from: 0,
    seen: 0, seen_today: 0, seen_turn: 0, seen_land: 0,
    state: HER_STATE_NONE, pod: HER_POD_NONE,
    // where she keeps: a row a haunt, its parts as bits
    keep_n: 0, keep_haunt: new Uint8Array(DAY_PART_N), keep_parts: new Uint8Array(DAY_PART_N),
  };
}

// Where her own pod is: in the Case, lying in a place (at her bed), or gone home in a crate; none when she has made none (or it has not
// been seen again).
function pod_of(game, id) {
  for (let i = 0; i < game.hold.pod_n; i++) if (game.hold.pod_loika[i] === id) return HER_POD_CASE;
  for (let cell = 0; cell < MAP_CELLS; cell++) {
    const pods = game.place[cell].pod;
    for (let i = 0; i < pods.n; i++) if (pods.loika[i] === id) return HER_POD_BED;
  }
  return game.night.home[id] !== 0 ? HER_POD_HOME : HER_POD_NONE;
}

// Her state line: fed today, asleep in her pod in a place, her pod in the Case. Gone home has a day in its words that the rewrite does not
// keep: no line.
function state_of(game, id, pod) {
  if (pod === HER_POD_CASE) return HER_STATE_CASE;
  if (pod === HER_POD_BED) return HER_STATE_ASLEEP;
  return game.night.fed[id] !== 0 && game.night.home[id] === 0 ? HER_STATE_FED : HER_STATE_NONE;
}

// Where she keeps (the reference's herKeeps): one row for each haunt kind in the order of the day's parts,
// with the parts she was noted there as bits; a part with no kind has no row.
function keeps_fill(out, game, id) {
  out.keep_n = 0;
  for (let part = 0; part < DAY_PART_N; part++) {
    const kind = game.her.keep_k[id * DAY_PART_N + part];
    if (kind === 0) continue;
    let row = 0;
    while (row < out.keep_n && out.keep_haunt[row] !== kind) row++;
    if (row === out.keep_n) {
      out.keep_haunt[row] = kind;
      out.keep_parts[row] = 0;
      out.keep_n++;
    }
    out.keep_parts[row] |= 1 << part;
  }
}

// Fills the record for the page of Loika `id`: her place in the order met, the facts of her meeting, where and when she was last seen
// (realm: the realm's lands), her state and her pod.
export function her_fill(out, game, realm, id) {
  out.id = id;
  out.name_no = game.night.name_no[id];
  out.n = game.night.met_n;
  out.at = 1;
  for (let i = 0; i < game.night.met_n; i++) {
    out.others[i] = game.night.met_id[i];
    if (game.night.met_id[i] === id) out.at = i + 1;
  }
  out.met = game.her.day[id] > 0 ? 1 : 0;
  out.day = game.her.day[id];
  out.turn = game.her.turn[id];
  out.part = game.her.part[id];
  out.land = game.her.land[id];
  out.seen = game.her.seen_cell[id] >= 0 ? 1 : 0;
  out.seen_today = game.her.seen_turn[id] === game.days ? 1 : 0;
  out.seen_turn = game.her.seen_turn[id] + 1;   // the T the page says: the turns are counted from T1
  out.seen_land = out.seen === 1 ? realm.land[game.her.seen_cell[id]] : 0;
  out.from = game.her.from[id];
  out.pod = pod_of(game, id);
  out.state = state_of(game, id, out.pod);
  keeps_fill(out, game, id);
}

