// A game set down in a record and taken up again: restore_load puts a save record into a new game record, restore_write puts the game into the save record. The record is the one of
// store/save/record.mjs, which the converter of an old save also fills; a record from an old save has no play block (play_on 0), so what only the page keeps starts as a new game's.
// Writer rule: restore_load is the one writer of the game record at load (rules/resume.mjs calls it on a new record); it assigns the record's fields directly and goes through no rule, and its restore-*.mjs siblings (crate, dock, fruit, pages, pieces, strike, weather) assign the sub-records they take. It writes the places, the hold, the night, the held notes, the Bay and the screen (cursor, phase, cell, range, tile) itself. restore_write is called by main.mjs and reads the game record, assigning only the save record.
// What the page does not model is never touched: restore_write changes only the fields below, so a record read from an old save keeps the rest (mibis, tokens of the places it does not hold) whole.
import { FEAT_MAX, PLACE_MAX_H, FEAT_BUSH } from '../data/walk.mjs';
import { MAP_CELLS, PHASE_START, PHASE_MAP, PHASE_PLACE } from '../data/expedition.mjs';
import { CR_MAX, SLOT_N } from '../data/creatures.mjs';
import { WORLD_POD_MAX, POD_MAX, SAMPLE_MAX, MAT_E, MAT_D, MAT_S } from '../data/hold.mjs';
import { NOTE_MAX } from '../data/day.mjs';
import { TIER_RANGE } from '../data/fit.mjs';
import { BAY } from '../data/cargo.mjs';
import { ROWS_MAX, BARE_MAX, AFOOT_NO, AFOOT_YES, CARRY_NONE, CARRY_FRUIT, SAVE_OK, SAVE_ERR_FIELD } from '../data/save-limits.mjs';
import { NO_LOIKA } from '../data/night.mjs';
import { world_slot } from '../state/world.mjs';
import { game_set_world } from './game.mjs';
import {
  creature_read, creature_write, creature_spec_new, game_cr_token, game_cr_token_hab, game_cr_token_hs, game_cr_token_ease, game_cr_listed,
} from './creature.mjs';
import { night_home_set } from './night.mjs';
import { once_spend, once_clear, once_at } from './once.mjs';
import { named_fill, named_fill_start } from './named.mjs';
import { load_place_pods, write_place_pods, load_crate, write_crate } from './restore-crate.mjs';
import { load_dock, write_dock } from './restore-dock.mjs';
import { load_pages, write_pages } from './restore-pages.mjs';
import { load_weather, write_weather } from './restore-weather.mjs';
import { load_strike, write_strike } from './restore-strike.mjs';
import { roster_set, roster_write, roster_from_realm } from './roster.mjs';
import { load_fruit, write_fruit } from './restore-fruit.mjs';
import { load_pieces, write_pieces } from './restore-pieces.mjs';

const BARE_BUSH = 98;   // the letter b: the old save's id of a bush
const TOKEN = creature_spec_new();   // the creature of an old save's list being taken up

