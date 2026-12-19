// The sound layer: one table from event to sound (data/effects.mjs) and one player's queue. A sound is a few notes of whole numbers
// (SND_ROWS); the synth (sound/synth.mjs) renders them to PCM once per sound and this module keeps it, so the page and the device play
// the same samples. This module only fills the queue; the page plays it (platform/audio.mjs), so the core stays in node.
import {
  SND_NONE, SND_TALLY_POD, SND_TALLY_SETTLE, SND_STEP, SND_TICK, SND_DROP, SND_FIRST, SND_LEN, SND_ROWS, SND_STEP_ALT, SND_TICK_GAIN,
  SND_DROP_GAIN, SND_DROP_MS, SND_DROP_REL, VOICE_SQUARE, VOICE_TRIANGLE, TICK_HZ, TICK_ROW, TICK_COUNT, TICK_MS, EVENT_SOUND,
} from '../data/effects.mjs';
import { TALLY_N, TALLY_MS } from '../data/end.mjs';
import { render } from './synth.mjs';

const QUEUE_MAX = 24;

// The queue: n sounds, each its code and the number it is made with (the pitch of a step's tick, a tally tick or a drop; else 0).
// played counts the sounds asked since the page opened, last the latest one's code.
export function sound_new() {
  return {
    on: 1, count: 0, code: new Uint8Array(QUEUE_MAX), pitch: new Int16Array(QUEUE_MAX), played: 0, last: SND_NONE, steps: 0,
    seen: new Int16Array(TALLY_N), settled: 0,
  };
}

// The Options panel's mute: 1 plays, 0 is silence (nothing is queued).
export function sound_set_on(sound, on) {
  sound.on = on;
}

function sound_add(sound, code, pitch) {
  sound.played += 1;
  sound.last = code;
  if (sound.count >= QUEUE_MAX) return;
  sound.code[sound.count] = code;
  sound.pitch[sound.count] = pitch;
  sound.count += 1;
}

// A sound by its code (data/effects.mjs SND_*): into the queue. A step's tick alternates its noise clock, left and right.
export function sound_play(sound, code) {
  if (code === SND_NONE || sound.on === 0) return;
  let pitch = 0;
  if (code === SND_STEP) {
    pitch = sound.steps === 0 ? 0 : SND_STEP_ALT;
    sound.steps = 1 - sound.steps;
  }
  sound_add(sound, code, pitch);
}

// A raindrop of the given pitch (Hz): the page draws it from its own random, never the game's.
export function sound_drop(sound, hz) {
  if (sound.on === 1) sound_add(sound, SND_DROP, hz);
}

// What an event plays: its row of data/effects.mjs.
export function sound_event(sound, kind) {
  sound_play(sound, EVENT_SOUND[kind]);
}

// The notes of a queued sound: the table's rows, or for a made one its single note.
export function sound_notes(code, pitch) {
  if (code === SND_TICK) return [[VOICE_SQUARE, pitch, 0, 0, TICK_MS, SND_TICK_GAIN, 0, TICK_MS]];
  if (code === SND_DROP) return [[VOICE_TRIANGLE, pitch, Math.floor((pitch * 3) / 4), 0, SND_DROP_MS, SND_DROP_GAIN, 0, SND_DROP_REL]];
  const notes = [];
  for (let i = 0; i < SND_LEN[code]; i++) notes.push(SND_ROWS[SND_FIRST[code] + i].slice());
  if (code === SND_STEP && pitch !== 0) notes[0][1] = pitch;
  return notes;
}

// The PCM of a queued sound, rendered the first time it is asked and kept.
const samples_kept = new Map();
export function sound_samples(code, pitch) {
  const key = code * 65536 + pitch;
  let samples = samples_kept.get(key);
  if (samples === undefined) {
    samples = render(sound_notes(code, pitch));
    samples_kept.set(key, samples);
  }
  return samples;
}

// The tally's sounds as it counts (the reference's tallySounds): a tick as each count rises, the pods' with a knock, and the
// settle once at the end. shown: what each count shows at e ms into the tally. The sounds are asked once each; a tally that
// opens again starts from nothing (sound_tally_open).
export function sound_tally(sound, shown, passed) {
  for (let i = 0; i < TALLY_N; i++) {
    if (shown[i] <= sound.seen[i]) continue;
    sound.seen[i] = shown[i];
    if (i === 0) sound_play(sound, SND_TALLY_POD);
    else if (sound.on === 1) sound_add(sound, SND_TICK, TICK_HZ + i * TICK_ROW + shown[i] * TICK_COUNT);
  }
  if (passed >= TALLY_MS && sound.settled === 0) {
    sound.settled = 1;
    sound_play(sound, SND_TALLY_SETTLE);
  }
}

// A tally begins: nothing has been counted or settled yet.
export function sound_tally_open(sound) {
  sound.seen.fill(0);
  sound.settled = 0;
}

// The queue taken by the player: it is emptied (the sounds stay in the arrays for the one who read n).
export function sound_take(sound) {
  const count = sound.count;
  sound.count = 0;
  return count;
}
