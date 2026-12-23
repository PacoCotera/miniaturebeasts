// The layout: a baked place read to the page's walk grid (reference: gen7/adapt7.mjs adaptCell, and tools/bake-place.mjs gridOf and fitsOf
// for the grid and its fits). Pure: no page state.
// land_layout(place, ir, rules, o)   the layout of one place: place is the baked place (26 x 30 with its apron), ir the IR as land_ir_read
// gives it, rules the tile tables (land_layout_rules),
// o = { key, cell, land (the region's land kind of the cell), spawns (the region's spawn cells), gate, deep (the region's cells), seed, cliffs (a land of the fells),
// shut (four bits: N 1, S 2, W 4, E 8) }.
//   land_grid(lay)                     the keys of the place file's `grid` but `raised`, as plain data.
//   land_fits(place, ir, rules, o)     the fits for every set of shut sides that has a way in: { by, list } (docs/layout-fit.md).
import {
  LAND_W, LAND_H, LAND_NP, T_GRASS, T_DARK, T_SAND, L_ROCK, L_WOOD, BANK_EI, BANK_ROWS, SIDE_WORDS, T_BLOCK, LAND_T_NAMES,
} from './layout-k.mjs';
import { tiles_all } from './layout-tiles.mjs';
import { reach_openings, reach_spawn, reach_comps, reach_ground, reach_sides, reach_ring, reach_live } from './layout-reach.mjs';
import { spots_finds, spots_first_bush, spots_specials, spots_cups, spots_strikes, spots_decals } from './layout-spots.mjs';
import { slab_place } from './layout-slab.mjs';
import { spots_cliff_bushes } from './layout-cliff-bushes.mjs';

// The tile tables the layout reads: sprites (the tile set's, as read), tile_of (the tile kind of a terrain byte, GRASS where the terrain
// table names none) and cliff (the terrain byte of the cliff, -1 when there is none).
export function land_layout_rules(sprites, terrains) {
  const tile_of = new Uint8Array(256);
  let cliff = -1;
  for (let k = 0; k < terrains.length; k++) {
    const t = LAND_T_NAMES.indexOf(terrains[k].T);
    tile_of[terrains[k].value] = t >= 0 ? t : T_GRASS;
    if (terrains[k].id === 'cliff' && cliff < 0) cliff = terrains[k].value;
  }
  return { sprites, tile_of, cliff };
}

// the layout's context: the tables every part fills, in the order the reference makes them
function lay_ctx(place, ir, rules, o) {
  return {
    place, ir, rules, o, shut: o.shut | 0,
    tiles: new Uint8Array(LAND_NP), press: new Uint8Array(LAND_NP), steep: new Uint8Array(LAND_NP), rimBits: new Uint8Array(LAND_NP), propFoot: new Uint8Array(LAND_NP),
    shelter: new Uint8Array(LAND_NP), clear: new Uint8Array(LAND_NP), covered: new Uint8Array(LAND_NP), compId: new Uint8Array(LAND_NP), reach: new Uint8Array(LAND_NP),
    ring: new Uint8Array(LAND_NP), live: new Uint8Array(LAND_NP), ground: null, used: new Uint8Array(LAND_NP), taken: new Uint8Array(LAND_NP), stack: new Int32Array(LAND_NP + 8),
    cross: [], rim: [], pieces: [], ops: [], runCap: 0, nc: 0, mainComp: 1, compOfSide: new Int8Array([-1, -1, -1, -1]), spawnX: 0, spawnY: 0, sp: 0,
    count: new Int32Array(4), finds: [], feats: [], podSlots: [], strikes: [], decals: [], kept: [],
    sx: 0, sy: 0, entryX: 0, entryY: 0, entryOk: 0, startX: 0, startY: 0, fx: 0, fy: 0,
  };
}

function copy_openings(list) {
  const out = [];
  for (let k = 0; k < list.length; k++) out.push({ side: list[k].side, from: list[k].from, to: list[k].to });
  return out;
}

