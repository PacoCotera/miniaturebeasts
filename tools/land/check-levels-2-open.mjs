// The levels-2 checker's seed: the reference's realm (realm7(seed).realm) laid into the port's record, the reference's own levels record
// beside
// it. One port record of each cache size is made once and set again for each seed.
import { readFileSync } from 'node:fs';
import { land_lv_new, land_lv_set } from '../../src/land/levels-cell.mjs';

const RULE = JSON.parse(readFileSync(new URL('../../baked/land-rules/land-rule.json', import.meta.url), 'utf8'));
const RECORDS = [null, null];

export function rule_of() {
  return RULE;
}

// A fresh pair for the seed: the reference's levels record (made new: its caches are empty) and the port's (small: the second cache size).
export function open_seed(ref, seed, small) {
  const realm = ref.region.realm7(seed).realm;
  ref.levels.forgetLevels(realm);
  const want = ref.levels.levelsOf(realm);
  const k = small ? 1 : 0;
  if (!RECORDS[k]) RECORDS[k] = land_lv_new(RULE, small);
  const view = RECORDS[k];
  const stairs = realm.stairs || [];
  land_lv_set(view, seed, realm, stairs, stairs.length);
  return { realm, want, V: view, seed };
}
