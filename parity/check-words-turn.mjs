// Checks the words of the world turn's lines against the reference, letter for letter (rewrite-turn-lines-1): the lines realmTurn writes
// in index.html (:4119-4126) and the tables they read (the kinds' plurals, the compass words). A line typed in index.html is a literal of
// it; a table the reference keeps in a module is compared as a value.
// usage: REF_TREE=<unpacked reference> node parity/check-words-turn.mjs      exit code 1 on a difference
import * as WORDS from '../src/data/words.mjs';
import { compare } from './words-ref.mjs';

const check = compare();
const { DIR_CODE, PLACE_KIND, PLACE_PHRASE } = await check.load('src/data/expedition-lines.mjs');
const html = check.text('index.html');

check.literals('turn: herd', [WORDS.WORD_TURN_WHO, WORDS.WORD_TURN_MOVED, WORDS.WORD_TURN_SPREAD], html);
check.same('turn: compass words', Object.keys(DIR_CODE), WORDS.WORD_WAY.slice(1));
check.same('turn: where, in the order of the kinds', PLACE_KIND.map((kind) => PLACE_PHRASE[kind]), WORDS.WORD_TURN_PLACE);
check.literals('turn: storm', [WORDS.WORD_TURN_STORM], html);
check.literals('turn: young', [WORDS.WORD_TURN_YOUNG], html);

check.finish('the turn\'s words are the reference\'s');