function shift_spawns(list) {
  const out = [];
  for (let k = 0; k < list.length; k++) out.push({ x: list[k].x - 1, y: list[k].y - 1, w: list[k].w, h: list[k].h, species: list[k].species, count: list[k].count });
  return out;
}

function shift_traces(list) {
  const out = [];
  for (let k = 0; k < list.length; k++) out.push({ kind: list[k].kind, x: list[k].x - 1, y: list[k].y - 1 });
  return out;
}

// the earth banks of the cell: the two columns of a way up and the four rows under its top, in the cell's tiles, blocked rock until a Rupar
// digs them. The id comes from the site's world tile and lies above every cell-edge index
function banks_of(ir) {
  const out = [], list = ir.banks || [];
  for (let k = 0; k < list.length; k++) {
    const a = list[k], b = { x: a.x - 1, y: a.y - 1, w: a.w, h: BANK_ROWS, ei: BANK_EI + (ir.origin.y + a.y) * 4096 + ir.origin.x + a.x };
    if (b.x + b.w > 0 && b.x < LAND_W && b.y + b.h > 0 && b.y < LAND_H) out.push(b);
  }
  return out;
}

// the distance to the nearest shelter, for creatures heading for cover (breadth first from the shelter tiles)
function sdist_expand(c, sdist, q, h, n) {
  const i = q[h], x = i % LAND_W, y = (i / LAND_W) | 0, dx = [1, -1, 0, 0], dy = [0, 0, 1, -1];
  for (let s = 0; s < 4; s++) {
    const X = x + dx[s], Y = y + dy[s], j = Y * LAND_W + X;
    if (X < 0 || Y < 0 || X >= LAND_W || Y >= LAND_H) continue;
    if (sdist[j] > sdist[i] + 1 && !T_BLOCK[c.tiles[j]]) { sdist[j] = sdist[i] + 1; q[n++] = j; }
  }
  return n;
}

function shelter_dist(c) {
  const sdist = new Int16Array(LAND_NP).fill(999), q = new Int32Array(LAND_NP * 2);
  let n = 0;
  for (let i = 0; i < LAND_NP; i++) if (c.shelter[i]) { sdist[i] = 0; q[n++] = i; }
  for (let h = 0; h < n; h++) n = sdist_expand(c, sdist, q, h, n);
  return sdist;
}

// the place's name: the landmark's, else the first name the IR holds, else none
function name_of(ir) {
  const lm = ir.landmarks[0];
  if (lm) return lm.name;
  return ir.names[0] || '';
}

function landmark_of(ir) {
  const lm = ir.landmarks[0];
  return lm ? { kind: lm.kind, name: lm.name, slot: lm.slot, x: lm.x - 1, y: lm.y - 1 } : null;
}

function lay_out(c) {
  const ir = c.ir, o = c.o;
  const lay = {
    key: o.key, cell: o.cell, cave: false, land: o.land, base: T_GRASS, tiles: c.tiles, shelter: c.shelter, pieces: c.pieces, stamps: ir.stamps || [], feats: c.feats, terr: new Uint8Array(LAND_NP),
    reach: c.reach, spawnPt: { x: c.spawnX, y: c.spawnY }, sdist: shelter_dist(c), shade: false, w: LAND_W, h: LAND_H, openings: copy_openings(ir.openings), clear: c.clear, compId: c.compId,
    compOfSide: c.compOfSide, mainComp: c.mainComp, findSlots: [], rimSteps: c.rimBits, press: c.press, steep: new Uint8Array(LAND_NP), covered: c.covered,
    name: name_of(ir), landmark: landmark_of(ir),
    podSlots: c.podSlots, spawns: shift_spawns(ir.spawns), strikes: c.strikes, decals: c.decals, kept: c.kept, cross: c.cross, rim: c.rim, signs: ir.signs, traces: shift_traces(ir.traces), banks: banks_of(ir),
  };
  for (let k = 0; k < c.finds.length; k++) lay.findSlots.push({ x: c.finds[k].x, y: c.finds[k].y, kinds: [c.finds[k].what], chance: 1 });
  for (let i = 0; i < LAND_NP; i++) lay.steep[i] = c.steep[i] && !c.propFoot[i] ? 1 : 0;
  lay.base = base_of(o.land);
  return lay;
}