// The place's own part of the record (at its cell) into its record. An old save has no play block: it was written at its own last night, so nothing is behind.
function load_place(rec, game, cell) {
  const creature_base = cell * CR_MAX;
  const feature_base = cell * FEAT_MAX;
  const pod_base = cell * WORLD_POD_MAX;
  const pl = game.place[cell];
  pl.turned = rec.play_on ? rec.pl_turned[cell] : rec.exp_nights;
  pl.cr_n = rec.pl_cr_n[cell];
  pl.cr_made = rec.pl_made[cell];
  pl.cr_live = rec.pl_live[cell];
  for (let i = 0; i < CR_MAX; i++) creature_read(pl, i, rec, creature_base);
  for (let i = 0; i < FEAT_MAX; i++) {
    pl.slab.moved[i] = rec.pl_slab_moved[feature_base + i];
    pl.slab.x[i] = rec.pl_slab_x[feature_base + i];
    pl.slab.y[i] = rec.pl_slab_y[feature_base + i];
    pl.slab.left[i] = rec.pl_slab_left[feature_base + i];
  }
  pl.pod.n = rec.pl_pod_n[cell];
  for (let i = 0; i < WORLD_POD_MAX; i++) {
    pl.pod.x[i] = rec.pl_pod_x[pod_base + i];
    pl.pod.y[i] = rec.pl_pod_y[pod_base + i];
    pl.pod.ground[i] = rec.pl_pod_ground[pod_base + i];
    pl.pod.how[i] = rec.pl_pod_how[pod_base + i];
    pl.pod.out[i] = rec.pl_pod_out[pod_base + i];
    pl.pod.loika[i] = rec.pl_pod_loika[pod_base + i];
    pl.pod.bx[i] = rec.pl_pod_bx[pod_base + i];
    pl.pod.by[i] = rec.pl_pod_by[pod_base + i];
    pl.pod.night[i] = rec.pl_pod_night[pod_base + i];
  }
  load_place_pods(rec, game, cell);
}

// The bushes emptied: the entry's cell and number say which bush of the place's level.
function load_bare(rec, game, world) {
  for (let i = 0; i < rec.bare_count; i++) {
    const slot = world_slot(world, rec.bare_cell[i]);
    if (slot < 0 || rec.bare_kind[i] !== BARE_BUSH) continue;
    const lv = world.lv[slot];
    for (let feature = 0; feature < lv.feat_n; feature++) {
      if (lv.feat_kind[feature] === FEAT_BUSH && lv.feat_id[feature] === rec.bare_n[i]) game.place[slot].bare[feature] = 1;
    }
  }
}

function load_hold(rec, game) {
  const hold = game.hold;
  hold.mat[MAT_E] = rec.cargo_e;
  hold.mat[MAT_D] = rec.cargo_d;
  hold.mat[MAT_S] = rec.cargo_s;
  hold.pod_n = rec.hold_pod_n;
  hold.sample_n = rec.hold_sample_n;
  for (let i = 0; i < POD_MAX; i++) {
    hold.pod_ground[i] = rec.hold_pod_ground[i];
    hold.pod_how[i] = rec.hold_pod_how[i];
    hold.pod_day[i] = rec.hold_pod_day[i];
    hold.pod_loika[i] = rec.hold_pod_loika[i];
    hold.pod_bx[i] = rec.hold_pod_bx[i];
    hold.pod_by[i] = rec.hold_pod_by[i];
  }
  for (let i = 0; i < SAMPLE_MAX; i++) {
    hold.sample_item[i] = rec.hold_sample_item[i];
    hold.sample_from[i] = rec.hold_sample_from[i];
  }
}

// Who is named (in the order met), who is fed today, who stands eating, whose pod opened this press, and the confirm that waits.
function load_night(rec, game) {
  const night = game.night;
  night.met_n = rec.named_count;
  for (let i = 0; i < rec.named_count; i++) {
    night.met_id[i] = rec.named_id[i];
    night.named[rec.named_id[i]] = 1;
  }
  night.fed_n = rec.night_fed_count;
  for (let i = 0; i < rec.night_fed_count; i++) {
    night.fed_id[i] = rec.night_fed_id[i];
    night.fed[rec.night_fed_id[i]] = 1;
  }
  night.eat.set(rec.night_eat);
  night.woke.set(rec.night_woke);
  night.sleep.set(rec.night_sleep);
  night.hab_rec.set(rec.night_hab_rec);
  night.noted.set(rec.night_noted);
  night.read_n = rec.night_read_n;
  night.read_id.set(rec.night_read_id);
  night.read_x.set(rec.night_read_x);
  night.read_y.set(rec.night_read_y);
  night.confirm = rec.night_confirm;
}

