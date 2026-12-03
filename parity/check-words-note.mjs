// Checks the words of the note are the reference's, letter for letter: the hold's five lines (WORDS.ease.hold)
// and the Log's three rows (WORDS.book.habit, .near, .find). The note's own line is checked in play, press by press, by the recordings
// (parity/check-core-12.mjs: the "notes" column and the message column).
// usage: REF_TREE=<unpacked reference> node parity/check-words-note.mjs      exit code 1 on a difference
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { habit_log_line, near_log_line, find_log_line } from '../src/ui/habit-lines.mjs';
import { keep_line } from '../src/ui/keep-lines.mjs';
import { LOG_NOTE_SLEEP, LOG_NOTE_MID, LOG_NOTE_GAVE } from '../src/data/log.mjs';
import { ITEM_WHISKER, ITEM_CLAW } from '../src/data/hold.mjs';
import { KEEP_TEN, KEEP_EASE, KEEP_TELL, KEEP_WEATHER, KEEP_PART } from '../src/data/ease.mjs';

const ref = process.env.REF_TREE || new URL('../.scratch/refx', import.meta.url).pathname;
const { WORDS } = await import(pathToFileURL(join(ref, 'prototypes/exploration/src/data/words.mjs')).href);
const H = WORDS.habit;
let bad = 0;
const same = (what, want, got) => {
  if (want !== got) { bad += 1; console.error(`${what}: reference ${JSON.stringify(want)}; rewrite ${JSON.stringify(got)}`); }
};
const NAME = 'Pip';

const holds = [[KEEP_TEN, 'ten'], [KEEP_EASE, 'ease'], [KEEP_TELL, 'tell'], [KEEP_WEATHER, 'weather'], [KEEP_PART, 'part']];
for (const [why, key] of holds) same('hold ' + key, WORDS.ease.hold[key], keep_line({ msg_a: why }));

// What a far note gave is where she goes (the sleeper's: where she goes at first light), a mid note's her coat; nothing is the shape.
const roomWord = (kind, room) => (kind === 'sleep' && room === 'place' ? H.sleepPlace : H.rooms[room]);
for (const [range, range_bit, room] of [['far', 0, 'place'], ['mid', LOG_NOTE_MID, 'coat']]) {
  for (const [kind, sleep_bit] of [['still', 0], ['sleep', LOG_NOTE_SLEEP]]) {
    for (const gave of [0, LOG_NOTE_GAVE]) {
      const detail = 1 + range_bit + sleep_bit + gave;
      const said = gave === 0 ? H.shape[kind] : roomWord(kind, room);
      same('book habit ' + detail, WORDS.book.habit(NAME, H.name[kind], H.range[range], said), habit_log_line(NAME, detail));
    }
  }
}
same('book near', WORDS.book.near(NAME), near_log_line(NAME));
same('book find whisker', WORDS.book.find(NAME, 'whisker'), find_log_line(NAME, ITEM_WHISKER));
same('book find claw', WORDS.book.find(NAME, 'shed claw'), find_log_line(NAME, ITEM_CLAW));

if (bad > 0) { console.error(bad + ' differences'); process.exit(1); }
console.log('note words: all the reference\'s');
