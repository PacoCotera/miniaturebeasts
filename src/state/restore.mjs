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
function load_place(rec, g, cell) {
  const c = cell * CR_MAX;
  const f = cell * FEAT_MAX;
  const p = cell * WORLD_POD_MAX;
  const pl = g.place[cell];
  pl.turned = rec.play_on ? rec.pl_turned[cell] : rec.exp_nights;
  pl.cr_n = rec.pl_cr_n[cell];
  pl.cr_made = rec.pl_made[cell];
  pl.cr_live = rec.pl_live[cell];
  for (let i = 0; i < CR_MAX; i++) creature_read(pl, i, rec, c);
  for (let i = 0; i < FEAT_MAX; i++) {
    pl.slab.moved[i] = rec.pl_slab_moved[f + i];
    pl.slab.x[i] = rec.pl_slab_x[f + i];
    pl.slab.y[i] = rec.pl_slab_y[f + i];
    pl.slab.left[i] = rec.pl_slab_left[f + i];
  }
  pl.pod.n = rec.pl_pod_n[cell];
  for (let i = 0; i < WORLD_POD_MAX; i++) {
    pl.pod.x[i] = rec.pl_pod_x[p + i];
    pl.pod.y[i] = rec.pl_pod_y[p + i];
    pl.pod.ground[i] = rec.pl_pod_ground[p + i];
    pl.pod.how[i] = rec.pl_pod_how[p + i];
    pl.pod.out[i] = rec.pl_pod_out[p + i];
    pl.pod.loika[i] = rec.pl_pod_loika[p + i];
    pl.pod.bx[i] = rec.pl_pod_bx[p + i];
    pl.pod.by[i] = rec.pl_pod_by[p + i];
    pl.pod.night[i] = rec.pl_pod_night[p + i];
  }
  load_place_pods(rec, g, cell);
}

// The bushes emptied: the entry's cell and number say which bush of the place's level.
function load_bare(rec, g, w) {
  for (let i = 0; i < rec.bare_count; i++) {
    const s = world_slot(w, rec.bare_cell[i]);
    if (s < 0 || rec.bare_kind[i] !== BARE_BUSH) continue;
    const lv = w.lv[s];
    for (let f = 0; f < lv.feat_n; f++) if (lv.feat_kind[f] === FEAT_BUSH && lv.feat_id[f] === rec.bare_n[i]) g.place[s].bare[f] = 1;
  }
}

function load_hold(rec, g) {
  const h = g.hold;
  h.mat[MAT_E] = rec.cargo_e;
  h.mat[MAT_D] = rec.cargo_d;
  h.mat[MAT_S] = rec.cargo_s;
  h.pod_n = rec.hold_pod_n;
  h.sample_n = rec.hold_sample_n;
  for (let i = 0; i < POD_MAX; i++) {
    h.pod_ground[i] = rec.hold_pod_ground[i];
    h.pod_how[i] = rec.hold_pod_how[i];
    h.pod_day[i] = rec.hold_pod_day[i];
    h.pod_loika[i] = rec.hold_pod_loika[i];
    h.pod_bx[i] = rec.hold_pod_bx[i];
    h.pod_by[i] = rec.hold_pod_by[i];
  }
  for (let i = 0; i < SAMPLE_MAX; i++) {
    h.sample_item[i] = rec.hold_sample_item[i];
    h.sample_from[i] = rec.hold_sample_from[i];
  }
}

// Who is named (in the order met), who is fed today, who stands eating, whose pod opened this press, and the confirm that waits.
function load_night(rec, g) {
  const n = g.night;
  n.met_n = rec.named_count;
  for (let i = 0; i < rec.named_count; i++) {
    n.met_id[i] = rec.named_id[i];
    n.named[rec.named_id[i]] = 1;
  }
  n.fed_n = rec.night_fed_count;
  for (let i = 0; i < rec.night_fed_count; i++) {
    n.fed_id[i] = rec.night_fed_id[i];
    n.fed[rec.night_fed_id[i]] = 1;
  }
  n.eat.set(rec.night_eat);
  n.woke.set(rec.night_woke);
  n.sleep.set(rec.night_sleep);
  n.hab_rec.set(rec.night_hab_rec);
  n.noted.set(rec.night_noted);
  n.read_n = rec.night_read_n;
  n.read_id.set(rec.night_read_id);
  n.read_x.set(rec.night_read_x);
  n.read_y.set(rec.night_read_y);
  n.confirm = rec.night_confirm;
}