function load_held(rec, game) {
  game.held_n = rec.held_n;
  for (let i = 0; i < NOTE_MAX; i++) {
    game.held_kind[i] = rec.held_kind[i];
    game.held_a[i] = rec.held_a[i];
    game.held_b[i] = rec.held_b[i];
    game.held_pri[i] = rec.held_pri[i];
    game.held_age[i] = rec.held_age[i];
  }
}

// The veil's rows of each place the record holds, by its cell.
function load_rows(rec, game) {
  for (let entry = 0; entry < rec.tile_count; entry++) {
    const cell = rec.tile_cell[entry];
    if (cell < 0 || cell >= MAP_CELLS) continue;
    for (let y = 0; y < rec.tile_h[entry] && y < PLACE_MAX_H; y++) game.place[cell].seen[y] = rec.tile_rows[entry * ROWS_MAX + y];
  }
}

// The Bay's crates and the report of the expedition that ended.
function load_bay(rec, game) {
  const bay = game.bay;
  bay.n = rec.bay_n;
  for (let i = 0; i < BAY; i++) {
    bay.num[i] = rec.bay_num[i];
    bay.explored[i] = rec.bay_explored[i];
    bay.of[i] = rec.bay_of[i];
    bay.pod_n[i] = rec.bay_pod_n[i];
    bay.sample_n[i] = rec.bay_sample_n[i];
    for (let k = 0; k < 3; k++) bay.mat[i * 3 + k] = rec.bay_mat[i * 3 + k];
    for (let k = 0; k < POD_MAX; k++) {
      bay.pod_ground[i * POD_MAX + k] = rec.bay_pod_ground[i * POD_MAX + k];
      bay.pod_how[i * POD_MAX + k] = rec.bay_pod_how[i * POD_MAX + k];
      bay.pod_day[i * POD_MAX + k] = rec.bay_pod_day[i * POD_MAX + k];
      bay.pod_loika[i * POD_MAX + k] = rec.bay_pod_loika[i * POD_MAX + k];
      const loika = bay.pod_loika[i * POD_MAX + k];
      // she went home in the crate: the realm never makes her again
      if (k < bay.pod_n[i] && loika !== NO_LOIKA) night_home_set(game.night, loika);
    }
    for (let k = 0; k < SAMPLE_MAX; k++) {
      bay.sample_item[i * SAMPLE_MAX + k] = rec.bay_sample_item[i * SAMPLE_MAX + k];
      bay.sample_from[i * SAMPLE_MAX + k] = rec.bay_sample_from[i * SAMPLE_MAX + k];
    }
  }
  const report = game.report;
  report.kind = rec.rep_kind;
  report.n = rec.rep_n;
  report.days = rec.rep_days;
  report.places = rec.rep_places;
  report.tier = rec.rep_tier;
  report.data = rec.rep_data;
  report.acts = rec.rep_acts;
  report.sealed = rec.rep_sealed;
}

// The screen he was on: a place on foot, the reach view, or the start map. Returns SAVE_OK, or an error code when the record names a place the game does not hold.
function load_screen(rec, game, world, phase) {
  game.cursor = rec.play_cursor;
  if (phase === PHASE_START) { game.phase = PHASE_START; return SAVE_OK; }
  game.phase = phase;
  game.cell = rec.exp_cell;
  game.start_cell = rec.exp_start;
  // a record that never had a range (an old one) plays at the first tier's
  game.range = rec.exp_range > 0 ? rec.exp_range : TIER_RANGE[1];
  // the expedition's own reach, as the save has it; a record without one takes a first start's from the realm
  if (rec.reach_count > 0) named_fill(game, world.realm, rec.reach, rec.reach_count);
  else named_fill_start(game, world.realm);
  game.last_dir = rec.play_last_dir;
  const slot = world_slot(world, rec.exp_cell);
  game.slot = slot;   // on the reach view too: the place he stands on is the one a night's turn reaches
  if (phase === PHASE_MAP) return SAVE_OK;
  if (slot < 0) return SAVE_ERR_FIELD;
  game.x = rec.exp_x;
  game.y = rec.exp_y;
  game.facing = rec.exp_facing;
  return SAVE_OK;
}

