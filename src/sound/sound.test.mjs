import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  EV_COUNT, EV_MOVED, EV_TOOK, EV_PUSHED, EV_TOOK_POD, EV_FED, EV_TOOK_LEFT, EV_TOOK_HER, EV_TELL, EV_STRIKE_LANDED, EV_REFUSED, EV_CALLED,
} from '../data/codes.mjs';
import {
  EVENT_ROWS, EVENT_SOUND, EVENT_FLAGS, EVENT_AT, VOICE_TRIANGLE,
  SND_COUNT, SND_FIRST, SND_LEN, SND_ROWS, SND_NOTES_MAX, SND_NONE, SND_FRUIT, SND_POD,
  SND_SLAB, SND_FEED,
  SND_TELL, SND_THEME_OUT, SND_THEME_HOME,
  SND_CALL, SND_STEP, SND_STEP_ALT, SND_STRIKE_LAND, SND_TICK, SND_DROP, SND_TALLY_POD, SND_TALLY_SETTLE, SND_PRINTS,
  FXF_BURST, FXF_FLOAT, AT_BUSH, AT_SLAB_LEFT, AT_FRONT, AT_LOIKA, AT_TILE,
} from '../data/effects.mjs';
import {
  sound_new, sound_event, sound_play, sound_drop, sound_notes, sound_samples, sound_take, sound_tally, sound_tally_open, sound_set_on,
} from './sound.mjs';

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
  assert.equal(SND_ROWS.length, next);
  for (const row of SND_ROWS) assert.equal(row.length, 8, 'voice, hz, hz_to, at, ms, gain, attack, release');
});

test('the takes, the push and the feeding have the reference rows', () => {
  assert.equal(EVENT_SOUND[EV_TOOK], SND_FRUIT);
  assert.equal(EVENT_SOUND[EV_PUSHED], SND_SLAB);
  assert.equal(EVENT_SOUND[EV_TOOK_POD], SND_POD);
  assert.equal(EVENT_SOUND[EV_TOOK_HER], SND_POD);
  assert.equal(EVENT_SOUND[EV_FED], SND_FEED);
  assert.equal(EVENT_SOUND[EV_MOVED], SND_STEP);
  assert.equal(EVENT_SOUND[EV_TELL], SND_TELL);
  assert.equal(EVENT_SOUND[EV_STRIKE_LANDED], SND_STRIKE_LAND);
  assert.equal(EVENT_AT[EV_TOOK], AT_BUSH);
  assert.equal(EVENT_AT[EV_PUSHED], AT_SLAB_LEFT);
  assert.equal(EVENT_AT[EV_TOOK_POD], AT_FRONT);
  assert.equal(EVENT_AT[EV_FED], AT_LOIKA);
  assert.ok(EVENT_FLAGS[EV_TOOK_POD] & FXF_BURST);
  assert.ok(EVENT_FLAGS[EV_TOOK_POD] & FXF_FLOAT);
  assert.ok(EVENT_FLAGS[EV_TOOK_LEFT] & FXF_FLOAT);
});

test('a sound is one queue entry; its notes start at four fifths of the one before and keep the reference\'s pitches', () => {
  const sound = sound_new();
  sound_event(sound, EV_TOOK_POD);
  assert.equal(sound.count, 1);
  assert.equal(sound.code[0], SND_POD);
  const notes = sound_notes(SND_POD, 0);
  assert.deepEqual(notes.map((n) => n[3]), [0, 64, 128]);
  assert.deepEqual(notes.map((n) => n[1]), [262, 392, 523]);
  assert.deepEqual(notes.map((n) => n[0]), [2, 2, 2], 'square, as the reference\'s blips');
  assert.equal(sound_take(sound), 1);
  assert.equal(sound.count, 0);
  assert.equal(sound.played, 1);
  assert.equal(sound.last, SND_POD);
});

