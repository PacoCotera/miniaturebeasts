// The parts of the terrain-3 checker (rewrite-land-terrain-3-3): the reference's modules opened from LAND_REF, and the table of the
// parts the checker runs. A part is { name, run(E, ref, seed, cells) } and answers null when equal, else { key, index } of the first
// difference (tools/land/ref.mjs); `cells` are the cells [X, Y] of the seed the checker picked, E the port's environment (context, window,
// records, times).
import { pathToFileURL } from 'node:url';
import { ref_root } from './ref.mjs';
import { land_of_new } from '../../src/land/world-read.mjs';
import { land_sea_new } from '../../src/land/sea.mjs';
import { check_tops, ref_window } from './check-terrain-3-tops.mjs';
import { check_cell, check_cache } from './check-terrain-3-cell.mjs';
import { check_tone, check_tone_off, tone_rule_set } from './check-terrain-3-tone.mjs';
import { check_tiles, check_land } from './check-terrain-3-world.mjs';
import { check_sea_cells, check_sea_terrain } from './check-terrain-3-sea.mjs';

const GEN7 = '/prototypes/exploration/src/gen7/';

// The reference's place, sea and rules modules: place.mjs must carry the lines of check-terrain-3-taps.mjs.
export async function open_terrain_3() {
  const url = (f) => pathToFileURL(ref_root().replace(/\/$/, '') + GEN7 + f).href;
  const place = await import(url('place.mjs'));
  if (typeof place.landOf !== 'function') throw new Error('LAND_REF has no tap lines (' + ref_root() + '): run check-terrain-3-taps.mjs');
  return { place, sea: await import(url('sea.mjs')), rules: (await import(url('rules.mjs'))).RULES };
}

// The port's records of the checker, made once: the tone's with the rule on, the land's, the sea's.
export function parts_env(E, ref) {
  const mr = E.json('map-rules.json');
  E.words = Object.keys(mr.biomes);
  E.tone = tone_rule_set({ rules: ref.rules }, mr.tone, true);
  E.land = land_of_new(E.words);
  E.sea = land_sea_new();
  E.toneOn = 0;
  E.topsOn = 0;
  E.pathOn = 0;
  E.cache = [];
}

function over(cells, check) {
  for (const [X, Y] of cells) {
    const d = check(X, Y);
    if (d) return d;
  }
  return null;
}

const run_tops = (E, ref, seed, cells) => over(cells, (X, Y) => check_tops(E, ref_window(ref.place, seed, X, Y), X, Y));
const run_cell = (E, ref, seed, cells) => over(cells, (X, Y) => check_cell(E, ref.place, seed, X, Y));
const run_tone = (E, ref, seed, cells) => over(cells, (X, Y) => check_tone(E, ref, seed, X, Y))
  || check_tone_off(E, ref, seed, cells[0][0], cells[0][1]);
const run_world = (E, ref, seed, cells) => check_tiles(E, ref, seed, cells) || check_land(E, ref, seed);
const run_sea = (E, ref, seed) => check_sea_cells(E, ref, seed) || check_sea_terrain(E, ref, seed);
const run_cache = (E, ref, seed) => (E.cache_seed === seed ? check_cache(E, seed) : null);

export const PARTS = [
  { name: 'tops', run: run_tops }, { name: 'cell', run: run_cell }, { name: 'cache', run: run_cache }, { name: 'tone', run: run_tone },
  { name: 'world', run: run_world }, { name: 'sea', run: run_sea },
];
