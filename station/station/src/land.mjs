// Your land (owner 2026-12-11; design rulings of land-build-2a): the land's seed, which patch it stands on, and where each tucked-away mibi stands.
// Pure: the patch data (ui/assets/land/land-<patch>.json, made at build time by tools/land-patches) is passed in by the caller.
//   The seed is made once, at the Station's first run, and kept in the save (st.landSeed); an older save gets one the first time it is read.
//   The seed picks one of the shipped patches (LAND_PATCHES). A patch's data: { tiles: [48, 28], at, tile, classes: 28 rows of 48 letters },
//   one letter a tile: g grass, p path, r rock ground, x blocked (a boulder or trunk), w wall (a cliff: blocked too), e reeds, s shallow
//   water, d deep water, h shore.
import { seedFromText } from "../../core/base/random.mjs";

// the shipped patches, in the order the seed picks from (tools/land-patches/README.md: where each came from)
export const LAND_PATCHES = ["7-26", "1-75", "3-289", "7-98", "2-222", "6-198", "2-266", "6-199"];
// The kinds' own home grounds (land-patch-home-1), made by the patch tool; they join a land for their kind
// and are never the seed's first patch.
export const HOME_PATCHES = ["3-190", "2-11", "4-7"];

export function landSeed(st) {
  if (st.landSeed == null) st.landSeed = seedFromText("land:" + st.wid + ":" + st.at) >>> 0;
  return st.landSeed;
}
// Its name (land-name-1): st.landName once the player gave one, else the land reads "Your land"; st.landAsked is set the first
// time the namer asked.
// landWord puts the name where a spec string says "Your land" or "your land" (the place itself, never the common noun).
export const landNameOf = (st) => (typeof st.landName === "string" && st.landName ? st.landName : null);
export const landWord = (st, text) => {
  const name = landNameOf(st);
  return name && typeof text === "string" ? text.replace(/your land/gi, () => name) : text;
};
export function nameLand(st, text) { st.landAsked = true; if (text === "Your land") delete st.landName; else st.landName = text; }
export const landPatchOf = (seed) => LAND_PATCHES[(seed >>> 0) % LAND_PATCHES.length];

// More than one patch (land-patch-1): st.patches lists the patches that joined after the first, { id, kind } (the kind that came home and
// joined for them); no list is the one patch of an older save. The first patch is the seed's and belongs to the Loika (FIRST_KIND), whose
// home it is: only the other home kinds bring a patch. JOIN_ORDER is the one table of which patch joins for a kind: the kind's own home
// ground first, then the meadow patches with the most of its first liked class (the fallback if that one is already on the land).
export const FIRST_KIND = "S01";
export const JOIN_ORDER = {
  S02: ["4-7", "6-198", "2-266"],     // Untuva: the riverbank, then the meadow patches with the most open grass
  S03: ["3-190", "7-26", "3-289"],    // Tuikis: the rock field, then rock ground
  S07: ["2-11", "2-222", "3-289"],    // Azkon: the fells, then shore
};
// Every patch of the land in the order they joined: the first, then the joined ones. Each has its place (land-places-1): `cell`,
// [column, row] on the land's grid of patch places; the first patch is [0, 0], east is +column, south is +row. A patch joined before
// the places existed has none saved: it sits in the row to the east, the nth joined at [n, 0].
export const patchesOf = (st) => [
  { id: landPatchOf(landSeed(st)), kind: FIRST_KIND, cell: [0, 0] },
  ...(st.patches ?? []).map((one, at) => ({ ...one, cell: one.cell ?? [at + 1, 0] })),
];
// The free places a joining patch can take (land-places-1): the places that touch the land, east, north, west, south of the first patch
// first, then those touching the other patches, nearest the first patch first; at most `PLACES_OFFERED`. Each is { cell, side (which
// side of `by` it is on: east, north, west, south), by (the id of the patch it touches) }.
export const PLACES_OFFERED = 3;
const SIDE_STEPS = [["east", [1, 0]], ["north", [0, -1]], ["west", [-1, 0]], ["south", [0, 1]]];
export function freePlaces(st) {
  const patches = patchesOf(st), seen = new Set(patches.map((one) => one.cell.join(",")));
  const free = (one) => SIDE_STEPS.flatMap(([side, [dc, dr]]) => {
    const cell = [one.cell[0] + dc, one.cell[1] + dr], key = cell.join(",");
    if (seen.has(key)) return [];
    seen.add(key);
    return [{ cell, side, by: one.id }];
  });
  const [first, ...rest] = patches;
  const near = (one) => Math.abs(one.cell[0]) + Math.abs(one.cell[1]);
  const later = rest.flatMap(free).sort((one, two) => near(one) - near(two));   // a stable sort: ties keep the order they joined
  return [...free(first), ...later].slice(0, PLACES_OFFERED);
}
// The kind a patch belongs to (the kind it joined for; the first patch is the Loika's).
export const kindOfPatch = (st, id) => patchesOf(st).find((one) => one.id === id)?.kind ?? FIRST_KIND;
// The patch a mibi of `species` stands on: the one that joined for her kind, else the first.
export const patchFor = (st, species) => (st.patches ?? []).find((one) => one.kind === species)?.id ?? landPatchOf(landSeed(st));
// The patch that would join for `species` (null when it has none to offer, or its kind already has its own).
export const joinFor = (st, species) => (patchesOf(st).some((one) => one.kind === species)
  ? null : JOIN_ORDER[species]?.find((id) => !patchesOf(st).some((one) => one.id === id)) ?? null);
