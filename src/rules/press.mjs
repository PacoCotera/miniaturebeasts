// One press: the action input made goes to the one rule that answers it. The page and the replay checks both press through here.
// Around the rule, the message box's notes: what waited comes back first, and what the press and the day said is made into the one line the box shows.
import { DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT } from '../data/walk.mjs';
import { ACT_UP, ACT_DOWN, ACT_LEFT, ACT_RIGHT, ACT_CALL, ACT_CONFIRM } from '../data/codes.mjs';
import { walk_press } from './walk.mjs';
import { call_press } from './call.mjs';
import { finds_confirm, finds_action } from './finds.mjs';
import { dark_check, dark_refuses, dark_refuse } from './dark.mjs';
import { notes_begin, notes_end } from './notes.mjs';
import { creatures_tick } from './creatures.mjs';
import { feed_name_sight } from './feed.mjs';
import { dock_refuses } from './dock.mjs';
import { day_night_close } from './day.mjs';
import { GROUND_CAVE } from '../data/hold.mjs';
import { cups_fog } from './cups.mjs';
import { stones_act } from './stones.mjs';
import { night_sleep_clear } from '../state/night.mjs';
import { strike_land_place, strike_draw_place, strike_roll } from './strike.mjs';
import { day_part } from '../state/read-day.mjs';

// What his action was, for the creatures' hearing (rules/ease.mjs): whether he stepped, at what gait, from which tile.
const STEP = { moved: 0, gait: 0, px: 0, py: 0, cell: 0, turned: 0 };

function step_begin(g) {
  STEP.px = g.x;
  STEP.py = g.y;
  STEP.cell = g.cell;
}

// A step across the place's edge is the next place's arrival, not a step heard here.
function step_end(g) {
  STEP.moved = (g.x !== STEP.px || g.y !== STEP.py) && g.cell === STEP.cell ? 1 : 0;
  STEP.gait = g.gait;
}

export function press_action(g, lv, action, w = null, names = null) {   // w: the places he may walk to; the check button's lead and the way back read it (null: the one place alone, whose names come from the realm record `names`)
  if (dock_refuses(g, action)) return;   // docked in the middle of an expedition: the field is frozen, nothing is spent
  const before = g.presses;
  const spent_before = g.spent;   // an action that spends light turns the creatures' world
  const days_before = g.days;
  const part_before = day_part(g.spent);
  if (g.night.confirm >= 0 && action !== ACT_CONFIRM) return;   // a "take her up" waits on its confirm: only the check button answers it
  step_begin(g);
  notes_begin(g);
  action_run(g, lv, action, w);
  step_end(g);
  if (g.spent !== spent_before || g.days !== days_before) act_turn(g, lv, g.days !== days_before ? 1 : 0, w, names, part_before);
  if (g.presses !== before) notes_end(g);
}

function action_run(g, lv, action, w) {
  // a dark Probe: what needs it is refused here, once, whatever the rule
  if (dark_refuses(g, action, action === ACT_CONFIRM ? finds_action(g, lv, w) : -1) !== 0) { dark_refuse(g, 0); return; }
  if (action === ACT_UP) walk_press(g, lv, DIR_UP);
  else if (action === ACT_DOWN) walk_press(g, lv, DIR_DOWN);
  else if (action === ACT_LEFT) walk_press(g, lv, DIR_LEFT);
  else if (action === ACT_RIGHT) walk_press(g, lv, DIR_RIGHT);
  else if (action === ACT_CALL) call_press(g, lv);
  else if (action === ACT_CONFIRM) finds_confirm(g, lv, w);
}

// An action that spent light turns the place's world, in the reference's order (patchTick, then the end of advance): a warned strike that is due lands, the creatures turn, a new warned strike may be drawn,
// the stray is rolled for the next action, the Probe goes dark, and last the clock: crossing into night closes the sleepers.
// `night` 1 when the day turned.
function act_turn(g, lv, night, w, names, part_before) {
  if (lv.ground !== GROUND_CAVE) cups_fog(g, lv);   // (the reference's fog is never in a cave) patchTick :3366: under the fog bank the cups emptied three actions ago or more fill again, before the strike and the creatures (the count and the bank are set by day_spend already)
  strike_land_place(g, lv);
  if (lv.cw) {
    creatures_tick(g, lv, night, STEP);
    if (w !== null || names !== null) feed_name_sight(g, w !== null ? w.realm : names);   // a Loika in sight after her step is named
  }
  if (night) night_sleep_clear(g.night);   // the day's sleep record is the old day's while the creatures turn (the reference replaces S.day after patchTick): a Loika who slept does not start again in the night that ends
  stones_act(g, lv);   // patchTick :3389: after the creatures, the partner and the habits, a warm stone near him has its ring seen this turn
  strike_draw_place(g, lv);
  strike_roll(g, 1);
  dark_check(g, lv, 0);   // no plates left at the end of the action: the Probe goes dark where he stands
  day_night_close(g, lv, part_before);
}
