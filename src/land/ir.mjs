// A cell's IR (reference gen7/world7.mjs bakedCell: a sea cell takes seaIR, any other cellIR; gen7/place.mjs irOf, cellIR; gen7/sea.mjs
// seaIR): what the bake and the layout read of a cell, from the seed alone. It is made of the earlier jobs' records, each in its place:
// the cell's terrain with its apron (cell.mjs) or a sea cell's (sea.mjs), the decor's lists placed and sorted (ir-decor.mjs), what the cell
// holds (hold.mjs), the tone (tone.mjs), and the heart's patches laid on copies of the terrain, the top and the tone (here).
//   land_ir_new(decor, hold, Sea, rules)   the record, made once a process: decor the decor of the seed (decor.mjs), hold the hold's record
//                                   (land_hold_new), Sea the sea record (land_sea_new); rules { decor, tone, terrains }: the decor's rules
//                                   (decor_rules, the one land_decor_make is given: its words are the props' kinds), map-rules.json's
//                                   `tone` and terrain.json (the value of each patch's ground)
//   land_ir(context, cell_x, cell_y, version, record)   the IR of the cell (cell_x, cell_y) of the seed the context holds, at the kind
//                                   version, into the record; answers the record
// The record is valid until the next land_ir: the hold's lists (finds, signs, spawns, the plan's pieces) stay in the hold, which the record
// points to. The words and the reference's object are ir-words.mjs.
// The record, key by key (D, S, K, L, Tn are the decor, hold, kinds, lists and tone working record):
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
import { ir_kinds_new, ir_lists_new, ir_rects_new, ir_decor_place, heather_clear, ir_prop_add, ir_sort } from './ir-decor.mjs';

function patch_values(terrains) {
  const out = new Uint8Array(PATCH_WORDS.length);
  for (let k = 0; k < PATCH_WORDS.length; k++) {
    for (let i = 0; i < terrains.terrains.length; i++) if (terrains.terrains[i].id === PATCH_WORDS[k]) out[k] = terrains.terrains[i].value;
  }
  return out;
}

export function land_ir_new(decor, hold, Sea, rules) {
  const lists = ir_lists_new();
  return {
    D: decor, S: hold, Sea, K: ir_kinds_new(rules.decor), L: lists, Tn: land_tone_new(rules.tone, CELL_W * CELL_H),
    patch_value: patch_values(rules.terrains),
    seed: -1, X: 0, Y: 0, v: 0, sea: 0, x0: 0, y0: 0, w: CELL_W, h: CELL_H,
    terrain: new Uint8Array(CELL_W * CELL_H), top: new Uint8Array(CELL_W * CELL_H), tone: new Uint8Array(CELL_W * CELL_H), has_top: 0,
    laid: new Uint8Array(CELL_W * CELL_H), has_laid: 0, mouth: new Uint8Array(CELL_W * CELL_H),
    dry: new Uint8Array(CELL_W * CELL_H),
    has_land: 0, land: { m: LAND_M, w: LAND_W, h: LAND_H, raised: new Uint8Array(LAND_W * LAND_H) },
    props: lists.props, decals: lists.decals, reeds: lists.reeds, wayups: ir_rects_new(IR_LIST_CAP), falls: ir_rects_new(IR_LIST_CAP),
    banks: ir_rects_new(IR_LIST_CAP),
    hold_in: { X: 0, Y: 0, v: 0, x0: 0, y0: 0, w: 0, h: 0, terrain: null, way: null, props: lists.wprops, reeds: lists.reeds },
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

function rects_clear(record) {
  record.wayups.n = 0;
  record.falls.n = 0;
  record.banks.n = 0;
  record.reeds.n = 0;
}

// The cell record's terrain, top, land and lists, copied: the record is valid only until the next land_cell.
function cell_take(record, cell) {
  record.x0 = cell.x0;
  record.y0 = cell.y0;
  record.w = cell.w;
  record.h = cell.h;
  // the picture is the cell as it is drawn (cell.mjs, owner bug 161); what
  // stands on a tile a trail was run on to is not drawn (ir-decor.mjs)
  record.has_laid = cell.drawn;
  record.dry.set(cell.dry);
  if (cell.drawn === 1) {
    record.terrain.set(cell.dterrain);
    record.top.set(cell.dtop);
    record.laid.set(cell.laid);
    record.mouth.set(cell.mouth);
    // creatures, decor and the hold read the land as it was: a mouth tile is grass there (the picture's path is ir-words.mjs `drawn`)
    for (let tile = 0; tile < record.mouth.length; tile++) if (record.mouth[tile] === 1) record.terrain[tile] = cell.terrain[tile];
  } else {
    record.mouth.fill(0);
    record.terrain.set(cell.terrain);
    record.top.set(cell.top);
  }
  record.land.raised.set(cell.land.raised);
  record.has_land = 1;
  rects_take(record.wayups, cell.wayups, cell.x0, cell.y0);
  rects_take(record.falls, cell.falls, cell.x0, cell.y0);
  rects_take(record.banks, cell.banks, cell.x0, cell.y0);
}

function hold_input(record) {
  const input = record.hold_in;
  input.X = record.X;
  input.Y = record.Y;
  input.v = record.v;
  input.x0 = record.x0;
  input.y0 = record.y0;
  input.w = record.w;
  input.h = record.h;
  input.terrain = record.terrain;
  input.way = record.wayups;
  return input;
}

// The set pieces' walls the hold chose, as props at their tiles (a cell with no content chose none: the record keeps the last cell's).
function set_props(record) {
  const hold = record.S;
  const at = record.L.at;
  if (hold.has_content === 0) return;
  at.cluster = CLUSTER_SET;
  for (let i = 0; i < hold.set.n; i++) {
    const k = hold.set.kind[i];
    at.tx = record.x0 + hold.set.x[i];
    at.ty = record.y0 + hold.set.y[i];
    at.fam = hold.set.fam[i];
    ir_prop_add(record.L, k < 0 ? record.K.n - k - 1 : k, hold.set.x[i] * PX + FOOT_X, hold.set.y[i] * PX + FOOT_Y);
  }
}

// No tone lies on a patch or the tile round it.
function tone_clear(record, x, y) {
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (x + dx >= 0 && y + dy >= 0 && x + dx < record.w && y + dy < record.h) record.tone[(y + dy) * record.w + x + dx] = 0;
    }
  }
}

