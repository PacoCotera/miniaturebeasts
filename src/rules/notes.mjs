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
export function notes_begin(game) {
  game_notes_reset(game);
  for (let i = 0; i < game.held_n; i++) {
    const age = game.held_age[i] + 1;
    if (age <= NOTE_HOLD_PRESSES) game_note_add(game, {
      kind: game.held_kind[i], a: game.held_a[i], b: game.held_b[i], pri: game.held_pri[i], age,
    });
  }
}

// The order of the loudest first, ties kept in the order they were made (the held ones first).
function notes_order(game, order) {
  for (let i = 0; i < game.note_n; i++) order[i] = i;
  for (let i = 1; i < game.note_n; i++) {
    const k = order[i];
    let j = i - 1;
    while (j >= 0 && game.note_pri[order[j]] < game.note_pri[k]) { order[j + 1] = order[j]; j -= 1; }
    order[j + 1] = k;
  }
}

// The priority of the loudest note the press made (0 when it made none): the box shows that one. Read after notes_end, while the notes of
// the press are still in the list.
export function notes_loudest(game) {
  let loudest = 0;
  for (let i = 0; i < game.note_n; i++) if (game.note_pri[i] > loudest) loudest = game.note_pri[i];
  return loudest;
}

function notes_same(game, i, kind, first, second) {
  return game.note_kind[i] === kind && game.note_a[i] === first && game.note_b[i] === second;
}

const order = new Uint8Array(16);

// Keeps note `note` waiting for the next press.
function note_hold(game, note) {
  game_held_set(game, {
    kind: game.note_kind[note], a: game.note_a[note], b: game.note_b[note], pri: game.note_pri[note], age: game.note_age[note],
  });
}

// The first fruit of the game: its sign (the press's own note) shows, and every note waits. The sign's flag is spent as settleOnce does
// (:841-842), then the Probe tile it shows.
function notes_show_sign(game, own_kind, own_a, own_b) {
  game_set_msg(game, own_kind, own_a, own_b);
  once_spend(game.once, ONCE_FRUIT);
  once_spend(game.once, ONCE_MET + TILE_FRUIT);
  for (let k = 0; k < game.note_n; k++) note_hold(game, order[k]);
}

// The loudest note shows; the others wait, except any that says what the shown one does.
function notes_show_first(game) {
  game_set_msg(game, MSG_NONE, 0, 0);
  if (game.note_n === 0) return;
  const shown = order[0];
  game_set_msg(game, game.note_kind[shown], game.note_a[shown], game.note_b[shown]);
  for (let k = 1; k < game.note_n; k++) {
    const i = order[k];
    if (!notes_same(game, shown, game.note_kind[i], game.note_a[i], game.note_b[i])) note_hold(game, i);
  }
}

// The press made its own note (the rule left it in the message fields) and the day its notes: choose the one the box shows and
// keep what waits.
export function notes_end(game) {
  const own_kind = game.msg_kind;
  const own_a = game.msg_a;
  const own_b = game.msg_b;
  const sign = own_kind === MSG_TOOK_FRUIT && once_has(game.once, ONCE_FRUIT) === 0 ? 1 : 0;
  game_held_clear(game);   // what waited is in the list now; what still waits after this press is set again below
  if (own_kind !== MSG_NONE && own_kind !== MSG_TOOK_FRUIT) game_note_add(game, {
    kind: own_kind, a: own_a, b: own_b, pri: NOTE_PRI_PLAIN, age: 0,
  });
  notes_order(game, order);
  if (sign && notes_loudest(game) <= NOTE_PRI_PLAIN) notes_show_sign(game, own_kind, own_a, own_b);
  else notes_show_first(game);
}
