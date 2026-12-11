// node tools/land-patches/scan.mjs <dir> <seed>...   (build time; the land's places are fetched once into <dir> from the baked land's host)
// Counts the ground classes of every two side-by-side places (a 48 x 28 patch) of each seed and prints the ones that show what the land's first
// piece shows: a meadow (mostly grass) with an old path, a rock outcrop, a pond and a lake shore. Writes <dir>/scan.json. The eight patches shipped
// were chosen from this list by eye (tools/land-patches/README.md).
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { place_new, place_view, PLACE_VIEW_OK } from '../../src/store/place.mjs';
import { MAP_W, MAP_H } from '../../src/data/expedition.mjs';
import { place_classes, patch_classes } from './classes.mjs';
import { place_bytes } from './fetch.mjs';
import { draw_place } from './ground.mjs';

const [dir, ...seeds] = process.argv.slice(2);
mkdirSync(dir, { recursive: true });

async function classes_of(seed, cell) {
  const bytes = await place_bytes(dir, seed, cell);
  const p = place_new();
  if (!bytes || place_view(bytes, p) !== PLACE_VIEW_OK) return null;
  return place_classes(p, draw_place(p));
}

{
  const found = [];
  for (const seed of seeds) {
    const cls = [];
    for (let at = 0; at < MAP_W * MAP_H; at += 16) {
      const got = await Promise.all(Array.from({ length: 16 }, (_, i) => classes_of(seed, at + i)));
      cls.push(...got);
    }
    for (let cell = 0; cell < MAP_W * MAP_H; cell++) {
      if (cell % MAP_W === MAP_W - 1 || !cls[cell] || !cls[cell + 1]) continue;
      const rows = patch_classes(cls[cell], cls[cell + 1]), n = {};
      for (const c of rows.join('')) n[c] = (n[c] ?? 0) + 1;
      found.push({ seed: +seed, cell, n });
    }
  }
  const total = 48 * 28;
  const ok = found.filter(({ n }) => {
    const g = (n.g ?? 0) / total;
    return g > 0.4 && (n.p ?? 0) >= 30 && (n.r ?? 0) >= 12 && (n.s ?? 0) >= 40 && (n.h ?? 0) >= 12;
  });
  writeFileSync(join(dir, 'scan.json'), JSON.stringify(ok));
  console.log(found.length + ' patches, ' + ok.length + ' pass');
  for (const o of ok.slice(0, 60)) console.log(o.seed + ' ' + o.cell + ' ' + JSON.stringify(o.n));
}
