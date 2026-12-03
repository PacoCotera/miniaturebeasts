// Checks the stage and hearing words of the bottom line are the reference's, letter for letter (rewrite-ease-words-1): WORDS.ease.stage, asleepShort and fed, the two halves of
// WORDS.ease.hear (creep, walk, heard and unheard) and stayShort.
// usage: REF_TREE=<unpacked reference> node parity/check-words-ease.mjs      exit code 1 on a difference
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { WORD_EASE_STAGE, WORD_HEAR_CREEP, WORD_HEAR_WALK, WORD_STAY } from '../src/data/ease-words.mjs';
import { EASE_WORD_ASLEEP, EASE_WORD_FED } from '../src/data/ease.mjs';
import { MID } from '../src/ui/text.mjs';

const ref = process.env.REF_TREE || new URL('../.scratch/refx', import.meta.url).pathname;
const { WORDS } = await import(pathToFileURL(join(ref, 'prototypes/exploration/src/data/words.mjs')).href);
const E = WORDS.ease;
let bad = 0;
const same = (what, want, got) => {
  if (want !== got) { bad += 1; console.error(`${what}: reference ${JSON.stringify(want)}; rewrite ${JSON.stringify(got)}`); }
};
for (let e = 0; e < 3; e++) same('stage ' + e, E.stage[e], WORD_EASE_STAGE[e]);
same('bolted reads ears up', E.stage[1], WORD_EASE_STAGE[3]);
same('asleep', E.asleepShort, WORD_EASE_STAGE[EASE_WORD_ASLEEP]);
same('fed', E.fed, WORD_EASE_STAGE[EASE_WORD_FED]);
for (const c of [0, 1]) {
  same('creep ' + c, E.hearCreep(c === 1), WORD_HEAR_CREEP[c]);
  for (const w of [0, 1]) same('hear ' + c + w, E.hear(c === 1, w === 1), WORD_HEAR_CREEP[c] + MID + WORD_HEAR_WALK[w]);
}
same('stay', E.stayShort(7), WORD_STAY + 7);
console.log(bad === 0 ? 'ease words: all the reference\'s' : bad + ' differ');
process.exit(bad === 0 ? 0 : 1);
