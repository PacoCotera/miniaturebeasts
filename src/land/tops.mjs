// The ground under raised land (reference gen7/place.mjs lines 1059-1091: TOPS, topsOf): a raised tile's top is the biome's recipe ground
// there.
// land_tops(win)   makes win.top, W x H bytes: on a raised tile (the window's cliff) its top ground (0 = grass), 0 elsewhere. It reads
//                  win.t, win.recipe (the ground the recipe laid before the levels were cut) and win.pathtop (the raised tiles a trail
//                  runs over)
// Tops take flat grounds only: water, deep, mud, path and thicket stay on the low ground (a raised tile that would hold one is grass). The
// cliff sheets have an open top, so the top ground shows right up to the lip. Then every 2 x 2 block of the ground (a raised tile counted
// as its top) holds at most three terrains and every two are a pair the set draws, the lesser top giving way to grass.
import {
  TV_GRASS, TV_SAND, TV_CLIFF, TV_SCRUB, TV_LITTER, TV_DRY, TV_TURF, TV_SCREE, TV_PATHTOP, TV_COUNT, LAND_KEEP, land_block_ok,
} from './terrain-k.mjs';

const SWEEPS = 50;                // the sweeps of the 2 x 2 blocks the reference makes at most

const LAND_TOPS = new Uint8Array(TV_COUNT);   // 1 for the grounds a raised tile may carry
for (const v of [TV_GRASS, TV_LITTER, TV_DRY, TV_TURF, TV_SCREE, TV_SAND, TV_SCRUB]) LAND_TOPS[v] = 1;

function tops_recipe(win) {
  const { t, recipe, top } = win;
  top.fill(0);
  for (let i = 0; i < win.W * win.H; i++) {
    if (t[i] === TV_CLIFF && recipe[i] !== TV_GRASS && LAND_TOPS[recipe[i]] === 1) top[i] = recipe[i];
  }
}

// A trail's path over a top (the ground TV_PATHTOP, its own join set against the top's grass): the other tops within one tile of it give
// way to grass, so the path meets grass only.
function tops_path(win) {
  const { t, pathtop, top, W, H } = win;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (pathtop[y * W + x] !== 0 && t[y * W + x] === TV_CLIFF) path_clear(win, x, y);
    }
  }
  for (let i = 0; i < W * H; i++) {
    if (pathtop[i] !== 0 && t[i] === TV_CLIFF) top[i] = TV_PATHTOP;
  }
}

// The raised tiles of the 3 x 3 round the path tile (x, y) lose their top.
function path_clear(win, x, y) {
  for (let Y = Math.max(y - 1, 0); Y <= Math.min(y + 1, win.H - 1); Y++) {
    for (let X = Math.max(x - 1, 0); X <= Math.min(x + 1, win.W - 1); X++) {
      if (win.t[Y * win.W + X] === TV_CLIFF) win.top[Y * win.W + X] = 0;
    }
  }
}

function ground_at(win, k) {
  return win.t[k] === TV_CLIFF ? win.top[k] || TV_GRASS : win.t[k];
}

function popcount(mask) {
  let n = 0;
  for (let m = mask; m !== 0; m &= m - 1) n++;
  return n;
}

// The four tiles of the block whose lower right tile is k, as idx; their grounds into win.vals. Answers the set of the grounds
// (bit v for the ground v).
function block_read(win, k) {
  const idx = win.idx;
  idx[0] = k - win.W - 1;
  idx[1] = k - win.W;
  idx[2] = k - 1;
  idx[3] = k;
  let mask = 0;
  for (let i = 0; i < 4; i++) {
    win.vals[i] = ground_at(win, idx[i]);
    mask |= 1 << win.vals[i];
  }
  return mask;
}

// A tile where the cliff layer is drawn (raised and low corners together) is at most four layers deep: three grounds, scrub counting the
// grass it lies over, and the cliff.
function block_too_deep(win, mask) {
  let raised = 0;
  for (let i = 0; i < 4; i++) raised += win.t[win.idx[i]] === TV_CLIFF ? 1 : 0;
  if (raised === 0 || raised === 4) return false;
  return popcount(((mask >>> TV_SCRUB) & 1) === 1 ? mask | (1 << TV_GRASS) : mask) > 3;
}

// The top that gives way in a block that breaks the rules: the lesser one by LAND_KEEP, the first of the block's order among equals (the
// reference's stable sort; a path top has no rank there, but a block with a path top holds no other top, since the tops round a path were
// cleared). 0 when the block has no top.
function block_drop(win) {
  let drop = 0;
  let rank = 0;
  for (let i = 0; i < 4; i++) {
    const c = win.idx[i];
    if (win.t[c] !== TV_CLIFF || win.top[c] === 0) continue;
    if (drop === 0 || LAND_KEEP[win.top[c]] < rank) {
      drop = win.top[c];
      rank = LAND_KEEP[drop];
    }
  }
  return drop;
}

// One block: answers the tiles it turned to grass.
function block_fix(win, k) {
  const mask = block_read(win, k);
  if ((mask & (mask - 1)) === 0) return 0;
  if (land_block_ok(win.vals, 4) && !block_too_deep(win, mask)) return 0;
  const drop = block_drop(win);
  let n = 0;
  for (let i = 0; i < 4; i++) {
    const c = win.idx[i];
    if (win.t[c] === TV_CLIFF && win.top[c] === drop && drop !== 0) {
      win.top[c] = 0;
      n++;
    }
  }
  return n;
}

export function land_tops(win) {
  tops_recipe(win);
  tops_path(win);
  const { W, H } = win;
  for (let sweep = 0, n = 1; n > 0 && sweep < SWEEPS; sweep++) {
    n = 0;
    for (let j = 1; j < H; j++) {
      for (let i = 1; i < W; i++) n += block_fix(win, j * W + i);
    }
  }
}
