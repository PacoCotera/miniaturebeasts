// Keys to actions. The platform turns what the browser or the device gives into these small key codes; the rest of
// the game knows only the action.
import {
  ACT_NONE, ACT_UP, ACT_DOWN, ACT_LEFT, ACT_RIGHT, ACT_CALL, ACT_CONFIRM, ACT_CASE, ACT_BACK, ACT_DOCK, ACT_LIFT
} from '../data/codes.mjs';

export const KEY_UP = 1;
export const KEY_DOWN = 2;
export const KEY_LEFT = 3;
export const KEY_RIGHT = 4;
export const KEY_CALL = 5;
export const KEY_CONFIRM = 6;
export const KEY_CASE = 30;
export const KEY_BACK = 31;
// The page's Dock control (the cradle's hall sensor on the device): no keyboard key and no pad key carries them. One control, so the page
// sends the one the seat asks for.
export const KEY_DOCK = 32;
export const KEY_LIFT = 33;

// The action of each key code; a code with no entry is no action (ACT_NONE is 0).
const ACTION_OF = new Uint8Array(KEY_LIFT + 1);
ACTION_OF[KEY_UP] = ACT_UP;
ACTION_OF[KEY_DOWN] = ACT_DOWN;
ACTION_OF[KEY_LEFT] = ACT_LEFT;
ACTION_OF[KEY_RIGHT] = ACT_RIGHT;
ACTION_OF[KEY_CALL] = ACT_CALL;
ACTION_OF[KEY_CONFIRM] = ACT_CONFIRM;
ACTION_OF[KEY_CASE] = ACT_CASE;
ACTION_OF[KEY_BACK] = ACT_BACK;
ACTION_OF[KEY_DOCK] = ACT_DOCK;
ACTION_OF[KEY_LIFT] = ACT_LIFT;

export function keys_action(key) {
  return key >= 0 && key < ACTION_OF.length ? ACTION_OF[key] : ACT_NONE;
}
