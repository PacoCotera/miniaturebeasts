// One press: the action input made goes to the one rule that answers it. The page and the replay checks both press through here. Around the
// rule, the message box's notes: what waited comes back first, and what the press and the day said is made into the one line the box shows.
import { ACT_CALL, ACT_CONFIRM, ACT_WAIT, ACT_BEAT } from '../data/codes.mjs';
import { sweep_arrival_spend } from '../state/sweep-find.mjs';
import { walk_press, walk_dir_of } from './walk.mjs';
import { call_press } from './call.mjs';
import { finds_confirm, finds_action, finds_put_down } from './finds.mjs';
import { dark_refuses, dark_refuse } from './dark.mjs';
import { notes_begin, notes_end } from './notes.mjs';
import { signs_after_act, signs_after_call, signs_lee_line, signs_partner_weather } from './signs.mjs';
import { cassettes_after_act, cassettes_card_close } from './cassette.mjs';
import { dock_refuses } from './dock.mjs';
import { act_mark, act_turn } from './act-turn.mjs';
import { keep_rest_next, keep_menu_wait, keep_beat } from './keep.mjs';
import { OFFER_NONE } from '../data/ease.mjs';
import { follow_front } from './follow.mjs';
import { status_hold_fruit, status_cold_shows } from './status.mjs';

// What his action was, for the creatures' hearing (rules/ease.mjs) and their notice (rules/notice.mjs): whether he stepped, at what gait,
// from which tile; how far his Call reached (0 when he did not call); the tile a strike landed on (the place's turn writes it); the id of
// the creature he is offering fruit to while he keeps still (rules/keep.mjs keep_offer), or none.
const STEP = { moved: 0, gait: 0, px: 0, py: 0, cell: 0, turned: 0, strike: -1, reach: 0, waiting: 0, offered: OFFER_NONE };

// The day and the part of day before the action (the place's turn reads them).
const MARK = { days: 0, part: 0 };

function step_begin(game) {
  STEP.px = game.x;
  STEP.py = game.y;
  STEP.cell = game.cell;
  STEP.reach = 0;
}

// A step across the place's edge is the next place's arrival, not a step heard here.
function step_end(game) {
  STEP.moved = (game.x !== STEP.px || game.y !== STEP.py) && game.cell === STEP.cell ? 1 : 0;
  STEP.gait = game.gait;
}

// w: the places he may walk to; the check button's lead, the way back and the naming of a Loika in sight read
// it (null: the one place alone)
export function press_action(game, lv, action, world = null) {
  press_run(game, lv, action, world, () => action_run(game, lv, action, world));
}

// The pod `k` of the Case put down: a press like any other (the check button's), so the light it spends turns the place and the day's lines
// come. Returns 1 when it was put down.
export function press_put_down(game, lv, k, world = null) {
  let put = 0;
  press_run(game, lv, ACT_CONFIRM, world, () => { put = finds_put_down(game, lv, k); });
  return put;
}

// The wrapper of a press: the notes, the place's turn, what an act that spent light leaves; `run` is the rule itself.
function press_run(game, lv, action, world, run) {
  if (dock_refuses(game, action)) return;   // docked in the middle of an expedition: the field is frozen, nothing is spent
  const before = game.presses;
  if (status_cold_shows(game, lv, world) === 1) game.cold_exp = game.exp_n;   // said once for the expedition
  sweep_arrival_spend(game);
  const acts_before = game.acts;   // an action that spent light turns the creatures' world
  act_mark(game, MARK);
  // a cassette's card shuts on any other key, which then goes on
  if (game.cassette.card >= 0 && action !== ACT_CONFIRM) cassettes_card_close(game);
  if (game.night.confirm >= 0 && action !== ACT_CONFIRM) return;   // a "take her up" waits on its confirm: only the check button answers it
  step_begin(game);
  notes_begin(game);
  run();
  step_end(game);
  // an act that waited turned the place itself
  if (game.acts !== acts_before && game.turn_acts !== game.acts) act_turn(game, lv, world, STEP, MARK);
  if (game.acts !== acts_before) after_act(game, lv, world);
  follow_front(game, lv);   // the reference's patchStep: whoever he faces after the step is the one the goal follows
  status_hold_fruit(game, lv);   // the bush the fruit line leads to stays one bush while he walks
  if (game.presses !== before) notes_end(game);
}

// What an act that spent light leaves: the signs it warns of, the cassettes that come to lie (the land is the Log row's).
function after_act(game, lv, world) {
  signs_after_act(game, lv, world);
  cassettes_after_act(game, lv, world !== null ? world.realm.land[game.cell] : 0);
  signs_partner_weather(game);
  signs_lee_line(game);   // last: her line is never put behind another
}

// One slice of the rest at camp: still the press that began it (no notes_begin), so what the slice made joins the press's notes
// and the box is settled again.
export function press_rest_slice(game, lv, world) {
  keep_rest_next(game, lv, world);
  notes_end(game);
}

function action_run(game, lv, action, world) {
  // a dark Probe: what needs it is refused here, once, whatever the rule
  if (dark_refuses(game, action, action === ACT_CONFIRM ? finds_action(game, lv, world) : -1) !== 0) { dark_refuse(game, 0); return; }
  const dir = walk_dir_of(action);
  if (dir >= 0) walk_press(game, lv, dir);
  else if (action === ACT_CALL) {
    STEP.reach = call_press(game, lv);
    signs_after_call(game, lv);
  }
  else if (action === ACT_CONFIRM) finds_confirm(game, lv, world);
  else if (action === ACT_WAIT) keep_menu_wait(game, lv, world);
  else if (action === ACT_BEAT) keep_beat(game, lv, world);
}
