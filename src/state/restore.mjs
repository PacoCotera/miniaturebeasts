// A game set down in a record and taken up again (step 8b): restore_load puts a save record into a new game record, restore_write puts the game into the save record. The record is the one of
// store/save/record.mjs, which the converter of an old save also fills; a record from an old save has no play block (play_on 0), so what only the page keeps starts as a new game's.
// Writer rule: like state/hold.mjs, this module assigns to the game record's fields (the one place outside game.mjs that does); it assigns only what the record holds and goes through no rule.
// What the page does not model is never touched: restore_write changes only the fields below, so a record read from an old save keeps the rest (mibis, finds, tokens of the places it does not hold) whole.
import { FEAT_MAX, PLACE_MAX_H, FEAT_BUSH } from '../data/walk.mjs';
import { MAP_CELLS, PLACES_MAX, PHASE_START, PHASE_MAP, PHASE_PLACE } from '../data/expedition.mjs';
import { CR_MAX, SLOT_N } from '../data/creatures.mjs';
import { WORLD_POD_MAX, POD_MAX, SAMPLE_MAX, MAT_E, MAT_D, MAT_S } from '../data/hold.mjs';
import { NOTE_MAX } from '../data/day.mjs';
import { BAY } from '../data/cargo.mjs';
import { BARE_MAX, AFOOT_NO, AFOOT_YES, CARRY_NONE, CARRY_FRUIT, SAVE_OK, SAVE_ERR_FIELD } from '../store/save/limits.mjs';
import { world_slot } from '../store/world.mjs';
import { game_slot_swap } from './game.mjs';

const BARE_BUSH = 98;   // the letter b: the old save's id of a bush

// The slot's own part of the lists, by the place's cell.
function load_place(rec, g, k, s) {
  const c = k * CR_MAX;
  const f = k * FEAT_MAX;
  const p = k * WORLD_POD_MAX;
  const cr = g.slot_cr;
  g.slot_cr_n[s] = rec.pl_cr_n[k];
  g.slot_cr_made[s] = rec.pl_made[k];
  for (let i = 0; i < CR_MAX; i++) {
    const to = s * CR_MAX + i;
    cr.id[to] = rec.pl_cr_id[c + i];
    cr.x[to] = rec.pl_cr_x[c + i];
    cr.y[to] = rec.pl_cr_y[c + i];
    cr.px[to] = rec.pl_cr_px[c + i];
    cr.py[to] = rec.pl_cr_py[c + i];
    cr.face[to] = rec.pl_cr_face[c + i];
    cr.held[to] = rec.pl_cr_held[c + i];
    cr.go_part[to] = rec.pl_cr_go_part[c + i];
    cr.go_tile[to] = rec.pl_cr_go_tile[c + i];
    cr.wary[to] = rec.pl_cr_wary[c + i];
    cr.drive[to] = rec.pl_cr_drive[c + i];
    cr.late[to] = rec.pl_cr_late[c + i];
    for (let h = 0; h < SLOT_N; h++) cr.hs[to * SLOT_N + h] = rec.pl_cr_hs[(c + i) * SLOT_N + h];
  }
  for (let i = 0; i < FEAT_MAX; i++) {
    g.slab_of[s].moved[i] = rec.pl_slab_moved[f + i];
    g.slab_of[s].x[i] = rec.pl_slab_x[f + i];
    g.slab_of[s].y[i] = rec.pl_slab_y[f + i];
    g.slab_of[s].left[i] = rec.pl_slab_left[f + i];
  }
  g.pod_of[s].n = rec.pl_pod_n[k];
  for (let i = 0; i < WORLD_POD_MAX; i++) {
    g.pod_of[s].x[i] = rec.pl_pod_x[p + i];
    g.pod_of[s].y[i] = rec.pl_pod_y[p + i];
    g.pod_of[s].ground[i] = rec.pl_pod_ground[p + i];
    g.pod_of[s].how[i] = rec.pl_pod_how[p + i];
    g.pod_of[s].out[i] = rec.pl_pod_out[p + i];
    g.pod_of[s].loika[i] = rec.pl_pod_loika[p + i];
    g.pod_of[s].bx[i] = rec.pl_pod_bx[p + i];
    g.pod_of[s].by[i] = rec.pl_pod_by[p + i];
    g.pod_of[s].night[i] = rec.pl_pod_night[p + i];
  }
}

