// The hand-made region of the region tests, and the realm of one seed made once (the region tests read it).
// hand_region(): 16 x 20 cells, all meadow; level 1 on rows 0-9 (a plateau in the north), 0 below; a river (water, wkind 1) down column
// 12 with fords at rows 5 and 14.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { land_region_new } from './region-rec.mjs';
import { land_realm7_new, land_realm7 } from './realm-whole.mjs';
import { SET_SEEDS } from '../data/sets.mjs';
import { L_WATER } from './realm-level-k.mjs';

export const MW = 16;
export const MH = 20;
export const RULE = JSON.parse(readFileSync(new URL('../../baked/land-rules/land-rule.json', import.meta.url), 'utf8'));

export function hand_region() {
  const G = land_region_new();
  G.seed = 7;
  for (let c = 0; c < 320; c++) {
    const x = c % MW;
    const y = (c / MW) | 0;
    G.level[c] = y < 10 && x < 12 ? 1 : 0;
    if (x === 12) {
      G.land[c] = L_WATER;
      G.wk[c] = 1;
      G.ford[c] = y === 5 || y === 14 ? 1 : 0;
    }
  }
  return G;
}

let world = null;

// The realm of the first seed of the set, made once per test file.
export function seed_world() {
  if (world === null) {
    world = land_realm7_new(RULE);
    land_realm7(SET_SEEDS[0], world);
  }
  return world;
}

test('the fixture region has a plateau, a river and two fords', () => {
  const G = hand_region();
  assert.equal(G.level[0], 1);
  assert.equal(G.level[19 * MW], 0);
  assert.equal(G.land[12], L_WATER);
  assert.equal(G.ford[5 * MW + 12], 1);
});
