// Plays a recorded replay's presses on the rewrite's core for the unit tests of rules/: each press is made through press_action, and `each(step, g, lv, i)` sees the game after it.
// The start is parity/start.mjs's (the way every checker starts). The replays are the reference's recordings (parity/replays/*.json); their words are the reference's.
import { hold_set_mat } from '../src/state/hold.mjs';
import { keys_action, KEY_UP, KEY_DOWN, KEY_LEFT, KEY_RIGHT, KEY_CALL, KEY_CONFIRM } from '../src/input/keys.mjs';
import { json, start_place, start_game, press_named, start_walk, day_in_force } from './start.mjs';

const KEYS = { up: KEY_UP, down: KEY_DOWN, left: KEY_LEFT, right: KEY_RIGHT, call: KEY_CALL, confirm: KEY_CONFIRM };
const HERE = new URL('./', import.meta.url).pathname;

// The recording's own file and the baked place it was made on. Returns the number of presses played.
export function replay_play(place_file, replay_file, each) {
  const { lv } = start_place(HERE + '../baked/places/' + place_file);
  const doc = json(HERE + 'replays/' + replay_file + '.json');
  const g = start_game(doc);
  hold_set_mat(g.hold, 0, doc.start.hold.e);
  hold_set_mat(g.hold, 1, doc.start.hold.d);
  hold_set_mat(g.hold, 2, doc.start.hold.s);
  start_walk(g, doc, lv);
  doc.steps.forEach((s, i) => {
    press_named(g, lv, keys_action(KEYS[s.key]));
    each(s, g, lv, i);
  });
  day_in_force();   // the replay was played on the day it was recorded with
  return doc.steps.length;
}

// The places the slab replays were recorded on: [baked file, replay name].
export const SLAB_REPLAYS = [
  ['g7-40-52.json', 'slab-s1-c200-calls'], ['g7-40-52.json', 'slab-s1-c200-mat'], ['g7-40-52.json', 'slab-s1-c200-mat-s19'], ['g7-40-52.json', 'slab-s1-c200-random'],
  ['g7-35-53.json', 'slab-s1-c211-pod'], ['g7-35-53.json', 'slab-s1-c211-calls'], ['g7-35-53.json', 'slab-s1-c211-random'],
  ['g7-35-50.json', 'slab-s1-c163-find'], ['g7-35-50.json', 'slab-s1-c163-calls'], ['g7-35-50.json', 'slab-s1-c163-random'],
];
