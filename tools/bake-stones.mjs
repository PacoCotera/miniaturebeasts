// Bakes each seed's stones once, from the place records already baked (no reference run): baked/land/<version>/seeds/<seed>/stones.json. The warm choice at a set-out reads the stones of every place of the reach,
// and the game holds only the places near him, so the far places' stones are read from here (state/stones.mjs). For each cell that has a stone in any fit: the place's width and height (the sun's choice counts
// say which sides are shut), the table that picks a fit from a set of shut sides (the record's fit_by), and for each fit its stones as [number, x, y, made charge].
// The places are read as the game reads them: places/<cell>.bin through place_view (docs/place-format-2.md).
//   node tools/bake-stones.mjs [seed ...]     no seeds: all the set's seeds
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { SET_SEEDS, SET_LAND_VERSION } from '../src/data/sets.mjs';
import { FEAT_STONE } from '../src/data/pieces.mjs';
import { place_new, place_view, PLACE_VIEW_OK } from '../src/store/place.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const BAKED = process.env.MB_LAND_ROOT || join(ROOT, 'baked');

// The stones of a fit of the record: [number, x, y, charge] in the fit's order.
function stones_of(fit) {
  const out = [];
  for (let s = 0; s < fit.feat_n; s++) if (fit.feat_kind[s] === FEAT_STONE) out.push([fit.feat_id[s], fit.feat_x[s], fit.feat_y[s], fit.feat_ch[s]]);
  return out;
}

export function bake_seed(seed) {
  const dir = join(BAKED, 'land', SET_LAND_VERSION, 'seeds', String(seed));
  const man = JSON.parse(readFileSync(join(dir, 'creatures.json'), 'utf8'));
  const sides = {};
  for (const id of Object.keys(man.places)) sides[man.places[id].cell] = man.places[id].sides || [0, 0, 0, 0];
  const cells = [];
  const place = place_new();
  for (const file of readdirSync(join(dir, 'places')).filter((f) => f.endsWith('.bin')).sort()) {
    if (place_view(new Uint8Array(readFileSync(join(dir, 'places', file))), place) !== PLACE_VIEW_OK) throw new Error('place ' + file + ' is not whole');
    const fits = [];
    for (let n = 0; n < place.fit_n; n++) fits.push(stones_of(place.fit[n]));
    if (fits.every((f) => f.length === 0)) continue;
    cells.push({ cell: place.cell, w: place.w, h: place.h, sides: sides[place.cell] || [0, 0, 0, 0], by: Array.from(place.fit_by), fits });
  }
  cells.sort((a, b) => a.cell - b.cell);
  const text = JSON.stringify({ format: 1, seed, cells });
  writeFileSync(join(dir, 'stones.json'), text + '\n');
  return { cells: cells.length, bytes: text.length, stones: cells.reduce((s, c) => s + c.fits.reduce((t, f) => t + f.length, 0), 0), fits: cells.reduce((m, c) => Math.max(m, c.fits.length), 0) };
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const seeds = process.argv.length > 2 ? process.argv.slice(2).map(Number) : SET_SEEDS;
  let cells = 0, bytes = 0, stones = 0, fits = 0, most = 0;
  for (const seed of seeds) {
    const r = bake_seed(seed);
    cells += r.cells;
    bytes += r.bytes;
    stones += r.stones;
    fits = Math.max(fits, r.fits);
    most = Math.max(most, r.stones);
  }
  console.log(seeds.length + ' seeds: ' + cells + ' cells with stones, ' + stones + ' stones in all fits (most in a seed ' + most + '), most fits ' + fits + ', ' + bytes + ' bytes');
}
