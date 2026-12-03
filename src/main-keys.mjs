// One press by screen, kept out of main.mjs: the key is already an action, and whichever screen is open takes it (the Probe or her page, the menu, the Log, the Case from End expedition, the Case, the field).
// main.mjs does what comes before (the wait, a card, a held place) and after (effects, the card of the clock, the save and the redraw).
import { ACT_CONFIRM, ACT_CASE, ACT_BACK } from './data/codes.mjs';
import { PHASE_SEALED, ROW_END, ROW_CASE, ROW_LOG, ROW_PROBE, ROW_HER, ROW_MAP } from './data/end.mjs';
import { game_msg_clear } from './state/game.mjs';
import { expedition_press, expedition_next } from './rules/expedition.mjs';
import { her_screen } from './rules/her-screen.mjs';
import { end_far, end_run } from './rules/end.mjs';
import { cargo_is_open, cargo_is_end, cargo_open, cargo_open_end, cargo_close, cargo_key, CASE_LOG } from './ui/cargo.mjs';
import { log_is_open, log_open, log_close, log_key, LOG_BACK, LOG_CASE } from './ui/log.mjs';
import { menu_is_open, menu_open, menu_close, menu_key, menu_far, menu_back, menu_her } from './ui/menu.mjs';
import { map_is_open, map_open, map_key } from './ui/map.mjs';
import { end_tally_open, end_tally_skip } from './ui/end.mjs';
import { faces_is_open, faces_probe_open, faces_her_open, faces_press, FACE_TO_MENU } from './main-faces.mjs';
import { platform_now, platform_reduced_motion } from './platform/browser.mjs';
import { end_seals } from './state/read-end.mjs';

// The menu's keys: the row on the check button is done, back shuts it. End expedition works where the expedition was set out from; away
// from it the message says where the start lies and the menu stays open.
function menu_press(game, land, action) {
  if (action === ACT_BACK || action === ACT_CASE) { menu_shut(game); return; }
  const row = menu_key(action, action === ACT_CONFIRM);
  if (row === ROW_CASE) { menu_shut(game); cargo_open(); }
  else if (row === ROW_LOG) { menu_shut(game); log_open(game, land); }
  else if (row === ROW_PROBE) { menu_shut(game); faces_probe_open(); }
  else if (row === ROW_HER) { menu_shut(game); faces_her_open(menu_her()); }
  else if (row === ROW_MAP) { menu_shut(game); map_open(); }
  else if (row === ROW_END) menu_end(game);
}

function menu_shut(game) {
  menu_close();
  game_msg_clear(game);
}

// End expedition: where the expedition was set out from the Case opens on the tally, away from it the message says where the start lies.
function menu_end(game) {
  if (menu_far(ROW_END) !== 0) { end_far(game); return; }
  menu_close();
  cargo_open_end();
  end_tally_open(platform_now(), platform_reduced_motion());
}

// The pad on the Case: it moves the brackets; off the left edge it turns the page back to the Log (the reference's caseMove). Riding, off the right edge, is not built.
function case_pad(game, land, action) {
  if (cargo_key(game, action) === CASE_LOG) { cargo_close(); log_open(game, land); }
}

// The Case opened from End expedition: the check button skips the count-up while it counts, then ends the expedition; back goes to the menu
// again.
function end_case_press(game, held, land, action) {
  if (action === ACT_CONFIRM) {
    if (end_seals(game) === 1 && end_tally_skip(platform_now()) === 1) return;
    end_run(game, held);
    cargo_close();
  } else if (action === ACT_BACK || action === ACT_CASE) {
    cargo_close();
    menu_open(game, 0, her_screen(game));
  } else case_pad(game, land, action);
}

// The Case, open over the world: its key shuts it, the pad moves its brackets.
function case_press(game, land, action) {
  if (action === ACT_CASE || action === ACT_BACK) cargo_close(); else case_pad(game, land, action);
}

// The Log, open: ← back to the field, ▶ on to the Case, the pad moves the mark. ✓ on an entry about a wild one met returns LOG_HER, which
// is not handled here: her page exists (main-faces.mjs faces_her_open) but the Log does not open it. Undecided (arch review 3.4).
function log_press(game, land, action) {
  const out = log_key(game, land, action);
  if (out === LOG_BACK) log_close();
  else if (out === LOG_CASE) { log_close(); cargo_open(); }
}

// No screen open: the Case key opens the Case, back the menu; any other key is the expedition's, which a sealed one does not take but for ✓, "Next expedition".
function field_press(game, held, action) {
  const sealed = game.phase === PHASE_SEALED;
  if (action === ACT_CASE) cargo_open();
  else if (action === ACT_BACK) menu_open(game, sealed ? 1 : 0, her_screen(game));
  else if (!sealed) expedition_press(game, held, action);
  else if (action === ACT_CONFIRM) expedition_next(game, held);
}

// The action goes to the screen that is open, the one on top first (the map, opened from the menu, takes Call and back). `realm` is the
// realm of the game in play (its land names the Log's places).
export function screen_press(game, held, realm, action) {
  if (faces_is_open()) { if (faces_press(game, realm, action) === FACE_TO_MENU) menu_back(); }
  else if (map_is_open()) map_key(action);
  else if (menu_is_open()) menu_press(game, realm.land, action);
  else if (log_is_open()) log_press(game, realm.land, action);
  else if (cargo_is_end()) end_case_press(game, held, realm.land, action);
  else if (cargo_is_open()) case_press(game, realm.land, action);
  else field_press(game, held, action);
}
