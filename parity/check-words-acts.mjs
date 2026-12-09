// Checks that the check button's idle words in data/words.mjs are the reference's, letter for letter (rewrite-acts-1): FIRST_TEXT.face (src/data/field-lines.mjs of the pinned reference), the way-back word
// SEND_TXT.way and the "Nothing is moving here" line (both in the reference's index.html).
// usage: REF_TREE=<unpacked reference> node parity/check-words-acts.mjs      exit code 1 on a difference
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  WORD_FACE_STILL, WORD_FACE_TURN, WORD_FACE_POD, WORD_FACE_BEAT, WORD_FACE_STONE, WORD_FACE_STRIKE, WORD_WAY_BACK_TO, WORD_NOTHING_MOVING,
} from '../src/data/words.mjs';

const ref = process.env.REF_TREE || new URL('../.scratch/refx', import.meta.url).pathname;
const dir = join(ref, 'prototypes/exploration');
const { FIRST_TEXT } = await import(pathToFileURL(join(dir, 'src/data/field-lines.mjs')).href);
const page = readFileSync(join(dir, 'index.html'), 'utf8');
let bad = 0;
const same = (what, want, got) => { if (want !== got) { bad += 1; console.error(`${what}: reference ${JSON.stringify(want)}; rewrite ${JSON.stringify(got)}`); } };
same('still', FIRST_TEXT.face.still, WORD_FACE_STILL);
same('pod', FIRST_TEXT.face.pod, WORD_FACE_POD);
same('beat', FIRST_TEXT.face.beat, WORD_FACE_BEAT);
same('stone', FIRST_TEXT.face.stone, WORD_FACE_STONE);
same('strike', FIRST_TEXT.face.strike, WORD_FACE_STRIKE);
same('turn', FIRST_TEXT.face.turn('north'), WORD_FACE_TURN + 'north');
const way = /way: dir => dir \? '([^']*)' \+ dir : 'Way back'/.exec(page);
same('way back', way ? way[1] : null, WORD_WAY_BACK_TO);
const quiet = /fxMsg\('(Nothing is moving here · ← )' \+ \(scope === 'patch' \? '(Leave)'/.exec(page);
// the reference says Leave in a patch; the rewrite's back key opens the menu there (map-room-ui-fix-1), so the line says menu
same('nothing is moving', quiet ? quiet[1] + 'menu' : null, WORD_NOTHING_MOVING);
console.log(bad === 0 ? 'the idle words are the reference\'s: 8 of 8' : `${bad} of 8 words differ`);
process.exit(bad === 0 ? 0 : 1);
