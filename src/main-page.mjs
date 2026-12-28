// The page that frames both devices, kept out of main.mjs: the switch between the Companion and the Station, the Dock control, the
// Station's frame and its keys, and what the Station says. The Dock control is the cradle's hall sensor of the device: a press is
// ACT_DOCK or ACT_LIFT to the game (input/keys.mjs), and main-dock.mjs does the hand-over. page_boot takes main's record of the game in
// play (main-scene.mjs: game, and ready, 1 once it is), on_key (one press) and on_changed (the game changed: write it and draw it).
import { BAY } from './data/cargo.mjs';
import { KEY_DOCK, KEY_LIFT } from './input/keys.mjs';
import { ACT_DOCK } from './data/codes.mjs';
import { expedition_lifted } from './rules/expedition.mjs';
import { menu_close } from './ui/menu.mjs';
import {
  platform_keys_gate, platform_button_keys, platform_element, platform_station_root, platform_store_set, platform_reload,
} from './platform/browser.mjs';
import {
  bar_open, bar_font, bar_tab_set, bar_tab_get, bar_station_present, bar_station_news, bar_dock_set, bar_notice,
  bar_frame_keys
} from './platform/dock-bar.mjs';
import { options_open, options_is_open } from './platform/options-panel.mjs';
import { notes_open } from './platform/notes-panel.mjs';
import { sheet_open, sheet_set } from './platform/dock-sheet.mjs';
import { stamp_show } from './platform/build-stamp.mjs';
import { tab_kept, tab_keep } from './platform/tab-kept.mjs';
import {
  frame_present, frame_open, frame_key, frame_namer, frame_focus_set, frame_keys_stay, frame_on_storage, frame_wake_answer
} from './platform/station-frame.mjs';
import { fx_view_bind, fx_station_sound, fx_dock_before, fx_dock_heard, fx_opening } from './main-fx.mjs';
import { station_keys_style, companion_keys_dress, station_keys_dress } from './platform/station-keys.mjs';
import { fit_open, frame_fit } from './platform/frame-fit.mjs';
import { platform_first_gesture } from './platform/audio.mjs';
import { station_sound_view, station_sound_screen, station_sound_watch, station_sound_key } from './platform/station-sound.mjs';
import { tap_open } from './main-tap.mjs';
import { cross_landmarks_hold } from './main-cross.mjs';
import {
  link_open, link_ended, link_dock, link_lift, link_read, link_reconcile, link_note, link_sign, link_proof, link_waking_set, link_waking,
  link_say_again,
} from './main-dock.mjs';

const page = { root: '', present: 0, play: null, changed: null, save_text: null, notice: '' };
fit_open();   // the frame is sized from the first paint, before the game is in play (the boot screens stand in it)

// The Dock control, and the news dot of the switch, as the game and the frame stand.
export function page_sync() {
  const game = page.play.game;
  const docked = game.dock.seated !== 0;
  const mark = page.present === 1 ?
    page.root + 'ui/assets/masters/pods/frame-companion-' + (docked ? 'solid' : 'outline') + '-16x24.png' :
    '';
  bar_dock_set(docked, game.bay.count, BAY, page.present === 1 && page.play.ready === 1, mark);
  sheet_set(docked, !docked && game.bay.count > 0, page.present === 1);
  const note = link_note() !== '' ? link_note() : page.notice;
  bar_notice(note);
}

// The keyboard goes to the device in view.
function keys_to_view() { frame_focus_set(bar_tab_get() === 1 ? 1 : 0); }

// The device in view: the keyboard goes to it.
function tab_set(name) {
  bar_tab_set(name);
  tab_keep(name);
  frame_focus_set(name === 'station' ? 1 : 0);
  station_sound_view(name === 'station' ? 1 : 0);
}

// The Dock control pressed (the key it sends depends on the seat). Docking brings the Station into view; lifting brings the Companion back.
export function page_dock(action) {
  const game = page.play.game;
  // the other land's map is still coming: the Dock is made when it is in
  if (action === ACT_DOCK && cross_landmarks_hold(game, () => page_dock(action))) return;
  const away = bar_tab_get() === 0 ? 1 : 0;
  fx_dock_before(game);
  const done = action === ACT_DOCK ? link_dock(game, away) : link_lift(game, away);
  if (done === 0) return;
  fx_dock_heard(game);
  if (action !== ACT_DOCK && expedition_lifted(game, page.play.held) === 1) menu_close();
  tab_set(action === ACT_DOCK ? 'station' : 'companion');
  page.changed();
}

// After a press: an expedition ended while docked tells the Station (it takes the crate), and the Dock control is set as it stands.
export function page_after(game) { link_ended(game); page_sync(); }