// One patch of the heart's ground: a ground kind of its own on the grass-like low ground only or on a raised top's own ground.
function patch_lay(record, content, patch) {
  const value = record.patch_value[content.patch_kind[patch]];
  const top = PATCH_ON_TOP[content.patch_kind[patch]] === 1;
  for (let tile = 0; tile < content.patch_n[patch]; tile++) {
    const x = content.patch_tx[patch * PATCH_TILES + tile];
    const y = content.patch_ty[patch * PATCH_TILES + tile];
    const i = y * record.w + x;
    if (top) {
      if (record.terrain[i] === TV_CLIFF && (record.top[i] === 0 || LAND_GRASS_FAMILY[record.top[i]] === 1)) record.top[i] = value;
    } else if (LAND_GRASS_FAMILY[record.terrain[i]] === 1) record.terrain[i] = value;
  }
  for (let tile = 0; tile < content.patch_n[patch]; tile++) {
    tone_clear(record, content.patch_tx[patch * PATCH_TILES + tile], content.patch_ty[patch * PATCH_TILES + tile]);
  }
}

function patches_lay(record) {
  const content = record.S.CT;
  if (record.S.has_content === 0) return;
  for (let patch = 0; patch < content.npatch; patch++) patch_lay(record, content, patch);
}

function top_set(record) {
  record.has_top = 0;
  for (let i = 0; i < record.w * record.h; i++) if (record.top[i] !== 0) record.has_top = 1;
}

function tone_make(context, record) {
  const Tn = record.Tn;
  Tn.x0 = record.x0;
  Tn.y0 = record.y0;
  Tn.w = record.w;
  Tn.h = record.h;
  land_tone(context, Tn);
  for (let i = 0; i < record.w * record.h; i++) record.tone[i] = Tn.out[i];
}

function land_cell_ir(context, cell_x, cell_y, record) {
  record.sea = 0;
  cell_take(record, land_cell(context, cell_x, cell_y));
  record.reeds.n = 0;
  ir_decor_place(record.D, record.L, record);
  land_hold(hold_input(record), record.S);
  heather_clear(record.D, record);
  tone_make(context, record);
  set_props(record);
  ir_sort(record.L, record.K);
  patches_lay(record);
  top_set(record);
}

// A wide-water cell holds nothing: its ground and its apron's tone of none.
function sea_cell_ir(context, cell_x, cell_y, record) {
  const sea = record.Sea;
  land_sea_terrain(context, sea, cell_x, cell_y);
  record.sea = 1;
  record.x0 = sea.x0;
  record.y0 = sea.y0;
  record.w = sea.w;
  record.h = sea.h;
  record.terrain.set(sea.terrain);
  record.top.fill(0);
  record.tone.fill(0);
  record.has_top = 0;
  record.has_land = 0;
  record.has_laid = 0;
  record.mouth.fill(0);
  record.dry.fill(0);
  rects_clear(record);
  record.L.pre.n = 0;
  record.L.dpre.n = 0;
  record.L.props.n = 0;
  record.L.decals.n = 0;
}

export function land_ir(context, cell_x, cell_y, version, record) {
  record.seed = context.seed;
  record.X = cell_x;
  record.Y = cell_y;
  record.v = version;
  if (land_is_sea_cell(context, record.Sea, cell_x, cell_y) === 1) sea_cell_ir(context, cell_x, cell_y, record);
  else land_cell_ir(context, cell_x, cell_y, record);
  return record;
}
