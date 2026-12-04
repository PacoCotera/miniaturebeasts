// The environment of the hold-1 checker (rewrite-land-hold-1-3): the reference's modules opened from LAND_REF, the port's records made
// once a worker, and the cells a seed is checked on.
//   open_hold_ref()      the reference's place, hold, landmarks, places and rules modules
//   env_make(ref)        the port's records: the context, the land record, the decor rules, the openings' record
//   env_seed(E, seed)    makes the seed's context and land record, and the port's decor on that land (the one made for the checks)
//   pick_cells(E, seed)  the cells checked: every land cell of the home region (slot 2, 2) and OTHER cells of the other regions
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { ref_root } from './ref.mjs';
import { land_ctx_new, land_ctx } from '../../src/land/ctx.mjs';
import { land_pairs_build } from '../../src/land/terrain-k.mjs';
import { land_of_new, land_of } from '../../src/land/world-read.mjs';
import { decor_rules } from '../../src/land/decor-rules.mjs';
import { land_decor_make, decor_new } from '../../src/land/decor.mjs';
import { land_openings_new } from '../../src/land/openings.mjs';
import { land_landmarks_new, land_landmark_list_new } from '../../src/land/landmarks.mjs';
import { land_plan_rules } from '../../src/land/plan.mjs';
import { MW, MH, ATLAS, RW } from '../../src/land/realm-k.mjs';
import { L_WATER } from '../../src/land/realm-level-k.mjs';
import { sampler } from './check-terrain-1-util.mjs';

const RULES = new URL('../../baked/land-rules/', import.meta.url);
export const json = (file) => JSON.parse(readFileSync(new URL(file, RULES), 'utf8'));
const GEN7 = '/prototypes/exploration/src/gen7/';
const HOME = [2, 2];
export const OTHER = 40;

export async function open_hold_ref() {
  const url = (file) => pathToFileURL(ref_root().replace(/\/$/, '') + GEN7 + file).href;
  const place = await import(url('place.mjs'));
  return {
    place, hold: await import(url('hold.mjs')), lm: await import(url('landmarks.mjs')), places: await import(url('places.mjs')),
    rules: (await import(url('rules.mjs'))).RULES, region: await import(url('region.mjs')),
  };
}

export function env_make() {
  land_pairs_build(json('set.json'), json('terrain.json'));
  const mr = json('map-rules.json');
  const ctx = land_ctx_new(json('land-rule.json'), mr.tone.noise);
  const words = Object.keys(mr.biomes);
  const decor = decor_new();
  land_plan_rules(ctx, json('stamps.json'), decor);
  return {
    C: ctx, words, L: land_of_new(words), R: decor_rules(mr, json('set.json'), json('pieces.json')), O: land_openings_new(),
      LM: land_landmarks_new(),
    list: land_landmark_list_new(), D: decor, ms: {},
  };
}

// The seed's records: the context, the land record and the port's decor on it.
export function env_seed(env, seed) {
  land_ctx(seed, env.C);
  land_of(env.C, env.L);
  land_decor_make(seed, env.L, env.R, env.D);
}

function is_land(ctx, slot_x, slot_y) {
  const index = slot_y * RW + slot_x;
  return ctx.landC[index] !== L_WATER && ctx.W.regions[Math.floor(slot_y / MH) * ATLAS + Math.floor(slot_x / MW)].island[(slot_y % MH) * MW
    + (slot_x % MW)] === 0;
}

// Every land cell of the home region, then OTHER seeded land cells of the other regions: [[X, Y], ...].
export function pick_cells(env, seed) {
  const home = [];
  const others = [];
  for (let slot_y = 0; slot_y < MH * ATLAS; slot_y++) {
    for (let slot_x = 0; slot_x < MW * ATLAS; slot_x++) {
      if (!is_land(env.C, slot_x, slot_y)) continue;
      const slot = [Math.floor(slot_x / MW), Math.floor(slot_y / MH)];
      (slot[0] === HOME[0] && slot[1] === HOME[1] ? home : others).push([slot_x, slot_y]);
    }
  }
  const pick = sampler(seed * 29 + 7);
  const cells = home.slice();
  for (let i = 0; i < OTHER && others.length > 0; i++) cells.push(others.splice(pick(others.length), 1)[0]);
  return cells;
}
