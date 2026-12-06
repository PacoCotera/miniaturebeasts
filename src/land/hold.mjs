// What a cell holds (reference gen7/hold.mjs holdOf and holdOn; scheme sections 4 and 5): its names, ways in, finds, spawn areas,
// landmark, signs, traces, strike marks, and what its plan adds (pieces, shelter, stamps, soft ground, patches and wall props). Pure: a
// function of the realm seed and a cell, never of the order cells were made in.
//   land_hold_new(C, D, LM, LF, CT)   the record S, made once a process: the seed's context C, its decor D, the landmarks' record LM,
//                                     the life table LF (life.mjs) and the content record CT (content.mjs); every list S needs, and the
//                                     output
//   land_hold(a, S)                   the hold of the cell a names into S; a is the input:
//        X, Y        the world cell;  v the realm's kind version
//        x0, y0, w, h, terrain   the cell's area (a land_cell record's, or the same in the reference's own terrain)
//        way         the cell's way ups in the area's own tiles: { n, x, y, w, h }
//        props       the props of the window (the decor's list in world
//        tiles, from x0 - 2, y0 to x0 + w + 1, y0 + h + 2): kind, x, y, fam
//        reeds       the reed banks of the window as rectangles in the area's own tiles: { n, x, y, w, h }
//        bare        the callback of the strike marks is `land_bare` (hold-starts.mjs), a plain call on the context
// The output, in S: nname with name_lm (the landmark's kind, -1 for the land's word) and name_i (its name, or the land's code); O (the
// ways in: openings.mjs); soft (nwade, nscree: hold-soft.mjs); has_content, and when it is 1 CT (the plan's pieces, shelter, stamps are
// its spots, patches) and set (the walls that are drawn); F (the record of hold-out.mjs of the ground chosen); the inner area is always 1
// .. CW by 1 .. CH. The cell holds its finds on one ground (hold-ground.mjs): the biggest part a way in leads to; where that part is too
// bare to hold two finds (a plain meadow beside a bare ridge), the next part, while a part gives more.
import { ATLAS, MW, MH } from './realm-k.mjs';
import { L_WATER } from './realm-level-k.mjs';
import { CW, CH } from './levels-k.mjs';
import { CELL_W, CELL_H } from './cell-k.mjs';
import { land_openings_new, land_openings } from './openings.mjs';
import { land_route_new } from './streams-route.mjs';
import { land_landmark_at } from './landmarks.mjs';
import { decor_is_lip } from './decor.mjs';
import { CONTENT_CELLS } from './content-k.mjs';
import { land_lifes } from './life.mjs';
import { land_starts_new, land_starts, land_is_start } from './hold-starts.mjs';
import { land_soft_new, land_soft } from './hold-soft.mjs';
import { hold_out_new, hold_out_clear } from './hold-out.mjs';
import { hold_head } from './hold-hash.mjs';
import { cell_list_new, cell_pics_new, cell_set_new, cell_props, cell_content, cell_covered } from './hold-cell.mjs';
import { ground_new, pools_new, bare_new, ground_count, ground_pick, pools_make } from './hold-ground.mjs';
import { place_landmark, place_spawns } from './hold-spawns.mjs';
import { find_count, place_finds } from './hold-finds.mjs';
import { place_tracks } from './hold-signs.mjs';
import { place_traces, place_strikes } from './hold-strikes.mjs';
import { PROP_CAP, POOL_CAP, CELL_TILES, FIND_KINDS, FIND_STONE, HERD_CAP, PLAN_CAP, SIGN_FIND_CAP } from './hold-k.mjs';

const MOSS_BOX = 32;   // the entries of a pool within two tiles of a moss hollow: a 5 x 5 box
const ENOUGH_FINDS = 2;

