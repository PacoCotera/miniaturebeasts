// node tools/land-patches/scan.mjs <dir> <seed>...   (build time; the land's places are fetched once into <dir> from the baked land's host)
// Counts the ground classes of every two side-by-side places (a 48 x 28 patch) of each seed and prints the ones that pass rules.mjs: open
// green, no walls, no pale second ground, grey ground under a fifth, water that bends. Writes <dir>/scan.json. The eight patches
// shipped were chosen from this list by eye (tools/land-patches/README.md).
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { place_new, place_view, PLACE_VIEW_OK } from '../../src/store/place.mjs';
import { MAP_W, MAP_H } from '../../src/data/expedition.mjs';
import { place_classes, patch_classes } from './classes.mjs';
import { place_bytes } from './fetch.mjs';
import { draw_place } from './ground.mjs';
import { counts_of, failures_of, ponds_of } from './rules.mjs';

const [dir, ...seeds] = process.argv.slice(2);
mkdirSync(dir, { recursive: true });
const CELLS = MAP_W * MAP_H;

async function classes_of(seed, cell) {
  const bytes = await place_bytes(dir, seed, cell);
  const place = place_new();
  if (!bytes || place_view(bytes, place) !== PLACE_VIEW_OK) return null;
  return place_classes(place, draw_place(place));
}

// the classes of every place of a seed, sixteen fetched at a time
async function seed_classes(seed) {
  const all = [];
  for (let at = 0; at < CELLS; at += 16) {
    all.push(...await Promise.all(Array.from({ length: 16 }, (_, i) => classes_of(seed, at + i))));
  }
  return all;
}

function patches_of(seed, all) {
  const found = [];
  for (let cell = 0; cell < CELLS; cell++) {
    if (cell % MAP_W === MAP_W - 1 || !all[cell] || !all[cell + 1]) continue;
    const rows = patch_classes(all[cell], all[cell + 1]);
    found.push({ seed: +seed, cell, counts: counts_of(rows), ponds: ponds_of(rows), fails: failures_of(rows) });
  }
  return found;
}

const found = [];
for (const seed of seeds) found.push(...patches_of(seed, await seed_classes(seed)));
const passing = found.filter((patch) => patch.fails.length === 0);
writeFileSync(join(dir, 'scan.json'), JSON.stringify(passing));
console.log(found.length + ' patches, ' + passing.length + ' pass');
for (const patch of passing.slice(0, 80)) {
  console.log(patch.seed + ' ' + patch.cell + ' ponds ' + patch.ponds + ' ' + JSON.stringify(patch.counts));
}
