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
export const json = (f) => JSON.parse(readFileSync(new URL(f, RULES), 'utf8'));
const GEN7 = '/prototypes/exploration/src/gen7/';
const HOME = [2, 2];
export const OTHER = 40;

export async function open_hold_ref() {
  const url = (f) => pathToFileURL(ref_root().replace(/\/$/, '') + GEN7 + f).href;
  const place = await import(url('place.mjs'));
  return {
    place, hold: await import(url('hold.mjs')), lm: await import(url('landmarks.mjs')), places: await import(url('places.mjs')),
    rules: (await import(url('rules.mjs'))).RULES, region: await import(url('region.mjs')),
  };
}

export function env_make() {
  land_pairs_build(json('set.json'), json('terrain.json'));
  const mr = json('map-rules.json');
  const C = land_ctx_new(json('land-rule.json'), mr.tone.noise);
  const words = Object.keys(mr.biomes);
  const D = decor_new();
  land_plan_rules(C, json('stamps.json'), D);
  return {
    C, words, L: land_of_new(words), R: decor_rules(mr, json('set.json'), json('pieces.json')), O: land_openings_new(),
      LM: land_landmarks_new(),
    list: land_landmark_list_new(), D, ms: {},
  };
}

// The seed's records: the context, the land record and the port's decor on it.
export function env_seed(E, seed) {
  land_ctx(seed, E.C);
  land_of(E.C, E.L);
  land_decor_make(seed, E.L, E.R, E.D);
}

function is_land(C, X, Y) {
  const w = Y * RW + X;
  return C.landC[w] !== L_WATER && C.W.regions[Math.floor(Y / MH) * ATLAS + Math.floor(X / MW)].island[(Y % MH) * MW + (X % MW)] === 0;
}

// Every land cell of the home region, then OTHER seeded land cells of the other regions: [[X, Y], ...].
export function pick_cells(E, seed) {
  const home = [];
  const others = [];
  for (let Y = 0; Y < MH * ATLAS; Y++) {
    for (let X = 0; X < MW * ATLAS; X++) {
      if (!is_land(E.C, X, Y)) continue;
      const slot = [Math.floor(X / MW), Math.floor(Y / MH)];
      (slot[0] === HOME[0] && slot[1] === HOME[1] ? home : others).push([X, Y]);
    }
  }
  const pick = sampler(seed * 29 + 7);
  const cells = home.slice();
  for (let i = 0; i < OTHER && others.length > 0; i++) cells.push(others.splice(pick(others.length), 1)[0]);
  return cells;
}