// The first of `kinds` (species of the mibis on the land) whose patch has not joined and could (null: none waits).
export const waitingKind = (st, kinds) => kinds.find((kind) => joinFor(st, kind)) ?? null;
// The land as it would be with the patch for `species` joined (st itself is not changed).
export const withJoined = (st, species, cell) => ({
  ...st, patches: [...patchesOf(st).slice(1), { id: joinFor(st, species), kind: species, cell }],
});
// The patch joins for good, at the place `cell` (a joined patch keeps its place; one saved without a place is written down as it sits).
export function joinPatch(st, species, cell) {
  const id = joinFor(st, species);
  if (id) st.patches = [...patchesOf(st).slice(1), { id, kind: species, cell }];
  return id;
}

// A landmark for a joined patch (land-landmark-1): each ground that has signed pieces offers three, `LANDMARKS[patch id]`, the one table:
// { id, file (ui/assets/land/landmarks/<file>.png: a signed piece, its foot the bottom middle), tile: [column, row] (the foot stands
// on it), foot (tiles each side of it the foot covers) }. The player picks one for good: it is saved on the patch
// (landmark: an id; the first patch's, on the land: st.landmark).
// Its tile and the tiles its foot covers are blocked for standing. A ground with no table row has no pieces and never asks;
// adding a row adds the ask there. Pieces at one tile are one spot, drawn one at a time.
export const LANDMARKS = {
  "4-7": [
    { id: "willow", file: "willow-big", tile: [21, 11], foot: 1 },
    { id: "snag", file: "drowned-snag", tile: [28, 18], foot: 0 },
    { id: "islet", file: "river-rock-islet", tile: [5, 14], foot: 1 },
  ],
  // the rock grounds: three pieces at one tile each, the ringed one shown (the three are in one spot, so one tap area serves it)
  "3-190": [
    { id: "stone", file: "standing-stone-tall", tile: [12, 5], foot: 0 },
    { id: "cairn", file: "cairn-tall", tile: [12, 5], foot: 0 },
    { id: "pine", file: "pine-great", tile: [12, 5], foot: 1 },
  ],
  "2-11": [
    { id: "arch", file: "rock-arch-big", tile: [44, 18], foot: 1 },
    { id: "cairn", file: "cairn-tall", tile: [44, 18], foot: 0 },
    { id: "pine", file: "pine-great", tile: [44, 18], foot: 1 },
  ],
  // the meadow patches: a hollow tree, a reed bank (on the bank) and a waystone, each at one tile of its own
  "1-75": [
    { id: "hollow", file: "hollow-tree", tile: [22, 11], foot: 1 },
    { id: "reeds", file: "reed-bank", tile: [9, 11], foot: 0 },
    { id: "waystone", file: "standing-stone-tall", tile: [31, 8], foot: 0 },
  ],
  "2-222": [
    { id: "hollow", file: "hollow-tree", tile: [34, 4], foot: 1 },
    { id: "reeds", file: "reed-bank", tile: [36, 13], foot: 0 },
    { id: "waystone", file: "standing-stone-tall", tile: [25, 10], foot: 0 },
  ],
  "2-266": [
    { id: "hollow", file: "hollow-tree", tile: [19, 7], foot: 1 },
    { id: "reeds", file: "reed-bank", tile: [15, 12], foot: 0 },
    { id: "waystone", file: "standing-stone-tall", tile: [31, 12], foot: 0 },
  ],
  "3-289": [
    { id: "hollow", file: "hollow-tree", tile: [23, 10], foot: 1 },
    { id: "reeds", file: "reed-bank", tile: [10, 16], foot: 0 },
    { id: "waystone", file: "standing-stone-tall", tile: [9, 6], foot: 0 },
  ],
  "6-198": [
    { id: "hollow", file: "hollow-tree", tile: [26, 13], foot: 1 },
    { id: "reeds", file: "reed-bank", tile: [36, 12], foot: 0 },
    { id: "waystone", file: "standing-stone-tall", tile: [17, 11], foot: 0 },
  ],
  "6-199": [
    { id: "hollow", file: "hollow-tree", tile: [25, 20], foot: 1 },
    { id: "reeds", file: "reed-bank", tile: [12, 12], foot: 0 },
    { id: "waystone", file: "standing-stone-tall", tile: [21, 9], foot: 0 },
  ],
  "7-26": [
    { id: "hollow", file: "hollow-tree", tile: [4, 4], foot: 1 },
    { id: "reeds", file: "reed-bank", tile: [27, 4], foot: 0 },
    { id: "waystone", file: "standing-stone-tall", tile: [23, 13], foot: 0 },
  ],
  "7-98": [
    { id: "hollow", file: "hollow-tree", tile: [29, 10], foot: 1 },
    { id: "reeds", file: "reed-bank", tile: [34, 14], foot: 0 },
    { id: "waystone", file: "standing-stone-tall", tile: [19, 10], foot: 0 },
  ],
};
// The first patch is not in st.patches (it never joins): its pick is kept on the land itself, st.landmark.
const isFirst = (st, id) => id === landPatchOf(landSeed(st));
export const landmarkOf = (st, id) => {
  const saved = isFirst(st, id) ? st.landmark : (st.patches ?? []).find((one) => one.id === id)?.landmark;
  return LANDMARKS[id]?.find((one) => one.id === saved) ?? null;
};
// The oldest patch of the land whose ground has pieces and which has none picked (null: nothing to ask).
export const landmarkWaiting = (st) => patchesOf(st).find((one) => LANDMARKS[one.id] && !landmarkOf(st, one.id))?.id ?? null;
// The land with `mark` picked on the patch `id` (st itself is not changed).
export const withLandmark = (st, id, mark) => (isFirst(st, id) ? { ...st, landmark: mark.id } : {
  ...st, patches: (st.patches ?? []).map((one) => (one.id === id ? { ...one, landmark: mark.id } : one)),
});
export function setLandmark(st, id, mark) {
  if (isFirst(st, id)) { st.landmark = mark.id; return; }
  const one = (st.patches ?? []).find((patch) => patch.id === id);
  if (one) one.landmark = mark.id;
}
// Where the diary says she is when her favourite spot is written: { patch, home (a home ground), mark (the picked landmark's id when she
// stands within NEAR_MARK tiles of it) } at her tile (x, y).
const NEAR_MARK = 2;
export function spotWhere(st, id, x, y) {
  const mark = landmarkOf(st, id), [column, row] = mark?.tile ?? [];
  const near = mark && Math.abs(Math.floor(x) - column) <= NEAR_MARK && Math.abs(Math.floor(y) - row) <= NEAR_MARK;
  return { patch: id, home: HOME_PATCHES.includes(id), mark: near ? mark.id : null };
}
// The patch's rows with the landmark's tiles blocked ("x"); the patch itself when it has none. Made once for each patch and landmark.
const BLOCKED = new WeakMap();
export function standingPatch(st, id, patch) {
  const mark = landmarkOf(st, id); if (!mark) return patch;
  let by = BLOCKED.get(patch.classes); if (!by) BLOCKED.set(patch.classes, by = new Map());
  if (!by.has(mark.id)) {
    const [column, row] = mark.tile, rows = patch.classes.slice();
    rows[row] = [...rows[row]].map((letter, at) => (Math.abs(at - column) <= mark.foot ? "x" : letter)).join("");
    by.set(mark.id, { ...patch, classes: rows });
  }
  return by.get(mark.id);
}

