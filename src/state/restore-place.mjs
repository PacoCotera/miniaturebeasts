// What each place keeps, between the game record and the save record: the place's creatures, slabs, pods and flags (by its cell), the
// bushes emptied and the veil's rows. Like the other restore-*.mjs files they assign the records directly and go through no rule.
import { FEAT_MAX, PLACE_MAX_H, FEAT_BUSH } from '../data/walk.mjs';
import { MAP_CELLS } from '../data/expedition.mjs';
import { CR_MAX } from '../data/creatures.mjs';
import { WORLD_POD_MAX } from '../data/hold.mjs';
import { ROWS_MAX, BARE_MAX } from '../data/save-limits.mjs';
import { world_slot } from './world.mjs';
import { creature_read, creature_write } from './creature.mjs';
import { load_place_pods, write_place_pods } from './restore-crate.mjs';

const BARE_BUSH = 98;   // the letter b: the old save's id of a bush

function load_slabs(rec, place, cell) {
  const base = cell * FEAT_MAX;
  for (let i = 0; i < FEAT_MAX; i++) {
    place.slab.moved[i] = rec.pl_slab_moved[base + i];
    place.slab.x[i] = rec.pl_slab_x[base + i];
    place.slab.y[i] = rec.pl_slab_y[base + i];
    place.slab.left[i] = rec.pl_slab_left[base + i];
  }
}

function load_world_pods(rec, place, cell) {
  const base = cell * WORLD_POD_MAX;
  place.pod.count = rec.pl_pod_n[cell];
  for (let i = 0; i < WORLD_POD_MAX; i++) {
    place.pod.x[i] = rec.pl_pod_x[base + i];
    place.pod.y[i] = rec.pl_pod_y[base + i];
    place.pod.ground[i] = rec.pl_pod_ground[base + i];
    place.pod.how[i] = rec.pl_pod_how[base + i];
    place.pod.out[i] = rec.pl_pod_out[base + i];
    place.pod.loika[i] = rec.pl_pod_loika[base + i];
    place.pod.bx[i] = rec.pl_pod_bx[base + i];
    place.pod.by[i] = rec.pl_pod_by[base + i];
    place.pod.night[i] = rec.pl_pod_night[base + i];
  }
}

// The place's own part of the record (at its cell) into its record. An old save has no play block: it was written at its own
// last night, so nothing is behind.
export function load_place(rec, game, cell) {
  const place = game.place[cell];
  place.turned = rec.play_on ? rec.pl_turned[cell] : rec.exp_nights;
  place.cr_n = rec.pl_cr_n[cell];
  place.cr_made = rec.pl_made[cell];
  place.cr_live = rec.pl_live[cell];
  place.cr_taken = rec.pl_taken[cell];
  for (let i = 0; i < CR_MAX; i++) creature_read(place, i, rec, cell * CR_MAX);
  load_slabs(rec, place, cell);
  load_world_pods(rec, place, cell);
  load_place_pods(rec, game, cell);
  place.entered = rec.into[cell];
  place.exp_in = rec.pl_exp_in[cell];
  place.last_in = rec.pl_last_in[cell];
  place.calls = rec.pl_calls[cell];
  place.rain_on = rec.pl_rain_on[cell];
  place.pt_x = rec.pl_pt_x[cell];
  place.pt_y = rec.pl_pt_y[cell];
  place.pt_stay = rec.pl_pt_stay[cell];
  place.walked = rec.walked[cell];
}

function write_slabs(rec, place, cell) {
  const base = cell * FEAT_MAX;
  for (let i = 0; i < FEAT_MAX; i++) {
    rec.pl_slab_moved[base + i] = place.slab.moved[i];
    rec.pl_slab_x[base + i] = place.slab.x[i];
    rec.pl_slab_y[base + i] = place.slab.y[i];
    rec.pl_slab_left[base + i] = place.slab.left[i];
  }
}

