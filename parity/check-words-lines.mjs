// Checks the words of the dark Probe, the dock, the Riding page, the wait and the wild Loika's names against the reference, letter for
// letter (rewrite-words-checks-1): data/dark-words.mjs, dock-words.mjs, riding-words.mjs, wait-words.mjs, loika-names.mjs. A table the
// reference keeps in a module is compared as a value; a line the reference types in index.html is a literal of it.
// usage: REF_TREE=<unpacked reference> node parity/check-words-lines.mjs      exit code 1 on a difference
import * as DARK from '../src/data/dark-words.mjs';
import * as DOCK from '../src/data/dock-words.mjs';
import * as RIDING from '../src/data/riding-words.mjs';
import * as WAIT from '../src/data/wait-words.mjs';
import { LOIKA_NAMES, LOIKA_NAME_COUNT } from '../src/data/loika-names.mjs';
import { WORD_SPECIES_PLURAL } from '../src/data/species-words.mjs';
import { compare } from './words-ref.mjs';

const check = compare();
const { DARK_TEXT } = await check.load('src/data/expedition-lines.mjs');
const { DOCK_TEXT } = await check.load('src/data/field-lines.mjs');
const { PRESS_TEXT } = await check.load('src/data/field-words.mjs');
const { LINE_OK, LINE_MID } = await check.load('src/data/line-words.mjs');
const { WORDS } = await check.load('src/data/words.mjs');
const { NAMES } = await check.load('src/gen7/haunts.mjs');
const html = check.text('index.html');

check.same('dark: goes', DARK_TEXT.goes, DARK.WORD_DARK_GOES);
check.same('dark: refuse', DARK_TEXT.refuse, DARK.WORD_DARK_REFUSE);
check.same('dark: line', DARK_TEXT.line, DARK.WORD_DARK_LINE);
check.literals('dark: skull', DARK.WORD_SKULL_LIES, html);

check.same('dock: say', [DOCK_TEXT.again, PRESS_TEXT.docked, PRESS_TEXT.broken], DOCK.WORD_DOCK_SAY.slice(1));
check.wanted('dock: the first line, said at the Dock press', DOCK.WORD_DOCK_SAY[0], '84295ee7e4c521c5', 'the editor\'s words for a dock in the middle of an expedition (issue 229); the reference says its first line at the next field key');
check.same('dock: chip', DOCK_TEXT.chip, DOCK.WORD_DOCK_CHIP);
check.same('dock: lift', LINE_OK.lift, DOCK.WORD_LIFT_TO_EXPLORE);
check.same('dock: docked lift', LINE_MID.dockedLift, DOCK.WORD_DOCKED_LIFT);
check.same('dock: broken', LINE_MID.probeBroken, DOCK.WORD_PROBE_BROKEN);
check.literals('dock: the Station has them', [DOCK.WORD_STATION_HAS, DOCK.WORD_STATION_HAS_PODS, DOCK.WORD_STATION_HAS_SUPPLIES], html);

check.same('riding: also', WORDS.riding.also, RIDING.WORD_RIDING_ALSO);
check.wanted('riding: pages', RIDING.WORD_RIDING_PAGES, 'a2168ed7e3975404', 'UI desk 12-25 (review-riding-page-1 call)');
// drawRidingNone types these in index.html:7300; index.html never reads WORDS.riding.empty ("No one rides").
check.literals('riding: none', [RIDING.WORD_RIDING_NONE, RIDING.WORD_RIDING_BRING], html);

check.literals('wait', [WAIT.WAIT_WORDS, WAIT.WAIT_WAY_WORDS], html);
// What a wait says the creatures did: VERB by its keys in WCR_ order, ROUTINE by kind, and the kinds' plurals.
const { VERB, ROUTINE } = await check.load('src/data/walk-lines.mjs');
const { SPECIES } = await check.load('src/logic/species.mjs');
// The released lines say "her" where the reference says "its" (finished her meal, picks her way) and the plurals take an s:
// the editor's, pinned.
check.wanted('wait creatures: verbs', WAIT.WORD_WCR_VERB, '990b9453515c32bb',
  'editorial YES 12-26 (bus 3f880f): her meal, her way, the plurals with s');
check.wanted('wait creatures: routine', WAIT.WORD_WCR_ROUTINE, 'ef95107e00d6a176',
  'editorial YES 12-26 (bus 3f880f): her meal, her way, the plurals with s');
check.wanted('wait creatures: plurals', WORD_SPECIES_PLURAL, 'fdcc32e461c0af03',
  'editorial YES 12-26 (bus 3f880f): her meal, her way, the plurals with s');
check.same('wait creatures: unknown kind', 'creature', WAIT.WORD_WCR_CREATURE);
check.literals('wait creatures: who', [WAIT.WORD_WCR_THE, WAIT.WORD_WCR_A, WAIT.WORD_WCR_AN], html);

check.same('loika names: count', NAMES.length, LOIKA_NAME_COUNT);
check.same('loika names: order', [...NAMES], LOIKA_NAMES);

check.finish('the dark, dock, riding, wait and name words are the reference\'s');
