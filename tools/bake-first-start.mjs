// Picks, for each of the 48 seeds, which of the five start places a new game's start map stands on first (src/data/first-start.mjs).
// The place is the one with the home kinds nearest, read from the baked land: for each offered start, the moves inside the first
// Probe reach (data/fit.mjs TIER_RANGE[1]) to the nearest Loika, Tuikis, Untuva and Azkon (none reachable counts NONE); the best
// start is, in order: (a) the smallest of the largest of the Loika, Tuikis and Untuva distances; (b) then the nearest Loika;
// (c) then the smallest sum of the Tuikis and Untuva distances; (d) then the nearest Azkon; (e) then the lowest index.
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
const KIND_LOIKA = 0, KIND_TUIKIS = 1, KIND_UNTUVA = 2, KIND_AZKON = 6;
const root = fileURLToPath(new URL('..', import.meta.url));
const bin = (p) => new Uint8Array(readFileSync(p));
const json = (p) => JSON.parse(readFileSync(p, 'utf8'));

// One seed: every offered start with its distances { cell, l, t, u, a } and the index the order picks.
export function first_start_of(land, seed, tiles) {
  const dir = `${land}/${SET_LAND_VERSION}/seeds/${seed}/`;
  const realm = json(dir + 'realm.json');
  const man = json(dir + 'creatures.json');
  const roam = json(dir + 'roam.json');
  const range = TIER_RANGE[1];
  const cell_of = {};
  for (const id of Object.keys(man.places)) cell_of[man.places[id].cell] = 1;
  const lv = new Array(MAP_CELLS).fill(undefined);
  const level = (cell) => {
    if (lv[cell] !== undefined) return lv[cell];
    lv[cell] = null;
    if (cell_of[cell] === 1) {
      const place = place_new();
      if (place_view(bin(dir + 'places/' + cell + '.bin'), place) !== PLACE_VIEW_OK) throw new Error('place ' + seed + '/' + cell);
      lv[cell] = level_make(place, tiles.set.blocked);
    }
    return lv[cell];
  };
  const kinds = [KIND_LOIKA, KIND_TUIKIS, KIND_UNTUVA, KIND_AZKON];
  const at = {};
  for (const k of kinds) at[k] = new Int16Array(MAP_CELLS);
  // not in a cave: spawn.mjs takes only those
  for (const [, kind, cell, cave] of roam.cr) if (cave === 0 && at[kind]) at[kind][cell]++;
  const starts = realm.start_places.map((start) => {
    const d = new Int16Array(MAP_CELLS).fill(-1);
    d[start] = 0;
    const q = [start];
    for (let h = 0; h < q.length; h++) {
      const c = q[h];
      for (let dir = 0; dir < DIR_COUNT; dir++) {
        const to = realm_neighbour(c, dir);
        if (to < 0 || d[to] >= 0 || realm_cheb(to, start) > range) continue;
        const a = level(c), b = level(to);
        if (a === null || b === null || !edge_side_open(a, b, dir)) continue;
        d[to] = d[c] + 1;
        q.push(to);
      }
    }
    const near = (k) => {
      let n = NONE;
      for (let c = 0; c < MAP_CELLS; c++) if (at[k][c] > 0 && d[c] >= 0 && d[c] < n) n = d[c];
      return n;
    };
    return { cell: start, l: near(KIND_LOIKA), t: near(KIND_TUIKIS), u: near(KIND_UNTUVA), a: near(KIND_AZKON) };
  });
  const key = (s) => [Math.max(s.l, s.t, s.u), s.l, s.t + s.u, s.a];
  let best = 0;
  for (let i = 1; i < starts.length; i++) {
    const x = key(starts[i]), y = key(starts[best]);
    for (let j = 0; j < 4; j++) { if (x[j] !== y[j]) { if (x[j] < y[j]) best = i; break; } }
  }
  return { seed, best, starts };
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
    ...[0, 16, 32].map((from) => '  ' + all.slice(from, from + 16).map((r) => r.best).join(', ') + ','),
    '];',
    ''
  ];
  writeFileSync(root + 'src/data/first-start.mjs', out.join('\n'));
  for (const r of all) {
    const s = r.starts[r.best];
    console.log(r.seed, 'old', r.starts[0].cell, 'new', s.cell, 'L/T/U/A', [s.l, s.t, s.u, s.a].join('/'));
  }
}
