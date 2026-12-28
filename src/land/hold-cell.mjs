// The cell's own tiles for the hold (reference gen7/hold.mjs:96-129): the tile and what walks, the tiles the props and the plan's content
// take, the lists of trees, rocks, bushes and the Hollow Tree's tiles, and the rectangles the props' pictures cover.
// All positions are IR tiles of the cell's area: its own tiles are 1 .. CW by 1 .. CH, the
// apron is the ring round them (an area is the land_cell record's: x0, y0, w, h, terrain).
//   cell_tt(S, lx, ly)           the terrain of the tile, thicket beyond the area
//   cell_walks(S, lx, ly)        1 when the tile walks: walking ground, or a cliff that is not a lip
//   cell_lip(S, lx, ly)          1 when the tile is a cliff's lip (the decor's answer on the world tile)
//   cell_props(S)               the props of S.props into S.occ (the tiles they stand on) and the lists S.trees, S.rocks, S.bushes,
//                                S.hollow (S.hollow: the landmark family: the Hollow Tree) and the pictures S.pics
//   cell_covered(S, lx, ly)      1 when a prop's picture meets the tile's rectangle, 4 px in from its edge
//   cell_content(S)              the content of the cell's plan into S.CT; its tiles into S.occ and the walls that are drawn into S.set
//   cell_near(list, lx, ly, r)   how many entries of a point list lie within r tiles (Chebyshev) of the tile
//   cell_near_terrain(S, lx, ly, r, mask)   1 when a tile within r of it has a terrain the mask marks
import { TV_THICKET, TV_PATH, TV_CLIFF } from './terrain-k.mjs';
import { FAM_TREES, FAM_ROCKS, FAM_BUSHES, FAM_LANDMARK, K_HOLLOW } from './decor-k.mjs';
import { decor_is_lip, decor_footprint } from './decor.mjs';
import { land_plan } from './plan.mjs';
import { land_content } from './content.mjs';
import { CK_SPLIT_STONE, CONTENT_CELLS } from './content-k.mjs';
import { WALK_TERRAIN, PROP_CAP } from './hold-k.mjs';

const PX = 48;            // pixels a tile
const PIC_FOOT_X = 24;    // the foot's x in its tile
const PIC_FOOT_Y = 47;
const PIC_EDGE = 4;       // a tile's rectangle starts this far in from its edge
const PIC_SIDE = 40;
const SPLIT_DX = Int8Array.of(-1, 0, 1, -1, 0, 1);   // the Split Stone's tiles: three wide and two high, above its foot
const SPLIT_DY = Int8Array.of(0, 0, 0, -1, -1, -1);

export function cell_tt(S, lx, ly) {
  return lx < 0 || ly < 0 || lx >= S.w || ly >= S.h ? TV_THICKET : S.terrain[ly * S.w + lx];
}

export function cell_lip(S, lx, ly) {
  return decor_is_lip(S.D, S.x0 + lx, S.y0 + ly) ? 1 : 0;
}

export function cell_walks(S, lx, ly) {
  const t = cell_tt(S, lx, ly);
  return WALK_TERRAIN[t] === 1 || (t === TV_CLIFF && cell_lip(S, lx, ly) === 0) ? 1 : 0;
}

export function cell_list_new(cap) {
  return { n: 0, x: new Int32Array(cap), y: new Int32Array(cap) };
}

export function cell_pics_new() {
  return { n: 0, x: new Int32Array(PROP_CAP), y: new Int32Array(PROP_CAP), w: new Int32Array(PROP_CAP), h: new Int32Array(PROP_CAP) };
}

export function cell_set_new() {
  const cap = CONTENT_CELLS;
  return { n: 0, kind: new Int32Array(cap), x: new Int32Array(cap), y: new Int32Array(cap), fam: new Uint8Array(cap),
    spot: new Uint8Array(cap) };
}

function list_add(S, L, x, y) {
  if (L.n >= L.x.length) {
    S.over++;
    return;
  }
  L.x[L.n] = x;
  L.y[L.n] = y;
  L.n++;
}

// The tiles of the footprint of the prop i inside the area are taken.
function prop_foot(S, i) {
  const P = S.props;
  const fp = S.fp;
  decor_footprint(P.kind[i], P.fam[i], P.x[i], P.y[i], fp);
  for (let f = 0; f < fp.n; f++) {
    const lx = fp.x[f] - S.x0;
    const ly = fp.y[f] - S.y0;
    if (lx >= 0 && ly >= 0 && lx < S.w && ly < S.h) S.occ[ly * S.w + lx] = 1;
  }
}