test('a silent event queues nothing and the mute queues nothing', () => {
  const sound = sound_new();
  sound_event(sound, EV_REFUSED);
  assert.equal(sound.count, 0);
  sound_set_on(sound, 0);
  sound_event(sound, EV_TOOK);
  sound_event(sound, EV_MOVED);
  sound_drop(sound, 1000);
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
  assert.equal(sound.count, 1);
  assert.equal(sound.code[0], SND_TALLY_POD);
  sound_tally(sound, shown, 200);
  assert.equal(sound.count, 1, 'asked once');
  sound_take(sound);
  shown[1] = 2;
  sound_tally(sound, shown, 700);
  assert.equal(sound.count, 1);
  assert.equal(sound.code[0], SND_TICK);
  assert.deepEqual(sound_notes(SND_TICK, sound.pitch[0])[0].slice(1, 5), [520 + 120 + 80, 0, 0, 40]);
  sound_take(sound);
  sound_tally(sound, shown, 2000);
  assert.equal(sound.count, 1);
  assert.equal(sound.code[0], SND_TALLY_SETTLE);
  sound_take(sound);
  sound_tally(sound, shown, 2000);
  assert.equal(sound.count, 0);
  sound_tally_open(sound);
  sound_play(sound, SND_NONE);
  assert.equal(sound.count, 0);
});

test('the tell, step and strike have rows; a step ticks left and right on two noise clocks; a drop falls to three quarters', () => {
  const sound = sound_new();
  sound_event(sound, EV_TELL);
  sound_event(sound, EV_MOVED);
  sound_event(sound, EV_MOVED);
  sound_event(sound, EV_STRIKE_LANDED);
  sound_drop(sound, 1200);
  assert.deepEqual(Array.from(sound.code.subarray(0, 5)), [SND_TELL, SND_STEP, SND_STEP, SND_STRIKE_LAND, SND_DROP]);
  assert.equal(sound_notes(SND_STEP, sound.pitch[1])[0][1], 5500);
  assert.equal(sound_notes(SND_STEP, sound.pitch[2])[0][1], SND_STEP_ALT);
  assert.equal(sound_notes(SND_STRIKE_LAND, 0).length, 2, 'the crack and the roll');
  assert.deepEqual(sound_notes(SND_DROP, 1200)[0].slice(0, 5), [3, 1200, 900, 0, 30]);
  assert.equal(sound.pitch[4], 1200);
});

test('a sound renders once and is kept', () => {
  assert.equal(sound_samples(SND_TELL, 0), sound_samples(SND_TELL, 0));
  assert.notEqual(sound_samples(SND_STEP, 0), sound_samples(SND_STEP, SND_STEP_ALT));
});

test('the tune: both parts queue as one sound each, fit the queue, render under 3 s and stay under -25 dBFS', () => {
  const sound = sound_new();
  sound_play(sound, SND_THEME_OUT);
  sound_play(sound, SND_THEME_HOME);
  assert.deepEqual(Array.from(sound.code.subarray(0, 2)), [SND_THEME_OUT, SND_THEME_HOME]);
  for (const code of [SND_THEME_OUT, SND_THEME_HOME]) {
    const samples = sound_samples(code, 0);
    assert.ok(samples.length < 3 * 22050);
    assert.ok(Math.max(...samples.map(Math.abs)) < 0.056, 'under -25 dBFS');
  }
  sound_set_on(sound, 0);
  sound_take(sound);
  sound_play(sound, SND_THEME_OUT);
  assert.equal(sound.count, 0, 'muted: nothing is queued');
});

test('the Call: one soft triangle note that glides up, no longer than 150 ms, no louder than a step\'s tick, silenced by the mute', () => {
  const sound = sound_new();
  sound_event(sound, EV_CALLED);
  assert.equal(sound.last, SND_CALL);
  const notes = sound_notes(SND_CALL, 0);
  assert.equal(notes.length, 1, 'one note: no chord, no second ping');
  const [voice, hz, hz_to, at, ms, gain, attack, release] = notes[0];
  assert.equal(voice, VOICE_TRIANGLE);
  assert.ok(hz_to > hz && hz_to <= hz * 1.5, 'a glide up of a few notes\' width');
  assert.ok(at + ms <= 150);
  assert.ok(gain <= SND_ROWS[SND_FIRST[SND_STEP]][5], 'at or under the step tick');
  assert.ok(attack >= 10 && release >= 50, 'no click');
  sound_set_on(sound, 0);
  sound_take(sound);
  sound_event(sound, EV_CALLED);
  assert.equal(sound.count, 0);
});
