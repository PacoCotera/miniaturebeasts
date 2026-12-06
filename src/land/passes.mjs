// Two of the six plain passes on a terrain window: majority and the 2 x 2 minimum (reference gen7/place.mjs lines 224-285;
// docs/land-maker-port.md, job 5).
// The other four are in passes-2.mjs; the work record and the helpers in passes-work.mjs. Every pass changes the window in place, in
// the reference's order of tiles and with its counts of rounds.
// The reference's callbacks of minFeature are taken as bytes, because none of them reads the window while the pass runs:
// skip, never   a byte a VALUE (32 bytes: LAND_VALUES_NONE, LAND_VALUES_CLIFF), for the reference asks them of a terrain value, never
// of a tile
//   lane, hold    a byte a tile, or null for none
// A value of 16 or more is no value of the counting: majority never changes such a tile, minFeature never
// counts it (the reference's 16 slots).
import { TV_PATH, TV_GRASS, land_block_ok } from './terrain-k.mjs';
import { NVAL, DX4, DY4, at, count_add } from './passes-work.mjs';

// ---- majority ----

// Counts the eight neighbours of (x, y) of the pass's start copy into cnt.
function maj_count(src, W, H, x, y, cnt) {
  cnt.fill(0);
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (dx !== 0 || dy !== 0) count_add(cnt, at(src, W, H, x + dx, y + dy));
    }
  }
}

function maj_tile(a, W, H, x, y, w) {
  const own = w.src[y * W + x];
  maj_count(w.src, W, H, x, y, w.cnt);
  if (own >= NVAL) return;
  let best = own;
  let bc = w.cnt[own];
  for (let v = 1; v < NVAL; v++) {
    if (w.cnt[v] > bc) { best = v; bc = w.cnt[v]; }
  }
  if (bc >= 5 && w.cnt[own] <= 2) a[y * W + x] = best;
}

// A tile that most of its eight neighbours differ from takes their commonest terrain; `passes` rounds, each reading the round's start.
export function land_majority(a, W, H, passes, w) {
  for (let p = 0; p < passes; p++) {
    w.src.set(a);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) maj_tile(a, W, H, x, y, w);
  }
}

// ---- the 2 x 2 minimum ----

// Is (x, y) in a 2 x 2 block of v in grid g?
function mf_has_block(g, W, H, x, y, v) {
  for (let oy = -1; oy <= 0; oy++) {
    for (let ox = -1; ox <= 0; ox++) {
      if (at(g, W, H, x + ox, y + oy) === v && at(g, W, H, x + ox + 1, y + oy) === v
        && at(g, W, H, x + ox, y + oy + 1) === v && at(g, W, H, x + ox + 1, y + oy + 1) === v) return true;
    }
  }
  return false;
}

// Counts the four neighbours of (x, y) in g that are not v and not in `never`.
function mf_count4(g, W, H, x, y, v, never, cnt) {
  cnt.fill(0);
  for (let d = 0; d < 4; d++) {
    const u = at(g, W, H, x + DX4[d], y + DY4[d]);
    if (u !== v && never[u] === 0) count_add(cnt, u);
  }
}

// The commonest counted terrain (the lowest value on a tie), or -1.
function mf_best(cnt) {
  let best = -1;
  let bc = 0;
  for (let u = 1; u < NVAL; u++) {
    if (cnt[u] > bc) { best = u; bc = cnt[u]; }
  }
  return best;
}

// A stray tile of another terrain takes the commonest terrain of its four neighbours in the pass's start copy; with toGrass
// it only ever turns to grass.
function mf_stray(a, W, H, x, y, v, never, to_grass, w) {
  mf_count4(w.src, W, H, x, y, v, never, w.cnt);
  let best = mf_best(w.cnt);
  if (to_grass && v !== TV_GRASS) best = TV_GRASS;
  if (best < 0) return 0;
  a[y * W + x] = best;
  return 1;
}

// The grass bit's join: the commonest neighbour terrain, but a path only inside the trail's lanes.
function mf_join(cnt, lane, i) {
  let best = -1;
  let bc = 0;
  for (let u = 1; u < NVAL; u++) {
    if (cnt[u] > bc && !(u === TV_PATH && lane !== null && lane[i] === 0)) { best = u; bc = cnt[u]; }
  }
  return best;
}

// Is the 2 x 2 block with its corner at (xs, ys) inside the window?
function block_in(xs, ys, W, H) {
  return xs >= 0 && ys >= 0 && xs + 1 < W && ys + 1 < H;
}

// Loads the four tiles of the block at (xs, ys) into blk.
function block_load(a, W, xs, ys, blk) {
  const k = ys * W + xs;
  blk[0] = a[k];
  blk[1] = a[k + 1];
  blk[2] = a[k + W];
  blk[3] = a[k + W + 1];
}

function block_all(blk, v) {
  return blk[0] === v && blk[1] === v && blk[2] === v && blk[3] === v;
}