// The screen a record was written on: an old save has no play block, so it is told by whether an expedition was under way and whether he was afoot.
function phase_of(rec) {
  if (rec.play_on) return rec.play_phase;
  if (!rec.exp_on) return PHASE_START;
  return rec.afoot === AFOOT_YES ? PHASE_PLACE : PHASE_MAP;
}

// rec into g (a new game record) over the places of w. Returns SAVE_OK, or SAVE_ERR_FIELD when the screen he was on is a place the game does not hold.
export function restore_load(rec, game, world) {
  game.rev.set(rec.rev);
  game.been.set(rec.been);
  load_rows(rec, game);
  for (let k = 0; k < world.n; k++) {
    const cell = world.cell[k];
    load_place(rec, game, cell);
    game.place[cell].entered = rec.into[cell];
    game.place[cell].exp_in = rec.pl_exp_in[cell];
    game.place[cell].last_in = rec.pl_last_in[cell];
    game.place[cell].calls = rec.pl_calls[cell];
    game.place[cell].walked = rec.walked[cell];
  }
  once_clear(game.once);
  for (let i = 0; i < rec.found_count; i++) once_spend(game.once, rec.found[i]);
  if (rec.play_on === 0) restore_tokens(rec, game);
  load_bare(rec, game, world);
  load_hold(rec, game);
  load_held(rec, game);
  load_night(rec, game);
  game.spent = rec.day_spent;
  game.days = rec.exp_nights;
  game.carry = rec.exp_carry === CARRY_FRUIT ? 1 : 0;
  game.acts = rec.exp_actions;
  game.presses = rec.play_presses;
  game.moves = rec.play_moves;
  game.calls = rec.play_calls;
  game.crossings = rec.play_crossings;
  game.exp_n = rec.exp_n;
  game.moments = rec.play_moments;
  game.pages = rec.play_pages;
  load_bay(rec, game);
  load_crate(rec, game);
  load_dock(rec, game);
  load_pages(rec, game);
  load_weather(rec, game);
  game_set_world(game, world);
  // a record with no creatures listed is a new game's: the realm's own list
  if (rec.cr_count > 0 || world.realm.roam_n === 0) roster_set(game.roster, rec);
  else roster_from_realm(game.roster, world.realm);
  load_fruit(rec, game);
  load_pieces(rec, game, world);
  load_strike(rec, game, world);
  return load_screen(rec, game, world, phase_of(rec));
}

// The spec of the creature the record lists at t.
function token_fill(rec, entry) {
  TOKEN.bold = rec.lc_bold[entry];
  TOKEN.ready = rec.lc_ready[entry];
  TOKEN.go = rec.lc_go[entry];
  TOKEN.fl = rec.lc_fl[entry];
  TOKEN.fid = rec.lc_fid[entry];
  TOKEN.wet = rec.lc_wet[entry];
  TOKEN.visit_id = rec.lc_visit_id[entry];
  TOKEN.visit_until = rec.lc_visit_until[entry];
  TOKEN.edge_in = rec.lc_edge_in[entry];
  TOKEN.id = rec.lc_id[entry];
  TOKEN.sp = rec.lc_sp[entry];
  TOKEN.x = rec.lc_x[entry]; TOKEN.y = rec.lc_y[entry];
  TOKEN.face = rec.lc_face[entry];
  TOKEN.st = rec.lc_st[entry];
  TOKEN.t = rec.lc_t[entry];
  TOKEN.hide = rec.lc_hide[entry];
  TOKEN.gone = rec.lc_gone[entry];
}

