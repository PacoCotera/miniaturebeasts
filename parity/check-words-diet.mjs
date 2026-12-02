// Checks the diet table, the diet, act and haunt words are the reference's, letter for letter
// (rewrite-ease-data-1): for every kind and both forms the line the rewrite builds (name + the word of
// diet_code) is the line dietLine builds from the reference's species rows and DIET_TEXT; also
// WORDS.haunt, WORDS.her.bed and WORDS.creature.holdFull.
// usage: REF_TREE=<unpacked reference> node parity/check-words-diet.mjs      exit code 1 on a difference
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { WORD_DIET, WORD_ACT, WORD_HINT } from '../src/data/diet-words.mjs';
import { HINT_OF_SITE, HINT_BED, DIET_KINDS } from '../src/data/diet.mjs';
import { SPECIES_NAME } from '../src/data/probe-tiles.mjs';
import { diet_code } from '../src/rules/diet.mjs';

const ref = process.env.REF_TREE || new URL('../.scratch/refx', import.meta.url).pathname;
const dir = join(ref, 'prototypes/exploration');
const load = async (p) => import(pathToFileURL(join(dir, p)).href);
const { SPECIES } = await load('src/logic/species.mjs');
const { DIET_TEXT } = await load('src/data/line-words.mjs');
const { WORDS } = await load('src/data/words.mjs');
let bad = 0;
let n = 0;
const same = (what, want, got) => {
  n += 1;
  if (want !== got) { bad += 1; console.error(`${what}: reference ${JSON.stringify(want)}; rewrite ${JSON.stringify(got)}`); }
};
// dietLine of index.html, with the species row in hand and every kind known.
function ref_line(s, long) {
  if (s.eats) return s.name + DIET_TEXT.eats;
  const settles = long && s.settle ? (s.settle === 'fog' ? DIET_TEXT.settlesFog : DIET_TEXT.settles) : '';
  return s.name + (s.drinks ? DIET_TEXT.drinks : DIET_TEXT.neither) + settles;
}
same('kinds', SPECIES.length, DIET_KINDS);
for (let sp = 0; sp < DIET_KINDS; sp++) {
  same('name ' + sp, SPECIES[sp].name, SPECIES_NAME[sp]);
  for (const long of [false, true]) {
    const mine = SPECIES_NAME[sp] + WORD_DIET[diet_code(1, sp, long)];
    same('diet ' + SPECIES[sp].name + (long ? ' long' : ' short'), ref_line(SPECIES[sp], long), mine);
  }
}
same('unknown', DIET_TEXT.unknown, WORD_DIET[diet_code(0, 0, 1)]);
same('hold full', ' · ' + WORDS.creature.holdFull, WORD_ACT[2]);
same('bed', ' · ' + WORDS.her.bed, WORD_HINT[HINT_BED]);
['reed', 'shore', 'sweep', 'grove', 'outcrop'].forEach((k, site) => {
  same('haunt ' + k, ' · ' + WORDS.haunt[k], WORD_HINT[HINT_OF_SITE[site]]);
});
console.log(bad === 0 ? `the diet, act and haunt words are the reference's: ${n} of ${n}` : `${bad} of ${n} differ`);
process.exit(bad === 0 ? 0 : 1);