// The bushes emptied: the entry's cell and number say which bush of the place's level.
function load_bare(rec, g, w) {
  for (let i = 0; i < rec.bare_count; i++) {
    const s = world_slot(w, rec.bare_cell[i]);
    if (s < 0 || rec.bare_kind[i] !== BARE_BUSH) continue;
    const lv = w.lv[s];
    for (let f = 0; f < lv.feat_n; f++) if (lv.feat_kind[f] === FEAT_BUSH && lv.feat_id[f] === rec.bare_n[i]) g.slot_bare[s * FEAT_MAX + f] = 1;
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

// Step 6: who is named (in the order met), who is fed today, who stands eating, whose pod opened this press, and the confirm that waits.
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
    const base = rec.tile_cell[t] * PLACE_MAX_H;
    for (let y = 0; y < rec.tile_h[t] && y < PLACE_MAX_H; y++) g.cell_seen[base + y] = rec.tile_rows[t * PLACE_MAX_H + y];
  }
}

// Step 7: the Bay's crates and the report of the expedition that ended.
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
  r.habits = rec.rep_habits;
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
  g.last_dir = rec.play_last_dir;
  if (phase === PHASE_MAP) return SAVE_OK;
  const slot = world_slot(w, rec.exp_cell);
  if (slot < 0) return SAVE_ERR_FIELD;
  game_slot_swap(g, -1, slot, rec.exp_cell);
  g.slot = slot;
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
  for (let k = 0; k < rec.pl_count; k++) {
    const s = world_slot(w, rec.pl_cell[k]);
    if (s >= 0) load_place(rec, g, k, s);
  }
  for (let s = 0; s < w.n; s++) {
    g.entered[s] = rec.into[w.cell[s]];
    g.slot_walked[s] = rec.walked[w.cell[s]];
  }
  load_bare(rec, g, w);
  load_hold(rec, g);
  load_held(rec, g);
  load_night(rec, g);
  g.spent = rec.day_spent;
  g.days = rec.exp_nights;
  g.carry = rec.exp_carry === CARRY_FRUIT ? 1 : 0;
  g.cr_acts = rec.exp_actions;
  g.presses = rec.play_presses;
  g.moves = rec.play_moves;
  g.calls = rec.play_calls;
  g.crossings = rec.play_crossings;
  g.told_fruit = rec.play_told_fruit;
  g.exp_n = rec.exp_n;
  g.moments = rec.play_moments;
  g.habits = rec.play_habits;
  g.pages = rec.play_pages;
  load_bay(rec, g);
  return load_screen(rec, g, w, phase_of(rec));
}

// An old save holds where each creature of a place stood; after the place's Loikas are made (the first time he is in it) the ones the save names stand on those tiles. Returns how many were set.
export function restore_tokens(rec, g, cell) {
  let n = 0;
  for (let t = 0; t < rec.lc_count; t++) {
    if (rec.lc_cell[t] !== cell ||rec.lc_x[t] < 0 || rec.lc_y[t] < 0) continue;
    for (let i = 0; i < g.cr_n; i++) {
      if (g.cr_id[i] !== rec.lc_id[t]) continue;
      g.cr_x[i] = rec.lc_x[t];
      g.cr_y[i] = rec.lc_y[t];
      n += 1;
    }
  }
  return n;
}

