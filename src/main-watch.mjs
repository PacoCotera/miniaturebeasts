// The watch screen's presses, kept out of main-keys.mjs. ✓ on a named wild one at her habit opens the view; inside it ✓ is the field's own
// note (one press of the check button, so the one note per range per play, the Data, the light and the heard step are the field's), ▲ ▼ are
// one step nearer or farther at a creep (the field's own step, so her ease and the stay apply), ← leaves. A note opens the field note card.
// The screen shuts by itself when her play ends, she is gone or he is in another place.
import { ACT_UP, ACT_DOWN, ACT_CONFIRM, ACT_BACK, ACT_BEAT, MSG_HAB_NOTE } from './data/codes.mjs';
import { PHASE_PLACE } from './data/expedition.mjs';
import { GAIT_CREEP } from './data/ease.mjs';
import { game_here, game_set_gait, game_msg_clear } from './state/game.mjs';
import { expedition_press } from './rules/expedition.mjs';
import { dock_refuses } from './rules/dock.mjs';
import { her_follow_put } from './state/her.mjs';
import { follow_set } from './rules/follow.mjs';
import { watch_who, watch_slot, watch_step, watch_leap, watch_read, watch_sample, WATCH_NONE } from './rules/watch.mjs';
import {
  watch_open, watch_close, watch_id, watch_cell, watch_face, watch_card_open, watch_card_close,
} from './ui/watch.mjs';

// ✓ on the field opens the watch view when the check button is about a named wild one at her habit (nothing is spent); every other press
// goes to the expedition as before.
export function watch_or_press(game, held, action) {
  const i = action === ACT_CONFIRM && game.phase === PHASE_PLACE && !dock_refuses(game, action)
    ? watch_who(game, held.lv[game.slot], held) : WATCH_NONE;
  if (i === WATCH_NONE) expedition_press(game, held, action);
  else watch_open(game_here(game).cr_id[i], game.cell);
}

// The screen shuts when she no longer plays in sight, or he is in another place.
function watch_settle(game) {
  if (game.cell !== watch_cell() || watch_slot(game, watch_id()) === WATCH_NONE) watch_close();
}

// ✓ Note: the field's own press, or one beat when this range is already noted. A note that wrote Log rows opens the card, and the
// message box does not say it again.
function watch_note(game, held, slot) {
  const who = watch_read(game, held.lv[game.slot], slot);
  if (who.noted === 1) { expedition_press(game, held, ACT_BEAT); return; }   // the key is dimmed: one beat, her play goes on
  const rows = game.book.count;
  const line = game.her.follow;
  // the press is hers, with another Loika in front too: the check button is about the line's Loika when she plays
  her_follow_put(game.her, watch_id());
  expedition_press(game, held, ACT_CONFIRM);
  her_follow_put(game.her, line);         // noting never takes the line from the one it holds
  follow_set(game, watch_id());           // ... but when nothing held it, the usual rule makes the noted one the followed one
  if (game.book.count === rows) return;
  const parts = game.msg_kind === MSG_HAB_NOTE ? game.msg_b : 0;
  if (game.msg_kind === MSG_HAB_NOTE) game_msg_clear(game);
  watch_card_open(game, who, rows, parts, watch_sample(who.hab, who.range, parts));
}

// The note card: ✓ Keep goes back to the field, ← back to the watch view while she still plays.
function card_press(game, action) {
  if (action === ACT_CONFIRM) watch_close();
  else if (action === ACT_BACK) watch_card_close();
  watch_settle(game);
}

// ▲ ▼: one step as the field's own; but while the range he stands in is noted, one press goes the steps that take him into the next
// range (each the field's own step, so the beats and her stay cost what they cost one by one). No next range, or no way to it: nothing.
function watch_move(game, held, slot, nearer) {
  const lv = held.lv[game.slot];
  const steps = watch_read(game, lv, slot).noted === 1 ? watch_leap(game, lv, slot, nearer) : 1;
  for (let done = 0; done < steps; done++) {
    const at = watch_slot(game, watch_id());
    if (game.cell !== watch_cell() || at === WATCH_NONE) return;
    game_set_gait(game, GAIT_CREEP);
    expedition_press(game, held, watch_step(game, at, nearer));
  }
}

// The watch view: ✓ notes, ▲ ▼ step, ← leaves.
function view_press(game, held, action) {
  const slot = watch_slot(game, watch_id());
  if (action === ACT_BACK || slot === WATCH_NONE) watch_close();
  else if (action === ACT_CONFIRM) watch_note(game, held, slot);
  else if (action === ACT_UP || action === ACT_DOWN) {
    watch_move(game, held, slot, action === ACT_UP);
  }
  watch_settle(game);
}

// A press with the watch screen up (SCREEN_WATCH): the card's or the view's.
export function watch_press(game, held, action) {
  if (watch_face() === 1) card_press(game, action); else view_press(game, held, action);
}