// An old save holds, for each place it has a live entry for, the creatures that stand there: the place holds exactly those, of every kind
// (a place entered with none has none), each as the save has it. The doings and haunts of one that keeps a routine are drawn when the place
// is first entered (rules/spawn.mjs spawn_arrive). Called for a record the converter made (play_on 0). Returns how many were set.
function restore_tokens(rec, game) {
  let count = 0;
  for (let cell = 0; cell < MAP_CELLS; cell++) if (rec.lc_live[cell]) game_cr_listed(game, cell);
  for (let entry = 0; entry < rec.lc_count; entry++) {
    if (rec.lc_x[entry] < 0 || rec.lc_y[entry] < 0) continue;
    token_fill(rec, entry);
    const at = game_cr_token(game, rec.lc_cell[entry], TOKEN);
    if (at < 0) continue;
    game_cr_token_hab(game, rec.lc_cell[entry], at, rec.lc_hab[entry], rec.lc_hab_n[entry], rec.lc_hab_tell[entry], rec.lc_hab_notes[entry]);
    game_cr_token_ease(game, rec.lc_cell[entry], at, rec.lc_ease[entry], rec.lc_quiet[entry], rec.lc_crowd[entry], rec.lc_gone_key[entry], rec.lc_gone_rest[entry]);
    for (let slot = 0; slot < SLOT_N; slot++) game_cr_token_hs(game, rec.lc_cell[entry], at, slot, rec.lc_hs_at[entry * SLOT_N + slot]);
    count += 1;
  }
  return count;
}

// ---------------------------------------------------------------- the other way
function write_place(rec, game, cell) {
  const creature_base = cell * CR_MAX;
  const feature_base = cell * FEAT_MAX;
  const pod_base = cell * WORLD_POD_MAX;
  const pl = game.place[cell];
  rec.pl_turned[cell] = pl.turned;
  rec.pl_made[cell] = pl.cr_made;
  rec.pl_live[cell] = pl.cr_live;
  rec.pl_cr_n[cell] = pl.cr_n;
  for (let i = 0; i < CR_MAX; i++) creature_write(pl, i, rec, creature_base);
  for (let i = 0; i < FEAT_MAX; i++) {
    rec.pl_slab_moved[feature_base + i] = pl.slab.moved[i];
    rec.pl_slab_x[feature_base + i] = pl.slab.x[i];
    rec.pl_slab_y[feature_base + i] = pl.slab.y[i];
    rec.pl_slab_left[feature_base + i] = pl.slab.left[i];
  }
  rec.pl_pod_n[cell] = pl.pod.n;
  for (let i = 0; i < WORLD_POD_MAX; i++) {
    rec.pl_pod_x[pod_base + i] = pl.pod.x[i];
    rec.pl_pod_y[pod_base + i] = pl.pod.y[i];
    rec.pl_pod_ground[pod_base + i] = pl.pod.ground[i];
    rec.pl_pod_how[pod_base + i] = pl.pod.how[i];
    rec.pl_pod_out[pod_base + i] = pl.pod.out[i];
    rec.pl_pod_loika[pod_base + i] = pl.pod.loika[i];
    rec.pl_pod_bx[pod_base + i] = pl.pod.bx[i];
    rec.pl_pod_by[pod_base + i] = pl.pod.by[i];
    rec.pl_pod_night[pod_base + i] = pl.pod.night[i];
  }
  write_place_pods(rec, game, cell);
}

// The bushes emptied in the places the game holds replace the record's own for those places; the entries of other places (and of other kinds of feature) stay.
function write_bare(rec, game, world) {
  let kept = 0;
  for (let i = 0; i < rec.bare_count; i++) {
    if (rec.bare_kind[i] !== BARE_BUSH || world_slot(world, rec.bare_cell[i]) < 0) {
      rec.bare_cell[kept] = rec.bare_cell[i];
      rec.bare_kind[kept] = rec.bare_kind[i];
      rec.bare_n[kept] = rec.bare_n[i];
      kept += 1;
    }
  }
  for (let k = 0; k < world.n; k++) {
    const slot = world.cell[k];
    const lv = world.lv[slot];
    for (let feature = 0; feature < lv.feat_n && kept < BARE_MAX; feature++) {
      if (lv.feat_kind[feature] !== FEAT_BUSH || !game.place[slot].bare[feature]) continue;
      rec.bare_cell[kept] = slot;
      rec.bare_kind[kept] = BARE_BUSH;
      rec.bare_n[kept] = lv.feat_id[feature];
      kept += 1;
    }
  }
  rec.bare_count = kept;
}