function write_world_pods(rec, place, cell) {
  const base = cell * WORLD_POD_MAX;
  rec.pl_pod_n[cell] = place.pod.count;
  for (let i = 0; i < WORLD_POD_MAX; i++) {
    rec.pl_pod_x[base + i] = place.pod.x[i];
    rec.pl_pod_y[base + i] = place.pod.y[i];
    rec.pl_pod_ground[base + i] = place.pod.ground[i];
    rec.pl_pod_how[base + i] = place.pod.how[i];
    rec.pl_pod_out[base + i] = place.pod.out[i];
    rec.pl_pod_loika[base + i] = place.pod.loika[i];
    rec.pl_pod_bx[base + i] = place.pod.bx[i];
    rec.pl_pod_by[base + i] = place.pod.by[i];
    rec.pl_pod_night[base + i] = place.pod.night[i];
  }
}

export function write_place(rec, game, cell) {
  const place = game.place[cell];
  rec.pl_turned[cell] = place.turned;
  rec.pl_made[cell] = place.cr_made;
  rec.pl_live[cell] = place.cr_live;
  rec.pl_taken[cell] = place.cr_taken;
  rec.pl_cr_n[cell] = place.cr_n;
  for (let i = 0; i < CR_MAX; i++) creature_write(place, i, rec, cell * CR_MAX);
  write_slabs(rec, place, cell);
  write_world_pods(rec, place, cell);
  write_place_pods(rec, game, cell);
  rec.into[cell] = place.entered;
  rec.pl_exp_in[cell] = place.exp_in;
  rec.pl_last_in[cell] = place.last_in;
  rec.pl_calls[cell] = place.calls;
  rec.pl_rain_on[cell] = place.rain_on;
  rec.pl_pt_x[cell] = place.pt_x;
  rec.pl_pt_y[cell] = place.pt_y;
  rec.pl_pt_stay[cell] = place.pt_stay;
  rec.walked[cell] = place.walked;
}

// The bushes emptied: the entry's cell and number say which bush of the place's level.
export function load_bare(rec, game, world) {
  for (let i = 0; i < rec.bare_count; i++) {
    const slot = world_slot(world, rec.bare_cell[i]);
    if (slot < 0 || rec.bare_kind[i] !== BARE_BUSH) continue;
    const lv = world.lv[slot];
    for (let k = 0; k < lv.feat_n; k++) if (lv.feat_kind[k] === FEAT_BUSH && lv.feat_id[k] === rec.bare_n[i]) game.place[slot].bare[k] = 1;
  }
}

// The bushes emptied in the places the game holds replace the record's own for those places; the entries of other places (and
// of other kinds of feature) stay.
export function write_bare(rec, game, world) {
  let kept = 0;
  for (let i = 0; i < rec.bare_count; i++) {
    if (rec.bare_kind[i] !== BARE_BUSH || world_slot(world, rec.bare_cell[i]) < 0) {
      rec.bare_cell[kept] = rec.bare_cell[i];
      rec.bare_kind[kept] = rec.bare_kind[i];
      rec.bare_n[kept] = rec.bare_n[i];
      kept += 1;
    }
  }
  for (let k = 0; k < world.count; k++) {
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

// The veil's rows of each place the record holds, by its cell, and the landmark's `paid` of every place: a Call sees a landmark in a place not
// entered, so the bit is not held with the places in memory.
export function load_rows(rec, game) {
  for (let cell = 0; cell < MAP_CELLS; cell++) game.place[cell].paid = rec.pl_paid[cell];
  for (let entry = 0; entry < rec.tile_count; entry++) {
    const cell = rec.tile_cell[entry];
    if (cell < 0 || cell >= MAP_CELLS) continue;
    for (let y = 0; y < rec.tile_h[entry] && y < PLACE_MAX_H; y++) game.place[cell].seen[y] = rec.tile_rows[entry * ROWS_MAX + y];
  }
}

// The veil's rows of every place with a lifted tile, in the order of the cells, and the `paid` bit of every place.
export function write_rows(rec, game) {
  for (let cell = 0; cell < MAP_CELLS; cell++) rec.pl_paid[cell] = game.place[cell].paid;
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
