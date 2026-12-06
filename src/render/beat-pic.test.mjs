// Which picture a beat shows by the ms its hold has run (render/beat-pic.mjs): the look's nine frames of which seven are shown, the groom's
// plain and saddled cycles, the dip of a sniff and a graze. Run: node --test src/render/beat-pic.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { beat_pic, beat_dip } from './beat-pic.mjs';
import {
  CR_MAX, CREATURE_BEAT_LOOK_PLAIN, CREATURE_BEAT_LOOK_SADDLED, CREATURE_BEAT_GROOM_PLAIN, CREATURE_BEAT_GROOM_SADDLED,
} from '../data/creatures.mjs';
import { BEAT_GROOM, BEAT_SNIFF, BEAT_GRAZE, BEAT_LOOK, BEAT_DIP,
  BEAT_PIC_LOOK_PLAIN, BEAT_PIC_LOOK_SADDLED, BEAT_PIC_GROOM_PLAIN, BEAT_PIC_GROOM_SADDLED, BEAT_TRACKS } from '../data/beat.mjs';

test('the places of the pictures are those of the pack: BEAT_PIC_* hold CREATURE_BEAT_* of data/creatures.mjs', () => {
  assert.deepEqual([BEAT_PIC_LOOK_PLAIN, BEAT_PIC_LOOK_SADDLED, BEAT_PIC_GROOM_PLAIN, BEAT_PIC_GROOM_SADDLED],
    [CREATURE_BEAT_LOOK_PLAIN, CREATURE_BEAT_LOOK_SADDLED, CREATURE_BEAT_GROOM_PLAIN, CREATURE_BEAT_GROOM_SADDLED]);
  assert.equal(BEAT_TRACKS, CR_MAX);
});

test('a look shows frames 1 to 7 of nine, 140 ms each, her idle for the first and the last two, and loops', () => {
  const frames = [];
  for (let frame = 0; frame < 18; frame++) frames.push(beat_pic(BEAT_LOOK, frame * 140 + 70, 0));
  const plain = CREATURE_BEAT_LOOK_PLAIN;
  assert.deepEqual(frames.slice(0, 9), [-1, plain, plain + 1, plain + 2, plain + 3, plain + 4, plain + 5, plain + 6, -1]);
  assert.deepEqual(frames.slice(9), [-1, plain, plain + 1, plain + 2, plain + 3, plain + 4, plain + 5, plain + 6, -1]);
  assert.equal(beat_pic(BEAT_LOOK, 140 * 4, 1), CREATURE_BEAT_LOOK_SADDLED + 3);
});

test('the plain groom is her idle, the half-turn, the groom held, the half-turn: 250, 200, 1200, 200 ms, looped', () => {
  const at = (ms) => beat_pic(BEAT_GROOM, ms, 0);
  const turn = CREATURE_BEAT_GROOM_PLAIN;
  const times = [0, 249, 250, 449, 450, 1649, 1650, 1849, 1850, 2099, 2100];
  assert.deepEqual(times.map(at), [-1, -1, turn, turn, turn + 1, turn + 1, turn, turn, -1, -1, turn]);   // 1850 starts the next cycle
});

test('the saddled groom is her idle, the groom held, her idle: 250, 1200, 200 ms', () => {
  const at = (ms) => beat_pic(BEAT_GROOM, ms, 1);
  const want = [-1, -1, CREATURE_BEAT_GROOM_SADDLED, CREATURE_BEAT_GROOM_SADDLED, -1, -1];
  assert.deepEqual([at(0), at(249), at(250), at(1449), at(1450), at(1649)], want);
});

test('a sniff and a graze have no picture and sink her idle; a groom and a look do not', () => {
  assert.deepEqual([BEAT_SNIFF, BEAT_GRAZE].map((kind) => beat_pic(kind, 1000, 0)), [-1, -1]);
  assert.deepEqual([BEAT_SNIFF, BEAT_GRAZE, BEAT_GROOM, BEAT_LOOK].map(beat_dip), [BEAT_DIP, BEAT_DIP, 0, 0]);
});