// With (x, y) now `best`: every 2 x 2 block round it inside the window is legal, and one of them is wholly `best`.
function mf_join_legal(a, W, H, x, y, best, w) {
  let own = false;
  for (let oy = -1; oy <= 0; oy++) {
    for (let ox = -1; ox <= 0; ox++) {
      if (!block_in(x + ox, y + oy, W, H)) continue;
      block_load(a, W, x + ox, y + oy, w.blk);
      if (!land_block_ok(w.blk, 4)) return false;
      if (block_all(w.blk, best)) own = true;
    }
  }
  return own;
}

// The cost of making the block at (xs, ys) grass: the tiles not grass, or -1 when one is never given up (a `never` value,
// a path or a held tile).
function mf_block_cost(a, W, xs, ys, never, hold) {
  let foreign = 0;
  let bad = 0;
  for (let d = 0; d < 4; d++) {
    const k = (ys + (d >> 1)) * W + xs + (d & 1);
    const u = a[k];
    if (u === TV_GRASS) continue;
    foreign++;
    if (never[u] !== 0 || u === TV_PATH || (hold !== null && hold[k] !== 0)) bad++;
  }
  return bad > 0 ? -1 : foreign;
}

// The block round (x, y) that costs the fewest tiles to make grass (the first on a tie): its corner index y * W + x, or -1.
function mf_pick(a, W, H, x, y, never, hold) {
  let pick = -1;
  let pn = 9;
  for (let oy = -1; oy <= 0; oy++) {
    for (let ox = -1; ox <= 0; ox++) {
      if (!block_in(x + ox, y + oy, W, H)) continue;
      const c = mf_block_cost(a, W, x + ox, y + oy, never, hold);
      if (c >= 0 && c < pn) { pn = c; pick = (y + oy) * W + x + ox; }
    }
  }
  return pick;
}

// A grass bit that joins no terrain gets a 2 x 2 block of grass of its own. Returns the tiles changed.
function mf_make_block(a, W, H, x, y, never, hold) {
  const pick = mf_pick(a, W, H, x, y, never, hold);
  if (pick < 0) return 0;
  let changed = 0;
  for (let d = 0; d < 4; d++) {
    const k = pick + (d >> 1) * W + (d & 1);
    if (a[k] !== TV_GRASS) { a[k] = TV_GRASS; changed++; }
  }
  return changed;
}

// A bit of grass with no 2 x 2 block: it joins the terrain round it when that is legal and gives it a 2 x 2 block; else it gets a 2 x 2
// block of grass of its own.
// A tile an earlier one of this pass has just given a 2 x 2 block (read in `a`, not in the start copy) stays grass.
function mf_grass_bit(a, W, H, x, y, never, lane, hold, w) {
  if (mf_has_block(a, W, H, x, y, TV_GRASS)) return 0;
  mf_count4(a, W, H, x, y, TV_GRASS, never, w.cnt);
  const best = mf_join(w.cnt, lane, y * W + x);
  if (best >= 0) {
    a[y * W + x] = best;
    if (mf_join_legal(a, W, H, x, y, best, w)) return 1;
    a[y * W + x] = TV_GRASS;
  }
  return mf_make_block(a, W, H, x, y, never, hold);
}

// One tile of a sweep (gp: the sweep is the grass bits'). Returns the tiles changed.
function mf_tile(a, W, H, x, y, skip, never, to_grass, gp, lane, hold, w) {
  const i = y * W + x;
  const v = w.src[i];
  if (skip[v] !== 0 || (hold !== null && hold[i] !== 0)) return 0;
  if (to_grass && (v === TV_GRASS) !== gp) return 0;
  if (mf_has_block(w.src, W, H, x, y, v)) return 0;
  if (to_grass && v === TV_GRASS) return mf_grass_bit(a, W, H, x, y, never, lane, hold, w);
  return mf_stray(a, W, H, x, y, v, never, to_grass, w);
}

// One sweep of a pass over the start copy. Returns the tiles changed.
function mf_sweep(a, W, H, skip, never, to_grass, gp, lane, hold, w) {
  let changed = 0;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) changed += mf_tile(a, W, H, x, y, skip, never, to_grass, gp, lane, hold, w);
  }
  return changed;
}

// Minimum feature size 2 x 2: a tile in no 2 x 2 block of its own terrain takes the commonest terrain among its four neighbours. skip:
// values left alone; never: values not counted as neighbours;
// lane: where path may be (null: anywhere); hold: tiles no pass changes (null: none). With toGrass the stray tiles of other terrains go
// first and the bits of grass only when none is left.
export function land_min_feature(a, W, H, skip, never, passes, to_grass, lane, hold, w) {
  for (let p = 0; p < passes; p++) {
    w.src.set(a);
    let changed = 0;
    for (let g = 0; g < (to_grass ? 2 : 1); g++) {
      if (g === 1 && changed > 0) break;
      changed += mf_sweep(a, W, H, skip, never, to_grass, g === 1, lane, hold, w);
    }
    if (changed === 0) break;
  }
}
