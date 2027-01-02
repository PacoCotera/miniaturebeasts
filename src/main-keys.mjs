// One press by screen, kept out of main.mjs: the key is already an action, and whichever screen is open takes it (the Probe or her page,
// the menu, Riding, the Log, the Case from End expedition, the Case, the field). main.mjs does what comes before (the wait, a card, a held
// place) and after (effects, the card of the clock, the save and the redraw).
import {
  ACT_CONFIRM, ACT_CASE, ACT_BACK, ACT_LEFT, ACT_RIGHT, ACT_CALL, ACT_WAIT, ACT_REST,
  MSG_NONE, MSG_KEPT, MSG_WAIT_WORDS, MSG_NOTHING_MOVING, MSG_EASE_SAY,
} from './data/codes.mjs';
import {
  PHASE_SEALED, ROW_END, ROW_CASE, ROW_LOG, ROW_PROBE, ROW_HER, ROW_MAP, ROW_NEXT, ROW_RIDING, ROW_WAIT, ROW_STAY,
  ROW_FIND, ROW_KIND,
} from './data/end.mjs';
import { game_msg_clear } from './state/game.mjs';
import { expedition_press, expedition_put_down, expedition_next } from './rules/expedition.mjs';
import { her_page_screen } from './rules/her-screen.mjs';
import { keep_wait_row } from './rules/keep.mjs';
import { partner_stay, partner_come } from './rules/partner.mjs';
import { partner_heel, partner_away, partner_waits } from './state/partner-lights.mjs';
import { night_her_cancel, night_her_swap_move } from './rules/night.mjs';
import { cassettes_card_close } from './rules/cassette.mjs';
import { PHASE_PLACE } from './data/expedition.mjs';
import { end_far, end_way, end_run } from './rules/end.mjs';
import {
  cargo_open, cargo_return, cargo_leave, cargo_open_end, cargo_close, cargo_key, cargo_pod_sel, cargo_asking, cargo_ask_set,
  CASE_LOG, CASE_RIDING,
  menu_from, menu_from_set,
} from './ui/cargo.mjs';
import { log_open, log_close, log_key, log_her, LOG_BACK, LOG_CASE, LOG_HER } from './ui/log.mjs';
import { tab_at, FACE_LOG, FACE_CASE, FACE_RIDING } from './ui/case-tabs.mjs';
import { riding_open,riding_close, riding_key, RIDING_BACK, RIDING_CASE } from './ui/riding.mjs';
import {
  menu_open, menu_close, menu_key, menu_far, menu_back, menu_her, menu_wait_set, menu_waited_is, menu_end_way_set,
  menu_find_open, menu_find_said, menu_level, menu_level_back, menu_kind,
} from './ui/menu.mjs';
import { find_pick } from './rules/probe.mjs';
import { FIND_DONE } from './data/find.mjs';
import { haunt_card_open, haunt_card_key } from './ui/haunt-card.mjs';
import { watch_or_press, watch_press } from './main-watch.mjs';
import {
  map_open, map_open_on, map_back_her, map_key, map_cursor, map_finding, map_picking, map_pick_shape, map_pick_open,
  map_pick_done,
} from './ui/map.mjs';
import { go_there } from './rules/go-there.mjs';
import { map_go_there_crossings } from './state/map-way.mjs';
import { target_place } from './state/map-target.mjs';
import { target_toggle, target_toggle_who, target_way_back } from './rules/target.mjs';
import { own_marks_drop, DROP_OLDEST } from './rules/own-marks.mjs';
import { end_tally_open, end_tally_skip } from './ui/end.mjs';
import { faces_probe_open, faces_her_open, faces_her_id, faces_press, FACE_TO_MENU, FACE_TO_MAP } from './main-faces.mjs';
import {
  screen_up, SCREEN_FIELD, SCREEN_FACES, SCREEN_MAP, SCREEN_MENU, SCREEN_RIDING, SCREEN_LOG, SCREEN_END_CASE, SCREEN_CASE, SCREEN_HAUNT,
  SCREEN_WATCH,
} from './main-screen.mjs';
import { platform_now, platform_reduced_motion } from './platform/browser.mjs';
import { end_seals } from './state/hold.mjs';
import { finds_put_ok } from './rules/finds.mjs';

// ← in the menu: Find a kind's list goes back to the menu; after a Wait the menu's line stays on the box (the menu only closes); with
// none pressed the field's old line goes.
function menu_back_press(game) {
  if (menu_level() === 1) menu_level_back();
  else if (menu_waited_is() === 1) menu_close();
  else menu_shut(game);
}