function load_held(rec, g) {
  g.held_n = rec.held_n;
  for (let i = 0; i < NOTE_MAX; i++) {
    g.held_kind[i] = rec.held_kind[i];
    g.held_a[i] = rec.held_a[i];
    g.held_b[i] = rec.held_b[i];
    g.held_pri[i] = rec.held_pri[i];
    g.held_age[i] = rec.held_age[i];
  }
}

// The veil's rows of each place the record holds, by its cell.
function load_rows(rec, g) {
  for (let t = 0; t < rec.tile_count; t++) {
    const cell = rec.tile_cell[t];
    if (cell < 0 || cell >= MAP_CELLS) continue;
    for (let y = 0; y < rec.tile_h[t] && y < PLACE_MAX_H; y++) g.place[cell].seen[y] = rec.tile_rows[t * ROWS_MAX + y];
  }
}

// The Bay's crates and the report of the expedition that ended.
function load_bay(rec, g) {
  const b = g.bay;
  b.n = rec.bay_n;
  for (let i = 0; i < BAY; i++) {
    b.num[i] = rec.bay_num[i];
    b.explored[i] = rec.bay_explored[i];
    b.of[i] = rec.bay_of[i];
    b.pod_n[i] = rec.bay_pod_n[i];
    b.sample_n[i] = rec.bay_sample_n[i];
    for (let k = 0; k < 3; k++) b.mat[i * 3 + k] = rec.bay_mat[i * 3 + k];
    for (let k = 0; k < POD_MAX; k++) {
      b.pod_ground[i * POD_MAX + k] = rec.bay_pod_ground[i * POD_MAX + k];
      b.pod_how[i * POD_MAX + k] = rec.bay_pod_how[i * POD_MAX + k];
      b.pod_day[i * POD_MAX + k] = rec.bay_pod_day[i * POD_MAX + k];
      b.pod_loika[i * POD_MAX + k] = rec.bay_pod_loika[i * POD_MAX + k];
      if (k < b.pod_n[i] && b.pod_loika[i * POD_MAX + k] !== NO_LOIKA) night_home_set(g.night, b.pod_loika[i * POD_MAX + k]);   // she went home in the crate: the realm never makes her again
    }
    for (let k = 0; k < SAMPLE_MAX; k++) {
      b.sample_item[i * SAMPLE_MAX + k] = rec.bay_sample_item[i * SAMPLE_MAX + k];
      b.sample_from[i * SAMPLE_MAX + k] = rec.bay_sample_from[i * SAMPLE_MAX + k];
    }
  }
  const r = g.report;
  r.kind = rec.rep_kind;
  r.n = rec.rep_n;
  r.days = rec.rep_days;
  r.places = rec.rep_places;
  r.tier = rec.rep_tier;
  r.data = rec.rep_data;
  r.acts = rec.rep_acts;
  r.sealed = rec.rep_sealed;
}

