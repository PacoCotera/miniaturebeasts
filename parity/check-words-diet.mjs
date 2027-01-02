// Checks the diet table, the diet and haunt words are the reference's, letter for letter
// (rewrite-ease-data-1): for every kind and both forms the line the rewrite builds (name + the word of
// diet_code) is the line dietLine builds from the reference's species rows and DIET_TEXT; also
// WORDS.haunt and WORDS.her.bed.
// usage: REF_TREE=<unpacked reference> node parity/check-words-diet.mjs      exit code 1 on a difference
// Run it with `node parity/bake-species.mjs <unpacked reference> --check`, which compares the species table these words read.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { WORD_DIET, WORD_HINT, WORD_ACT_TAG } from '../src/data/diet-words.mjs';
import { HINT_OF_SITE, HINT_BED } from '../src/data/diet.mjs';
import { SP_N } from '../src/data/species.mjs';
import { WORD_SPECIES } from '../src/data/species-words.mjs';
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
// The words of the Peplos's settle in fog are not the reference's on purpose: she settles at dawn too (the editor, bus b27a2c2ad0,
// peplos-dawn-2; docs/differences.md, "A Peplos also settles at dawn, at the dew"). Pinned as wanted.
const WANTED_SETTLES_FOG = ' · settles at dawn or in fog';
// dietLine of index.html, with the species row in hand and every kind known.
function ref_line(s, long) {
  if (s.eats) return s.name + DIET_TEXT.eats;
  const fog = s.drinks ? WANTED_SETTLES_FOG : DIET_TEXT.settlesFog;
  const settles = long && s.settle ? (s.settle === 'fog' ? fog : DIET_TEXT.settles) : '';
  return s.name + (s.drinks ? DIET_TEXT.drinks : DIET_TEXT.neither) + settles;
}
same('kinds', SPECIES.length, SP_N);
for (let sp = 0; sp < SP_N; sp++) {
  same('name ' + sp, SPECIES[sp].name, WORD_SPECIES[sp]);
  for (const long of [false, true]) {
    const mine = WORD_SPECIES[sp] + WORD_DIET[diet_code(1, sp, long)];
    same('diet ' + SPECIES[sp].name + (long ? ' long' : ' short'), ref_line(SPECIES[sp], long), mine);
  }
}
// actTag of index.html: " · +" ACT_DATA " Data" while the hold has room, " · " WORDS.creature.holdFull when it is full.
const html = readFileSync(join(dir, 'index.html'), 'utf8');
same('act tag: data', ' · +' + html.match(/const ACT_DATA = (\d+);/)[1] + ' Data', WORD_ACT_TAG[1]);
same('act tag: full', ' · ' + WORDS.creature.holdFull, WORD_ACT_TAG[2]);
same('act tag: none', '', WORD_ACT_TAG[0]);
same('unknown', DIET_TEXT.unknown, WORD_DIET[diet_code(0, 0, 1)]);
same('bed', ' · ' + WORDS.her.bed, WORD_HINT[HINT_BED]);
['reed', 'shore', 'sweep', 'grove', 'outcrop'].forEach((k, site) => {
  same('haunt ' + k, ' · ' + WORDS.haunt[k], WORD_HINT[HINT_OF_SITE[site]]);
});
console.log(bad === 0 ? `the diet and haunt words are the reference's: ${n} of ${n}` : `${bad} of ${n} differ`);
process.exit(bad === 0 ? 0 : 1);