// The menu's keys: the row on the check button is done, back shuts it, the Case key opens the Case and Call calls. End expedition works
// where the expedition was set out from; away from it the menu shuts and the message says where the start lies.
function menu_press(game, held, action) {
  if (action === ACT_BACK) { menu_back_press(game); return; }
  if (action === ACT_CASE) { menu_shut(game); cargo_open(); return; }   // the Case key opens the Case at once
  if (action === ACT_CALL && game.phase !== PHASE_SEALED) { menu_shut(game); expedition_press(game, held, action); return; }   // Call calls
  if (action === ACT_REST) { menu_waited(game, held, action); return; }   // the rest at camp goes on under the open menu
  const row = menu_key(action, action === ACT_CONFIRM);
  if (ROW_ACTS[row] !== undefined) ROW_ACTS[row](game, held);
  else if (ROW_OPENS[row] !== undefined) { menu_shut(game); menu_from_set(ROW_FROM[row] === 1 ? 1 : 0); ROW_OPENS[row](game, held); }
}

// The menu opens with her page's row when a Loika met is in sight and with the Wait row the place's rules give (keep_wait_row).
function menu_up(game, sealed) {
  const partner = partner_heel(game) + 2 * partner_away(game) + 3 * partner_waits(game);
  menu_open(game, sealed, her_page_screen(game), keep_wait_row(game), partner);
  if (game.phase === PHASE_PLACE) menu_end_way_set(end_way(game));
}

// The lines a Wait raises that are not news: the words of what the wait changed, that nothing is moving, Kept still and her ease. A wait
// that raised any other line (dusk, night, a new day, her name at dusk or night, a pod line, a tell, a beat, a turn's news) shuts the menu;
// the box stays, so the line is on the field, not under the menu. A wait that raised none of them leaves the menu open, and the line it
// raised shows when he shuts it.
const WAIT_QUIET = [];
for (const kind of [MSG_NONE, MSG_WAIT_WORDS, MSG_NOTHING_MOVING, MSG_KEPT, MSG_EASE_SAY]) WAIT_QUIET[kind] = 1;

// A wait pressed from the menu, or the next slice of the rest it began: the rule runs, and the row says what a Wait is now (the part the
// rest runs to moves on with the light).
function menu_waited(game, held, action) {
  expedition_press(game, held, action);
  if (WAIT_QUIET[game.msg_kind] !== 1) {
    menu_close();
    return;
  }
  menu_wait_set(keep_wait_row(game));
}

// What each row that settles for itself whether the menu shuts does, by the row's code: End expedition (it shuts the menu unless it is
// away from the start) and Wait (the menu stays, so ✓ waits again).
const ROW_ACTS = [];
ROW_ACTS[ROW_END] = (game) => menu_end(game);
ROW_ACTS[ROW_WAIT] = (game, held) => menu_waited(game, held, ACT_WAIT);
// Find a kind: its row opens the list of the kinds he knows; ✓ on a kind picks it (the price is taken) or says why not
ROW_ACTS[ROW_FIND] = (game) => menu_find_open(game);
ROW_ACTS[ROW_KIND] = (game) => {
  const code = find_pick(game, menu_kind());
  if (code === FIND_DONE) menu_close();   // the pick's line (MSG_FIND_PICKED) stands on the start map, or in the field's box
  else menu_find_said(code, game);
};
// her partner waits where she is (or, on the pod she smelled, comes to his heel): the menu shuts
ROW_ACTS[ROW_STAY] = (game) => { if (partner_heel(game) === 1) partner_stay(game); else partner_come(game); menu_shut(game); };

// What each row that opens another screen does once the menu is shut, by the row's code.
const ROW_OPENS = [];
ROW_OPENS[ROW_CASE] = () => cargo_open();
ROW_OPENS[ROW_LOG] = (game) => { cargo_close(); log_open(game); };
ROW_OPENS[ROW_PROBE] = () => faces_probe_open();
ROW_OPENS[ROW_HER] = () => faces_her_open(menu_her());
ROW_OPENS[ROW_MAP] = (game) => map_open(game);
ROW_OPENS[ROW_NEXT] = (game, held) => expedition_next(game, held);
ROW_OPENS[ROW_RIDING] = () => { cargo_close(); riding_open(); };

// The screens the menu rows open (Map, Case, Log, her page, Probe, Riding): ← from them is the menu again, on its row, and ←
// again shuts it. 1 while one of them is up (and the Find her map has her page to go back to: map_back_her).
const ROW_FROM = [];
for (const row of [ROW_MAP, ROW_CASE, ROW_LOG, ROW_HER, ROW_PROBE, ROW_RIDING]) ROW_FROM[row] = 1;