// The screen he was on: a place on foot, the reach view, or the start map. Returns SAVE_OK, or an error code when the record names a place the game does not hold.
function load_screen(rec, g, w, phase) {
  g.cursor = rec.play_cursor;
  if (phase === PHASE_START) { g.phase = PHASE_START; return SAVE_OK; }
  g.phase = phase;
  g.cell = rec.exp_cell;
  g.start_cell = rec.exp_start;
  g.range = rec.exp_range > 0 ? rec.exp_range : TIER_RANGE[1];   // a record that never had a range (an old one) plays at the first tier's
  if (rec.reach_count > 0) named_fill(g, w.realm, rec.reach, rec.reach_count);   // the expedition's own reach, as the save has it; a record without one takes a first start's from the realm
  else named_fill_start(g, w.realm);
  g.last_dir = rec.play_last_dir;
  const slot = world_slot(w, rec.exp_cell);
  g.slot = slot;   // on the reach view too: the place he stands on is the one a night's turn reaches
  if (phase === PHASE_MAP) return SAVE_OK;
  if (slot < 0) return SAVE_ERR_FIELD;
  g.x = rec.exp_x;
  g.y = rec.exp_y;
  g.facing = rec.exp_facing;
  return SAVE_OK;
}

// The screen a record was written on: an old save has no play block, so it is told by whether an expedition was under way and whether he was afoot.
function phase_of(rec) {
  if (rec.play_on) return rec.play_phase;
  if (!rec.exp_on) return PHASE_START;
  return rec.afoot === AFOOT_YES ? PHASE_PLACE : PHASE_MAP;
}

// rec into g (a new game record) over the places of w. Returns SAVE_OK, or SAVE_ERR_FIELD when the screen he was on is a place the game does not hold.
export function restore_load(rec, g, w) {
  g.rev.set(rec.rev);
  g.been.set(rec.been);
  load_rows(rec, g);
  for (let k = 0; k < w.n; k++) {
    const cell = w.cell[k];
    load_place(rec, g, cell);
    g.place[cell].entered = rec.into[cell];
    g.place[cell].exp_in = rec.pl_exp_in[cell];
    g.place[cell].last_in = rec.pl_last_in[cell];
    g.place[cell].calls = rec.pl_calls[cell];
    g.place[cell].walked = rec.walked[cell];
  }
  once_clear(g.once);
  for (let i = 0; i < rec.found_count; i++) once_spend(g.once, rec.found[i]);
  if (rec.play_on === 0) restore_tokens(rec, g);
  load_bare(rec, g, w);
  load_hold(rec, g);
  load_held(rec, g);
  load_night(rec, g);
  g.spent = rec.day_spent;
  g.days = rec.exp_nights;
  g.carry = rec.exp_carry === CARRY_FRUIT ? 1 : 0;
  g.acts = rec.exp_actions;
  g.presses = rec.play_presses;
  g.moves = rec.play_moves;
  g.calls = rec.play_calls;
  g.crossings = rec.play_crossings;
  g.exp_n = rec.exp_n;
  g.moments = rec.play_moments;
  g.pages = rec.play_pages;
  load_bay(rec, g);
  load_crate(rec, g);
  load_dock(rec, g);
  load_pages(rec, g);
  load_weather(rec, g);
  game_set_world(g, w);
  if (rec.cr_count > 0 || w.realm.roam_n === 0) roster_set(g.roster, rec);   // a record with no creatures listed is a new game's: the realm's own list
  else roster_from_realm(g.roster, w.realm);
  load_fruit(rec, g);
  load_pieces(rec, g, w);
  load_strike(rec, g, w);
  return load_screen(rec, g, w, phase_of(rec));
}

