// The faces that lie over the whole screen but the Probe and her page (main-faces.mjs), kept out of main.mjs: the Log, Riding, the
// sealed report with its menu, and the Case. One redraw: the face that is open paints its page into the view and sets its words, and
// the objects of the others go below the screen's edge. Returns 0 when none is open, the world is the screen then.
import { WORD_CLOSE } from './data/end-words.mjs';
import { PHASE_SEALED } from './data/end.mjs';
import { end_can_send } from './state/read-end.mjs';
import { platform_now } from './platform/browser.mjs';
import { cargo_hide, cargo_show, cargo_is_open, cargo_is_end } from './ui/cargo.mjs';
import { log_show, log_is_open } from './ui/log.mjs';
import { riding_show, riding_is_open } from './ui/riding.mjs';
import { menu_is_open, menu_show, menu_hide, menu_ok } from './ui/menu.mjs';
import { end_case_show, end_case_hide, sealed_show, sealed_menu_show, sealed_hide } from './ui/end.mjs';

// view: the view's palette numbers; scene: the pictures; loaded: the realm and the art files; status: the status record.
export function sheets_show(view, game, scene, loaded, status) {
  if (log_is_open() === 1 || riding_is_open() === 1) {
    sealed_hide();
    cargo_hide();
    end_case_hide();
    menu_hide();
    if (log_is_open() === 1) log_show(view, game, loaded.realm.land); else riding_show(view, game);
    return 1;
  }
  if (game.phase === PHASE_SEALED && cargo_is_open() === 0) {   // the expedition has ended: its report, the crates of the Bay
    cargo_hide();
    end_case_hide();
    if (menu_is_open() === 1) {
      sealed_menu_show(view, scene.hold_art, game, status, menu_ok(), WORD_CLOSE);
      menu_show(view, 0, scene.hold_art);
    } else {
      sealed_show(view, scene.hold_art, game, status);
      menu_hide();
    }
    return 1;
  }
  sealed_hide();
  if (cargo_is_open() === 0) {
    cargo_hide();
    end_case_hide();
    return 0;
  }
  // the Case lies over the world: its face is painted into the same picture, its words on its own labels
  cargo_show(view, scene.hold_art, loaded.art, game, status.part);
  // from End expedition the tally takes the panel
  if (cargo_is_end() === 1) end_case_show(view, game, platform_now(), end_can_send(game) === 1);
  else end_case_hide();
  menu_hide();
  return 1;
}
