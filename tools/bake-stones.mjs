// Bakes each seed's stones once, from the place records already baked (no reference run): baked/land/<version>/seeds/<seed>/stones.json.
// The warm choice at a set-out reads the stones of every place of the reach,
// and the game holds only the places near him, so the far places' stones are read from here (state/stones.mjs). For each cell that has a
// stone in any fit: the place's width and height (the sun's choice counts
// say which sides are shut), the table that picks a fit from a set of shut sides (the record's fit_by), and for each
// fit its stones as [number, x, y, made charge].
// The places are read as the game reads them: places/<cell>.bin through place_view (docs/place-format-3.md).
//   node tools/bake-stones.mjs [seed[:across,down] ...] [--slot across,down] [--ring1 <biome>]
//   no seeds: all the set's seeds; the slots and the folder: tools/land-slot.mjs
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { land_dir, land_targets } from './land-slot.mjs';
import { FEAT_STONE } from '../src/data/pieces.mjs';
import { place_new, place_view, PLACE_VIEW_OK } from '../src/store/place.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const BAKED = process.env.MB_LAND_ROOT || join(ROOT, 'baked');

// The stones of a fit of the record: [number, x, y, charge] in the fit's order.
function stones_of(fit) {
  const out = [];
  for (let feature = 0; feature < fit.feat_n; feature++) if (fit.feat_kind[feature] === FEAT_STONE)
    out.push([fit.feat_id[feature], fit.feat_x[feature], fit.feat_y[feature], fit.feat_ch[feature]]);
  return out;
}

export function bake_seed(seed, slot) {
  const dir = land_dir(BAKED, seed, slot);
  const man = JSON.parse(readFileSync(join(dir, 'creatures.json'), 'utf8'));
  const sides = {};
  for (const id of Object.keys(man.places)) sides[man.places[id].cell] = man.places[id].sides || [0, 0, 0, 0];
  const cells = [];
  const place = place_new();
  for (const file of readdirSync(join(dir, 'places')).filter((name) => name.endsWith('.bin')).sort()) {
    if (place_view(new Uint8Array(readFileSync(join(dir, 'places', file))), place) !== PLACE_VIEW_OK)
      throw new Error('place ' + file + ' is not whole');
    const fits = [];
    for (let fit_index = 0; fit_index < place.fit_n; fit_index++) fits.push(stones_of(place.fit[fit_index]));
    if (fits.every((fit_stones) => fit_stones.length === 0)) continue;
    cells.push({
      cell: place.cell, w: place.width, h: place.height,
      sides: sides[place.cell] || [0, 0, 0, 0], by: Array.from(place.fit_by), fits,
    });
  }
  cells.sort((left, right) => left.cell - right.cell);
  const text = JSON.stringify({ format: 1, seed, cells });
  writeFileSync(join(dir, 'stones.json'), text + '\n');
  return { cells: cells.length, bytes: text.length,
    stones: cells.reduce((sum, cell) => sum + cell.fits.reduce((sum, fit) => sum + fit.length, 0), 0),
    fits: cells.reduce((most, cell) => Math.max(most, cell.fits.length), 0) };
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const { targets: seeds } = land_targets(process.argv.slice(2));
  let cells = 0, bytes = 0, stones = 0, fits = 0, most = 0;
  for (const { seed, slot } of seeds) {
    const result = bake_seed(seed, slot);
    cells += result.cells;
    bytes += result.bytes;
    stones += result.stones;
    fits = Math.max(fits, result.fits);
    most = Math.max(most, result.stones);
  }
  console.log(seeds.length + ' seeds: ' + cells + ' cells with stones, ' + stones + ' stones in all fits (most in a seed ' + most
    + '), most fits ' + fits + ', ' + bytes + ' bytes');
}