function menu_shut(game) {
  menu_close();
  game_msg_clear(game);
}

// End expedition: at the start the Case opens on the tally; away from it the menu shuts and the message says where the start lies.
function menu_end(game) {
  if (menu_far(ROW_END) !== 0) { menu_close(); end_far(game); return; }
  menu_close();
  cargo_open_end();
  end_tally_open(platform_now(), platform_reduced_motion());
}

// The three pages that have tabs: which tab each screen shows, how each is shut and opened (by FACE_* code).
const TAB_OF_SCREEN = [];
TAB_OF_SCREEN[SCREEN_LOG] = FACE_LOG;
TAB_OF_SCREEN[SCREEN_CASE] = FACE_CASE;
TAB_OF_SCREEN[SCREEN_RIDING] = FACE_RIDING;
const TAB_SHUT = [log_close, cargo_leave, riding_close];
const TAB_OPEN = [(game) => log_open(game), () => cargo_return(), () => riding_open()];

// The pad on the Case: it moves the brackets; off the left edge it turns the page back to the Log, off the right edge on to Riding.
function case_pad(game, action) {
  const out = cargo_key(game, action);
  if (out === CASE_LOG) { cargo_leave(); log_open(game); }
  else if (out === CASE_RIDING) { cargo_leave(); riding_open(); }
}

// A tap at the screen point (x, y) on a tab of the Log, the Case or Riding opens that page in place of the one that is up, as the pad does
// at the pages' edges. The Case opened from End expedition has no tabs to tap. Returns 1 when a page changed.
export function tab_press(game, x, y) {
  const from = TAB_OF_SCREEN[screen_up()];
  const face = tab_at(x, y);
  if (from === undefined || face < 0 || from === face) return 0;
  TAB_SHUT[from]();
  TAB_OPEN[face](game);
  return 1;
}

// The Riding page: ← back to the screen it came from, ◀ the Case.
function riding_press(action) {
  const out = riding_key(action);
  if (out === RIDING_BACK) riding_close();
  else if (out === RIDING_CASE) { riding_close(); cargo_return(); }
}

// The Case opened from End expedition: the check button skips the count-up while it counts, then ends the expedition;
// back goes to the menu again.
function end_case_press(game, held, action) {
  if (action === ACT_CONFIRM) {
    if (end_seals(game) === 1 && end_tally_skip(platform_now()) === 1) return;
    end_run(game, held);
    cargo_close();
  } else if (action === ACT_BACK || action === ACT_CASE) {
    cargo_close();
    menu_back();
  } else case_pad(game, action);
}

// The Case, open over the world: its key shuts it, the pad moves its brackets. On a pod with free ground in front the check button asks
// once, then puts it down and shuts the Case (the press pays what a take pays); back drops the ask first, then shuts the Case.
function case_press(game, held, action) {
  // the first ◀ ▶ only drop the ask: the brackets stay on the cradle
  if (cargo_asking() === 1 && (action === ACT_BACK || action === ACT_LEFT || action === ACT_RIGHT)) cargo_ask_set(0);
  else if (action === ACT_CASE || action === ACT_BACK) cargo_close();
  else if (action === ACT_CONFIRM) case_put(game, held);
  else case_pad(game, action);
}

function case_put(game, held) {
  const pod = cargo_pod_sel(game);
  const lv = held.lv[game.slot];
  if (pod < 0 || finds_put_ok(game, lv) === 0) return;
  if (cargo_asking() === 0) { cargo_ask_set(1); return; }
  cargo_ask_set(0);
  if (expedition_put_down(game, held, pod) === 1) cargo_close();
}

// The map, open: the check button makes the Loika the finder is on, else the place under its cursor, the target, and again clears it (on
// the target itself, where Go there is offered, it goes there; on his own place it clears); the Case key, free on the map, does the same
// for the flag ("Way back"); every other key is the map screen's.
function map_press(game, held, action) {
  if (map_picking() === 1) pick_press(game, action);
  else if (action === ACT_CASE) target_way_back(game);
  else if (action !== ACT_CONFIRM) map_key(game, action);
  else if (map_finding() >= 0 && game.her.seen_cell[map_finding()] !== game.cell) finder_press(game, held, map_finding());
  else if (map_pick_open(game) === 0) place_press(game, held);
}

