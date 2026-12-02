// One press: the action input made goes to the one rule that answers it. The page and the replay checks both press through here.
// Around the rule, the message box's notes: what waited comes back first, and what the press and the day said is made into the one line the box shows.
import { DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT } from '../data/walk.mjs';
import { ACT_UP, ACT_DOWN, ACT_LEFT, ACT_RIGHT, ACT_CALL, ACT_CONFIRM } from '../data/codes.mjs';
import { walk_press } from './walk.mjs';
import { call_press } from './call.mjs';
import { finds_confirm } from './finds.mjs';
import { notes_begin, notes_end } from './notes.mjs';
import { creatures_tick } from './creatures.mjs';
import { feed_name_sight } from './feed.mjs';
import { dock_refuses } from './dock.mjs';

export function press_action(g, lv, action, w = null, names = null) {   // w: the places he may walk to; the check button's lead and the way back read it (null: the one place alone, whose names come from the realm record `names`)
  if (dock_refuses(g, action)) return;   // docked in the middle of an expedition: the field is frozen, nothing is spent
  const before = g.presses;
  const spent_before = g.spent;   // an action that spends light turns the creatures' world
  const days_before = g.days;
  if (g.night.confirm >= 0 && action !== ACT_CONFIRM) return;   // a "take her up" waits on its confirm: only the check button answers it
  notes_begin(g);
  if (action === ACT_UP) walk_press(g, lv, DIR_UP);
  else if (action === ACT_DOWN) walk_press(g, lv, DIR_DOWN);
  else if (action === ACT_LEFT) walk_press(g, lv, DIR_LEFT);
  else if (action === ACT_RIGHT) walk_press(g, lv, DIR_RIGHT);
  else if (action === ACT_CALL) call_press(g, lv);
  else if (action === ACT_CONFIRM) finds_confirm(g, lv, w);
  if (lv.cw && (g.spent !== spent_before || g.days !== days_before)) {
    creatures_tick(g, lv, g.days !== days_before ? 1 : 0);
    if (w !== null || names !== null) feed_name_sight(g, w !== null ? w.realm : names);   // a Loika in sight after her step is named
  }
  if (g.presses !== before) notes_end(g);
}
