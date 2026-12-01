// Keys to actions. The platform turns what the browser or the device gives into these small key codes; the rest of the game knows only the action.
import {
  ACT_NONE, ACT_UP, ACT_DOWN, ACT_LEFT, ACT_RIGHT, ACT_CALL, ACT_CONFIRM,
  DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT,
} from '../data/walk.mjs';
import { ACT_CASE } from '../data/hold.mjs';
import { ACT_BACK } from '../data/end.mjs';

export const KEY_NONE = 0;
export const KEY_UP = 1;
export const KEY_DOWN = 2;
export const KEY_LEFT = 3;
export const KEY_RIGHT = 4;
export const KEY_CALL = 5;
export const KEY_CONFIRM = 6;
export const KEY_CASE = 30;
export const KEY_BACK = 31;

export function keys_action(key) {
  if (key === KEY_UP) return ACT_UP;
  if (key === KEY_DOWN) return ACT_DOWN;
  if (key === KEY_LEFT) return ACT_LEFT;
  if (key === KEY_RIGHT) return ACT_RIGHT;
  if (key === KEY_CALL) return ACT_CALL;
  if (key === KEY_CONFIRM) return ACT_CONFIRM;
  if (key === KEY_CASE) return ACT_CASE;
  if (key === KEY_BACK) return ACT_BACK;
  return ACT_NONE;
}

// The direction an action walks, or -1 for an action that does not walk.
export function action_dir(action) {
  if (action === ACT_UP) return DIR_UP;
  if (action === ACT_DOWN) return DIR_DOWN;
  if (action === ACT_LEFT) return DIR_LEFT;
  if (action === ACT_RIGHT) return DIR_RIGHT;
  return -1;
}
