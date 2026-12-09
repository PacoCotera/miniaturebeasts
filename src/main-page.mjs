// The page that frames both devices, kept out of main.mjs: the switch between the Companion and the Station, the Dock control, the
// Station's frame and its keys, and what the Station says. The Dock control is the cradle's hall sensor of the device: a press is
// ACT_DOCK or ACT_LIFT to the game (input/keys.mjs), and main-dock.mjs does the hand-over. page_boot takes main's record of the game in
// play (main-scene.mjs: game, and ready, 1 once it is), on_key (one press) and on_changed (the game changed: write it and draw it).
import { BAY } from './data/cargo.mjs';
import { KEY_DOCK, KEY_LIFT } from './input/keys.mjs';
import { ACT_DOCK } from './data/codes.mjs';
import {
  platform_keys_gate, platform_store_get, platform_store_set, platform_store_remove, platform_element, platform_station_root,
} from './platform/browser.mjs';
import {
  bar_open, bar_font, bar_tab_set, bar_tab_get, bar_station_present, bar_station_asleep, bar_station_news, bar_dock_set, bar_notice,
  bar_frame_keys
} from './platform/dock-bar.mjs';
import { options_open, options_is_open } from './platform/options-panel.mjs';
import { notes_open } from './platform/notes-panel.mjs';
import { sheet_open, sheet_set } from './platform/dock-sheet.mjs';
import { stamp_show } from './platform/build-stamp.mjs';
import { tab_kept, tab_keep } from './platform/tab-kept.mjs';
import { frame_present, frame_open, frame_key, frame_focus_set, frame_on_storage } from './platform/station-frame.mjs';
import { station_keys_style, companion_keys_dress, station_keys_dress } from './platform/station-keys.mjs';
import { fit_open, frame_fit } from './platform/frame-fit.mjs';
import { tap_open } from './main-tap.mjs';
import { link_open, link_dock, link_lift, link_read, link_reconcile, link_note } from './main-dock.mjs';

// "first pod home" as the Station last said it (the live page's mb-play-podhome, renamed like the Station's keys): until a
// pod is home the Station sleeps
const HOME_KEY = 'mbrw-play-podhome';
const page = { root: '', present: 0, play: null, changed: null, save_text: null, notice: '', home: 0, woke: 0, mark: '' };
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

// The device in view: the keyboard goes to it.
function tab_set(name) {
  bar_tab_set(name);
  tab_keep(name);
  if (name === 'station') page.woke = 0;
  frame_focus_set(name === 'station' ? 1 : 0);
}

// The Dock control pressed (the key it sends depends on the seat). Docking with a crate aboard brings the Station into view, as the
// live page does; lifting brings the Companion back.
export function page_dock(action) {
  const game = page.play.game;
  const away = bar_tab_get() === 0 ? 1 : 0;
  const done = action === ACT_DOCK ? link_dock(game, away) : link_lift(game, away);
  if (done === 0) return;
  if (action === ACT_DOCK && game.bay.count > 0) tab_set('station');
  else if (action !== ACT_DOCK) tab_set('companion');
  page.changed();
}

// The Station wrote (its save key changed, or it spoke): what it says is read once; where it changed the game the page writes and draws it.
function station_read() {
  if (page.play.ready === 0) return;
  if (link_read(page.play.game) === 1) page.changed();
  page_sync();
}

// The Station's word `podHome`: its first pod is home or not. Where it changes the switch's half says so and the note above the panel
// comes or goes; it waking while out of view is news (the dot).
function station_home(message) {
  if (typeof message.podHome !== 'boolean' || (message.podHome ? 1 : 0) === page.home) return;
  const known = page.home;
  page.home = message.podHome ? 1 : 0;
  if (page.home === 1) platform_store_set(HOME_KEY, '1'); else platform_store_remove(HOME_KEY);
  bar_station_asleep(page.home === 0, page.mark);
  if (page.home === 1 && known === 0 && bar_tab_get() === 0) page.woke = 1;
}

// The Station's word `mb-caddy`: docked or not, the crates aboard (the switch's dot while it is out of view), its first pod home.
function station_caddy(message) {
  if (page.play.ready === 1) link_reconcile(page.play.game, message.docked === true);
  station_home(message);
  bar_station_news((message.crates | 0) > 0 || page.woke === 1);
  station_read();
}

// Opens the page's bar and, where the Station is on this server, its frame and keys. Called once the game is in play.
export async function page_boot(play, on_key, on_changed, save_text) {
  page.play = play;
  page.changed = on_changed;
  page.save_text = save_text;
  page.root = platform_station_root();   // empty where the build carries no Station: the page then asks for none
  bar_open(tab_set, () => on_key(play.game.dock.seated !== 0 ? KEY_LIFT : KEY_DOCK));
  bar_font(page.root);
  pad_dress(platform_element('pad'));
  stamp_show(platform_element('stamp'));
  dialogs_open(play, on_changed, save_text);
  await station_open();
  if (tab_kept(page.present === 1) === 'station') tab_set('station');   // a reload opens on the tab last in view
  page_sync();
}

// The page's own dialogs (tap, options, notes, sheet) and the key gate that holds the game's keys while one is open.
function dialogs_open(play, on_changed, save_text) {
  const keys_back = () => frame_focus_set(bar_tab_get() === 1 ? 1 : 0);   // a dialog shut: the keyboard goes back to the device in view
  tap_open(play, on_changed);
  options_open(keys_back);
  const where = () => ({ cell: play.game.cell, x: play.game.x, y: play.game.y, phase: play.game.phase, save: save_text() });
  notes_open(where, keys_back);
  sheet_open(page.root, keys_back);
  platform_keys_gate(() => (bar_tab_get() === 0 && options_is_open() === 0 ? 1 : 0));
}

// The Station's tab: asked for once the build carries a Station, marked asleep while the Companion is not at home.
async function station_open() {
  // raw: the page scales the frame (station-frame.mjs), so the Station draws its face at its own size, not also at its dpr step
  const url = page.root + 'station/?embed&raw';
  page.present = page.root !== '' && (await frame_present(url)) ? 1 : 0;
  bar_station_present(page.present === 1);
  page.home = platform_store_get(HOME_KEY) === '1' ? 1 : 0;
  page.mark = page.root + 'ui/assets/masters/pods/mark-asleep-24x16.png';
  bar_station_asleep(page.present === 1 && page.home === 0, page.mark);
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
  const key = link_open(page.save_text);
  frame_open(
    platform_element('st-frame'), url,
    { caddy: station_caddy, notice: (text) => { page.notice = text; page_sync(); } }
  );
  frame_on_storage(key, station_read);
  const st_frame = platform_element('st-frame');
  st_frame.addEventListener('load', () => bar_frame_keys(st_frame.contentWindow));
}
