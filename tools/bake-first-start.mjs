// Picks, for each of the 48 seeds, which of the five start places a new game's start map stands on first (src/data/first-start.mjs).
// The place is the one with the home kinds nearest, read from the baked land: for each offered start, the moves inside the first
// Probe reach (data/fit.mjs TIER_RANGE[1]) to the nearest Loika, Untuva, Peplos and Rupar (none reachable counts NONE); the best
// start is, in order: (a) the smaller of the larger of the Loika and Untuva distances; (b) then the nearest Loika;
// (c) then the nearest Untuva; (d) then the nearest Peplos; (e) then the nearest Rupar; (f) then the lowest index. (The first hour is the
// Loika's and the Untuva's: the Peplos and the Rupar keep off the start, so they only break a tie; the Tuikis lives in the Cliffs.)
// usage: node tools/bake-first-start.mjs [land dir]     writes src/data/first-start.mjs; src/data/first-start.test.mjs reads its compute
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SET_SEEDS, SET_LAND_VERSION } from '../src/data/sets.mjs';
import { place_new, place_view, PLACE_VIEW_OK } from '../src/store/place.mjs';
import { level_make } from '../src/store/level.mjs';
import { tiles_load } from '../src/store/tiles.mjs';
import { edge_side_open } from '../src/state/edge.mjs';
import { realm_neighbour, realm_cheb } from '../src/state/realm.mjs';
import { MAP_CELLS } from '../src/data/expedition.mjs';
import { DIR_COUNT } from '../src/data/walk.mjs';
import { TIER_RANGE } from '../src/data/fit.mjs';

export const NONE = 9;
const KIND_LOIKA = 0, KIND_UNTUVA = 2, KIND_PEPLOS = 11, KIND_RUPAR = 7;
const root = fileURLToPath(new URL('..', import.meta.url));
const bin = (path) => new Uint8Array(readFileSync(path));
const json = (path) => JSON.parse(readFileSync(path, 'utf8'));

// The level of each place of a seed, read when asked for: null for a cell the seed holds no place in.
function levels_of(dir, man, tiles) {
  const held = new Set(Object.keys(man.places).map((id) => man.places[id].cell));
  const lv = new Array(MAP_CELLS).fill(undefined);
  return (cell) => {
    if (lv[cell] !== undefined) return lv[cell];
    lv[cell] = null;
    if (held.has(cell)) {
      const place = place_new();
      if (place_view(bin(dir + 'places/' + cell + '.bin'), place) !== PLACE_VIEW_OK) throw new Error('place ' + dir + cell);
      lv[cell] = level_make(place, tiles.set.blocked);
    }
    return lv[cell];
  };
}

// The moves from `start` to each cell inside `range` of it, walking only through open edges; -1 for a cell not reached.
function reach_from(level, start, range) {
  const dist = new Int16Array(MAP_CELLS).fill(-1);
  dist[start] = 0;
  const queue = [start];
  for (let at = 0; at < queue.length; at++) {
    const here = queue[at];
    for (let dir = 0; dir < DIR_COUNT; dir++) {
      const to = realm_neighbour(here, dir);
      if (to < 0 || dist[to] >= 0 || realm_cheb(to, start) > range) continue;
      const from = level(here), into = level(to);
      if (from === null || into === null || !edge_side_open(from, into, dir)) continue;
      dist[to] = dist[here] + 1;
      queue.push(to);
    }
  }
  return dist;
}

// The creatures of each kind standing in each place, not in a cave (spawn.mjs takes only those).
function standing_of(roam, kinds) {
  const at = {};
  for (const kind of kinds) at[kind] = new Int16Array(MAP_CELLS);
  for (const [, kind, cell, cave] of roam.cr) if (cave === 0 && at[kind]) at[kind][cell]++;
  return at;
}

// The order: smaller is better in each of the five, compared one after the other; the lowest index wins a tie.
function order_key(pick) {
  return [Math.max(pick.loika, pick.untuva), pick.loika, pick.untuva, pick.peplos, pick.rupar];
}

function best_of(starts) {
  let best = 0;
  for (let i = 1; i < starts.length; i++) {
    const x = order_key(starts[i]), y = order_key(starts[best]);
    const j = x.findIndex((value, at) => value !== y[at]);
    if (j >= 0 && x[j] < y[j]) best = i;
  }
  return best;
}

// One seed: every offered start with its distances { cell, loika, untuva, peplos, rupar } and the index the order picks.
export function first_start_of(land, seed, tiles) {
  const dir = `${land}/${SET_LAND_VERSION}/seeds/${seed}/`;
  const realm = json(dir + 'realm.json');
  const level = levels_of(dir, json(dir + 'creatures.json'), tiles);
  const at = standing_of(json(dir + 'roam.json'), [KIND_LOIKA, KIND_UNTUVA, KIND_PEPLOS, KIND_RUPAR]);
  const starts = realm.start_places.map((cell) => {
    const dist = reach_from(level, cell, TIER_RANGE[1]);
    const near = (kind) => {
      let nearest = NONE;
      for (let here = 0; here < MAP_CELLS; here++) if (at[kind][here] > 0 && dist[here] >= 0 && dist[here] < nearest) nearest = dist[here];
      return nearest;
    };
    return { cell, loika: near(KIND_LOIKA), untuva: near(KIND_UNTUVA), peplos: near(KIND_PEPLOS), rupar: near(KIND_RUPAR) };
  });
  return { seed, best: best_of(starts), starts };
}

export function first_start_all(land) {
  const tiles = tiles_load(bin(root + 'baked/pack/tiles.pack'));
  if (tiles.err !== 0) throw new Error('tiles ' + tiles.err);
  return SET_SEEDS.map((seed) => first_start_of(land, seed, tiles));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const all = first_start_all(process.argv[2] || root + 'baked/land');
  const out = [
    '// Which of a seed\'s offered start places a new game\'s start map stands on first: the one with the home kinds nearest.',
    '// Written by tools/bake-first-start.mjs from the baked land (the order is there); never edited by hand.',
    '// The player may move the cursor. One index into the realm\'s start places for each seed of SET_SEEDS, in its order.',
    'export const FIRST_START = [',
    ...[0, 16, 32].map((from) => '  ' + all.slice(from, from + 16).map((row) => row.best).join(', ') + ','),
    '];',
    ''
  ];
  writeFileSync(root + 'src/data/first-start.mjs', out.join('\n'));
  for (const row of all) {
    const pick = row.starts[row.best];
    const dist = [pick.loika, pick.untuva, pick.peplos, pick.rupar].join('/');
    console.log(row.seed, 'old', row.starts[0].cell, 'new', pick.cell, 'L/U/P/R', dist);
  }
}
