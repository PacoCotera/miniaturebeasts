// The dual grid (place design A2), by terrain, as the reference's places/src/dualgrid.mjs makes it. Terrain lives on the world grid W x
// H; tiles live on the grid offset by half a tile,
// (W+1) x (H+1), each picked by its four corners. Dual tile (i, j) has the corners NW (i-1, j-1), NE (i, j-1), SW (i-1, j), SE (i, j);
// cells outside the place read as the nearest edge cell.
// Corner index = NW*8 + NE*4 + SW*2 + SE*1; a set bit means the corner holds the layer's terrain or a higher one.
// The layer rules arrive as the record tools/land/rules-read.mjs builds (fixed tables by terrain value; no Map, no Set); a fault of the
// reference's (its DualGridError) is a count and a code in the result.
// rules.thas[v] / rules.tz[v]: the terrain value v is defined / its z. rules.lay[v]: { has, z, fillCount, fillRow, ground (-1), drawAs
// (-1), same: [], kinds: [{ tag, lowers: [], hasMix, mixWater: [], mixMask,
// fullCount, over, variants: [] }] }. rules.grass, rules.cliff, rules.pathTopAs (the path-top ground as drawn): a value, or -1.
// rules.tone: { on, of, also: [], row, rowRaised }. rules.zorder: the defined values, lowest z first.
export const EMPTY = 0xFFFF;
export const FULL_BASE = 16;
export const NW = 8, NE = 4, SW = 2, SE = 1;
export const FILL_CODE = 0x2000;
export const KIND_STRIDE = 64;
// a tile code from ALT_CODE up to FILL_CODE is ALT_CODE + 16 * (index of a row of the baked tile set) + the tile in it
export const ALT_CODE = 2048;
export const VALUES = 256;   // terrain values are bytes
export const ERR_NONE = 0, ERR_TERRAIN_VALUE = 1, ERR_NO_EDGE = 2, ERR_NO_LAYER = 3, ERR_TONE_GROUND = 4;
// the kinds the dual grid picks by name (the words stay in the rules' source)
export const TAG_NONE = 0, TAG_FLAT_TOP = 1, TAG_PATH_TOP = 2, TAG_LIP_W = 3, TAG_LIP_E = 4, TAG_FORD_BANK = 5;
const DRAW_AS_MAX = 8;
const GROUND_MAX = 8;

// FNV-1a over the place id, then x and y: stable across runs and machines.
function hash_mix(h, b) {
  return Math.imul(h ^ (b & 0xff), 0x01000193) >>> 0;
}

export function hash32(placeId, x, y) {
  let h = 0x811c9dc5;
  for (let k = 0; k < placeId.length; k++) h = hash_mix(h, placeId.charCodeAt(k));
  for (const v of [x, y]) {
    h = hash_mix(h, v);
    h = hash_mix(h, v >> 8);
    h = hash_mix(h, v >> 16);
    h = hash_mix(h, v >> 24);
  }
  return h >>> 0;
}

export function cell(terrain, w, h, x, y) {
  const cx = x < 0 ? 0 : x >= w ? w - 1 : x;
  const cy = y < 0 ? 0 : y >= h ? h - 1 : y;
  return terrain[cy * w + cx];
}

// The four corner terrain values of dual tile (i, j) into out[0..3]: NW, NE, SW, SE.
export function corners(terrain, w, h, i, j, out) {
  for (let k = 0; k < 4; k++) out[k] = cell(terrain, w, h, i - 1 + (k & 1), j - 1 + (k >> 1));
  return out;
}

// A tile code is FILL_CODE + k (the k-th fill variant) or KIND_STRIDE * kind + m (m = 1..14 a slot of the kind's over sheet, FULL_BASE +
// v the v-th all-upper variant); EMPTY draws nothing.
// Returns { fill } or { kind, full } or { kind, slot }, the field missing set to -1.
export function splitCode(c) {
  if (c >= FILL_CODE && c !== EMPTY) return { fill: c - FILL_CODE, kind: -1, full: -1, slot: -1 };
  const kind = (c / KIND_STRIDE) | 0, m = c % KIND_STRIDE;
  return m >= FULL_BASE ? { fill: -1, kind, full: m - FULL_BASE, slot: -1 } : { fill: -1, kind, full: -1, slot: m };
}

