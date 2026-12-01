// One press: the action input made goes to the one rule that answers it. The page and the replay checks both press through here.
import { ACT_UP, ACT_DOWN, ACT_LEFT, ACT_RIGHT, ACT_CALL, ACT_CONFIRM, DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT } from '../data/walk.mjs';
import { walk_press } from './walk.mjs';
import { call_press } from './call.mjs';
import { finds_confirm } from './finds.mjs';

export function press_action(g, lv, action) {
  if (action === ACT_UP) walk_press(g, lv, DIR_UP);
  else if (action === ACT_DOWN) walk_press(g, lv, DIR_DOWN);
  else if (action === ACT_LEFT) walk_press(g, lv, DIR_LEFT);
  else if (action === ACT_RIGHT) walk_press(g, lv, DIR_RIGHT);
  else if (action === ACT_CALL) call_press(g, lv);
  else if (action === ACT_CONFIRM) finds_confirm(g, lv);
}
