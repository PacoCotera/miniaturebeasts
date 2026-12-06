// Checks the habit and prints words against the reference, letter for letter (rewrite-words-checks-1): data/habit-words.mjs and
// data/prints-words.mjs against WORDS.habit, WORDS.prints, WORDS.book.prints, WORDS.haunt and WORDS.her of src/data/words.mjs. The
// reference has no words for the calm habit's tell and beats (not built, docs/differences.md "Her sleep tell" and the calm entries), so
// the rewrite's entries for it are empty.
// usage: REF_TREE=<unpacked reference> node parity/check-words-habit.mjs      exit code 1 on a difference
import * as HABIT from '../src/data/habit-words.mjs';
import * as PRINTS from '../src/data/prints-words.mjs';
import { compare } from './words-ref.mjs';

const check = compare();
const { WORDS } = await check.load('src/data/words.mjs');
const habit = WORDS.habit;
const PARTS = ['dawn', 'morning', 'midday', 'afternoon', 'dusk', 'night'];
const by_part = (table) => PARTS.map((part) => table[part]);

check.same('habit: tell', ['', habit.tell.sleep, '', habit.tell.shake], HABIT.WORD_TELL);
check.same('habit: beats', [[], habit.beat.sleep, [], habit.beat.shake], HABIT.WORD_BEAT);
check.same('habit: lost', habit.lost, HABIT.WORD_LOST);
check.same('habit: names', [habit.name.still, habit.name.sleep, '', habit.name.shake], HABIT.WORD_NAME);
check.same('habit: card still', habit.card('A', 'B', false), 'A' + HABIT.WORD_CARD_JOIN + HABIT.WORD_CARD_STILL + 'B');
check.same('habit: card known', habit.cardKnown('A'), 'A' + HABIT.WORD_CARD_KNOWN);
check.same('habit: sleep wants', [habit.rooms.coat, habit.rooms.face, habit.sleepPlace], HABIT.WORD_WANT_SLEEP);
check.same('habit: note asleep', habit.asleep, HABIT.WORD_NOTE_ASLEEP);
check.same('habit: note range', [habit.range.far, habit.range.mid, habit.range.near], HABIT.WORD_NOTE_RANGE);
check.same('habit: note gave', [habit.rooms.coat, habit.rooms.face, habit.rooms.place], HABIT.WORD_NOTE_GAVE);
check.same('habit: shapes', [habit.shape.still, habit.shape.sleep, '', habit.shape.shake], HABIT.WORD_SHAPE);
check.same('habit: first note', habit.first, HABIT.WORD_NOTE_FIRST);
check.same('habit: sighting', habit.sighting, HABIT.WORD_NOTE_SIGHTING);
check.same('habit: stirring', habit.asleepStirred, HABIT.WORD_NOTE_STIRRED);
check.same('habit: samples', ['', '', habit.sample(habit.sampleName.whisker), habit.sample(habit.sampleName.claw)], HABIT.WORD_NOTE_SAMPLE);
check.same('habit: satchel full', ' · ' + habit.noRoom, HABIT.WORD_NOTE_NO_ROOM);

check.same('prints: read', [WORDS.prints.read, WORDS.prints.readCtx], [PRINTS.WORD_PRINTS_READ, PRINTS.WORD_PRINTS_READ_CTX]);
check.same('prints: was here', WORDS.prints.line('A', 'B'), 'A' + PRINTS.WORD_PRINTS_WAS_HERE + 'B');
check.same('prints: bolted', WORDS.prints.bolted(''), PRINTS.WORD_PRINTS_BOLTED);
check.same('prints: her page', WORDS.prints.page, PRINTS.WORD_PRINTS_PAGE);
check.same('prints: beds', [WORDS.prints.bed, WORDS.prints.placeAny], [PRINTS.WORD_PRINTS_BED, PRINTS.WORD_PRINTS_ANY]);
check.same('prints: went', WORDS.prints.went('A', 'B'), PRINTS.WORD_PRINTS_WENT[0] + 'A' + PRINTS.WORD_PRINTS_WENT[1] + 'B');
check.same('prints: when', by_part(WORDS.prints.when), PRINTS.WORD_PRINTS_WHEN);
check.same('prints: when yesterday', by_part(WORDS.prints.whenYday), PRINTS.WORD_PRINTS_WHEN_YDAY);
check.same('prints: left at', by_part(WORDS.prints.leftAt), PRINTS.WORD_PRINTS_LEFT_AT);
const places = ['reed', 'shore', 'sweep', 'grove', 'outcrop'];
check.same('prints: place', ['', ...places.map((kind) => WORDS.prints.place[kind])], PRINTS.WORD_PRINTS_PLACE);
check.same('prints: the Log', WORDS.book.prints('A', 'B'), PRINTS.WORD_LOG_PRINTS[0] + 'A' + PRINTS.WORD_PRINTS_WAS_HERE + 'B' + PRINTS.WORD_LOG_PRINTS[1]);
check.same('prints: her page rows', ['', ...places.map((kind) => WORDS.haunt[kind]), WORDS.her.bed], PRINTS.WORD_HER_HAUNT);

check.finish('the habit and prints words are the reference\'s');