// An old save holds, for each place it has a live entry for, the creatures that stand there. The place holds exactly those it lists, of
// every kind, as the reference keeps a place's creatures for the whole expedition (a place entered with none has none), each as the save
// has it: kind, tile, what it is doing, timer, hiding, facing, bolt and the fields of any kind (record-others.mjs). The doings and haunts
// of one that keeps a routine are drawn when the place is first entered (rules/spawn.mjs spawn_arrive). Called for a record the
// converter made (play_on 0); a record the page wrote has its places already. Returns how many creatures were set.
function restore_tokens(rec, g) {
  let n = 0;
  for (let cell = 0; cell < MAP_CELLS; cell++) if (rec.lc_live[cell]) game_cr_listed(g, cell);
  for (let t = 0; t < rec.lc_count; t++) {
    if (rec.lc_x[t] < 0 || rec.lc_y[t] < 0) continue;
    TOKEN.bold = rec.lc_bold[t];
    TOKEN.ready = rec.lc_ready[t];
    TOKEN.go = rec.lc_go[t];
    TOKEN.fl = rec.lc_fl[t];
    TOKEN.fid = rec.lc_fid[t];
    TOKEN.wet = rec.lc_wet[t];
    TOKEN.visit_id = rec.lc_visit_id[t];
    TOKEN.visit_until = rec.lc_visit_until[t];
    TOKEN.edge_in = rec.lc_edge_in[t];
    TOKEN.id = rec.lc_id[t];
    TOKEN.sp = rec.lc_sp[t];
    TOKEN.x = rec.lc_x[t];
    TOKEN.y = rec.lc_y[t];
    TOKEN.face = rec.lc_face[t];
    TOKEN.st = rec.lc_st[t];
    TOKEN.t = rec.lc_t[t];
    TOKEN.hide = rec.lc_hide[t];
    TOKEN.gone = rec.lc_gone[t];
    const at = game_cr_token(g, rec.lc_cell[t], TOKEN);
    if (at < 0) continue;
    game_cr_token_hab(g, rec.lc_cell[t], at, rec.lc_hab[t], rec.lc_hab_n[t], rec.lc_hab_tell[t], rec.lc_hab_notes[t]);
    game_cr_token_ease(g, rec.lc_cell[t], at, rec.lc_ease[t], rec.lc_quiet[t], rec.lc_crowd[t], rec.lc_gone_key[t], rec.lc_gone_rest[t]);
    for (let s = 0; s < SLOT_N; s++) game_cr_token_hs(g, rec.lc_cell[t], at, s, rec.lc_hs_at[t * SLOT_N + s]);
    n += 1;
  }
  return n;
}

// ---------------------------------------------------------------- the other way
function write_place(rec, g, cell) {
  const c = cell * CR_MAX;
  const f = cell * FEAT_MAX;
  const p = cell * WORLD_POD_MAX;
  const pl = g.place[cell];
  rec.pl_turned[cell] = pl.turned;
  rec.pl_made[cell] = pl.cr_made;
  rec.pl_live[cell] = pl.cr_live;
  rec.pl_cr_n[cell] = pl.cr_n;
  for (let i = 0; i < CR_MAX; i++) creature_write(pl, i, rec, c);
  for (let i = 0; i < FEAT_MAX; i++) {
    rec.pl_slab_moved[f + i] = pl.slab.moved[i];
    rec.pl_slab_x[f + i] = pl.slab.x[i];
    rec.pl_slab_y[f + i] = pl.slab.y[i];
    rec.pl_slab_left[f + i] = pl.slab.left[i];
  }
  rec.pl_pod_n[cell] = pl.pod.n;
  for (let i = 0; i < WORLD_POD_MAX; i++) {
    rec.pl_pod_x[p + i] = pl.pod.x[i];
    rec.pl_pod_y[p + i] = pl.pod.y[i];
    rec.pl_pod_ground[p + i] = pl.pod.ground[i];
    rec.pl_pod_how[p + i] = pl.pod.how[i];
    rec.pl_pod_out[p + i] = pl.pod.out[i];
    rec.pl_pod_loika[p + i] = pl.pod.loika[i];
    rec.pl_pod_bx[p + i] = pl.pod.bx[i];
    rec.pl_pod_by[p + i] = pl.pod.by[i];
    rec.pl_pod_night[p + i] = pl.pod.night[i];
  }
  write_place_pods(rec, g, cell);
}

