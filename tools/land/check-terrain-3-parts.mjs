// The parts of the terrain-3 checker (rewrite-land-terrain-3-3): the reference's modules opened from LAND_REF, and the table of the
// parts the checker runs. A part is { name, run(env, ref, seed, cells) } and answers null when equal, else { key, index } of the first
// difference (tools/land/ref.mjs); `cells` are the cells [slot_x, slot_y] of the seed the checker picked, `env` the port's
// environment (context, window, records, times).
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
  const url = (file) => pathToFileURL(ref_root().replace(/\/$/, '') + GEN7 + file).href;
  const place = await import(url('place.mjs'));
  if (typeof place.landOf !== 'function') throw new Error('LAND_REF has no tap lines (' + ref_root() + '): run check-terrain-3-taps.mjs');
  return { place, sea: await import(url('sea.mjs')), rules: (await import(url('rules.mjs'))).RULES };
}

// The port's records of the checker, made once: the tone's with the rule on, the land's, the sea's.
export function parts_env(env, ref) {
  const mr = env.json('map-rules.json');
  env.words = Object.keys(mr.biomes);
  env.tone = tone_rule_set({ rules: ref.rules }, mr.tone, true);
  env.land = land_of_new(env.words);
  env.sea = land_sea_new();
  env.toneOn = 0;
  env.topsOn = 0;
  env.pathOn = 0;
  env.cache = [];
}

function over(cells, check) {
  for (const [slot_x, slot_y] of cells) {
    const difference = check(slot_x, slot_y);
    if (difference) return difference;
  }
  return null;
}

const run_tops = (env, ref, seed, cells) => over(cells, (slot_x, slot_y) => check_tops(env, ref_window(ref.place, seed, slot_x, slot_y),
  slot_x, slot_y));
const run_cell = (env, ref, seed, cells) => over(cells, (slot_x, slot_y) => check_cell(env, ref.place, seed, slot_x, slot_y));
const run_tone = (env, ref, seed, cells) => over(cells, (slot_x, slot_y) => check_tone(env, ref, seed, slot_x, slot_y))
  || check_tone_off(env, ref, seed, cells[0][0], cells[0][1]);
const run_world = (env, ref, seed, cells) => check_tiles(env, ref, seed, cells) || check_land(env, ref, seed);
const run_sea = (env, ref, seed) => check_sea_cells(env, ref, seed) || check_sea_terrain(env, ref, seed);
const run_cache = (env, ref, seed) => (env.cache_seed === seed ? check_cache(env, seed) : null);

export const PARTS = [
  { name: 'tops', run: run_tops }, { name: 'cell', run: run_cell }, { name: 'cache', run: run_cache }, { name: 'tone', run: run_tone },
  { name: 'world', run: run_world }, { name: 'sea', run: run_sea },
];