// Where a kind likes to stand, most liked first (the kind's own word to editorial: a first rule, not a spec). The seed of the mibi chooses
// among the first four present classes, the most liked the most often (4, 3, 2, 1 parts); never on a blocked tile and never on deep water.
export const LIKES = {
  S01: ["e", "s", "h", "g"],   // Loika: reeds, shallow water, shore, then grass
  S02: ["g", "h", "p", "s"],   // Untuva: open grass, shore, path, then the shallows
  S03: ["r", "p", "g", "h"],   // Tuikis: rock ground (the rock field is home), the old path, grass, shore
  S07: ["r", "h", "p", "g", "s"],   // Azkon: rock ground first (the fells, 2-11, are her own ground), then shore, path, grass, the shallows
  S08: ["g", "p", "h", "s"],   // Rupar: open grass, path, shore, then the shallows (a room with grass and a path is home to her)
  S12: ["g", "h", "p"],   // Peplos: open grass, shore, path; no reeds, no water (a room with grass and shore is home to her)
  S17: ["e", "p", "g", "h"],   // Wickle: reeds, path, grass, shore (the reed room is home to her)
  S20: ["p", "h", "r", "g"],   // Tuliko: path, shore, rock, grass (a room with a path and a shore is home to her)
};
// She stands on ground she can stand on: rock ground is stone; blocked ("x", "w") and deep water are not.
const STAND = new Set(["g", "p", "r", "e", "s", "h"]);
const LAND = new Set(["g", "p", "r", "e", "h"]);   // what a shallow tile must touch for her to stand in it: she wades one tile in from the bank
const EDGE = 2;   // tiles clear of the patch's edge on every side: nobody in the mist or with her head in the top bar
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];

