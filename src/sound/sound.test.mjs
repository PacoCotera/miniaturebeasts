import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  EV_COUNT, EV_MOVED, EV_TOOK, EV_PUSHED, EV_TOOK_POD, EV_FED, EV_TOOK_LEFT, EV_TOOK_HER,
} from '../data/codes.mjs';
import {
  EVENT_ROWS, EVENT_SOUND, EVENT_FLAGS, EVENT_AT, SND_COUNT, SND_FIRST, SND_LEN, SND_HZ, SND_MS, SND_NOTES_MAX, SND_NONE, SND_FRUIT, SND_POD, SND_SLAB, SND_FEED,
  FXF_BURST, FXF_FLOAT, AT_BUSH, AT_SLAB, AT_FRONT, AT_LOIKA, AT_TILE,
} from '../data/effects.mjs';
import { sound_new, sound_event, sound_play, sound_take, sound_tally, sound_tally_open, sound_set_on } from './sound.mjs';

test('every event has its row, in the order of the codes, and no row names a sound or a place that is not there', () => {
  assert.equal(EVENT_ROWS.length, EV_COUNT);
  for (let i = 0; i < EV_COUNT; i++) {
    assert.equal(EVENT_ROWS[i][0], i, 'row ' + i);
    assert.ok(EVENT_SOUND[i] < SND_COUNT);
    assert.ok(EVENT_AT[i] <= AT_TILE);
  }
});

// The notes are the reference's: parity/check-sound.mjs compares all of them with the reference's blips.mjs (row 27, docs/assets.md).
test('the sound table lays each sound\'s notes one after the other, none over the end of the tables', () => {
  let next = 0;
  for (let code = 1; code < SND_COUNT; code++) {
    assert.equal(SND_FIRST[code], next, 'sound ' + code);
    assert.ok(SND_LEN[code] >= 1 && SND_LEN[code] <= SND_NOTES_MAX);
    next += SND_LEN[code];
  }
  assert.equal(SND_HZ.length, next);
  assert.equal(SND_MS.length, next);
});

test('the takes, the push and the feeding have the reference rows', () => {
  assert.equal(EVENT_SOUND[EV_TOOK], SND_FRUIT);
  assert.equal(EVENT_SOUND[EV_PUSHED], SND_SLAB);
  assert.equal(EVENT_SOUND[EV_TOOK_POD], SND_POD);
  assert.equal(EVENT_SOUND[EV_TOOK_HER], SND_POD);
  assert.equal(EVENT_SOUND[EV_FED], SND_FEED);
  assert.equal(EVENT_SOUND[EV_MOVED], SND_NONE);
  assert.equal(EVENT_AT[EV_TOOK], AT_BUSH);
  assert.equal(EVENT_AT[EV_PUSHED], AT_SLAB);
  assert.equal(EVENT_AT[EV_TOOK_POD], AT_FRONT);
  assert.equal(EVENT_AT[EV_FED], AT_LOIKA);
  assert.ok(EVENT_FLAGS[EV_TOOK_POD] & FXF_BURST);
  assert.ok(EVENT_FLAGS[EV_TOOK_POD] & FXF_FLOAT);
  assert.ok(EVENT_FLAGS[EV_TOOK_LEFT] & FXF_FLOAT);
});

test('notes start at four fifths of the one before', () => {
  const sound = sound_new();
  sound_event(sound, EV_TOOK_POD);
  assert.equal(sound.count, 3);
  assert.deepEqual(Array.from(sound.at.subarray(0, 3)), [0, 64, 128]);
  assert.deepEqual(Array.from(sound.hz.subarray(0, 3)), [262, 392, 523]);
  assert.equal(sound_take(sound), 3);
  assert.equal(sound.count, 0);
  assert.equal(sound.played, 1);
  assert.equal(sound.last, SND_POD);
});

test('a silent event queues nothing and the mute queues nothing', () => {
  const sound = sound_new();
  sound_event(sound, EV_MOVED);
  assert.equal(sound.count, 0);
  sound_set_on(sound, 0);
  sound_event(sound, EV_TOOK);
  assert.equal(sound.count, 0);
  assert.equal(sound.played, 0);
});

test('the tally ticks once as each count rises, knocks for the pods and settles once', () => {
  const sound = sound_new();
  sound_tally_open(sound);
  const shown = new Int16Array([0, 0, 0]);
  sound_tally(sound, shown, 0);
  assert.equal(sound.count, 0);
  shown[0] = 1;
  sound_tally(sound, shown, 100);
  assert.equal(sound.count, 2);
  assert.deepEqual(Array.from(sound.hz.subarray(0, 2)), [110, 82]);
  sound_tally(sound, shown, 200);
  assert.equal(sound.count, 2, 'asked once');
  sound_take(sound);
  shown[1] = 2;
  sound_tally(sound, shown, 700);
  assert.equal(sound.count, 1);
  assert.equal(sound.hz[0], 520 + 120 + 80);
  assert.equal(sound.ms[0], 40);
  sound_take(sound);
  sound_tally(sound, shown, 2000);
  assert.equal(sound.count, 3);
  assert.deepEqual(Array.from(sound.hz.subarray(0, 3)), [392, 523, 659]);
  sound_take(sound);
  sound_tally(sound, shown, 2000);
  assert.equal(sound.count, 0);
  sound_tally_open(sound);
  sound_play(sound, SND_NONE);
  assert.equal(sound.count, 0);
});