// the ground a cell is laid on: dark in a wood, sand on rock, else grass
function base_of(land) {
  if (land === L_WOOD) return T_DARK;
  return land === L_ROCK ? T_SAND : T_GRASS;
}

export function land_layout(place, ir, rules, o) {
  const c = lay_ctx(place, ir, rules, o);
  tiles_all(c);
  reach_openings(c);
  reach_spawn(c);
  reach_comps(c);
  reach_ground(c);
  reach_sides(c);
  reach_ring(c);
  reach_live(c);
  spots_finds(c);
  spots_first_bush(c);
  spots_specials(c);
  slab_place(c);
  spots_cups(c);
  spots_strikes(c);
  spots_cliff_bushes(c);
  spots_decals(c);
  return lay_out(c);
}

// a cell's page read: is the tile covered by a prop's picture, or under a crown (what a fruit about to fall must not land on)
export function land_cover_at(lay, x, y) {
  return x < 0 || y < 0 || x >= lay.w || y >= lay.h || lay.covered[y * lay.w + x] === 1 || lay.clear[y * lay.w + x] === 0;
}

// a tile whose picture some decor would cover (a fruit about to fall)
export function land_decal_near(lay, x, y) {
  for (let k = 0; k < lay.kept.length; k++) {
    const d = lay.kept[k], dx = Math.floor(d.x / 48) - 1 - x, dy = Math.floor(d.y / 48) - 1 - y;
    if (Math.abs(dx) <= 1 && dy >= -1 && dy <= 2) return true;
  }
  return false;
}

function compside_plain(arr) {
  const o = {};
  for (let k = 0; k < 4; k++) if (arr[k] !== -1) o[SIDE_WORDS[k]] = arr[k];
  return o;
}

// the four lists a shut side can change, as plain data
export function land_fit_lists(lay) {
  const feats = [], podSlots = [], strikes = [], findSlots = [];
  for (let k = 0; k < lay.feats.length; k++) feats.push({ ...lay.feats[k] });
  for (let k = 0; k < lay.podSlots.length; k++) podSlots.push({ ...lay.podSlots[k] });
  for (let k = 0; k < lay.strikes.length; k++) strikes.push({ ...lay.strikes[k] });
  for (let k = 0; k < lay.findSlots.length; k++) findSlots.push({ x: lay.findSlots[k].x, y: lay.findSlots[k].y, kinds: lay.findSlots[k].kinds.slice(), chance: lay.findSlots[k].chance });
  return { feats, findSlots, podSlots, strikes };
}

// the keys of the place file's `grid` (tools/bake-place.mjs GRID_KEYS) but `raised`, as plain data
export function land_grid(lay) {
  const g = {
    w: lay.w, h: lay.h, name: lay.name, cave: lay.cave, shade: lay.shade, tiles: Array.from(lay.tiles), terr: Array.from(lay.terr), reach: Array.from(lay.reach), clear: Array.from(lay.clear),
    shelter: Array.from(lay.shelter), press: Array.from(lay.press), steep: Array.from(lay.steep), rimSteps: Array.from(lay.rimSteps), compId: Array.from(lay.compId), mainComp: lay.mainComp,
    compOfSide: compside_plain(lay.compOfSide), spawnPt: { x: lay.spawnPt.x, y: lay.spawnPt.y }, openings: lay.openings, spawns: lay.spawns, stamps: lay.stamps, signs: lay.signs, traces: lay.traces,
  };
  return { ...g, ...land_fit_lists(lay) };
}