const mix = (seed, salt) => {
  let hash = (seed ^ Math.imul(salt + 0x9e3779b9, 0x85ebca6b)) >>> 0;
  hash = Math.imul(hash ^ (hash >>> 15), 0x2c1b3c6d) >>> 0; hash = Math.imul(hash ^ (hash >>> 12), 0x297a2d39) >>> 0;
  return (hash ^ (hash >>> 15)) >>> 0;
};

// can she stand on the tile (x, y) of the rows: ground she can stand on, two tiles in from the edge, and a shallow tile only beside land
function standable(rows, x, y) {
  if (x < EDGE || y < EDGE || x >= rows[0].length - EDGE || y >= rows.length - EDGE) return false;
  const letter = rows[y][x];
  if (!STAND.has(letter)) return false;
  return letter !== "s" || SIDES.some(([dx, dy]) => LAND.has(rows[y + dy][x + dx]));
}

// every tile she can stand on, by class: { g: [[x, y], ...], ... }
const BY_CLASS = new WeakMap();   // a patch's rows are fixed: its standing tiles are found once
function tilesByClass(rows) {
  let tiles = BY_CLASS.get(rows); if (tiles) return tiles;
  tiles = {};
  rows.forEach((row, y) => [...row].forEach((letter, x) => { if (standable(rows, x, y)) (tiles[letter] ??= []).push([x, y]); }));
  BY_CLASS.set(rows, tiles);
  return tiles;
}

// the first of the kind's liked classes (4, 3, 2, 1 parts, the most liked the most often), chosen by her seed
function firstLiked(order, gs) {
  const weights = order.map((_, rank) => Math.max(1, 4 - rank)), total = weights.reduce((sum, weight) => sum + weight, 0);
  let pick = mix(gs >>> 0, 1) % total, first = 0;
  while (pick >= weights[first]) { pick -= weights[first]; first++; }
  return first;
}

// a free tile of the list from where her seed starts; with `shared` a taken one will do
function freeTile(list, gs, taken, shared) {
  const start = mix(gs >>> 0, 2) % list.length;
  for (let step = 0; step < list.length; step++) {
    const [x, y] = list[(start + step) % list.length];
    if (shared || !taken.has(x + "," + y)) return [x, y];
  }
  return null;
}

// The tile she stands on: { x, y, c, shared } in patch tiles (stand at x + 0.5, y + 0.5). Stable: the same patch, kind, her seed and the tiles
// taken give the same tile. `taken` is a Set of "x,y" the earlier mibis hold; the caller adds the answer. When the land is crowded (every
// liked tile taken) she shares a tile of her class: `shared` is true.
export function spotOf(patch, species, gs, taken = new Set()) {
  const tiles = tilesByClass(patch.classes), liked = (LIKES[species] ?? LIKES.S01).filter((letter) => tiles[letter]);
  const order = liked.length ? liked : Object.keys(tiles);   // a patch with none of her likes: any standing ground
  if (!order.length) return null;
  const first = firstLiked(order, gs), others = Object.keys(tiles).filter((letter) => !order.includes(letter));
  const rotated = order.map((_, step) => order[(first + step) % order.length]);
  // free tiles first, on every class (liked ones first): no two on one tile while one is left; then she shares a liked tile
  for (const [classes, shared] of [[[...rotated, ...others], false], [rotated, true]]) {
    for (const letter of classes) {
      const at = freeTile(tiles[letter], gs, taken, shared);
      if (at) return { x: at[0], y: at[1], c: letter, shared };
    }
  }
  return null;
}

