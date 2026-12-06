// The shared fixture of the landmarks', the plans' and the content's tests: the context of one real seed, its land record and its decor,
// made once for the tests of a file (the decor's sites ask the cells' windows: seconds).
import { readFileSync } from 'node:fs';
import { land_pairs_build } from './terrain-k.mjs';
import { land_of_new, land_of } from './world-read.mjs';
import { decor_rules } from './decor-rules.mjs';
import { land_decor_make, decor_new } from './decor.mjs';
import { fixture } from './ctx-fixture.test.mjs';

const RULES = new URL('../../baked/land-rules/', import.meta.url);
export const json = (f) => JSON.parse(readFileSync(new URL(f, RULES), 'utf8'));
let made = null;

// { C, L, D, R }: the seed's context (ctx-fixture.test.mjs), its land record, and the decor made on it.
export function land_fixture() {
  if (made === null) {
    land_pairs_build(json('set.json'), json('terrain.json'));
    const C = fixture();
    const L = land_of_new(Object.keys(json('map-rules.json').biomes));
    land_of(C, L);
    const R = decor_rules(json('map-rules.json'), json('set.json'), json('pieces.json'));
    made = { C, L, R, D: land_decor_make(C.seed, L, R, decor_new()) };
  }
  return made;
}
