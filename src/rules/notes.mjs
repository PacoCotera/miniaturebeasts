// The message box's notes, as the reference's fxMsg and composeMsg keep them: a press makes notes (its own, the day's), the box shows the
// loudest one, and the others wait for the next press, and the one after, then are dropped. A note that says the same as the one shown is
// dropped. The fruit's line is a sign: it is said once ever, stands alone, and gives way to a louder note without being spent. Writes only
// through state/. press_action calls notes_begin before the rule and notes_end after it.
import { MSG_NONE, MSG_TOOK_FRUIT } from '../data/codes.mjs';
import { NOTE_PRI_PLAIN, NOTE_HOLD_PRESSES } from '../data/day.mjs';
import {
  game_notes_reset, game_note_add, game_held_set, game_held_clear, game_set_msg,
} from '../state/game.mjs';
import { once_has, once_spend } from '../state/once.mjs';
import { ONCE_FRUIT, ONCE_MET } from '../data/once.mjs';
import { TILE_FRUIT } from '../data/probe-tiles.mjs';

// What waited comes back first, a press older. (The held list is cleared only when a press acts: a check on nothing leaves it.)
export function notes_begin(g) {
  game_notes_reset(g);
  for (let i = 0; i < g.held_n; i++) {
    const age = g.held_age[i] + 1;
    if (age <= NOTE_HOLD_PRESSES) game_note_add(g, g.held_kind[i], g.held_a[i], g.held_b[i], g.held_pri[i], age);
  }
}

// The order of the loudest first, ties kept in the order they were made (the held ones first).
function notes_order(g, order) {
  for (let i = 0; i < g.note_n; i++) order[i] = i;
  for (let i = 1; i < g.note_n; i++) {
    const k = order[i];
    let j = i - 1;
    while (j >= 0 && g.note_pri[order[j]] < g.note_pri[k]) { order[j + 1] = order[j]; j -= 1; }
    order[j + 1] = k;
  }
}

// The priority of the loudest note the press made (0 when it made none): the box shows that one. Read after notes_end, while the notes of
// the press are still in the list.
export function notes_loudest(g) {
  let loudest = 0;
  for (let i = 0; i < g.note_n; i++) if (g.note_pri[i] > loudest) loudest = g.note_pri[i];
  return loudest;
}

function notes_same(g, i, kind, a, b) {
  return g.note_kind[i] === kind && g.note_a[i] === a && g.note_b[i] === b;
}

const order = new Uint8Array(16);

// The press made its own note (the rule left it in the message fields) and the day its notes: choose the one the box shows and
// keep what waits.
export function notes_end(g) {
  const own_kind = g.msg_kind;
  const own_a = g.msg_a;
  const own_b = g.msg_b;
  const sign = own_kind === MSG_TOOK_FRUIT && once_has(g.once, ONCE_FRUIT) === 0 ? 1 : 0;
  game_held_clear(g);   // what waited is in the list now; what still waits after this press is set again below
  if (own_kind !== MSG_NONE && own_kind !== MSG_TOOK_FRUIT) game_note_add(g, own_kind, own_a, own_b, NOTE_PRI_PLAIN, 0);
  notes_order(g, order);
  if (sign && notes_loudest(g) <= NOTE_PRI_PLAIN) {
    game_set_msg(g, own_kind, own_a, own_b);
    once_spend(g.once, ONCE_FRUIT);   // spent as settleOnce does (:841-842): the sign's flag, then the Probe tile it shows
    once_spend(g.once, ONCE_MET + TILE_FRUIT);
    for (let k = 0; k < g.note_n; k++)
      game_held_set(g, g.note_kind[order[k]], g.note_a[order[k]], g.note_b[order[k]], g.note_pri[order[k]], g.note_age[order[k]]);
    return;
  }
  game_set_msg(g, MSG_NONE, 0, 0);
  let shown = -1;
  for (let k = 0; k < g.note_n; k++) {
    const i = order[k];
    if (shown < 0) {
      shown = i;
      game_set_msg(g, g.note_kind[i], g.note_a[i], g.note_b[i]);
    } else if (!notes_same(g, shown, g.note_kind[i], g.note_a[i], g.note_b[i])) {
      game_held_set(g, g.note_kind[i], g.note_a[i], g.note_b[i], g.note_pri[i], g.note_age[i]);
    }
  }
}
