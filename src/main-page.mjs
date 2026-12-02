// The page that frames both devices (step 9d), kept out of main.mjs: the switch between the Companion and the Station, the Dock control, the Station's frame and its keys, and what the Station says. The Dock
// control is the cradle's hall sensor of the device: a press is ACT_DOCK or ACT_LIFT to the game (input/keys.mjs), and main-dock.mjs does the hand-over. hooks: { game() the game now in play, ready() 1 once it
// is, changed() the game changed: write it and draw it }.
import { BAY } from './data/cargo.mjs';
import { KEY_DOCK, KEY_LIFT } from './input/keys.mjs';
import { ACT_DOCK } from './data/codes.mjs';
import { platform_keys_gate, platform_store_get, platform_store_set, platform_store_remove } from './platform/browser.mjs';
import { bar_open, bar_font, bar_tab_set, bar_tab_get, bar_station_present, bar_station_asleep, bar_station_news, bar_dock_set, bar_notice, bar_frame_keys } from './platform/dock-bar.mjs';
import { options_open, options_is_open } from './platform/options-panel.mjs';
import { sheet_open, sheet_set } from './platform/dock-sheet.mjs';
import { stamp_show } from './platform/build-stamp.mjs';
import { frame_present, frame_open, frame_focus_set, frame_on_storage, frame_key } from './platform/station-frame.mjs';
import { station_keys_style, station_keys_build, companion_keys_dress } from './platform/station-keys.mjs';
import { fit_open, frame_fit } from './platform/frame-fit.mjs';
import { link_open, link_dock, link_lift, link_read, link_reconcile, link_note } from './main-dock.mjs';

const HOME_KEY = 'mbrw-play-podhome';   // "first pod home" as the Station last said it (the live page's mb-play-podhome, renamed like the Station's keys): until a pod is home the Station sleeps
const page = { root: '', present: 0, hooks: null, notice: '', home: 0, woke: 0, mark: '' };
fit_open();   // the frame is sized from the first paint, before the game is in play (the boot screens stand in it)

// The Station's tree, where the page finds it (a path from the page, ending in a slash): the page's own <meta name="station-root">. Empty where the build carries no Station: the page then asks for none.
function root_get() {
  const meta = document.querySelector('meta[name="station-root"]');
  if (!meta || meta.content === '') return '';
  return new URL(meta.content, window.location.href).href;
}

// The Dock control, and the news dot of the switch, as the game and the frame stand.
export function page_sync() {
  const g = page.hooks.game();
  const docked = g.dock.seated !== 0;
  const mark = page.present === 1 ? page.root + 'ui/assets/masters/pods/frame-companion-' + (docked ? 'solid' : 'outline') + '-16x24.png' : '';
  bar_dock_set(docked, g.bay.n, BAY, page.present === 1 && page.hooks.ready() === 1, mark);
  sheet_set(docked, !docked && g.bay.n > 0, page.present === 1);
  const note = link_note() !== '' ? link_note() : page.notice;
  bar_notice(note);
}

// The device in view: the keyboard goes to it.
function tab_set(name) {
  bar_tab_set(name);
  if (name === 'station') page.woke = 0;
  frame_focus_set(name === 'station' ? 1 : 0);
}

// The Dock control pressed (the key it sends depends on the seat). Docking with a crate aboard brings the Station into view, as the live page does; lifting brings the Companion back.
export function page_dock(action) {
  const g = page.hooks.game();
  const away = bar_tab_get() === 0 ? 1 : 0;
  const done = action === ACT_DOCK ? link_dock(g, away) : link_lift(g, away);
  if (done === 0) return;
  if (action === ACT_DOCK && g.bay.n > 0) tab_set('station');
  else if (action !== ACT_DOCK) tab_set('companion');
  page.hooks.changed();
}

// The Station wrote (its save key changed, or it spoke): what it says is read once; where it changed the game the page writes and draws it.
function station_read() {
  if (page.hooks.ready() === 0) return;
  if (link_read(page.hooks.game()) === 1) page.hooks.changed();
  page_sync();
}

// The Station's word `podHome`: its first pod is home or not. Where it changes the switch's half says so and the note above the panel comes or goes; it waking while out of view is news (the dot).
function station_home(m) {
  if (typeof m.podHome !== 'boolean' || (m.podHome ? 1 : 0) === page.home) return;
  const known = page.home;
  page.home = m.podHome ? 1 : 0;
  if (page.home === 1) platform_store_set(HOME_KEY, '1'); else platform_store_remove(HOME_KEY);
  bar_station_asleep(page.home === 0, page.mark);
  if (page.home === 1 && known === 0 && bar_tab_get() === 0) page.woke = 1;
}

// The Station's word `mb-caddy`: docked or not, the crates aboard (the switch's dot while it is out of view), its first pod home.
function station_caddy(m) {
  if (page.hooks.ready() === 1) link_reconcile(page.hooks.game(), m.docked === true);
  station_home(m);
  bar_station_news((m.crates | 0) > 0 || page.woke === 1);
  station_read();
}

// Opens the page's bar and, where the Station is on this server, its frame and keys. Called once the game is in play.
export async function page_boot(hooks) {
  page.hooks = hooks;
  page.root = root_get();
  bar_open(tab_set, () => hooks.key(hooks.game().dock.seated !== 0 ? KEY_LIFT : KEY_DOCK));
  bar_font(page.root);
  const pad = document.getElementById('pad');
  if (page.root !== '') {
    station_keys_style(page.root);
    companion_keys_dress(pad, page.root);
    frame_fit();
  } else {
    pad.classList.add('plain');
  }
  stamp_show(document.getElementById('stamp'));
  const keys_back = () => frame_focus_set(bar_tab_get() === 1 ? 1 : 0);   // a dialog shut: the keyboard goes back to the device in view
  options_open(keys_back);
  sheet_open(page.root, keys_back);
  platform_keys_gate(() => (bar_tab_get() === 0 && options_is_open() === 0 ? 1 : 0));
  const url = page.root + 'station/?embed';
  page.present = page.root !== '' && (await frame_present(url)) ? 1 : 0;
  bar_station_present(page.present === 1);
  page.home = platform_store_get(HOME_KEY) === '1' ? 1 : 0;
  page.mark = page.root + 'ui/assets/masters/pods/mark-asleep-24x16.png';
  bar_station_asleep(page.present === 1 && page.home === 0, page.mark);
  if (page.present === 1) {
    station_keys_style(page.root);
    station_keys_build(document.getElementById('st-tray'), page.root, frame_key_press);
    frame_fit();
    const key = link_open();
    frame_open(document.getElementById('st-frame'), document.getElementById('st-window'), url, { caddy: station_caddy, focus: () => {}, notice: (text) => { page.notice = text; page_sync(); } });
    frame_on_storage(key, station_read);
    const st_frame = document.getElementById('st-frame');
    st_frame.addEventListener('load', () => bar_frame_keys(st_frame.contentWindow));
  }
  page_sync();
}

function frame_key_press(code, down) {
  frame_key(code, down === 1);
}