// The check button with the finder on Loika `id`: on the Loika who is the target, where Go there is offered, it goes there (the card says
// so); else it sets her as the target, or clears it where she already is and Go there is not offered.
function finder_press(game, held, id) {
  if (game.target_who === id && map_go_there_crossings(game) > 0) go_there(game, held);
  else target_toggle_who(game, id);
}

// The check button on a place of the map: Go there where the target is offered, else the target's toggle.
function place_press(game, held) {
  if (map_cursor() === target_place(game) && map_go_there_crossings(game) > 0) go_there(game, held);
  else target_toggle(game, map_cursor());
}

// The row of his own marks' shapes is up: the check button drops the shape it is on, on the tile he stands on; the other keys are the map
// screen's (◀ ▶ pick, back puts the row away).
function pick_press(game, action) {
  if (action === ACT_CONFIRM) map_pick_done(own_marks_drop(game, map_pick_shape()) === DROP_OLDEST ? 1 : 0);
  else map_key(game, action);
}

// The Log, open: ← back to the field, ▶ on to the Case, the pad moves the mark. ✓ on an entry about a wild one met opens her page over the
// Log, which stays open under it: ← from her page (faces_press) is the Log again, with its day and mark as they were.
function log_press(game, action) {
  const out = log_key(game, action);
  if (out === LOG_BACK) log_close();
  else if (out === LOG_CASE) { log_close(); cargo_return(); }
  else if (out === LOG_HER) faces_her_open(log_her());
}

// Back in the field: a cassette's card that is open shuts, else the menu.
function back_press(game, sealed) {
  if (game.cassette.card >= 0) cassettes_card_close(game);
  else menu_up(game, sealed ? 1 : 0);
}

// No screen open: the Case key opens the Case, back the menu; any other key is the expedition's, which a sealed one does not take but
// for ✓, "Next expedition". While the take-her-up confirm waits only ✓ and back act (the reference's chooser): back leaves her
// asleep, the Case key does nothing.
function field_press(game, held, action) {
  const sealed = game.phase === PHASE_SEALED;
  if (game.night.confirm >= 0 && action !== ACT_CONFIRM) {
    if (action === ACT_BACK) night_her_cancel(game);
    else night_her_swap_move(game, action);   // the swap question's rows
  }
  else if (action === ACT_CASE) cargo_open();
  else if (action === ACT_BACK) back_press(game, sealed);
  else if (!sealed) watch_or_press(game, held, action);
  else if (action === ACT_CONFIRM) expedition_next(game, held);
  if (game.haunt.who >= 0) haunt_card_open(game);   // her prints were read: the card says them
}

// A press on the Probe or her page: the Probe's back is the menu again; "Find her" shuts her page and the map opens on her; a Log under her
// page stays open under the map, so ← from the map is her page and ← from it the Log again.
function faces_pressed(game, realm, action) {
  const to = faces_press(game, realm, action);
  if (to === FACE_TO_MENU) menu_back();
  else if (to === FACE_TO_MAP) map_open_on(game, faces_her_id());
}

// The action goes to the screen that is open, the one on top first (the map, opened from the menu, takes Call and back). `realm` is the
// realm of the game in play (the Probe reads it). Returns PRESS_*.
export function screen_press(game, held, realm, action) {
  const was = screen_up();
  screen_dispatch(game, held, realm, action);
  screen_left(was, screen_up(), action === ACT_BACK);
}

// A screen was left: ← from the Find her map is her page again; ← from a screen the menu's row opened is the menu again, on its row.
function screen_left(was, now, back) {
  if (back && was === SCREEN_MAP && now !== SCREEN_MAP && map_back_her() >= 0) faces_her_open(map_back_her());
  else if (back && now === SCREEN_FIELD && menu_from() === 1 && was !== SCREEN_FIELD) menu_back();
  menu_from_end(screen_up());
}

function menu_from_end(now) {
  if (now === SCREEN_FIELD || now === SCREEN_MENU) menu_from_set(0);
}

function screen_dispatch(game, held, realm, action) {  switch (screen_up()) {
    case SCREEN_FACES: faces_pressed(game, realm, action); break;
    case SCREEN_MAP: map_press(game, held, action); break;
    case SCREEN_MENU: menu_press(game, held, action); break;
    case SCREEN_RIDING: riding_press(action); break;
    case SCREEN_LOG: log_press(game, action); break;
    case SCREEN_HAUNT: haunt_card_key(game, action); break;
    case SCREEN_WATCH: watch_press(game, held, action); break;
    case SCREEN_END_CASE: end_case_press(game, held, action); break;
    case SCREEN_CASE: case_press(game, held, action); break;
    default: field_press(game, held, action);
  }
}