// The bushes emptied in the places the game holds replace the record's own for those places; the entries of other places (and of other kinds of feature) stay.
function write_bare(rec, g, w) {
  let n = 0;
  for (let i = 0; i < rec.bare_count; i++) {
    if (rec.bare_kind[i] !== BARE_BUSH || world_slot(w, rec.bare_cell[i]) < 0) {
      rec.bare_cell[n] = rec.bare_cell[i];
      rec.bare_kind[n] = rec.bare_kind[i];
      rec.bare_n[n] = rec.bare_n[i];
      n += 1;
    }
  }
  for (let k = 0; k < w.n; k++) {
    const s = w.cell[k];
    const lv = w.lv[s];
    for (let f = 0; f < lv.feat_n && n < BARE_MAX; f++) {
      if (lv.feat_kind[f] !== FEAT_BUSH || !g.place[s].bare[f]) continue;
      rec.bare_cell[n] = s;
      rec.bare_kind[n] = BARE_BUSH;
      rec.bare_n[n] = lv.feat_id[f];
      n += 1;
    }
  }
  rec.bare_count = n;
}

// The veil's rows of every place with a lifted tile, in the order of the cells.
function write_rows(rec, g) {
  let t = 0;
  rec.tile_rows.fill(0);
  rec.tile_cell.fill(0);
  rec.tile_h.fill(0);
  for (let cell = 0; cell < MAP_CELLS; cell++) {
    const rows = g.place[cell].seen;
    let top = 0;
    for (let y = 0; y < PLACE_MAX_H; y++) if (rows[y] !== 0) top = y + 1;
    if (top === 0) continue;
    rec.tile_cell[t] = cell;
    rec.tile_h[t] = top;
    for (let y = 0; y < top; y++) rec.tile_rows[t * ROWS_MAX + y] = rows[y];
    t += 1;
  }
  rec.tile_count = t;
}

function write_hold(rec, g) {
  const h = g.hold;
  rec.cargo_e = h.mat[MAT_E];
  rec.cargo_d = h.mat[MAT_D];
  rec.cargo_s = h.mat[MAT_S];
  rec.hold_pod_n = h.pod_n;
  rec.hold_sample_n = h.sample_n;
  for (let i = 0; i < POD_MAX; i++) {
    rec.hold_pod_ground[i] = h.pod_ground[i];
    rec.hold_pod_how[i] = h.pod_how[i];
    rec.hold_pod_day[i] = h.pod_day[i];
    rec.hold_pod_loika[i] = h.pod_loika[i];
    rec.hold_pod_bx[i] = h.pod_bx[i];
    rec.hold_pod_by[i] = h.pod_by[i];
  }
  for (let i = 0; i < SAMPLE_MAX; i++) {
    rec.hold_sample_item[i] = h.sample_item[i];
    rec.hold_sample_from[i] = h.sample_from[i];
  }
  rec.held_n = g.held_n;
  for (let i = 0; i < NOTE_MAX; i++) {
    rec.held_kind[i] = g.held_kind[i];
    rec.held_a[i] = g.held_a[i];
    rec.held_b[i] = g.held_b[i];
    rec.held_pri[i] = g.held_pri[i];
    rec.held_age[i] = g.held_age[i];
  }
}

function write_night(rec, g) {
  const n = g.night;
  rec.named_id.fill(0);
  rec.night_fed_id.fill(0);
  rec.named_count = n.met_n;
  for (let i = 0; i < n.met_n; i++) rec.named_id[i] = n.met_id[i];
  rec.night_fed_count = n.fed_n;
  for (let i = 0; i < n.fed_n; i++) rec.night_fed_id[i] = n.fed_id[i];
  rec.night_eat.set(n.eat);
  rec.night_woke.set(n.woke);
  rec.night_sleep.set(n.sleep);
  rec.night_hab_rec.set(n.hab_rec);
  rec.night_noted.set(n.noted);
  rec.night_read_n = n.read_n;
  rec.night_read_id.set(n.read_id);
  rec.night_read_x.set(n.read_x);
  rec.night_read_y.set(n.read_y);
  rec.night_confirm = n.confirm;
}

