// A cell's IR (reference gen7/world7.mjs bakedCell: a sea cell takes seaIR, any other cellIR; gen7/place.mjs irOf, cellIR; gen7/sea.mjs
// seaIR): what the bake and the layout read of a cell, from the seed alone. It is made of the earlier jobs' records, each in its place:
// the cell's terrain with its apron (cell.mjs) or a sea cell's (sea.mjs), the decor's lists placed and sorted (ir-decor.mjs), what the cell
// holds (hold.mjs), the tone (tone.mjs), and the heart's patches laid on copies of the terrain, the top and the tone (here).
//   land_ir_new(D, S, Sea, rules)   the record O, made once a process: D the decor of the seed (decor.mjs), S the hold's record
//                                   (land_hold_new), Sea the sea record (land_sea_new); rules { decor, tone, terrains }: the decor's rules
//                                   (decor_rules, the one land_decor_make is given: its words are the props' kinds), map-rules.json's
//                                   `tone` and terrain.json (the value of each patch's ground)
//   land_ir(C, X, Y, v, O)          the IR of the cell (X, Y) of the seed the context C holds, at the kind version v, into O; answers O
// O is valid until the next land_ir: the hold's lists (finds, signs, spawns, the plan's pieces) stay in S, which O points to. The words and
// the reference's object are ir-words.mjs.
// The record O, key by key:
//   seed, X, Y, v, sea   the seed and the cell; sea is 1 for a wide-water cell, which holds nothing but its ground
//   x0, y0, w, h    the IR's own corner in the world's tiles and its size (a cell and one tile of apron: 26 x 30)
//   terrain, top, tone   w x h bytes; top is the ground under each raised tile and has_top says it holds a ground other than grass
//   land            { m, w, h, raised } (has_land): what the cliff rules read, as the cell record's
//   props, decals   the lists of ir-decor.mjs, sorted; reeds, wayups, falls, banks the rectangles { n, x, y, w, h } in the IR's own tiles
import { land_cell } from './cell.mjs';
import { land_sea_terrain, land_is_sea_cell } from './sea.mjs';
import { land_hold } from './hold.mjs';
import { land_tone_new, land_tone } from './tone.mjs';
import { CELL_W, CELL_H, LAND_W, LAND_H, LAND_M } from './cell-k.mjs';
import { TV_CLIFF, LAND_GRASS_FAMILY } from './terrain-k.mjs';
import { PATCH_WORDS, PATCH_TILES } from './content-k.mjs';
import { IR_LIST_CAP, PX, FOOT_X, FOOT_Y, CLUSTER_SET, PATCH_ON_TOP } from './ir-k.mjs';
import { ir_kinds_new, ir_lists_new, ir_rects_new, ir_decor_place, ir_prop_add, ir_sort } from './ir-decor.mjs';

function patch_values(terrains) {
  const out = new Uint8Array(PATCH_WORDS.length);
  for (let k = 0; k < PATCH_WORDS.length; k++) {
    for (let i = 0; i < terrains.terrains.length; i++) if (terrains.terrains[i].id === PATCH_WORDS[k]) out[k] = terrains.terrains[i].value;
  }
  return out;
}

export function land_ir_new(D, S, Sea, rules) {
  const L = ir_lists_new();
  return {
    D, S, Sea, K: ir_kinds_new(rules.decor), L, Tn: land_tone_new(rules.tone, CELL_W * CELL_H), patch_value: patch_values(rules.terrains),
    seed: -1, X: 0, Y: 0, v: 0, sea: 0, x0: 0, y0: 0, w: CELL_W, h: CELL_H,
    terrain: new Uint8Array(CELL_W * CELL_H), top: new Uint8Array(CELL_W * CELL_H), tone: new Uint8Array(CELL_W * CELL_H), has_top: 0,
    has_land: 0, land: { m: LAND_M, w: LAND_W, h: LAND_H, raised: new Uint8Array(LAND_W * LAND_H) },
    props: L.props, decals: L.decals, reeds: L.reeds, wayups: ir_rects_new(IR_LIST_CAP), falls: ir_rects_new(IR_LIST_CAP),
    banks: ir_rects_new(IR_LIST_CAP),
    hold_in: { X: 0, Y: 0, v: 0, x0: 0, y0: 0, w: 0, h: 0, terrain: null, way: null, props: L.wprops, reeds: L.reeds },
  };
}

// The rectangles of the cell record in the IR's own tiles.
function rects_take(dst, src, x0, y0) {
  dst.n = src.n;
  for (let i = 0; i < src.n; i++) {
    dst.x[i] = src.x[i] - x0;
    dst.y[i] = src.y[i] - y0;
    dst.w[i] = src.w[i];
    dst.h[i] = src.h[i];
  }
}

function rects_clear(O) {
  O.wayups.n = 0;
  O.falls.n = 0;
  O.banks.n = 0;
  O.reeds.n = 0;
}

