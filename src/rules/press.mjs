// One press: the action input made goes to the one rule that answers it. The page and the replay checks both press through here. Around the
// rule, the message box's notes: what waited comes back first, and what the press and the day said is made into the one line the box shows.
import { ACT_CALL, ACT_CONFIRM } from '../data/codes.mjs';
import { walk_press, walk_dir_of } from './walk.mjs';
import { call_press } from './call.mjs';
import { finds_confirm, finds_action } from './finds.mjs';
import { dark_refuses, dark_refuse } from './dark.mjs';
import { notes_begin, notes_end } from './notes.mjs';
import { dock_refuses } from './dock.mjs';
import { act_mark, act_turn } from './act-turn.mjs';

// What his action was, for the creatures' hearing (rules/ease.mjs) and their notice (rules/notice.mjs): whether he stepped, at what gait,
// from which tile; how far his Call reached (0 when he did not call); the tile a strike landed on (the place's turn writes it).
const STEP = { moved: 0, gait: 0, px: 0, py: 0, cell: 0, turned: 0, strike: -1, reach: 0, waiting: 0 };

// The day and the part of day before the action (the place's turn reads them).
const MARK = { days: 0, part: 0 };

function step_begin(g) {
  STEP.px = g.x;
  STEP.py = g.y;
  STEP.cell = g.cell;
  STEP.reach = 0;
}

// A step across the place's edge is the next place's arrival, not a step heard here.
function step_end(g) {
  STEP.moved = (g.x !== STEP.px || g.y !== STEP.py) && g.cell === STEP.cell ? 1 : 0;
  STEP.gait = g.gait;
}

// w: the places he may walk to; the check button's lead, the way back and the naming of a Loika in sight read it (null: the
// one place alone)
export function press_action(g, lv, action, w = null) {
  if (dock_refuses(g, action)) return;   // docked in the middle of an expedition: the field is frozen, nothing is spent
  const before = g.presses;
  const acts_before = g.acts;   // an action that spent light turns the creatures' world
  act_mark(g, MARK);
  if (g.night.confirm >= 0 && action !== ACT_CONFIRM) return;   // a "take her up" waits on its confirm: only the check button answers it
  step_begin(g);
  notes_begin(g);
  action_run(g, lv, action, w);
  step_end(g);
  if (g.acts !== acts_before && g.turn_acts !== g.acts) act_turn(g, lv, w, STEP, MARK);   // an act that waited turned the place itself
  if (g.presses !== before) notes_end(g);
}

function action_run(g, lv, action, w) {
  // a dark Probe: what needs it is refused here, once, whatever the rule
  if (dark_refuses(g, action, action === ACT_CONFIRM ? finds_action(g, lv, w) : -1) !== 0) { dark_refuse(g, 0); return; }
  const dir = walk_dir_of(action);
  if (dir >= 0) walk_press(g, lv, dir);
  else if (action === ACT_CALL) STEP.reach = call_press(g, lv);
  else if (action === ACT_CONFIRM) finds_confirm(g, lv, w);
}