// ---------------------------------------------------------------- the other way
function write_place(rec, g, k, s) {
  const c = k * CR_MAX;
  const f = k * FEAT_MAX;
  const p = k * WORLD_POD_MAX;
  const cr = g.slot_cr;
  rec.pl_made[k] = g.slot_cr_made[s];
  rec.pl_cr_n[k] = s === g.slot ? g.cr_n : g.slot_cr_n[s];
  for (let i = 0; i < CR_MAX; i++) {
    const at = s * CR_MAX + i;
    rec.pl_cr_id[c + i] = cr.id[at];
    rec.pl_cr_x[c + i] = cr.x[at];
    rec.pl_cr_y[c + i] = cr.y[at];
    rec.pl_cr_px[c + i] = cr.px[at];
    rec.pl_cr_py[c + i] = cr.py[at];
    rec.pl_cr_face[c + i] = cr.face[at];
    rec.pl_cr_held[c + i] = cr.held[at];
    rec.pl_cr_go_part[c + i] = cr.go_part[at];
    rec.pl_cr_go_tile[c + i] = cr.go_tile[at];
    rec.pl_cr_wary[c + i] = cr.wary[at];
    rec.pl_cr_drive[c + i] = cr.drive[at];
    rec.pl_cr_late[c + i] = cr.late[at];
    for (let h = 0; h < SLOT_N; h++) rec.pl_cr_hs[(c + i) * SLOT_N + h] = cr.hs[at * SLOT_N + h];
  }
  for (let i = 0; i < FEAT_MAX; i++) {
    rec.pl_slab_moved[f + i] = g.slab_of[s].moved[i];
    rec.pl_slab_x[f + i] = g.slab_of[s].x[i];
    rec.pl_slab_y[f + i] = g.slab_of[s].y[i];
    rec.pl_slab_left[f + i] = g.slab_of[s].left[i];
  }
  rec.pl_pod_n[k] = g.pod_of[s].n;
  for (let i = 0; i < WORLD_POD_MAX; i++) {
    rec.pl_pod_x[p + i] = g.pod_of[s].x[i];
    rec.pl_pod_y[p + i] = g.pod_of[s].y[i];
    rec.pl_pod_ground[p + i] = g.pod_of[s].ground[i];
    rec.pl_pod_how[p + i] = g.pod_of[s].how[i];
    rec.pl_pod_out[p + i] = g.pod_of[s].out[i];
    rec.pl_pod_loika[p + i] = g.pod_of[s].loika[i];
    rec.pl_pod_bx[p + i] = g.pod_of[s].bx[i];
    rec.pl_pod_by[p + i] = g.pod_of[s].by[i];
    rec.pl_pod_night[p + i] = g.pod_of[s].night[i];
  }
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
  for (let s = 0; s < w.n; s++) {
    const lv = w.lv[s];
    for (let f = 0; f < lv.feat_n && n < BARE_MAX; f++) {
      const bare = s === g.slot ? g.bare[f] : g.slot_bare[s * FEAT_MAX + f];
      if (lv.feat_kind[f] !== FEAT_BUSH || !bare) continue;
      rec.bare_cell[n] = w.cell[s];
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
    let top = 0;
    for (let y = 0; y < PLACE_MAX_H; y++) if (g.cell_seen[cell * PLACE_MAX_H + y] !== 0) top = y + 1;
    if (top === 0) continue;
    rec.tile_cell[t] = cell;
    rec.tile_h[t] = top;
    for (let y = 0; y < top; y++) rec.tile_rows[t * PLACE_MAX_H + y] = g.cell_seen[cell * PLACE_MAX_H + y];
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
  rec.rep_habits = r.habits;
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
  rec.pl_count = w.n;
  for (let s = 0; s < w.n && s < PLACES_MAX; s++) {
    rec.pl_cell[s] = w.cell[s];
    write_place(rec, g, s, s);
    rec.into[w.cell[s]] = g.entered[s];
    rec.walked[w.cell[s]] = s === g.slot ? g.walked : g.slot_walked[s];
  }
  rec.exp_on = g.phase === PHASE_START ? 0 : 1;
  rec.afoot = g.phase === PHASE_PLACE ? AFOOT_YES : AFOOT_NO;
  rec.exp_cell = g.phase === PHASE_START ? rec.exp_cell : g.cell;
  rec.exp_start = g.phase === PHASE_START ? rec.exp_start : g.start_cell;
  rec.exp_x = g.x;
  rec.exp_y = g.y;
  rec.exp_facing = g.facing;
  rec.exp_carry = g.carry ? CARRY_FRUIT : CARRY_NONE;
  rec.exp_actions = g.cr_acts;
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
  rec.play_told_fruit = g.told_fruit;
  rec.exp_n = g.exp_n;
  rec.play_moments = g.moments;
  rec.play_habits = g.habits;
  rec.play_pages = g.pages;
  write_bay(rec, g);
}
