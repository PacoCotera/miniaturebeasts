// Your land (owner 2026-12-11; design rulings of land-build-2a): the land's seed, which patch it stands on, and where each tucked-away mibi stands.
// Pure: the patch data (ui/assets/land/land-<patch>.json, made at build time by tools/land-patches) is passed in by the caller.
//   The seed is made once, at the Station's first run, and kept in the save (st.landSeed); an older save gets one the first time it is read.
//   The seed picks one of the shipped patches (LAND_PATCHES). A patch's data: { tiles: [48, 28], at, tile, classes: 28 rows of 48 letters },
//   one letter a tile: g grass, p path, r rock ground, x blocked (a boulder, trunk or cliff), e reeds, s shallow water, d deep water, h shore.
import { seedFromText } from "../../core/base/random.mjs";

// the shipped patches, in the order the seed picks from (tools/land-patches/README.md: where each came from)
export const LAND_PATCHES = ["7-26", "3-115", "3-289", "1-195", "2-222", "3-196", "4-68", "3-147"];

export function landSeed(st) {
  if (st.landSeed == null) st.landSeed = seedFromText("land:" + st.wid + ":" + st.at) >>> 0;
  return st.landSeed;
}
export const landPatchOf = (seed) => LAND_PATCHES[(seed >>> 0) % LAND_PATCHES.length];

// Where a kind likes to stand, most liked first (the kind's own word to editorial: a first rule, not a spec). The seed of the mibi chooses
// among the first four present classes, the most liked the most often (4, 3, 2, 1 parts); never on a blocked tile and never on deep water.
export const LIKES = {
  S01: ["e", "s", "h", "g"],   // Loika: reeds, shallow water, shore, then grass
  S02: ["g", "h", "p", "s"],   // Untuva: open grass, shore, path, then the shallows
  S03: ["r", "p", "g", "h"],   // Tuikis: rock ground (the rock field is home), the old path, grass, shore
  S07: ["h", "p", "g", "s"],   // Azkon: shore, path, grass, then the shallows
};
const STAND = new Set(["g", "p", "r", "e", "s", "h"]);   // rock ground is stone she can stand on; "x" and deep water are not

const mix = (a, b) => { let h = (a ^ Math.imul(b + 0x9e3779b9, 0x85ebca6b)) >>> 0; h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0; h = Math.imul(h ^ (h >>> 12), 0x297a2d39) >>> 0; return (h ^ (h >>> 15)) >>> 0; };

// The tile she stands on: [x, y, class] in patch tiles (stand at x + 0.5, y + 0.5). Stable: the same patch, kind, her seed and the tiles taken
// give the same tile. `taken` is a Set of "x,y" the earlier mibis hold; the caller adds the answer. When the land is crowded (every liked
// tile taken) she shares a tile of her class: `shared` is true.
export function spotOf(patch, species, gs, taken = new Set()) {
  const likes = (LIKES[species] ?? LIKES.S01).filter((c) => patch.classes.some((row) => row.includes(c)));
  const tiles = {};
  patch.classes.forEach((row, y) => [...row].forEach((c, x) => { if (STAND.has(c)) (tiles[c] ??= []).push([x, y]); }));
  const order = likes.length ? likes : Object.keys(tiles);   // a patch with none of her likes: any standing ground
  if (!order.length) return null;
  const weights = order.map((_, i) => Math.max(1, 4 - i)), total = weights.reduce((a, b) => a + b, 0);
  let pick = mix(gs >>> 0, 1) % total, first = 0;
  while (pick >= weights[first]) { pick -= weights[first]; first++; }
  for (const shared of [false, true]) {
    for (let k = 0; k < order.length; k++) {
      const c = order[(first + k) % order.length], list = tiles[c] ?? [];
      if (!list.length) continue;
      const start = mix(gs >>> 0, 2) % list.length;
      for (let j = 0; j < list.length; j++) {
        const [x, y] = list[(start + j) % list.length];
        if (shared || !taken.has(x + "," + y)) return { x, y, c, shared };
      }
    }
  }
  return null;
}