// The rectangle of the prop i's picture: its foot's pixel less the
// sprite's anchor, and the sprite's size (a prop with no sprite has none).
function prop_pic(S, i) {
  const k = S.props.kind[i];
  const sp = S.D.R.props;
  if (sp.has[k] !== 1) return;
  const n = S.pics.n++;
  S.pics.x[n] = S.props.x[i] * PX + PIC_FOOT_X - sp.ax[k];
  S.pics.y[n] = S.props.y[i] * PX + PIC_FOOT_Y - sp.ay[k];
  S.pics.w[n] = sp.w[k];
  S.pics.h[n] = sp.h[k];
}

export function cell_props(S) {
  S.occ.fill(0);
  S.trees.n = S.rocks.n = S.bushes.n = S.hollow.n = S.pics.n = 0;
  for (let i = 0; i < S.props.n; i++) {
    prop_foot(S, i);
    const x = S.props.x[i] - S.x0;
    const y = S.props.y[i] - S.y0;
    const fam = S.props.fam[i];
    if (fam === FAM_TREES) list_add(S, S.trees, x, y);
    else if (fam === FAM_ROCKS) list_add(S, S.rocks, x, y);
    else if (fam === FAM_BUSHES) list_add(S, S.bushes, x, y);
    else if (fam === FAM_LANDMARK && S.props.kind[i] === K_HOLLOW) list_add(S, S.hollow, x, y);
    if (S.pics.n < PROP_CAP) prop_pic(S, i);
    else S.over++;
  }
}

export function cell_covered(S, lx, ly) {
  const l = (S.x0 + lx) * PX + PIC_EDGE;
  const t = (S.y0 + ly) * PX + PIC_EDGE;
  const P = S.pics;
  for (let i = 0; i < P.n; i++) {
    if (P.x[i] < l + PIC_SIDE && l < P.x[i] + P.w[i] && P.y[i] < t + PIC_SIDE && t < P.y[i] + P.h[i]) return 1;
  }
  return 0;
}

export function cell_near(L, lx, ly, r) {
  let n = 0;
  for (let i = 0; i < L.n; i++) {
    if (Math.abs(L.x[i] - lx) <= r && Math.abs(L.y[i] - ly) <= r) n++;
  }
  return n;
}

export function cell_near_terrain(S, lx, ly, r, mask) {
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      if (mask[cell_tt(S, lx + dx, ly + dy)] === 1) return 1;
    }
  }
  return 0;
}

// No wall stone or stump on a road tile or the tile beside it (a way stone or a sign belongs on the road; a wall boulder does not).
function road_near(S, lx, ly) {
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (cell_tt(S, lx + dx, ly + dy) === TV_PATH) return true;
    }
  }
  return false;
}

function content_none(CT) {
  CT.nprop = CT.npiece = CT.nshelter = CT.nroof = CT.nbare = CT.nslot = CT.npatch = 0;
  CT.lm_x = CT.lm_y = -1;
}

// What the plan's props and pieces take of the cell's tiles: the Split Stone its 3 x 2, a wall rock its tile (a wall takes its tile but
// adds no pod or stone supply: the set pieces give finds from the place's count, never more supply), a slab its tiles.
function content_tiles(S) {
  const CT = S.CT;
  for (let i = 0; i < CT.nprop; i++) {
    if (CT.prop_kind[i] === CK_SPLIT_STONE) split_tiles(S, CT.prop_x[i], CT.prop_y[i]);
    else if (CT.prop_fam[i] === FAM_ROCKS) occupy(S, CT.prop_x[i], CT.prop_y[i]);
  }
  for (let p = 0; p < CT.npiece; p++) {
    for (let i = 0; i < CT.piece_w[p]; i++) occupy(S, CT.piece_x[p] + i, CT.piece_y[p]);
  }
}

// The tile (lx, ly), when it is in the area, is taken.
function occupy(S, lx, ly) {
  if (lx >= 0 && ly >= 0 && lx < S.w && ly < S.h) S.occ[ly * S.w + lx] = 1;
}

function split_tiles(S, x, y) {
  for (let k = 0; k < SPLIT_DX.length; k++) occupy(S, x + SPLIT_DX[k], y + SPLIT_DY[k]);
}

// The walls that are drawn: a wall on or beside a road tile stays taken
// but is not drawn (so no find, pod or mark moves and only props do).
function content_drawn(S) {
  const CT = S.CT;
  S.set.n = 0;
  for (let i = 0; i < CT.nprop; i++) {
    if (CT.prop_fam[i] !== FAM_LANDMARK && road_near(S, CT.prop_x[i], CT.prop_y[i])) continue;
    const n = S.set.n++;
    S.set.kind[n] = CT.prop_kind[i];
    S.set.x[n] = CT.prop_x[i];
    S.set.y[n] = CT.prop_y[i];
    S.set.fam[n] = CT.prop_fam[i];
    S.set.spot[n] = CT.prop_spot[i];
  }
}

export function cell_content(S) {
  const P = land_plan(S.C, S.X, S.Y);
  if (P === null) content_none(S.CT);
  else land_content(P, S.seed, S.CT);
  S.plan = P;
  content_tiles(S);
  content_drawn(S);
}
