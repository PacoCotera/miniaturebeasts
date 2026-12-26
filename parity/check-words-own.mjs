// Checks the words the rewrite writes itself against the reference (rewrite-words-checks-1): data/back-words.mjs, data/map-words.mjs,
// data/boot-words.mjs and data/save-words.mjs. A word the reference also says is compared letter for letter. The rest has no reference
// counterpart (docs/differences.md "The map (wanted: the rewrite's map is its own design)", the start map's "storm here in N light" in
// the first entry of "Wanted", "The page frame"; the converter's and the kept-save screens exist only in the rewrite) and is pinned by
// a hash of its words, so that a change to them is seen and is the editor's to make.
// usage: REF_TREE=<unpacked reference> node parity/check-words-own.mjs      exit code 1 on a difference
import * as BACK from '../src/data/back-words.mjs';
import * as BOOT from '../src/data/boot-words.mjs';
import * as MAP from '../src/data/map-words.mjs';
import * as SAVE from '../src/data/save-words.mjs';
import * as WATCH from '../src/data/watch-words.mjs';
import * as CASSETTE from '../src/data/cassette-words.mjs';
import * as PARTNER from '../src/data/partner-words.mjs';
import * as LEE from '../src/data/lee-words.mjs';
import { compare } from './words-ref.mjs';

const check = compare();
const { LINE_BACK, MAP_TEXT, START_TEXT } = await check.load('src/data/line-words.mjs');
const { FIRST_TEXT } = await check.load('src/data/field-lines.mjs');
const { SIGN_NAME } = await check.load('src/data/field-words.mjs');

check.same('back: the menu', [LINE_BACK.menu], [BACK.BACK_MENU]);

const REFERENCE_MAP_WORDS = ['WORD_MAP_CLOSE', 'WORD_MAP_AHEAD', 'WORD_MAP_CLIFF', 'WORD_MAP_FOG', 'WORD_MAP_RANGE_EDGE', 'WORD_TEACH_GO',
  'WORD_START_NOTE', 'WORD_STORM_IN', 'WORD_STORM_BEHIND', 'WORD_MAP_SCREE', 'WORD_MAP_BANK', 'WORD_MAP_MORE_LAND', 'WORD_MAP_HIGH_CLIFFS',
  'WORD_MAP_SHORE', 'WORD_SIGN_POD', 'WORD_SIGN_TRACKS', 'WORD_SIGN_BEAT', 'WORD_SIGN_BOLT', 'WORD_TEACH_END'];
check.same('map: the words the reference says', [LINE_BACK.leave, MAP_TEXT.ahead, MAP_TEXT.cliff, MAP_TEXT.fog, MAP_TEXT.rangeEdge,
  FIRST_TEXT.teach.go, START_TEXT.noteWeather, START_TEXT.stormIn, START_TEXT.stormBehind,
  MAP_TEXT.scree, MAP_TEXT.bank, MAP_TEXT.moreLand, MAP_TEXT.highCliffs, MAP_TEXT.shore, SIGN_NAME.pod, SIGN_NAME.t,
  SIGN_NAME.b, SIGN_NAME.k, FIRST_TEXT.teach.endHere], REFERENCE_MAP_WORDS.map((name) => MAP[name]));
const own_map = Object.fromEntries(Object.entries(MAP).filter(([name]) => !REFERENCE_MAP_WORDS.includes(name)));
check.wanted('map: the rewrite\'s own words', own_map, 'f8426feb475e98d5',
  'the editor\'s map words, docs/differences.md "The map"; editorial YES 12-26 (bus 3f880f)');

check.wanted('boot: the screens outside the game', BOOT, 'b55af052ab47149b','the rewrite\'s own notice, kept-save and load-failed screens');
check.wanted('save: what a save the page cannot play says', SAVE, '59f0a73208c861d8','the converter\'s messages, only in the rewrite');
check.wanted('watch: the watch view and the field note card', WATCH, 'bbb3fe134cba56ec', 'the words of the watch screen, new in the rewrite; stand-ins for the editor');
check.wanted('partner: the sign, the menu row, the top bar and the check button', PARTNER,
  'fafb43f1df685bb6', 'the editor\'s final strings (bus db9e7c, w7-heel-1); editorial YES 12-26 (bus 3f880f)');

check.wanted('lee: her name, then the two lines', LEE, 'e6c57bf6095c40c8', 'the editor\'s final (design 12-22, azkon-lee-1)');

check.wanted('cassette: the card, the button and the answers', CASSETTE, '5a407734f4d76d9b', 'the words of picture 1 of the cassettes walkthrough (owner 12-11), stand-ins for the editor');

check.finish('the words the rewrite writes itself stand as pinned, the shared ones are the reference\'s');