function list_has(a, v) {
  for (let k = 0; k < a.length; k++) if (a[k] === v) return true;
  return false;
}

function dg_fail(S, code) {
  if (S.errors === 0) S.code = code;
  S.errors++;
}

function clamp_at(arr, w, h, x, y) {
  return arr[Math.max(0, Math.min(h - 1, y)) * w + Math.max(0, Math.min(w - 1, x))];
}

// The hash that picks a variant or a look: by world position when the level has an origin, else by the place id.
export function vhash(id, origin, i, j) {
  return origin ? hash32('', origin.x + i, origin.y + j) : hash32(id, i, j);
}

function dg_vh(S, i, j) {
  return vhash(S.id, S.origin, i, j);
}

function dg_tone_at(S, x, y) {
  return S.tone ? clamp_at(S.tone, S.w, S.h, x, y) : 0;
}

function dg_top_at(S, x, y) {
  return (S.top ? clamp_at(S.top, S.w, S.h, x, y) : 0) || S.R.grass;
}

// The layer a terrain is drawn as: drawAs chains are followed (a loop is a fault).
function dg_resolve(S, v) {
  const lay = S.R.lay;
  for (let n = 0; lay[v].drawAs >= 0; n++) {
    if (n > DRAW_AS_MAX) { dg_fail(S, ERR_NO_LAYER); return v; }
    v = lay[v].drawAs;
  }
  return v;
}

function dg_layer_of(S, v) {
  if (S.out[v] === null) S.out[v] = new Uint16Array(S.w1 * S.h1).fill(EMPTY);
  return S.out[v];
}

// The corners of tile (i, j) as drawn (S.cs) and the ground each stands on (S.gs): its own terrain, or under a raised corner the cell's
// top ground. False on a fault.
function dg_tile_corners(S, i, j) {
  const R = S.R;
  for (let k = 0; k < 4; k++) {
    const r = dg_resolve(S, cell(S.terrain, S.w, S.h, i - 1 + (k & 1), j - 1 + (k >> 1)));
    if (S.errors || !R.lay[r].has) { dg_fail(S, ERR_NO_LAYER); return false; }
    S.cs[k] = r;
  }
  for (let k = 0; k < 4; k++) {
    S.gs[k] = S.cs[k];
    if (R.cliff < 0 || S.cs[k] !== R.cliff) continue;
    const g = dg_resolve(S, dg_top_at(S, i - 1 + (k & 1), j - 1 + (k >> 1)));
    if (S.errors || !R.lay[g].has) { dg_fail(S, ERR_NO_LAYER); return false; }
    S.gs[k] = g;
  }
  return true;
}

function dg_add(S, v) {
  if (S.pres[v]) return;
  S.pres[v] = 1;
  S.ord[S.nOrd++] = v;
}

// The terrains of the tile in z order (S.ord, S.nOrd): the grounds, the raised corners and the ground each layer lies on.
function dg_present(S) {
  const R = S.R;
  S.pres.fill(0);
  S.nOrd = 0;
  for (let k = 0; k < 4; k++) dg_add(S, S.gs[k]);
  if (R.cliff >= 0) for (let k = 0; k < 4; k++) dg_add(S, S.cs[k]);
  const n0 = S.nOrd;
  for (let q = 0; q < n0; q++) {
    let g = R.lay[S.ord[q]].ground;
    for (let n = 0; g >= 0 && n < GROUND_MAX; n++) { dg_add(S, g); g = R.lay[g].ground; }
  }
  for (let a = 1; a < S.nOrd; a++) {
    const v = S.ord[a];
    let b = a - 1;
    while (b >= 0 && R.tz[S.ord[b]] > R.tz[v]) { S.ord[b + 1] = S.ord[b]; b--; }
    S.ord[b + 1] = v;
  }
}