// Where she walks next in the close view (land-follow-1): from the tile `from` ([x, y]) over standing ground, four ways a step, to a
// tile of ground her kind likes at least `MIN_WALK` and at most `MAX_WALK` steps away; her seed and `count` (how many places she
// has gone to) pick it: first the ground (the kind's likes, 4, 3, 2, 1 parts as firstLiked), then a tile of it.
// Returns { path: [[x, y], ...] (the tiles after `from`, the last the place), c: its ground letter }, or null when she has nowhere to go.
const MIN_WALK = 3, MAX_WALK = 14;

// The standing tiles one step from the ring that are new: each is entered in `seen` with the tile it came from.
function widen(rows, ring, seen) {
  const next = [];
  for (const [x, y] of ring) for (const [dx, dy] of SIDES) {
    const nx = x + dx, ny = y + dy, key = nx + "," + ny;
    if (seen.has(key) || !standable(rows, nx, ny)) continue;
    seen.set(key, x + "," + y); next.push([nx, ny]);
  }
  return next;
}

// Every standing tile within MAX_WALK steps: `seen` maps a tile to the tile it was reached from, `found` lists the liked ones.
function reachFrom(rows, from, liked) {
  const seen = new Map([[from[0] + "," + from[1], null]]), found = [];
  let ring = [from];
  for (let steps = 1; steps <= MAX_WALK && ring.length; steps++) {
    ring = widen(rows, ring, seen);
    if (steps >= MIN_WALK) found.push(...ring.filter(([x, y]) => liked.has(rows[y][x])));
  }
  return { seen, found };
}

// The ground she goes to: a liked letter that has a tile found, the more liked the likelier.
function groundOf(likes, rows, found, gs, count) {
  const grounds = likes.filter((letter) => found.some(([x, y]) => rows[y][x] === letter));
  const weights = grounds.map((letter) => Math.max(1, 4 - likes.indexOf(letter)));
  let pick = mix(gs >>> 0, 200 + count) % weights.reduce((sum, weight) => sum + weight, 0), at = 0;
  while (pick >= weights[at]) { pick -= weights[at]; at++; }
  return grounds[at];
}

export function walkNext(patch, species, gs, from, count) {
  const rows = patch.classes, likes = (LIKES[species] ?? LIKES.S01);
  const { seen, found } = reachFrom(rows, from, new Set(likes));
  if (!found.length) return null;
  const ground = groundOf(likes, rows, found, gs, count);
  const here = found.filter(([x, y]) => rows[y][x] === ground), [x, y] = here[mix(gs >>> 0, 100 + count) % here.length], path = [];
  for (let key = x + "," + y; key; key = seen.get(key)) { const [px, py] = key.split(",").map(Number); path.unshift([px, py]); }
  path.shift();   // the tile she is on
  return { path, c: rows[y][x] };
}

// The tile to lie on among the dry tiles of one ring: one with no water straight north of it (a curl just south of the water is drawn up
// over the bank), then ground her kind likes, then the first.
function lieOn(rows, likes, tiles) {
  const clear = tiles.filter(([x, y]) => !"sw".includes(rows[y - 1]?.[x] ?? "g")), pool = clear.length ? clear : tiles;
  return pool.find(([x, y]) => likes.includes(rows[y][x])) ?? pool[0];
}

// Where she lies down (land-asleep-1): the tile she stands on, or when it is shallow water the nearest dry standing tile, by `lieOn` among
// those as near. `from` is [x, y]; the same tile when it is dry (or when no dry one is near). A tile in `taken` ("x,y") has another mibi
// on it: she passes it by while a free dry one is near.
export function dryNear(patch, species, from, taken = new Set()) {
  const rows = patch.classes, likes = LIKES[species] ?? LIKES.S01;
  if (rows[from[1]]?.[from[0]] !== "s") return from;
  const seen = new Map([[from[0] + "," + from[1], null]]);
  let shared = null;   // the nearest dry one, somebody on it or not
  for (let ring = [from], steps = 1; steps <= MAX_WALK && ring.length; steps++) {
    ring = widen(rows, ring, seen);
    const dry = ring.filter(([x, y]) => rows[y][x] !== "s"), free = dry.filter(([x, y]) => !taken.has(x + "," + y));
    if (free.length) return lieOn(rows, likes, free);
    shared ??= dry.length ? lieOn(rows, likes, dry) : null;
  }
  return shared ?? from;
}