export function land_hold_new(C, D, LM, LF, CT) {
  const box = () => new Int32Array(MOSS_BOX);
  return {
    C, D, LM, LF, CT, ST: land_starts_new(), O: land_openings_new(), soft: land_soft_new(), route: land_route_new(CELL_TILES),
    ground: ground_new(), pools: pools_new(), bare: bare_new(), occ: new Uint8Array(CELL_W * CELL_H),
    trees: cell_list_new(PROP_CAP), rocks: cell_list_new(PROP_CAP), bushes: cell_list_new(PROP_CAP), hollow: cell_list_new(PROP_CAP),
    pics: cell_pics_new(), set: cell_set_new(), fp: { n: 0, x: new Int32Array(8), y: new Int32Array(8) },
    area: { x0: 0, y0: 0, w: 0, h: 0, terrain: null, lip: decor_is_lip, rec: D }, F: hold_out_new(), alt: hold_out_new(),
    seed: -1, v: 0, X: 0, Y: 0, ax: 0, ay: 0, r: 0, c: 0, G: null, land: 0, is_land: 0, x0: 0, y0: 0, w: 0, h: 0, terrain: null,
    way: null, props: null, reeds: null, h0: 0, plan: null, over: 0,
    nname: 0, name_lm: -1, name_i: 0, has_content: 0, grounds: 0,
    lm_e: -1, lm_tx: -1, lm_ty: -1, is_start: 0, nherd: 0, hd_sp: new Int32Array(HERD_CAP), hd_x: new Int32Array(HERD_CAP),
    hd_y: new Int32Array(HERD_CAP),
    use: new Int32Array(POOL_CAP), wt: new Float64Array(POOL_CAP), kw: new Float64Array(FIND_KINDS), kplan: new Int8Array(PLAN_CAP),
    nplan: 0, slot_t: new Int32Array(CONTENT_CELLS), nslot_t: 0, cup_x: box(), cup_y: box(), under_x: box(), under_y: box(),
    moss_f: new Int32Array(SIGN_FIND_CAP),
    mk_x: new Int32Array(CELL_TILES), mk_y: new Int32Array(CELL_TILES), mk_t: new Uint8Array(CELL_TILES), nmk: 0,
    mid: new Int32Array(CELL_TILES), nmid: 0, trk_to: 0,
  };
}

// The cell's numbers and the input's fields, in the record.
function cell_load(S, a) {
  S.seed = S.C.seed;
  S.v = a.v;
  S.X = a.X;
  S.Y = a.Y;
  S.ax = Math.floor(a.X / MW);
  S.ay = Math.floor(a.Y / MH);
  S.r = S.ay * ATLAS + S.ax;
  S.G = S.C.W.regions[S.r];
  S.c = (a.Y % MH) * MW + (a.X % MW);
  S.land = S.G.land[S.c];
  S.is_land = S.land !== L_WATER && S.G.island[S.c] === 0 ? 1 : 0;
  S.x0 = a.x0;
  S.y0 = a.y0;
  S.w = a.w;
  S.h = a.h;
  S.terrain = a.terrain;
  S.way = a.way;
  S.props = a.props;
  S.reeds = a.reeds;
  S.h0 = hold_head(S.seed, a.X, a.Y);
  S.area.x0 = a.x0;
  S.area.y0 = a.y0;
  S.area.w = a.w;
  S.area.h = a.h;
  S.area.terrain = a.terrain;
}

// A stone no prop's picture covers: a stone placed under a prop would be drawn under it.
function stones_uncovered(S) {
  const P = S.pools[FIND_STONE];
  let m = 0;
  for (let i = 0; i < P.n; i++) {
    if (cell_covered(S, P.x[i], P.y[i]) === 1) continue;
    P.x[m] = P.x[i];
    P.y[m] = P.y[i];
    P.wt[m++] = P.wt[i];
  }
  P.n = m;
}

// The cell's finds, spawn areas, landmark, signs, traces and strike marks on the main ground number `pick` into F.
function hold_on(S, F, pick) {
  hold_out_clear(F);
  F.grounds = S.grounds;
  ground_pick(S, pick, F);
  if (S.ground.tn === 0) return;
  pools_make(S);
  place_landmark(S, F);
  place_spawns(S, F);
  stones_uncovered(S);
  let supply = 0;
  for (let k = 0; k < FIND_KINDS; k++) supply += S.pools[k].n;
  place_finds(S, F, find_count(S, supply));
  place_tracks(S, F);
  place_traces(S, F);
  place_strikes(S, F);
}

// The land's word, or the landmark's name, as the cell's name.
function cell_name(S) {
  S.lm_e = land_landmark_at(S.C, S.LM, S.D, S.X, S.Y);
  S.nname = 1;
  S.name_lm = S.lm_e >= 0 ? S.LM.kind[S.lm_e] : -1;
  S.name_i = S.lm_e >= 0 ? S.LM.name[S.lm_e] : S.land;
}

export function land_hold(a, S) {
  cell_load(S, a);
  S.over = 0;
  land_lifes(S.C.W, S.seed, S.v, S.LF);
  land_openings(S.C, S.O, S.X, S.Y, S.area);
  land_soft(S);
  S.nname = 0;
  S.has_content = 0;
  hold_out_clear(S.F);
  if (S.is_land === 0) return;
  cell_name(S);
  cell_props(S);
  cell_content(S);
  S.has_content = 1;
  land_starts(S.C, S.ST);
  S.is_start = land_is_start(S.C, S.ST, S.X, S.Y);
  S.grounds = ground_count(S);
  hold_on(S, S.F, 0);
  for (let k = 1; k < S.grounds && S.F.nfind < ENOUGH_FINDS; k++) {
    hold_on(S, S.alt, k);
    if (S.alt.nfind > S.F.nfind) {
      const t = S.F;
      S.F = S.alt;
      S.alt = t;
    }
  }
}

export const HOLD_INNER = { x: 1, y: 1, w: CW, h: CH };