// 1 when the terrain value lies below a layer at height zT and is not one the layer takes as its own (its `same`).
function dg_is_lower(tz, same, value, zT) {
  return tz[value] < zT && !list_has(same, value);
}

// The corners that hold the layer's terrain or a higher one, or a terrain the layer takes as its own.
function dg_mask(S, same, ec, zT) {
  let mask = 0;
  const bits = [NW, NE, SW, SE];
  for (let k = 0; k < 4; k++) if (!dg_is_lower(S.R.tz, same, ec[k], zT)) mask |= bits[k];
  return mask;
}

function dg_kind_tag(d, tag) {
  for (let k = 0; k < d.kinds.length; k++) if (d.kinds[k].tag === tag) return k;
  return -1;
}

// The kind whose mix names the water corners among the lower ones: the tile's lower corners are part water, part dry ground.
function dg_kind_mixed(tz, d, ec, mask, zT) {
  const bits = [NW, NE, SW, SE];
  for (let k = 0; k < d.kinds.length; k++) {
    const kd = d.kinds[k];
    if (!kd.hasMix || kd.mixMask === (15 & ~mask)) continue;
    let water = 0;
    for (let corner = 0; corner < 4; corner++) if (tz[ec[corner]] < zT && list_has(kd.mixWater, ec[corner])) water |= bits[corner];
    if (water === kd.mixMask) return k;
  }
  return -1;
}

// The first kind that lists any of the lower corners (z below zT); the corner with no kind is a fault when `fault` is set.
function dg_kind_lowers(S, d, ec, zT, fault) {
  let first = -1;
  for (let q = 0; q < 4; q++) {
    if (!dg_is_lower(S.R.tz, d.same, ec[q], zT)) continue;
    let k = 0;
    while (k < d.kinds.length && !list_has(d.kinds[k].lowers, ec[q])) k++;
    if (k === d.kinds.length && fault) { dg_fail(S, ERR_NO_EDGE); return -1; }
    if (k < d.kinds.length && (first < 0 || k < first)) first = k;
  }
  return first;
}

function dg_full_code(S, d, i, j) {
  let full = -1;
  for (let k = 0; k < d.kinds.length && full < 0; k++) if (d.kinds[k].fullCount > 0) full = k;
  if (full < 0 && d.fillCount > 0) return FILL_CODE + (dg_vh(S, i, j) % d.fillCount);
  const kind = Math.max(0, full);
  return KIND_STRIDE * kind + FULL_BASE + (dg_vh(S, i, j) % Math.max(1, d.kinds[kind].fullCount || 1));
}

// The cliff rim where every raised corner is a trail's top (the lip of a gap, bug #148): its raised quadrants are the path, so the
// trail runs on into the gap.
function dg_rim_kind(S, T, d) {
  const R = S.R;
  if (R.cliff < 0 || T !== R.cliff || R.pathTopAs < 0) return -1;
  let some = 0, other = 0;
  for (let k = 0; k < 4; k++) {
    if (S.cs[k] !== R.cliff) continue;
    if (S.gs[k] === R.pathTopAs) some = 1;
    else other = 1;
  }
  return some && !other ? dg_kind_tag(d, TAG_PATH_TOP) : -1;
}

// The same rim where the two raised corners are the top row of the tile, one the trail's top and the other the grass top: the half-trail
// piece (lip-w: grass on the west).
function dg_lip_kind(S, T, d, mask) {
  const R = S.R, gs = S.gs;
  if (R.cliff < 0 || T !== R.cliff || R.pathTopAs < 0 || mask !== (NW | NE)) return -1;
  if (S.cs[0] !== R.cliff || S.cs[1] !== R.cliff) return -1;
  if ((gs[0] === R.pathTopAs) === (gs[1] === R.pathTopAs)) return -1;
  return dg_kind_tag(d, gs[1] === R.pathTopAs ? TAG_LIP_W : TAG_LIP_E);
}