function write_bay(rec, g) {
  const b = g.bay;
  rec.bay_n = b.n;
  for (let i = 0; i < BAY; i++) {
    rec.bay_num[i] = b.num[i];
    rec.bay_explored[i] = b.explored[i];
    rec.bay_of[i] = b.of[i];
    rec.bay_pod_n[i] = b.pod_n[i];
    rec.bay_sample_n[i] = b.sample_n[i];
    for (let k = 0; k < 3; k++) rec.bay_mat[i * 3 + k] = b.mat[i * 3 + k];
    for (let k = 0; k < POD_MAX; k++) {
      rec.bay_pod_ground[i * POD_MAX + k] = b.pod_ground[i * POD_MAX + k];
      rec.bay_pod_how[i * POD_MAX + k] = b.pod_how[i * POD_MAX + k];
      rec.bay_pod_day[i * POD_MAX + k] = b.pod_day[i * POD_MAX + k];
      rec.bay_pod_loika[i * POD_MAX + k] = b.pod_loika[i * POD_MAX + k];
    }
    for (let k = 0; k < SAMPLE_MAX; k++) {
      rec.bay_sample_item[i * SAMPLE_MAX + k] = b.sample_item[i * SAMPLE_MAX + k];
      rec.bay_sample_from[i * SAMPLE_MAX + k] = b.sample_from[i * SAMPLE_MAX + k];
    }
  }
  const r = g.report;
  rec.rep_kind = r.kind;
  rec.rep_n = r.n;
  rec.rep_days = r.days;
  rec.rep_places = r.places;
  rec.rep_tier = r.tier;
  rec.rep_data = r.data;
  rec.rep_acts = r.acts;
  rec.rep_sealed = r.sealed;
}

// g into rec, in place: only what the game models. The places of w are the ones it holds; the flags and entries of other cells in rec stay as they are.
export function restore_write(rec, g, w) {
  rec.rev.set(g.rev);
  rec.been.set(g.been);
  write_rows(rec, g);
  write_bare(rec, g, w);
  write_hold(rec, g);
  write_night(rec, g);
  for (let k = 0; k < w.n; k++) {
    const cell = w.cell[k];
    write_place(rec, g, cell);
    rec.into[cell] = g.place[cell].entered;
    rec.pl_exp_in[cell] = g.place[cell].exp_in;
    rec.pl_last_in[cell] = g.place[cell].last_in;
    rec.pl_calls[cell] = g.place[cell].calls;
    rec.walked[cell] = g.place[cell].walked;
  }
  rec.found.fill(0);
  rec.found_count = g.once.n;
  for (let i = 0; i < g.once.n; i++) rec.found[i] = once_at(g.once, i);
  rec.exp_on = g.phase === PHASE_START ? 0 : 1;
  rec.afoot = g.phase === PHASE_PLACE ? AFOOT_YES : AFOOT_NO;
  rec.exp_cell = g.phase === PHASE_START ? rec.exp_cell : g.cell;
  rec.exp_start = g.phase === PHASE_START ? rec.exp_start : g.start_cell;
  rec.exp_range = g.phase === PHASE_START ? rec.exp_range : g.range;
  rec.exp_x = g.x;
  rec.exp_y = g.y;
  rec.exp_facing = g.facing;
  rec.exp_carry = g.carry ? CARRY_FRUIT : CARRY_NONE;
  rec.exp_actions = g.acts;
  rec.exp_nights = g.days;
  rec.day_spent = g.spent;
  rec.play_on = 1;
  rec.play_phase = g.phase;
  rec.play_cursor = g.cursor;
  rec.play_last_dir = g.last_dir;
  rec.play_presses = g.presses;
  rec.play_moves = g.moves;
  rec.play_calls = g.calls;
  rec.play_crossings = g.crossings;
  rec.exp_n = g.exp_n;
  rec.play_moments = g.moments;
  rec.play_pages = g.pages;
  write_bay(rec, g);
  write_crate(rec, g);
  write_dock(rec, g);
  write_pages(rec, g);
  write_weather(rec, g);
  roster_write(rec, g.roster);
  write_fruit(rec, g);
  write_pieces(rec, g, w);
  write_strike(rec, g, w);
}
