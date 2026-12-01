// The reader of baked/realm.json (parity/bake-realm.mjs): the realm of one seed as the map and the expedition rules read it. The bytes come in from the caller; a bad file comes back as an error code.
// Plain records and typed arrays; the rules never change it.
import { MAP_W, MAP_H, MAP_CELLS, MAP_BLOCKS, CORE_COLOURS, START_MAX, REACH_MAX, NAMED_MAX } from '../data/expedition.mjs';
import { DIR_DX, DIR_DY } from '../data/walk.mjs';

export const REALM_OK = 0;
export const REALM_ERR_FORMAT = 1;
export const REALM_ERR_SIZE = 2;

// rec: the parsed JSON. Returns { err, realm }. realm.start_cell[i] is the i-th place a first start offers; realm.reach[i * REACH_MAX + k] its k-th reached cell (realm.reach_n[i] of them).
export function realm_load(rec) {
  const out = { err: REALM_OK, realm: null };
  if (!rec || rec.format !== 1) { out.err = REALM_ERR_FORMAT; return out; }
  if (rec.mw !== MAP_W || rec.mh !== MAP_H || rec.land.length !== MAP_CELLS || rec.pass.length !== MAP_CELLS || rec.island.length !== MAP_CELLS || rec.water.length !== MAP_CELLS
    || rec.blocks.length !== MAP_CELLS * MAP_BLOCKS || rec.fade.length !== CORE_COLOURS || rec.start_places.length > START_MAX) { out.err = REALM_ERR_SIZE; return out; }
  const r = {
    land: Uint8Array.from(rec.land), pass: Uint8Array.from(rec.pass), island: Uint8Array.from(rec.island), water: Uint8Array.from(rec.water),
    blocks: Uint8Array.from(rec.blocks), fade: Uint8Array.from(rec.fade), range: rec.range,
    start_n: rec.start_places.length, start_cell: new Int16Array(START_MAX).fill(-1), reach: new Int16Array(START_MAX * REACH_MAX).fill(-1), reach_n: new Uint8Array(START_MAX), named: new Int16Array(START_MAX * NAMED_MAX).fill(-1), named_n: new Uint8Array(START_MAX),
    col_ink: rec.colours.ink, col_night: rec.colours.night, col_void: rec.colours.void, col_sea: rec.colours.sea, col_slate: rec.colours.slate, col_bone: rec.colours.bone,
    col_orange: rec.colours.orange, col_amber: rec.colours.amber, col_cream: rec.colours.cream, col_white: rec.colours.white, col_stone: rec.colours.stone,
  };
  for (let i = 0; i < r.start_n; i++) {
    const cell = rec.start_places[i];
    const list = rec.reach[cell];
    if (list.length > REACH_MAX) { out.err = REALM_ERR_SIZE; return out; }
    r.start_cell[i] = cell;
    r.reach_n[i] = list.length;
    for (let k = 0; k < list.length; k++) r.reach[i * REACH_MAX + k] = list[k];
    const named = rec.named[cell];
    if (named.length > NAMED_MAX) { out.err = REALM_ERR_SIZE; return out; }
    r.named_n[i] = named.length;
    for (let k = 0; k < named.length; k++) r.named[i * NAMED_MAX + k] = named[k];
  }
  out.realm = r;
  return out;
}

// The cell one step from `cell` toward dir, or -1 past the realm's edge. The reference's stepCell.
export function realm_neighbour(realm, cell, dir) {
  const x = (cell % MAP_W) + DIR_DX[dir];
  const y = ((cell / MAP_W) | 0) + DIR_DY[dir];
  if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return -1;
  return y * MAP_W + x;
}

// The larger of the two distances along the map's axes (the reference's cheb).
export function realm_cheb(a, b) {
  const dx = Math.abs((a % MAP_W) - (b % MAP_W));
  const dy = Math.abs(((a / MAP_W) | 0) - ((b / MAP_W) | 0));
  return dx > dy ? dx : dy;
}

// The place of a first start's list a cell is, or -1.
export function realm_start_index(realm, cell) {
  for (let i = 0; i < realm.start_n; i++) if (realm.start_cell[i] === cell) return i;
  return -1;
}
