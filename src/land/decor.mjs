// The decor of the world (the reference's gen7/decor.mjs `createDecor`): props, decals, reed banks and reed clumps of any rectangle of
// tiles, and the Hollow Tree's sites, each a function of the realm seed and a
// WORLD tile position, never of a cell. The reference's one closure of 555 lines is a record D and named functions of it; its memo Maps
// are caches of fixed slots that never change an answer.
//
// The land record `L` is five readers, each a named function with one record (rule 4) that the caller owns:
//   L.t(L.rec, x, y)            the terrain value of a world tile (outside the map: thicket)
//   L.g(L.rec, x, y)            the ground a tile stands on: a raised tile's top, else its terrain
//   L.biome(L.rec, x, y)        the biome's number (its place in the rules' biome list), -1 for one the rules do not list
//   L.mask(L.rec, x, y)         the places' rings: 0 free, 1 nothing tall, 2 nothing at all
//   L.ways(L.rec, x, y, out)    the way ups that can reach the tile (a superset of the ones that matter is allowed): into out { n, x,
// y, w, h } (Int32Arrays of 64); answers n
// and the data: L.w, L.h (world tiles), L.nslots and the atlas slots by number: L.sax, L.say (the slot's place), L.sbiome (its biome's
// number), L.sx0, L.sy0, L.sx1, L.sy1 (its tiles, inclusive).
//
// What other modules of the reference call, as functions of the record D (the reference's D.<name>): propsIn = decor_props_in, decalsIn
// = decor_decals_in, reedsIn = decor_reeds_in, reedClumpsIn =
// decor_reed_clumps_in, hollowSiteOf = decor_hollow_site_of, hollowReach = decor_hollow_reach, hollowSitesIn = decor_hollow_sites_in,
// hollowSlots = decor_hollow_slots, footprint = decor_footprint, isLip = decor_is_lip
// (all in places.mjs, place.mjs, hold.mjs, landmarks.mjs, slices.mjs); the rest of what createDecor returned (stands, free, flags,
// plain, grassTile, memberOf, shoreCorner) is here too, for the checker.
import { simplex_field } from './simplex.mjs';
import { FAM_N } from './decor-k.mjs';
import { class_make, flags_of, plain_of, lip_of } from './decor-class.mjs';
import { lmk_make } from './decor-landmark.mjs';
import { hollow_make, hollow_site_of, hollow_reach, hollow_sites_in, hollow_slots } from './decor-hollow.mjs';
import { seeds_make, seed_new } from './decor-seeds.mjs';
import { groves_make, member_of, earlier } from './decor-groves.mjs';
import { stands, pocket_make } from './decor-stands.mjs';
import { shrubs_make } from './decor-shrubs.mjs';
import { ground_make } from './decor-ground.mjs';
import { decals_make } from './decor-decals.mjs';
import { scatter_make, grass_tile } from './decor-scatter.mjs';
import { props_in, decals_in, reeds_in, reed_clumps_in, footprint, shore_corner, props_list, raw_clumps_list,
    banks_list } from './decor-out.mjs';

const WAYS_CAP = 64;
const LIST_CAP = 32768;
const SEEN_CAP = 8192;
const SITES_CAP = 64;
const LMK_SITES_CAP = 8;
const BASE_CAP = 512;   // the props of a landmark's keep-off boxes, with the pin's own decor
const FOOT_CAP = 8;   // the tiles a prop stands on: the Hollow Tree's eight

// The ways record the land's `ways` reader fills.
export function ways_new() {
  return { n: 0, x: new Int32Array(WAYS_CAP), y: new Int32Array(WAYS_CAP), w: new Int32Array(WAYS_CAP), h: new Int32Array(WAYS_CAP) };
}

// A record to be made into a decor by land_decor_make.
export function decor_new() {
  return {};
}

// The sites of a hollow site list.
export function sites_list() {
  return { n: 0, x: new Int32Array(SITES_CAP), y: new Int32Array(SITES_CAP), ax: new Int32Array(SITES_CAP), ay: new Int32Array(SITES_CAP) };
}

// The slots of the Woods list.
export function slots_list() {
  return { n: 0, ax: new Int32Array(SITES_CAP), ay: new Int32Array(SITES_CAP) };
}

// Makes the decor of the realm seed on the land L with the rules R (decor_rules) into the record `out` (decor_new); answers out.
export function land_decor_make(seed, L, R, out) {
  out.seed = seed;
  out.L = L;
  out.R = R;
  out.nG = simplex_field(seed, 'g3-grove', R.gv.scale, 0, R.gv.octaves);
  out.scField = simplex_field(seed, 'g3-meadow', 1 / R.md.noiseScale, 0, R.md.octaves);
  out.cls = class_make(L, R);
  out.near = ways_new();
  out.hollow = hollow_make(L.nslots);
  out.lmk = lmk_make(L.nslots);
  out.cellTaken = null;
  out.seeds = [];
  out.own = [];
  for (let f = 0; f < FAM_N; f++) {
    out.seeds.push(seeds_make());
    out.own.push(seed_new());
  }
  out.groves = groves_make();
  out.pocket = pocket_make();
  out.shrubs = shrubs_make(R);
  out.ground = ground_make();
  out.dec = decals_make();
  out.sc = scatter_make();
  out.seen = { n: 0, k: new Float64Array(SEEN_CAP) };
  out.pwork = props_list(LIST_CAP);
  out.pwork2 = props_list(LIST_CAP);
  out.pidx = new Int32Array(LIST_CAP);
  out.ptmp = new Int32Array(LIST_CAP);
  out.pkey = { x: out.pwork.x, y: out.pwork.y, kind: out.pwork.kind, rank: R.rank };
  out.fp = { n: 0, x: new Int32Array(FOOT_CAP), y: new Int32Array(FOOT_CAP) };
  out.sites = sites_list();
  out.lmkSites = {
    count: 0, left: 0, top: 0, right: 0, bottom: 0,
    kind: new Int32Array(LMK_SITES_CAP), x: new Int32Array(LMK_SITES_CAP), y: new Int32Array(LMK_SITES_CAP),
  };
  out.banks = banks_list(4096);
  out.rawClumps = raw_clumps_list(4096);
  out.probe = props_list(BASE_CAP);
  out.base = null;
  out.baseIn = decor_base_props;
  return out;
}

// The props the decor of the same land would make with no landmark at all (the pin's own), of the box: into decor.probe. A site is chosen
// where this has none in its keep-off boxes, so a landmark moves no other prop. Made once, on a decor of its own: the caches of
// the land's decor never see a landmark.
export function decor_base_props(decor, x0, y0, x1, y1) {
  if (decor.base === null) decor.base = land_decor_make(decor.seed, decor.L, decor.R, { lmkOff: true });
  props_in(decor.base, x0, y0, x1, y1, decor.probe);
}

// A tile a family could take: it may stand and no earlier family holds it (what the table's density is counted on).
export function decor_free(D, fi, x, y) {
  return stands(D, fi, x, y, true) && !earlier(D, fi, x, y);
}

export {
  props_in as decor_props_in, decals_in as decor_decals_in, reeds_in as decor_reeds_in, reed_clumps_in as decor_reed_clumps_in,
      footprint as decor_footprint, shore_corner as decor_shore_corner,
  hollow_site_of as decor_hollow_site_of, hollow_reach as decor_hollow_reach, hollow_sites_in as decor_hollow_sites_in,
      hollow_slots as decor_hollow_slots,
  lip_of as decor_is_lip, flags_of as decor_flags, plain_of as decor_plain, stands as decor_stands, grass_tile as decor_grass_tile,
      member_of as decor_member_of,
};
