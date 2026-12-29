// The faces that lie over the whole screen but the Probe and her page (main-faces.mjs), kept out of main.mjs: the Log, Riding, the
// sealed report with its menu, and the Case. One redraw: the face that is open paints its page into the view and sets its words, and
// the objects of the others go below the screen's edge. Returns 0 when none is open, the world is the screen then.
import { WORD_CLOSE } from './data/end-words.mjs';
import { PHASE_SEALED } from './data/end.mjs';
import { end_can_send } from './state/hold.mjs';
import { platform_now } from './platform/browser.mjs';
import { cargo_hide, cargo_show, cargo_down_set, cargo_is_open, cargo_is_end } from './ui/cargo.mjs';
import { log_show, log_is_open, log_hide } from './ui/log.mjs';
import { riding_show, riding_is_open, riding_hide, riding_build } from './ui/riding.mjs';
import { riding_images } from './main-faces.mjs';
import { watch_show, watch_hide, watch_build, watch_id } from './ui/watch.mjs';
import { watch_slot, watch_read, WATCH_NONE } from './rules/watch.mjs';
import { screen_up, SCREEN_WATCH, SCREEN_MAP } from './main-screen.mjs';
import { menu_is_open, menu_show, menu_hide, menu_ok } from './ui/menu.mjs';
import { end_case_show, end_case_hide, sealed_show, sealed_menu_show, sealed_hide } from './ui/end.mjs';

// 1 when the Log is open and no map lies over it (the Find her map lies over a Log that stays open under her page: it is put away then).
function log_shown() {
  if (log_is_open() === 0) return 0;
  if (screen_up() !== SCREEN_MAP) return 1;
  log_hide();
  return 0;
}

// view: the view's palette numbers; scene: the pictures; loaded: the realm and the art files; status: the status record.
export function sheets_show(view, game, scene, loaded, status) {
  if (status.docked === 1) {   // docked: no sheet
    watch_hide(); sealed_hide(); cargo_hide(); end_case_hide(); log_hide(); riding_hide();
    return 0;
  }
  const watching = screen_up() === SCREEN_WATCH;
  if (!watching) watch_hide();
  if (log_shown() === 1 || riding_is_open() === 1 || watching) {
    sealed_hide();
    cargo_hide();
    end_case_hide();
    menu_hide();
    sheet_show(view, game, scene);
    return 1;
  }
  if (game.phase === PHASE_SEALED && cargo_is_open() === 0) {   // the expedition has ended: its report, the crates of the Bay
    sealed_report_show(view, game, scene, status);
    return 1;
  }
  sealed_hide();
  if (cargo_is_open() === 0) {
    cargo_hide();
    end_case_hide();
    return 0;
  }
  case_show(view, game, scene, loaded, status);
  return 1;
}

// The Log, Riding or the watch screen, whichever is up. The watch view's level is the place's in the scene, which the field drew last
// (the screen shuts when she or the place is gone, main-watch.mjs).
function sheet_show(view, game, scene) {
  if (screen_up() === SCREEN_WATCH) {
    const slot = watch_slot(game, watch_id());
    watch_show(view, game, slot === WATCH_NONE ? null : watch_read(game, scene.lv, slot));
  } else if (log_is_open() === 1) log_show(view, game);
  else riding_show(view, game);
}

// Builds the objects of the Riding page and the watch screen, which stand off the screen until they are up.
export function sheets_build(hud, faces, module, loaded) {
  riding_build(hud, faces, riding_images(module, loaded));
  watch_build(hud, faces.cut, faces.mask);
}

// The ended expedition's report, with the menu over it where the menu is open.
function sealed_report_show(view, game, scene, status) {
  cargo_hide();
  end_case_hide();
  if (menu_is_open() === 1) {
    sealed_menu_show(view, scene.hold_art, game, status, { ok: menu_ok(), back: WORD_CLOSE });
    menu_show(0, scene.hold_art);
  } else {
    sealed_show(view, scene.hold_art, game, status);
    menu_hide();
  }
}

// The Case lies over the world: its face is painted into the same picture, its words on its own labels; from End
// expedition the tally takes the panel.
function case_show(view, game, scene, loaded, status) {
  cargo_down_set(status.put);
  cargo_show(view, scene.hold_art, loaded.art, game, status.part);
  if (cargo_is_end() === 1) end_case_show(view, game, platform_now(), end_can_send(game) === 1);
  else end_case_hide();
  menu_hide();
}
