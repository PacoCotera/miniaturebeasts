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
import { strike_skull_at } from './strike.mjs';

// The place in the level's list of the stone with the number `number`, or -1.
function stone_place(lv, number) {
  for (let feature = 0; feature < lv.feat_n; feature++) {
    if (lv.feat_kind[feature] === FEAT_STONE && lv.feat_id[feature] === number) return feature;
  }
  return -1;
}

function load_waiting(rec, strike) {
  if (rec.sk_stray_on !== 0) {
    strike_stray_set(strike, {
      at: rec.sk_stray_at, scope: rec.sk_stray_scope, cell: rec.sk_stray_cell, x: rec.sk_stray_x, y: rec.sk_stray_y,
    });
  }
  if (rec.sk_ms_on !== 0) strike_ms_set(strike, rec.sk_ms_cell, rec.sk_ms_at);
  for (let i = 0; i < rec.sk_ps_count; i++) {
    strike_ps_set(strike, { cell: rec.sk_ps_cell[i], x: rec.sk_ps_x[i], y: rec.sk_ps_y[i], at: rec.sk_ps_at[i], peak: rec.sk_ps_peak[i] });
  }
}

// rec into game, over the places of world.
export function load_strike(rec, game, world) {
  const strike = game.strike;
  load_waiting(rec, strike);
  strike_pass_set(strike, rec.sk_pass);
  strike_hit_set(strike, rec.sk_hit_at);
  strike.hits = rec.sk_hits;   // strike_hit_set counts one: the saved count is the one kept
  strike_dark_set(strike, rec.sk_dark);
  strike_cost_set(strike, rec.sk_dark_pods, rec.sk_dark_e, rec.sk_dark_d, rec.sk_dark_s);
  for (let cell = 0; cell < MAP_CELLS; cell++) if (rec.sk_skull[cell] !== 0) strike_skull_set(strike, cell);
  for (let i = 0; i < rec.ss_count; i++) {
    const cell = world_slot(world, rec.ss_cell[i]);
    if (cell < 0) continue;
    const at = stone_place(world.lv[cell], rec.ss_n[i]);
    if (at >= 0) piece_set_struck(game.place[cell].piece, at, 1);
  }
}

// The entries of the places the game does not hold stay at the front of the list; the ones of the places it holds
// are made again from the game.
function keep_others(rec, world) {
  let kept = 0;
  for (let i = 0; i < rec.ss_count; i++) {
    if (world_slot(world, rec.ss_cell[i]) >= 0) continue;
    rec.ss_cell[kept] = rec.ss_cell[i];
    rec.ss_n[kept] = rec.ss_n[i];
    kept += 1;
  }
  rec.ss_count = kept;
}

function write_struck(rec, game, world) {
  for (let k = 0; k < world.count; k++) {
    const cell = world.cell[k];
    const lv = world.lv[cell];
    const pieces = game.place[cell].piece;
    for (let feature = 0; feature < lv.feat_n && rec.ss_count < STRUCK_SAVE_MAX; feature++) {
      if (lv.feat_kind[feature] !== FEAT_STONE || pieces.struck[feature] === 0) continue;
      rec.ss_cell[rec.ss_count] = cell;
      rec.ss_n[rec.ss_count] = lv.feat_id[feature];
      rec.ss_count += 1;
    }
  }
  for (let i = rec.ss_count; i < STRUCK_SAVE_MAX; i++) {
    rec.ss_cell[i] = 0;
    rec.ss_n[i] = 0;
  }
}

// A strike that does not wait has its start values in the state (its clear writer sets them), so a save read and
// written again is the same bytes.
function write_waiting(rec, strike) {
  rec.sk_stray_on = strike.stray_on;
  rec.sk_stray_at = strike.stray_at;
  rec.sk_stray_scope = strike.stray_scope;
  rec.sk_stray_cell = strike.stray_cell;
  rec.sk_stray_x = strike.stray_x;
  rec.sk_stray_y = strike.stray_y;
  rec.sk_ms_on = strike.ms_on;
  rec.sk_ms_cell = strike.ms_cell;
  rec.sk_ms_at = strike.ms_at;
}

// The places' warned strikes, in the order of their cells; the list is cleared past its count.
function write_places(rec, strike) {
  let count = 0;
  for (let cell = 0; cell < MAP_CELLS && count < PS_SAVE_MAX; cell++) {
    if (strike.ps_on[cell] === 0) continue;
    rec.sk_ps_cell[count] = cell;
    rec.sk_ps_x[count] = strike.ps_x[cell];
    rec.sk_ps_y[count] = strike.ps_y[cell];
    rec.sk_ps_at[count] = strike.ps_at[cell];
    rec.sk_ps_peak[count] = strike.ps_peak[cell];
    count += 1;
  }
  rec.sk_ps_count = count;
  for (let i = count; i < PS_SAVE_MAX; i++) {
    rec.sk_ps_cell[i] = 0;
    rec.sk_ps_x[i] = 0;
    rec.sk_ps_y[i] = 0;
    rec.sk_ps_at[i] = 0;
    rec.sk_ps_peak[i] = 0;
  }
}

// game into rec, in place. The list is cleared past its count, so two records of the same game are the same bytes.
export function write_strike(rec, game, world) {
  const strike = game.strike;
  write_waiting(rec, strike);
  write_places(rec, strike);
  rec.sk_pass = strike.pass_warned;
  rec.sk_hit_at = strike.hit_at;
  rec.sk_hits = strike.hits;
  rec.sk_dark = strike.dark;
  rec.sk_dark_pods = strike.dark_pods;
  rec.sk_dark_e = strike.dark_mat[0];
  rec.sk_dark_d = strike.dark_mat[1];
  rec.sk_dark_s = strike.dark_mat[2];
  for (let cell = 0; cell < MAP_CELLS; cell++) rec.sk_skull[cell] = strike_skull_at(strike, cell);
  keep_others(rec, world);
  write_struck(rec, game, world);
}
