// The strikes of the expedition in the record and out of it (format 12; format 13 adds the dark Probe, what it cost and the
// skulls, sk_dark*, sk_skull): the stray, the two warned strikes, the pass's flag, the hits and
// the plate last lost (sk_*), and the stones a warned strike has
// charged on this expedition (ss_*, one entry each by the place's cell and the stone's number). Like restore-weather.mjs it assigns to the
// game record's fields through state/'s writers and goes through no rule.
// A place the game does not hold keeps its entries in the record as they were.
import { FEAT_STONE } from '../data/pieces.mjs';
import { STRUCK_SAVE_MAX, PS_SAVE_MAX } from '../data/strike.mjs';
import { MAP_CELLS } from '../data/expedition.mjs';
import { world_slot } from './world.mjs';
import { strike_stray_set, strike_ms_set, strike_ps_set, strike_pass_set, strike_hit_set, strike_dark_set, strike_cost_set,
  strike_skull_set } from './strike.mjs';
import { piece_set_struck } from './pieces.mjs';
import { strike_skull_at } from './read-strike.mjs';

// The place in the level's list of the stone with the number n, or -1.
function stone_place(lv, n) {
  for (let s = 0; s < lv.feat_n; s++) if (lv.feat_kind[s] === FEAT_STONE && lv.feat_id[s] === n) return s;
  return -1;
}

function load_waiting(rec, s) {
  if (rec.sk_stray_on !== 0) strike_stray_set(s, rec.sk_stray_at, rec.sk_stray_scope, rec.sk_stray_cell, rec.sk_stray_x, rec.sk_stray_y);
  if (rec.sk_ms_on !== 0) strike_ms_set(s, rec.sk_ms_cell, rec.sk_ms_at);
  for (let i = 0; i < rec.sk_ps_count; i++) {
    strike_ps_set(s, rec.sk_ps_cell[i], rec.sk_ps_x[i], rec.sk_ps_y[i], rec.sk_ps_at[i], rec.sk_ps_peak[i]);
  }
}

// rec into g, over the places of w.
export function load_strike(rec, g, w) {
  const s = g.strike;
  load_waiting(rec, s);
  strike_pass_set(s, rec.sk_pass);
  strike_hit_set(s, rec.sk_hit_at, rec.sk_lost_i, rec.sk_lost_press);
  s.hits = rec.sk_hits;   // strike_hit_set counts one: the saved count is the one kept
  strike_dark_set(s, rec.sk_dark);
  strike_cost_set(s, rec.sk_dark_pods, rec.sk_dark_e, rec.sk_dark_d, rec.sk_dark_s);
  for (let c = 0; c < MAP_CELLS; c++) if (rec.sk_skull[c] !== 0) strike_skull_set(s, c);
  for (let i = 0; i < rec.ss_count; i++) {
    const cell = world_slot(w, rec.ss_cell[i]);
    if (cell < 0) continue;
    const at = stone_place(w.lv[cell], rec.ss_n[i]);
    if (at >= 0) piece_set_struck(g.place[cell].piece, at, 1);
  }
}

// The entries of the places the game does not hold stay at the front of the list; the ones of the places it holds are made again from the
// game.
function keep_others(rec, w) {
  let n = 0;
  for (let i = 0; i < rec.ss_count; i++) {
    if (world_slot(w, rec.ss_cell[i]) >= 0) continue;
    rec.ss_cell[n] = rec.ss_cell[i];
    rec.ss_n[n] = rec.ss_n[i];
    n += 1;
  }
  rec.ss_count = n;
}

function write_struck(rec, g, w) {
  for (let k = 0; k < w.n; k++) {
    const cell = w.cell[k];
    const lv = w.lv[cell];
    const p = g.place[cell].piece;
    for (let s = 0; s < lv.feat_n && rec.ss_count < STRUCK_SAVE_MAX; s++) {
      if (lv.feat_kind[s] !== FEAT_STONE || p.struck[s] === 0) continue;
      rec.ss_cell[rec.ss_count] = cell;
      rec.ss_n[rec.ss_count] = lv.feat_id[s];
      rec.ss_count += 1;
    }
  }
  for (let i = rec.ss_count; i < STRUCK_SAVE_MAX; i++) {
    rec.ss_cell[i] = 0;
    rec.ss_n[i] = 0;
  }
}

// A strike that does not wait has its start values in the state (its clear writer sets them), so a save read and written again is the
// same bytes.
function write_waiting(rec, s) {
  rec.sk_stray_on = s.stray_on;
  rec.sk_stray_at = s.stray_at;
  rec.sk_stray_scope = s.stray_scope;
  rec.sk_stray_cell = s.stray_cell;
  rec.sk_stray_x = s.stray_x;
  rec.sk_stray_y = s.stray_y;
  rec.sk_ms_on = s.ms_on;
  rec.sk_ms_cell = s.ms_cell;
  rec.sk_ms_at = s.ms_at;
}

// The places' warned strikes, in the order of their cells; the list is cleared past its count.
function write_places(rec, s) {
  let n = 0;
  for (let c = 0; c < MAP_CELLS && n < PS_SAVE_MAX; c++) {
    if (s.ps_on[c] === 0) continue;
    rec.sk_ps_cell[n] = c;
    rec.sk_ps_x[n] = s.ps_x[c];
    rec.sk_ps_y[n] = s.ps_y[c];
    rec.sk_ps_at[n] = s.ps_at[c];
    rec.sk_ps_peak[n] = s.ps_peak[c];
    n += 1;
  }
  rec.sk_ps_count = n;
  for (let i = n; i < PS_SAVE_MAX; i++) {
    rec.sk_ps_cell[i] = 0;
    rec.sk_ps_x[i] = 0;
    rec.sk_ps_y[i] = 0;
    rec.sk_ps_at[i] = 0;
    rec.sk_ps_peak[i] = 0;
  }
}

// g into rec, in place. The list is cleared past its count, so two records of the same game are the same bytes.
export function write_strike(rec, g, w) {
  const s = g.strike;
  write_waiting(rec, s);
  write_places(rec, s);
  rec.sk_pass = s.pass_warned;
  rec.sk_hit_at = s.hit_at;
  rec.sk_hits = s.hits;
  rec.sk_lost_i = s.lost_i;
  rec.sk_lost_press = s.lost_press;
  rec.sk_dark = s.dark;
  rec.sk_dark_pods = s.dark_pods;
  rec.sk_dark_e = s.dark_mat[0];
  rec.sk_dark_d = s.dark_mat[1];
  rec.sk_dark_s = s.dark_mat[2];
  for (let c = 0; c < MAP_CELLS; c++) rec.sk_skull[c] = strike_skull_at(s, c);
  keep_others(rec, w);
  write_struck(rec, g, w);
}
