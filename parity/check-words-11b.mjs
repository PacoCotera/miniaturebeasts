// Checks that the words of step 11b (data/log-words.mjs and the Case's tab and bottom line) are the reference's, letter for letter: WORDS.book, WORDS.case, WORDS.riding and WORDS.her of the pinned reference's
// src/data/words.mjs, and its night cards' own table. usage: REF_TREE=<unpacked reference> node parity/check-words-11b.mjs      exit code 1 on a difference
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  WORD_LOG_TITLE, WORD_LOG_EMPTY, WORD_LOG_DAY, WORD_LOG_EARLIER, WORD_LOG_MOVES, WORD_LOG_AT_FLAG, WORD_LOG_FROM_FLAG, WORD_LOG_WAYS, WORD_LOG_THE, WORD_LOG_MET, WORD_LOG_HER_PAGE, WORD_RIDING_TITLE,
  WORD_CASE_PAGES,
} from '../src/data/log-words.mjs';
import { WORD_CASE_TITLE, WORD_CASE_BACK } from '../src/data/hold-words.mjs';
import { WORD_PARTS, WORD_LAND_NAME } from '../src/data/words.mjs';

const ref = process.env.REF_TREE || new URL('../.scratch/refx', import.meta.url).pathname;
const { WORDS, DAY } = await import(pathToFileURL(join(ref, 'prototypes/exploration/src/data/words.mjs')).href);
let bad = 0;
let n = 0;
const same = (what, want, got) => { n += 1; if (JSON.stringify(want) !== JSON.stringify(got)) { bad += 1; console.error(`${what}: reference ${JSON.stringify(want)}; rewrite ${JSON.stringify(got)}`); } };
const B = WORDS.book;
same('log title', B.title, WORD_LOG_TITLE);
same('empty', B.empty, WORD_LOG_EMPTY);
same('day', B.day(7), WORD_LOG_DAY + 7);
same('earlier', B.earlier, WORD_LOG_EARLIER);
same('moves', B.moves, WORD_LOG_MOVES);
same('at the flag', B.atFlag, WORD_LOG_AT_FLAG);
for (let i = 0; i < 4; i++) same('from the flag ' + WORD_LOG_WAYS[i], B.fromFlag(WORD_LOG_WAYS[i]), WORD_LOG_WAYS[i] + WORD_LOG_FROM_FLAG);
same('the place', B.place('meadow'), WORD_LOG_THE + 'meadow');
// the met line is the rewrite's own (owner #204: the reason a Loika is named): the reference's "Met her. She is Mallow now." is replaced
same('met', 'A Loika keeps her own places. You call her Mallow.', WORD_LOG_MET[0] + 'Mallow' + WORD_LOG_MET[1]);
same('her page', WORDS.her.logOk, WORD_LOG_HER_PAGE);
same('case title', WORDS.case.title, WORD_CASE_TITLE);
same('field', WORDS.case.field, WORD_CASE_BACK);
same('case pages', WORDS.case.pages, WORD_CASE_PAGES);
same('riding title', WORDS.riding.title, WORD_RIDING_TITLE);
same('parts of day', DAY.parts.map((p) => p[0]), WORD_PARTS);
same('head', B.head('dawn', 1, 'meadow'), 'T1 · ' + WORD_PARTS[0] + ' · ' + WORD_LOG_THE + WORD_LAND_NAME[0]);
console.log(bad === 0 ? `the Log's and the tabs' words are the reference's: ${n} of ${n}` : `${bad} of ${n} words differ`);
process.exit(bad === 0 ? 0 : 1);
