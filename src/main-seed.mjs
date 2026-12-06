// A new world's seed and the record it starts from, kept out of main.mjs.
import { SAVE_REALM_REV, SAVE_BIOME_V } from './data/save-limits.mjs';
import { SET_SEEDS } from './data/sets.mjs';
import { save_new } from './store/save/record.mjs';
import { platform_random, platform_wall } from './platform/browser.mjs';

// A new world on a seed the reference's new world picks from (its playtest list, and nowhere else).
export function seed_pick() {
  return SET_SEEDS[Math.floor(platform_random() * SET_SEEDS.length)];
}

export function record_new(seed) {
  const record = save_new();
  record.seed = seed;
  record.began = platform_wall();
  record.realm_rev = SAVE_REALM_REV;
  record.biome_v = SAVE_BIOME_V;
  return record;
}