// The Station wrote (its save key changed, or it spoke): what it says is read once; where it changed the game the page writes and draws it.
function station_read() {
  // a sleeping realm is waking: nothing of the old realm is handed over until the page starts again
  if (page.play.ready === 0 || link_waking() === 1) return;
  if (link_read(page.play.game) === 1) page.changed();
  page_sync();
}

// A sleeping realm wakes in the Station (station/src/game.mjs wakeRealm): the Companion's own save is replaced by the one the
// realm brought, and nothing
// is handed over to the Station until the page starts again, so the old game cannot write itself back over the realm that came in.
// `mb-wake` asks
// for the write (answered), `mb-wake-done` starts the page again, `mb-wake-cancel` lets go when the wake failed.
function station_wake(message) {
  if (typeof message.key !== 'string' || typeof message.text !== 'string') return;
  link_waking_set(1);
  platform_store_set(message.key, message.text);
  frame_wake_answer();
}
function station_wake_cancel() { link_waking_set(0); }

// The Station's word `mb-caddy`: docked or not, the crates aboard (the switch's dot while it is out of view).
function station_caddy(message) {
  if (page.play.ready === 1) link_reconcile(page.play.game, message.docked === true);
  bar_station_news((message.crates | 0) > 0);
  station_read();
}

// Opens the page's bar and, where the Station is on this server, its frame and keys. Called once the game is in play.
export async function page_boot(play, on_key, on_changed, save_text, frozen) {
  page.play = play;
  page.changed = on_changed;
  page.save_text = save_text;
  page.root = platform_station_root();
  if (page.root !== '') station_sound_watch();   // empty where the build carries no Station: the page then asks for none
  bar_open(tab_set, () => on_key(play.game.dock.seated !== 0 ? KEY_LIFT : KEY_DOCK), keys_to_view);
  bar_font(page.root);
  pad_dress(platform_element('pad'));
  stamp_show(platform_element('stamp'));
  dialogs_open(play, on_key, on_changed, save_text, frozen);
  await station_open();
  if (tab_kept(page.present === 1) === 'station') tab_set('station');   // a reload opens on the tab last in view
  page_sync();
}

// The page's own dialogs (tap, options, notes, sheet) and the key gate that holds the game's keys while one is open.
function dialogs_open(play, on_key, on_changed, save_text, frozen) {
  const keys_back = keys_to_view;   // a dialog shut: the keyboard goes back to the device in view
  tap_open(play, on_key, on_changed, frozen);
  options_open(keys_back);
  const where = () => ({
    tab: bar_tab_get() === 1 ? 'station' : 'companion',
    cell: play.game.cell, x: play.game.x, y: play.game.y, phase: play.game.phase, save: save_text()
  });
  notes_open(where, keys_back);
  sheet_open(page.root, keys_back);
  platform_keys_gate(() => (bar_tab_get() === 0 && options_is_open() === 0 ? 1 : 0));
  fx_view_bind(() => (bar_tab_get() === 0 ? 1 : 0));
  platform_first_gesture(fx_opening);
}

// The Station's tab: asked for once the build carries a Station.
async function station_open() {
  // raw: the page scales the frame (station-frame.mjs), so the Station draws its face at its own size, not also at its dpr step
  const url = page.root + 'station/?embed&raw';
  page.present = page.root !== '' && (await frame_present(url)) ? 1 : 0;
  bar_station_present(page.present === 1);
  if (page.present === 1) station_attach(url);
}

// The Companion's pad with the Station's key look where a Station is served, plain where the build carries none.
function pad_dress(pad) {
  if (page.root === '') {
    pad.classList.add('plain');
    return;
  }
  station_keys_style(page.root);
  companion_keys_dress(pad);
  station_keys_dress(platform_element('st-pad'), page.root, frame_key);
  frame_fit();
}

// The Station's frame, once its page answered.
function station_attach(url) {
  frame_fit();
  const key = link_open(page.save_text, () => page.play.rec.began);
  frame_open(
    platform_element('st-frame'), url,
    {
      caddy: station_caddy, notice: (text) => { page.notice = text; page_sync(); }, screen: station_sound_screen, sound: fx_station_sound,
      wake: station_wake, woke: platform_reload, wakeCancel: station_wake_cancel, sleep: link_sign, proof: link_proof
    }
  );
  frame_on_storage(key, station_read);
  const st_frame = platform_element('st-frame');
  platform_button_keys(() => bar_tab_get() === 1 && options_is_open() === 0, frame_key, frame_namer);
  frame_keys_stay(() => (bar_tab_get() === 0 ? 1 : 0));
  st_frame.addEventListener('load', () => {
    link_say_again();
    bar_frame_keys(st_frame.contentWindow);
    station_sound_key(st_frame.contentWindow);
    keys_to_view();
  });
}
