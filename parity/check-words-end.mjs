// Checks the words of the end of an expedition against the reference, letter for letter (rewrite-words-checks-1): data/end-words.mjs
// against WORDS.case, WORDS.pod, LINE_OK, LINE_BACK, FIRST_TEXT, PRESS_TEXT and the lines index.html types in drawSealed and sealPreview.
// A table the reference keeps in a module is compared as a value; every other string of the file must be a literal of the reference's
// text (or the pieces of a line the reference builds with a ternary, named below).
// usage: REF_TREE=<unpacked reference> node parity/check-words-end.mjs      exit code 1 on a difference
import * as END from '../src/data/end-words.mjs';
import { compare } from './words-ref.mjs';

const check = compare();
const { WORDS } = await check.load('src/data/words.mjs');
const { FIRST_TEXT } = await check.load('src/data/field-lines.mjs');
const { PRESS_TEXT, TIER_NAME } = await check.load('src/data/field-words.mjs');
const { LINE_OK, LINE_BACK, TITLE_TEXT } = await check.load('src/data/line-words.mjs');
const text = check.text('index.html', 'src/data/words.mjs', 'src/data/field-lines.mjs', 'src/data/field-words.mjs', 'src/data/line-words.mjs');
const place = WORDS.case;

check.same('menu: end, field', [place.end, place.field], [END.WORD_END, END.WORD_FIELD]);
check.same('menu: wait one', LINE_OK.waitOne, END.WORD_WAIT_ONE);
check.same('tally: title', place.tally.title, END.WORD_TALLY_TITLE);
check.same('tally: words', [0, 1, 2].map((i) => place.tally.word(i, 1)), END.WORD_TALLY_ONE);
check.same('tally: words, many', [0, 1, 2].map((i) => place.tally.word(i, 2)), END.WORD_TALLY_MANY);
check.same('waits', WORDS.waits, END.WORD_WAITS[0]);
check.same('sleeper seals', WORDS.pod.seal('A', 'B'), END.WORD_SLEEP_SEALS[0] + 'A' + END.WORD_SLEEP_SEALS[1] + 'B');
check.same('sleeper seals: tail', WORDS.pod.sealTail, END.WORD_SLEEP_TAIL);
check.same('sleeper, bay full', WORDS.pod.bayFull('A'), END.WORD_SLEEP_BAY_FULL[0] + 'A' + END.WORD_SLEEP_BAY_FULL[1]);
check.same('end far', PRESS_TEXT.endFar(''), END.WORD_FAR);
check.same('tiers', TIER_NAME, END.WORD_TIER);
check.same('crate: name, when', [place.crateName(1), place.crateWhen(2)], [END.WORD_CRATE_NAME + 1, END.WORD_CRATE_WHEN + 2]);
check.same('crate: none', place.crateNone, END.WORD_CRATE_NONE);
check.same('crate: holds', [place.crateHas({ pods: [0] }), place.crateHas({ pods: [0, 0] }), place.crateHas({ e: 3 }), place.crateHas({ d: 3 }),
  place.crateHas({ s: 3 })], ['1' + END.WORD_CRATE_HAS[0], '2' + END.WORD_CRATE_HAS[1], '3' + END.WORD_CRATE_HAS[2], '3' + END.WORD_CRATE_HAS[3],
  '3' + END.WORD_CRATE_HAS[4]]);
check.same('goal, dock', [FIRST_TEXT.goal.dock, FIRST_TEXT.goal.dockFinds, FIRST_TEXT.teach.dock],
  [END.WORD_GOAL_DOCK, END.WORD_GOAL_DOCK_FINDS, END.WORD_TEACH_DOCK]);
check.same('line: next, menu, open, close', [LINE_OK.next, LINE_BACK.menu, LINE_OK.open(''), LINE_BACK.close],
  [END.WORD_NEXT, END.WORD_MENU, END.WORD_OPEN, END.WORD_CLOSE]);
check.same('menu: title, new world', [TITLE_TEXT.menu, LINE_OK.newWorld, LINE_OK.newWorldKeep, PRESS_TEXT.newWorld(null)],
  [END.WORD_MENU_TITLE, END.WORD_NEW_WORLD, END.WORD_NEW_WORLD_KEEP, END.WORD_NEW_WORLD_NOTE]);
check.same('sealed: empty crate', FIRST_TEXT.empty.crate, END.WORD_EMPTY_CRATE);
// drawSealed builds "One pod lies where it broke." from numWord, ' pod', ' lies' or 's lie' and ' where it broke.'.
check.same('broke: pods', [' pod lies where it broke.', ' pods lie where it broke.'], END.WORD_BROKE_PODS);
check.literals('broke: pieces', [' lies', 's lie', ' where it broke.'], text);

// Everything else is a line the reference types in index.html, or one of its tables, word for word.
const BUILT_BY_TERNARY = { ' pod lies where it broke.': 'above', ' pods lie where it broke.': 'above', ', asleep + ': 'WORDS.pod.seal' };
check.literals('end words', END, text, BUILT_BY_TERNARY);

check.finish('the words of the end of an expedition are the reference\'s');
