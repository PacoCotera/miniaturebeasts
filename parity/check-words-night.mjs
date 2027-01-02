// Checks the night and stone words against the reference, letter for letter (rewrite-words-checks-1): data/night-words.mjs (feeding,
// the night pod, first light) and data/pieces-words.mjs (the stone family). The editor's final copy of 12-05 for a fed Loika's bed is
// not the reference's and is pinned as wanted (docs/differences.md, "A fed Loika sleeps at her bed", rewrite-night-pod-1).
// usage: REF_TREE=<unpacked reference> node parity/check-words-night.mjs      exit code 1 on a difference
import * as NIGHT from '../src/data/night-words.mjs';
import * as PIECES from '../src/data/pieces-words.mjs';
import { compare } from './words-ref.mjs';

const check = compare();
const { WORDS, DAY_TEXT } = await check.load('src/data/words.mjs');
const { FIRST_TEXT, JUICE, SIGN_LINE } = await check.load('src/data/field-lines.mjs');
const html = check.text('index.html');
const CAP = 20;

// A line with a count in it, as five pieces: before, the name, between, the count, the plural s from two, after.
const with_count = (pieces, name, more) => pieces[0] + name + pieces[1] + more + pieces[2] + (more > 1 ? pieces[3] : '') + pieces[4];

check.same('night: offer', WORDS.fruit.offer, NIGHT.WORD_CHECK_OFFER);
check.same('night: take her up', WORDS.pod.take, NIGHT.WORD_CHECK_TAKE_HER);
check.same('night: fed', WORDS.habit.fed(''), NIGHT.WORD_FED);
// The dusk lines after a feeding are not the reference's on purpose (dusk-fed-words-2; docs/differences.md, "The dusk line after a feeding"): pinned as wanted.
check.wanted('night: the dusk lines, one and more than one', [NIGHT.WORD_DUSK_FED_ONE, NIGHT.WORD_DUSK_FED_MANY], 'aefdbfeca0a033f4',
  'the editor, bus 01bd823255 and ce804a9cd0; the lead, bus 7a5dc23efb, dusk-fed-words-2');
check.same('night: night', DAY_TEXT.nightFed('A'), NIGHT.WORD_NIGHT_FED[0] + 'A' + NIGHT.WORD_NIGHT_FED[1]);
check.same('night: night, two', DAY_TEXT.nightFedMore('A', 1), with_count(NIGHT.WORD_NIGHT_FED_MANY, 'A', 1));
check.same('night: night, three', DAY_TEXT.nightFedMore('A', 2), with_count(NIGHT.WORD_NIGHT_FED_MANY, 'A', 2));
check.same('night: woken', DAY_TEXT.nightWoken('A'), NIGHT.WORD_NIGHT_WOKEN[0] + 'A' + NIGHT.WORD_NIGHT_WOKEN[1]);
check.same('night: asleep in her pod', WORDS.pod.asleepPage, NIGHT.WORD_ASLEEP_IN_POD);
check.same('night: a set-out at night starts at dawn', DAY_TEXT.newDay, NIGHT.WORD_NEW_DAY_SET_OUT);
check.same('night: woke',WORDS.pod.wokeSet(''), NIGHT.WORD_WOKE_SET);
check.same('night: took her', JUICE.pod.line(1, 'A'), 'A' + NIGHT.WORD_TOOK_HER[0]);
check.wanted('night: her pod opened at morning', [NIGHT.WORD_POD_OPENED, NIGHT.WORD_PODS_OPENED], '0b7c1d11490d292d',
  'the editor, bus 37b3d27111, pod-opens-word-1');
check.wanted('night: the bed words', [NIGHT.WORD_FED_BED, NIGHT.WORD_BED_AT, NIGHT.WORD_BED_SIDE, NIGHT.WORD_POD_SHUT], '07cbf3297ee8d684',
  'the editor, 12-05, rewrite-night-pod-1');

check.same('stone: teach', [FIRST_TEXT.teach.stone, WORDS.strike.tile], [PIECES.WORD_TEACH_STONE, PIECES.WORD_TEACH_STRIKE]);
check.same('stone: labels', [WORDS.takeDew, WORDS.strike.read, WORDS.press.stone, WORDS.press.tree, FIRST_TEXT.face.stone, FIRST_TEXT.face.strike],
  [PIECES.WORD_CHECK_TAKE_DEW, PIECES.WORD_CHECK_READ_MARK, PIECES.WORD_CHECK_PRESS_STONE, PIECES.WORD_CHECK_PRESS_TREE,
    PIECES.WORD_CHECK_FACE_STONE, PIECES.WORD_CHECK_FACE_MARK]);
check.literals('stone: labels typed in index.html', [PIECES.WORD_CHECK_TAKE_CHARGE, PIECES.WORD_CHECK_TAKE_TUFT], html);
check.same('stone: mark context', [WORDS.strike.ctx(3), WORDS.strike.ctxShort(3)],
  [PIECES.WORD_MARK_CTX[0] + 3 + PIECES.WORD_MARK_CTX[1], PIECES.WORD_MARK_CTX_SHORT[0] + 3 + PIECES.WORD_MARK_CTX_SHORT[1]]);
check.same('stone: mark, hold full', WORDS.strike.holdFull, PIECES.WORD_MARK_FULL);
check.same('stone: refusals', [WORDS.refuse.dew(CAP), WORDS.refuse.charge(CAP), WORDS.refuse.tuft(CAP)],
  [PIECES.WORD_REFUSE_DEW, PIECES.WORD_REFUSE_CHARGE, PIECES.WORD_REFUSE_TUFT]);
check.same('stone: takes', [JUICE.stone.line(3), JUICE.cup.line(3), WORDS.strike.press(3)],
  [PIECES.WORD_TOOK_CHARGE[0] + 3 + PIECES.WORD_TOOK_CHARGE[1], PIECES.WORD_TOOK_ESSENCE[0] + 3 + PIECES.WORD_TOOK_ESSENCE[1],
    PIECES.WORD_READ_MARK[0] + 3 + PIECES.WORD_READ_MARK[1]]);
check.same('stone: press, no room', WORDS.pressNoRoom(5, CAP), PIECES.WORD_PRESS_NO_ROOM[0] + 5 + PIECES.WORD_PRESS_NO_ROOM[1]);
check.same('stone: press, lost', WORDS.pressLost(CAP), PIECES.WORD_PRESS_LOST);
check.same('stone: first plate lost', SIGN_LINE.shield, PIECES.WORD_PLATE_LOST_FIRST);
check.literals('stone: struck again', PIECES.WORD_STRUCK_AGAIN, html);
check.same('stone: keeps the rest', WORDS.full('A', CAP, WORDS.stoneKeeps), PIECES.WORD_STONE_KEEPS[0] + 'A' + PIECES.WORD_STONE_KEEPS[1]);
check.same('stone: left, strike marks', WORDS.strike.left, PIECES.WORD_LEFT_STRIKE);
// The editor's 'a dew cup' / 'dew cups' for the reference's 'a full cup' / 'full cups' (foot-words-1, bus e75c3b9b93).
check.literals('stone: left, typed in index.html',
  [PIECES.WORD_LEFT_CHARGE, PIECES.WORD_LEFT_WARM, PIECES.WORD_LEFT_DEW, PIECES.WORD_LEFT_TUFT], html,
  { 'a dew cup': 'the editor, foot-words-1', 'dew cups': 'the editor, foot-words-1' });

check.finish('the night and stone words are the reference\'s');
