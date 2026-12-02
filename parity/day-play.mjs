// Plays a day recording's presses (parity/replays/day-*.json) on the rewrite's core for the unit tests of rules/: the same as replay-kit.mjs's replay_play, for the recordings that start with no hold record.
// `each(step, g, lv, i)` sees the game after each press. Returns the number of presses played.
import { press_action } from '../src/rules/press.mjs';
import { keys_action, KEY_UP, KEY_DOWN, KEY_LEFT, KEY_RIGHT, KEY_CALL, KEY_CONFIRM } from '../src/input/keys.mjs';
import { json, start_place, start_game, START_NAMES, start_walk, BAKED } from './start.mjs';

const KEYS = { up: KEY_UP, down: KEY_DOWN, left: KEY_LEFT, right: KEY_RIGHT, call: KEY_CALL, confirm: KEY_CONFIRM };
const REPLAYS = new URL('./replays/', import.meta.url).pathname;

export function day_play(place_file, name, each) {
  const { lv } = start_place(BAKED + 'places/' + place_file);
  const doc = json(REPLAYS + name + '.json');
  const g = start_game(doc);
  start_walk(g, doc, lv);
  doc.steps.forEach((s, i) => {
    press_action(g, lv, keys_action(KEYS[s.key]), null, START_NAMES);
    each(s, g, lv, i);
  });
  return doc.steps.length;
}
