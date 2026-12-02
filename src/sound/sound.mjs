// The sound layer: one table from event to sound (data/effects.mjs) and one player's queue. The reference's sounds are square-wave blips written as [Hz, ms] notes, no files, so
// they are made here from whole numbers: each sound is a few notes, each note starting at four fifths of the one before's length after it. This module only fills the queue;
// the page plays it (platform/audio.mjs), so the core stays in node and the device's own player takes the same queue.
import {
  SND_NONE, SND_TALLY_POD, SND_TALLY_SETTLE, SND_FIRST, SND_LEN, SND_HZ, SND_MS, SND_STEP_NUM, SND_STEP_DEN, SND_NOTES_MAX,
  TICK_HZ, TICK_ROW, TICK_COUNT, TICK_MS, EVENT_SOUND,
} from '../data/effects.mjs';
import { TALLY_N, TALLY_MS } from '../data/end.mjs';

export const QUEUE_MAX = 24;

// The queue: n notes, each its pitch (Hz), its length (ms) and its start (ms after the call that asks). played counts the sounds asked since the page opened, last the latest one's code.
export function sound_new() {
  return {
    on: 1, n: 0, hz: new Int16Array(QUEUE_MAX), ms: new Int16Array(QUEUE_MAX), at: new Int16Array(QUEUE_MAX), played: 0, last: SND_NONE,
    seen: new Int16Array(TALLY_N), settled: 0,
  };
}

// The Options panel's mute: 1 plays, 0 is silence (nothing is queued).
export function sound_set_on(s, on) {
  s.on = on;
}

function note_add(s, hz, ms, at) {
  if (s.n >= QUEUE_MAX) return;
  s.hz[s.n] = hz;
  s.ms[s.n] = ms;
  s.at[s.n] = at;
  s.n += 1;
}

// A sound by its code (data/effects.mjs SND_*): its notes into the queue.
export function sound_play(s, code) {
  if (code === SND_NONE || s.on === 0) return;
  let at = 0;
  for (let i = 0; i < SND_LEN[code] && i < SND_NOTES_MAX; i++) {
    const k = SND_FIRST[code] + i;
    note_add(s, SND_HZ[k], SND_MS[k], at);
    at += Math.floor((SND_MS[k] * SND_STEP_NUM) / SND_STEP_DEN);
  }
  s.played += 1;
  s.last = code;
}

// What an event plays: its row of data/effects.mjs.
export function sound_event(s, kind) {
  sound_play(s, EVENT_SOUND[kind]);
}

// The tally's sounds as it counts (the reference's tallySounds): a tick as each count rises, the pods' with a knock, and the settle once at the end. shown: what each count shows at e ms
// into the tally. The sounds are asked once each; a tally that opens again starts from nothing (sound_tally_open).
export function sound_tally(s, shown, e) {
  for (let i = 0; i < TALLY_N; i++) {
    if (shown[i] <= s.seen[i]) continue;
    s.seen[i] = shown[i];
    if (i === 0) sound_play(s, SND_TALLY_POD);
    else if (s.on === 1) {
      note_add(s, TICK_HZ + i * TICK_ROW + shown[i] * TICK_COUNT, TICK_MS, 0);
      s.played += 1;
    }
  }
  if (e >= TALLY_MS && s.settled === 0) {
    s.settled = 1;
    sound_play(s, SND_TALLY_SETTLE);
  }
}

// A tally begins: nothing has been counted or settled yet.
export function sound_tally_open(s) {
  s.seen.fill(0);
  s.settled = 0;
}

// The queue taken by the player: it is emptied (the notes stay in the arrays for the one who read n).
export function sound_take(s) {
  const n = s.n;
  s.n = 0;
  return n;
}