// The veil's rows of every place with a lifted tile, in the order of the cells.
function write_rows(rec, game) {
  let entry = 0;
  rec.tile_rows.fill(0);
  rec.tile_cell.fill(0);
  rec.tile_h.fill(0);
  for (let cell = 0; cell < MAP_CELLS; cell++) {
    const rows = game.place[cell].seen;
    let top = 0;
    for (let y = 0; y < PLACE_MAX_H; y++) if (rows[y] !== 0) top = y + 1;
    if (top === 0) continue;
    rec.tile_cell[entry] = cell;
    rec.tile_h[entry] = top;
    for (let y = 0; y < top; y++) rec.tile_rows[entry * ROWS_MAX + y] = rows[y];
    entry += 1;
  }
  rec.tile_count = entry;
}

function write_hold(rec, game) {
  const hold = game.hold;
  rec.cargo_e = hold.mat[MAT_E];
  rec.cargo_d = hold.mat[MAT_D];
  rec.cargo_s = hold.mat[MAT_S];
  rec.hold_pod_n = hold.pod_n;
  rec.hold_sample_n = hold.sample_n;
  for (let i = 0; i < POD_MAX; i++) {
    rec.hold_pod_ground[i] = hold.pod_ground[i];
    rec.hold_pod_how[i] = hold.pod_how[i];
    rec.hold_pod_day[i] = hold.pod_day[i];
    rec.hold_pod_loika[i] = hold.pod_loika[i];
    rec.hold_pod_bx[i] = hold.pod_bx[i];
    rec.hold_pod_by[i] = hold.pod_by[i];
  }
  for (let i = 0; i < SAMPLE_MAX; i++) {
    rec.hold_sample_item[i] = hold.sample_item[i];
    rec.hold_sample_from[i] = hold.sample_from[i];
  }
  rec.held_n = game.held_n;
  for (let i = 0; i < NOTE_MAX; i++) {
    rec.held_kind[i] = game.held_kind[i];
    rec.held_a[i] = game.held_a[i];
    rec.held_b[i] = game.held_b[i];
    rec.held_pri[i] = game.held_pri[i];
    rec.held_age[i] = game.held_age[i];
  }
}

function write_night(rec, game) {
  const night = game.night;
  rec.named_id.fill(0);
  rec.night_fed_id.fill(0);
  rec.named_count = night.met_n;
  for (let i = 0; i < night.met_n; i++) rec.named_id[i] = night.met_id[i];
  rec.night_fed_count = night.fed_n;
  for (let i = 0; i < night.fed_n; i++) rec.night_fed_id[i] = night.fed_id[i];
  rec.night_eat.set(night.eat);
  rec.night_woke.set(night.woke);
  rec.night_sleep.set(night.sleep);
  rec.night_hab_rec.set(night.hab_rec);
  rec.night_noted.set(night.noted);
  rec.night_read_n = night.read_n;
  rec.night_read_id.set(night.read_id);
  rec.night_read_x.set(night.read_x);
  rec.night_read_y.set(night.read_y);
  rec.night_confirm = night.confirm;
}