const BESIDE_X = [0, 1, -1, 0, 0], BESIDE_Y = [0, 0, 0, 1, -1];   // a tile and its four neighbours

// 1 when the tile (col, row) is part of a crossing: a terrain that takes another as its own (a ford), or that other (the path) beside one.
function dg_crossing_at(state, col, row) {
  const own = dg_resolve(state, cell(state.terrain, state.w, state.h, col, row));
  for (let side = 0; side < 5; side++) {
    const ground = dg_resolve(state, cell(state.terrain, state.w, state.h, col + BESIDE_X[side], row + BESIDE_Y[side]));
    const same = state.R.lay[ground].same;
    if (same.length > 0 && (ground === own || list_has(same, own))) return 1;
  }
  return 0;
}

// The path's bank over water at a crossing: the plain sheet, since the path's own bank row has a lit rim made to lie on grass and shows
// as a pale strip where the road meets the crossing's water.
function dg_ford_bank(state, layer, ec, zT) {
  const kind = dg_kind_tag(layer, TAG_FORD_BANK);
  if (kind < 0) return -1;
  let crossing = false, water = false;
  for (let corner = 0; corner < 4; corner++) {
    if (state.cross[corner] === 1) crossing = true;
    if (state.R.tz[ec[corner]] < zT && list_has(layer.kinds[kind].lowers, ec[corner])) water = true;
  }
  return crossing && water ? kind : -1;
}

// The kind of a tile's over sheet: the lip, the rim, the edge of grass on a raised path, the mix of water and dry ground
// among the lowers, the path's bank at a ford, else the first kind that holds any lower.
function dg_pick_kind(S, T, d, mask, ec) {
  let k = dg_lip_kind(S, T, d, mask);
  if (k < 0) k = dg_rim_kind(S, T, d);
  if (k < 0 && S.pathOnTop && T === S.R.grass) k = dg_kind_tag(d, TAG_FLAT_TOP);
  if (k < 0) k = dg_kind_mixed(S.R.tz, d, ec, mask, S.R.tz[T]);
  if (k < 0) k = dg_ford_bank(S, d, ec, S.R.tz[T]);
  return k >= 0 ? k : dg_kind_lowers(S, d, ec, S.R.tz[T], false);
}

// The layer T's code on the tile (i, j): the all-upper fill or sheet, or the kind and the corner mask; EMPTY when no corner reaches T.
function dg_over(S, T, i, j) {
  const R = S.R, d = R.lay[T], ec = R.cliff >= 0 && T === R.cliff ? S.cs : S.gs;
  if (S.pathOnTop && T === R.cliff) return EMPTY;
  const mask = dg_mask(S, d.same, ec, R.tz[T]);
  if (mask === 0) return EMPTY;
  if (mask === 15) return dg_full_code(S, d, i, j);
  dg_kind_lowers(S, d, ec, R.tz[T], true);
  if (S.errors) return EMPTY;
  return KIND_STRIDE * dg_pick_kind(S, T, d, mask, ec) + mask;
}

function dg_tone_mask(S, i, j) {
  const bits = [NW, NE, SW, SE];
  let tm = 0;
  for (let k = 0; k < 4; k++) if (dg_tone_at(S, i - 1 + (k & 1), j - 1 + (k >> 1))) tm |= bits[k];
  return tm;
}

function all_same(a) {
  return a[0] === a[1] && a[0] === a[2] && a[0] === a[3];
}

function dg_tone_tile(S, i, j, idx) {
  const tm = dg_tone_mask(S, i, j);
  if (tm === 0) return;
  const T = S.R.tone, g = S.gs[0];
  // a tone tile is wholly one terrain that carries tone (the raised top's ground only, where the set has a raised land)
  const onTone = g === T.of || (S.R.cliff < 0 && list_has(T.also, g));
  if (!onTone || !all_same(S.gs) || !all_same(S.cs)) { dg_fail(S, ERR_TONE_GROUND); return; }
  S.toneLayer[idx] = tm;
}