// The cell record's terrain, top, land and lists, copied: the record is valid only until the next land_cell.
function cell_take(O, c) {
  O.x0 = c.x0;
  O.y0 = c.y0;
  O.w = c.w;
  O.h = c.h;
  O.terrain.set(c.terrain);
  O.top.set(c.top);
  O.land.raised.set(c.land.raised);
  O.has_land = 1;
  rects_take(O.wayups, c.wayups, c.x0, c.y0);
  rects_take(O.falls, c.falls, c.x0, c.y0);
  rects_take(O.banks, c.banks, c.x0, c.y0);
}

function hold_input(O) {
  const a = O.hold_in;
  a.X = O.X;
  a.Y = O.Y;
  a.v = O.v;
  a.x0 = O.x0;
  a.y0 = O.y0;
  a.w = O.w;
  a.h = O.h;
  a.terrain = O.terrain;
  a.way = O.wayups;
  return a;
}

// The set pieces' walls the hold chose, as props at their tiles (a cell with no content chose none: the record keeps the last cell's).
function set_props(O) {
  const S = O.S;
  const at = O.L.at;
  if (S.has_content === 0) return;
  at.cluster = CLUSTER_SET;
  for (let i = 0; i < S.set.n; i++) {
    const k = S.set.kind[i];
    at.tx = O.x0 + S.set.x[i];
    at.ty = O.y0 + S.set.y[i];
    at.fam = S.set.fam[i];
    ir_prop_add(O.L, k < 0 ? O.K.n - k - 1 : k, S.set.x[i] * PX + FOOT_X, S.set.y[i] * PX + FOOT_Y);
  }
}

// No tone lies on a patch or the tile round it.
function tone_clear(O, x, y) {
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (x + dx >= 0 && y + dy >= 0 && x + dx < O.w && y + dy < O.h) O.tone[(y + dy) * O.w + x + dx] = 0;
    }
  }
}

// One patch of the heart's ground: a ground kind of its own on the grass-like low ground only, or on a raised top's own ground.
function patch_lay(O, P, p) {
  const value = O.patch_value[P.patch_kind[p]];
  const top = PATCH_ON_TOP[P.patch_kind[p]] === 1;
  for (let t = 0; t < P.patch_n[p]; t++) {
    const x = P.patch_tx[p * PATCH_TILES + t];
    const y = P.patch_ty[p * PATCH_TILES + t];
    const i = y * O.w + x;
    if (top) {
      if (O.terrain[i] === TV_CLIFF && (O.top[i] === 0 || LAND_GRASS_FAMILY[O.top[i]] === 1)) O.top[i] = value;
    } else if (LAND_GRASS_FAMILY[O.terrain[i]] === 1) O.terrain[i] = value;
  }
  for (let t = 0; t < P.patch_n[p]; t++) tone_clear(O, P.patch_tx[p * PATCH_TILES + t], P.patch_ty[p * PATCH_TILES + t]);
}

function patches_lay(O) {
  const P = O.S.CT;
  if (O.S.has_content === 0) return;
  for (let p = 0; p < P.npatch; p++) patch_lay(O, P, p);
}

function top_set(O) {
  O.has_top = 0;
  for (let i = 0; i < O.w * O.h; i++) if (O.top[i] !== 0) O.has_top = 1;
}

function tone_make(C, O) {
  const Tn = O.Tn;
  Tn.x0 = O.x0;
  Tn.y0 = O.y0;
  Tn.w = O.w;
  Tn.h = O.h;
  land_tone(C, Tn);
  for (let i = 0; i < O.w * O.h; i++) O.tone[i] = Tn.out[i];
}

function land_cell_ir(C, X, Y, O) {
  O.sea = 0;
  cell_take(O, land_cell(C, X, Y));
  O.reeds.n = 0;
  ir_decor_place(O.D, O.L, O);
  land_hold(hold_input(O), O.S);
  tone_make(C, O);
  set_props(O);
  ir_sort(O.L, O.K);
  patches_lay(O);
  top_set(O);
}

// A wide-water cell holds nothing: its ground and its apron's tone of none.
function sea_cell_ir(C, X, Y, O) {
  const S = O.Sea;
  land_sea_terrain(C, S, X, Y);
  O.sea = 1;
  O.x0 = S.x0;
  O.y0 = S.y0;
  O.w = S.w;
  O.h = S.h;
  O.terrain.set(S.terrain);
  O.top.fill(0);
  O.tone.fill(0);
  O.has_top = 0;
  O.has_land = 0;
  rects_clear(O);
  O.L.pre.n = 0;
  O.L.dpre.n = 0;
  O.L.props.n = 0;
  O.L.decals.n = 0;
}

export function land_ir(C, X, Y, v, O) {
  O.seed = C.seed;
  O.X = X;
  O.Y = Y;
  O.v = v;
  if (land_is_sea_cell(C, O.Sea, X, Y) === 1) sea_cell_ir(C, X, Y, O);
  else land_cell_ir(C, X, Y, O);
  return O;
}