function write_bay(rec, game) {
  const bay = game.bay;
  rec.bay_n = bay.n;
  for (let i = 0; i < BAY; i++) {
    rec.bay_num[i] = bay.num[i];
    rec.bay_explored[i] = bay.explored[i];
    rec.bay_of[i] = bay.of[i];
    rec.bay_pod_n[i] = bay.pod_n[i];
    rec.bay_sample_n[i] = bay.sample_n[i];
    for (let k = 0; k < 3; k++) rec.bay_mat[i * 3 + k] = bay.mat[i * 3 + k];
    for (let k = 0; k < POD_MAX; k++) {
      rec.bay_pod_ground[i * POD_MAX + k] = bay.pod_ground[i * POD_MAX + k];
      rec.bay_pod_how[i * POD_MAX + k] = bay.pod_how[i * POD_MAX + k];
      rec.bay_pod_day[i * POD_MAX + k] = bay.pod_day[i * POD_MAX + k];
      rec.bay_pod_loika[i * POD_MAX + k] = bay.pod_loika[i * POD_MAX + k];
    }
    for (let k = 0; k < SAMPLE_MAX; k++) {
      rec.bay_sample_item[i * SAMPLE_MAX + k] = bay.sample_item[i * SAMPLE_MAX + k];
      rec.bay_sample_from[i * SAMPLE_MAX + k] = bay.sample_from[i * SAMPLE_MAX + k];
    }
  }
  const report = game.report;
  rec.rep_kind = report.kind;
  rec.rep_n = report.n;
  rec.rep_days = report.days;
  rec.rep_places = report.places;
  rec.rep_tier = report.tier;
  rec.rep_data = report.data;
  rec.rep_acts = report.acts;
  rec.rep_sealed = report.sealed;
}

// g into rec, in place: only what the game models. The places of w are the ones it holds; the flags and entries of other cells in rec stay as they are.
export function restore_write(rec, game, world) {
  rec.rev.set(game.rev);
  rec.been.set(game.been);
  write_rows(rec, game);
  write_bare(rec, game, world);
  write_hold(rec, game);
  write_night(rec, game);
  for (let k = 0; k < world.n; k++) {
    const cell = world.cell[k];
    write_place(rec, game, cell);
    rec.into[cell] = game.place[cell].entered;
    rec.pl_exp_in[cell] = game.place[cell].exp_in;
    rec.pl_last_in[cell] = game.place[cell].last_in;
    rec.pl_calls[cell] = game.place[cell].calls;
    rec.walked[cell] = game.place[cell].walked;
  }
  rec.found.fill(0);
  rec.found_count = game.once.n;
  for (let i = 0; i < game.once.n; i++) rec.found[i] = once_at(game.once, i);
  rec.exp_on = game.phase === PHASE_START ? 0 : 1;
  rec.afoot = game.phase === PHASE_PLACE ? AFOOT_YES : AFOOT_NO;
  rec.exp_cell = game.phase === PHASE_START ? rec.exp_cell : game.cell;
  rec.exp_start = game.phase === PHASE_START ? rec.exp_start : game.start_cell;
  rec.exp_range = game.phase === PHASE_START ? rec.exp_range : game.range;
  rec.exp_x = game.x;
  rec.exp_y = game.y;
  rec.exp_facing = game.facing;
  rec.exp_carry = game.carry ? CARRY_FRUIT : CARRY_NONE;
  rec.exp_actions = game.acts;
  rec.exp_nights = game.days;
  rec.day_spent = game.spent;
  rec.play_on = 1;
  rec.play_phase = game.phase;
  rec.play_cursor = game.cursor;
  rec.play_last_dir = game.last_dir;
  rec.play_presses = game.presses;
  rec.play_moves = game.moves;
  rec.play_calls = game.calls;
  rec.play_crossings = game.crossings;
  rec.exp_n = game.exp_n;
  rec.play_moments = game.moments;
  rec.play_pages = game.pages;
  write_bay(rec, game);
  write_crate(rec, game);
  write_dock(rec, game);
  write_pages(rec, game);
  write_weather(rec, game);
  roster_write(rec, game.roster);
  write_fruit(rec, game);
  write_pieces(rec, game, world);
  write_strike(rec, game, world);
}