function dg_path_on_top(S) {
  const R = S.R;
  if (R.cliff < 0 || R.pathTopAs < 0) return false;
  let any = false;
  for (let k = 0; k < 4; k++) {
    if (S.gs[k] === R.pathTopAs) any = true;
    if (S.cs[k] !== R.cliff) return false;
  }
  return any;
}

function dg_tile(S, i, j) {
  if (!dg_tile_corners(S, i, j)) return;
  dg_present(S);
  S.pathOnTop = dg_path_on_top(S);
  for (let corner = 0; corner < 4; corner++) S.cross[corner] = dg_crossing_at(S, i - 1 + (corner & 1), j - 1 + (corner >> 1));
  const idx = j * S.w1 + i, B = S.ord[0], fill = S.R.lay[B];
  dg_layer_of(S, B)[idx] = FILL_CODE + (dg_vh(S, i, j) % Math.max(1, fill.fillCount || 1));
  for (let n = 1; n < S.nOrd; n++) {
    const T = S.ord[n], c = dg_over(S, T, i, j);
    if (S.errors) return;
    if (c !== EMPTY) dg_layer_of(S, T)[idx] = c;
  }
  if (S.toneLayer) dg_tone_tile(S, i, j, idx);
}

function dg_state(level, rules) {
  const { id, w, h } = level, w1 = w + 1, h1 = h + 1, R = rules;
  const tone = R.tone.on ? new Uint16Array(w1 * h1).fill(EMPTY) : null;
  return {
    R, id, w, h, w1, h1, terrain: level.terrain, origin: level.origin || null, tone: level.tone || null, top: level.top || null,
    errors: 0, code: ERR_NONE,
    out: new Array(VALUES).fill(null), toneLayer: tone, cs: new Int32Array(4), gs: new Int32Array(4),
    ord: new Int32Array(VALUES), nOrd: 0, pres: new Uint8Array(VALUES), pathOnTop: false, cross: new Uint8Array(4),
  };
}

function dg_check_values(S) {
  for (let k = 0; k < S.terrain.length; k++) if (!S.R.thas[S.terrain[k]]) S.errors++;
  if (S.errors > 0) S.code = ERR_TERRAIN_VALUE;
}

// level: { id, w, h, terrain: Uint8Array(w*h), tone?: Uint8Array(w*h) of 0/1, origin?: { x, y }, top?: Uint8Array(w*h) }.
// Returns { w1, h1, layers: [{ terrain: value (-1 for the tone layer), tone: 0|1, tiles: Uint16Array((w+1)*(h+1)) }] sorted by z, the
// tone layer last, errors, code } (errors 0 when whole).
export function terrainLayers(level, rules) {
  const S = dg_state(level, rules);
  dg_check_values(S);
  for (let j = 0; j < S.h1 && S.errors === 0; j++) for (let i = 0; i < S.w1 && S.errors === 0; i++) dg_tile(S, i, j);
  const layers = [];
  for (const v of rules.zorder) if (S.out[v] !== null) layers.push({ terrain: v, tone: 0, tiles: S.out[v] });
  if (S.toneLayer) layers.push({ terrain: -1, tone: 1, tiles: S.toneLayer });
  return { w1: S.w1, h1: S.h1, layers, errors: S.errors, code: S.code };
}

// Pack by depth: dual tiles never overlap, so draw order matters only inside one tile. The k-th drawn entry of every tile goes to layer k
// (EMPTY where its list is shorter).
export function packDepth(layers, w1, h1) {
  const n = w1 * h1, packed = [], depth = new Uint8Array(n);
  for (const l of layers) {
    for (let t = 0; t < n; t++) {
      const c = l.tiles[t];
      if (c === EMPTY) continue;
      if (depth[t] === packed.length) packed.push(new Uint16Array(n).fill(EMPTY));
      packed[depth[t]++][t] = c;
    }
  }
  return packed;
}
