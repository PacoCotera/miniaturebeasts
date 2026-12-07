// The idle beats in progress (the reference's FX.beats, FX.beatDue and FX.beatCnt): run-time only, never saved. A named Loika keeps one
// track while she is in the place: when her next try by the clock is due, how many beats she has tried (the hash's count), and the beat she
// is making (none, or its kind, when it began, where she stood, which action it began at, how long she goes to her plant, the plant, the
// tile she stands beside it and when the hold ended). Her next try by the actions, `cr_bt`, is the place's own (state/creature.mjs), saved.
import { BEAT_TRACKS } from '../data/beat.mjs';

export function beat_new() {
  return {
    cell: -1,                              // the realm cell the tracks are of: another place starts them over (beat_clear)
    now: 0,                                // the page's clock (ms) as main last gave it: the rules of a beat have no clock of their own
    // the line a beat started by an action says (the reference's FX.beatLine): the Loika's id and what she does, -1 for none; taken by main
    say_id: -1, say_kind: 0, say_plant: 0,
    used: 0,                               // how many tracks are in use
    id: new Int32Array(BEAT_TRACKS),            // the Loika's id
    due: new Int32Array(BEAT_TRACKS),           // the clock's next try (ms), -1 until it is first made
    count: new Uint16Array(BEAT_TRACKS),        // how many tries by the clock are made: a part of the hash of the next
    on: new Uint8Array(BEAT_TRACKS),            // 1 while a beat is made
    kind: new Uint8Array(BEAT_TRACKS),          // data/beat.mjs BEAT_*
    at: new Int32Array(BEAT_TRACKS),            // when it began (ms)
    x: new Uint8Array(BEAT_TRACKS),             // the tile she stood on when it began; a beat ends when she is not on it
    y: new Uint8Array(BEAT_TRACKS),
    act: new Int32Array(BEAT_TRACKS),           // the action count it began at
    go: new Int16Array(BEAT_TRACKS),            // how long she goes to her plant (ms), 0 for a look
    plant_x: new Int8Array(BEAT_TRACKS),        // the plant of a groom, sniff or graze: signed, it may stand off the grid
    plant_y: new Int8Array(BEAT_TRACKS),
    plant: new Uint8Array(BEAT_TRACKS),         // its class (data/beat.mjs PLANT_*), which her line names
    stand_x: new Uint8Array(BEAT_TRACKS),       // the tile she stands on beside it
    stand_y: new Uint8Array(BEAT_TRACKS),
    end_at: new Int32Array(BEAT_TRACKS),        // when the hold ended (ms), -1 while it holds
    face: new Int8Array(BEAT_TRACKS),           // a look: the way she turns to him (-1, 0, 1)
    ph: new Uint8Array(BEAT_TRACKS),            // where the beat is (BEAT_PH_*), as beat_phase last worked it out
    along: new Int32Array(BEAT_TRACKS),         // in ph go or back: the ms along the way (the fraction along / of)
    of: new Int32Array(BEAT_TRACKS),            // the ms the way takes (go)
  };
}

// The track of Loika `id`, or -1.
export function beat_find(beat, id) {
  for (let i = 0; i < beat.used; i++) if (beat.id[i] === id) return i;
  return -1;
}

// The track of Loika `id`, made when she has none (-1 when the room is full).
export function beat_track(beat, id) {
  const found = beat_find(beat, id);
  if (found >= 0 || beat.used >= BEAT_TRACKS) return found;
  const at = beat.used;
  beat.used += 1;
  beat.id[at] = id;
  beat.due[at] = -1;
  beat.count[at] = 0;
  beat.on[at] = 0;
  return at;
}

// 1 while any Loika of the place has a beat in hand (it may be over by the clock and not yet taken off by her next try).
export function beat_any(beat) {
  for (let i = 0; i < beat.used; i++) if (beat.on[i] === 1) return 1;
  return 0;
}

// The place has changed: every track is dropped (a Loika of another place makes hers again).
export function beat_clear(beat) {
  beat.used = 0;
}
