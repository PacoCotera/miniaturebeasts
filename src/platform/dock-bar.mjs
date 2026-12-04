// The page's bar and its Dock control: the switch between the Companion and the Station (two halves, the one in view lit), the Dock key
// under the screen (quiet, lit while a crate waits, amber while docked) and one line for what the page has to say about the Station. As the
// live play page has them (play/src/shell.mjs layoutDock, options/src/switch.jsx), in plain buttons. It knows nothing of the game: main
// says what to show and takes what is pressed. Not C-shaped, never ported (the device has the cradle's sensor).
const el = {};
let tab = 'companion';
import { frame_fit } from './frame-fit.mjs';

let asleep = false;
let last = null;
let keys_on = null;

function pick(name, on_tab) {
  if (el[name].getAttribute('aria-disabled') === 'true' || name === tab) return;
  on_tab(name);
}

// ids are the page's element ids; on_tab(name) takes 'companion' or 'station'; on_dock() the Dock control pressed.
export function bar_open(on_tab, on_dock) {
  for (
    const id of [
      'tab-companion', 'tab-station', 'tab-station-word', 'tab-dot', 'dock-key', 'dock-mark', 'dock-word', 'dock-hint', 'frame-notice',
      'companion-view', 'station-view', 'asleep', 'asleep-mark'
    ]
  )
    el[id] = document.getElementById(id);
  el.companion = el['tab-companion'];
  el.station = el['tab-station'];
  el.companion.addEventListener('click', () => pick('companion', on_tab));
  el.station.addEventListener('click', () => pick('station', on_tab));
  el['dock-key'].addEventListener(
    'click', () => { if (el['dock-key'].getAttribute('aria-disabled') !== 'true') on_dock(); el['dock-key'].blur(); }
  );
  keys_on = on_dock;
  window.addEventListener('keydown', dock_key, true);
  window.addEventListener('resize', () => { if (last !== null) bar_dock_set(...last); });
  if (document.fonts) document.fonts.ready.then(() => { if (last !== null) bar_dock_set(...last); });
}

// Is the key's target a field the player types into?
function typing_in(target) {
  if (!target) return false;
  return ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable === true;
}

// Shift+D docks or lifts, as the reference's page key (play/src/shell.mjs pageKey): caught before any device hears it, not while typing or
// inside a dialog, and a press on a key that does nothing (no world yet) does nothing.
function dock_key(event) {
  if (!event.shiftKey || event.code !== 'KeyD' || event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
  if (typing_in(event.target) || document.querySelector('dialog[open]') !== null) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  if (el['dock-key'].getAttribute('aria-disabled') !== 'true') keys_on();
}

// The Station's frame hears keys itself while it has the keyboard: the same catch goes on its window (the page's own origin, loaded
// by the page).
export function bar_frame_keys(win) {
  try { win.addEventListener('keydown', dock_key, true); } catch (err) { /* a frame of another origin keeps its keys */ }
}

// The page's face, Inter (the live page's own), from the Station's tree where there is one; the system face stands in where there is none.
export function bar_font(root) {
  if (root === '') return;
  const style = document.createElement('style');
  style.textContent = '@font-face{font-family:"Inter";font-weight:500;src:url("' + root +
    'ui/fonts/inter/src/Inter-Medium-tnum.ttf") format("truetype");font-display:block}';
  document.head.appendChild(style);
}

// The device in view: its half of the switch lit, its panel shown, the other's hidden (the other keeps running).
export function bar_tab_set(name) {
  tab = name;
  for (const tab of ['companion', 'station']) el[tab].setAttribute('aria-selected', tab === name ? 'true' : 'false');
  el['companion-view'].hidden = name !== 'companion';
  el['station-view'].hidden = name !== 'station';
  el.asleep.hidden = !(name === 'station' && asleep);
  if (name === 'station') el['tab-dot'].hidden = true;
}

// The Station sleeps until its first pod is home (the reference's rule: its word `podHome`): its half of the switch says "Station · asleep"
// and its panel carries the note above it. mark: the note's picture, '' for none.
export function bar_station_asleep(on, mark) {
  asleep = on;
  el['station-view'].dataset.asleep = on ? '1' : '0';
  frame_fit();
  el['tab-station-word'].textContent = on ? 'Station · asleep' : 'Station';
  el.asleep.hidden = !(on && tab === 'station');
  if (mark !== '') el['asleep-mark'].src = mark;
  el['asleep-mark'].hidden = mark === '';
}

export function bar_tab_get() {
  return tab === 'station' ? 1 : 0;
}

// The Station is on this server or it is not: the switch's half is dimmed and says why where it is not.
export function bar_station_present(present) {
  el.station.setAttribute('aria-disabled', present ? 'false' : 'true');
  el.station.title = present ? '' : 'The Station is not on this server yet';
}

// Something waits at the Station out of view (crates in its Bay): the amber dot after its name.
export function bar_station_news(on) {
  el['tab-dot'].hidden = !(on && tab !== 'station');
}

// The width the Dock key's long words need (14 px Inter, its padding, mark and gap, and the "⇧D" hint where it is shown), as the reference
// measures it (play/src/shell.mjs dockNeed).
let ctx = null;
function need(text, hint) {
  ctx = ctx || document.createElement('canvas').getContext('2d');
  ctx.font = '500 14px "Inter", system-ui, sans-serif';
  return Math.ceil(ctx.measureText(text).width) + 12 * 2 + 16 + 8 + (hint ? 8 + 22 : 0);
}

// The words the key has room for, never an ellipsis (the reference's rule): the long words with the "⇧D" hint (not on a touch screen), the
// long words alone, a lit key's shorter forms that keep the count, then one word. width 0 (not laid out yet): the long words and the hint.
function words_fit(full, steps, short, width) {
  const touch = window.matchMedia('(pointer: coarse)').matches;
  if (width === 0) return { word: full, hint: !touch };
  if (width < 196) return { word: short, hint: false };
  if (need(full, !touch) <= width) return { word: full, hint: !touch };
  const fit = steps.find((step) => need(step, false) <= width);
  return { word: fit === undefined ? short : fit, hint: false };
}

// The Dock control's look. docked: seated; crates: sealed crates in the Bay; bay: the Bay's size; enabled: a press does something; mark:
// the picture's address, '' for none.
export function bar_dock_set(docked, crates, bay, enabled, mark) {
  const key = el['dock-key'];
  const lit = !docked && crates > 0;
  const count = 'Dock · ' + crates + ' of ' + bay + ' crate' + (bay === 1 ? '' : 's');
  let full = 'Dock the Companion';
  let steps = [full];
  if (docked) { full = 'Docked · Lift to go out'; steps = [full]; }
  else if (lit) { full = count + ' aboard'; steps = [full, count, 'Dock · ' + crates + '/' + bay]; }
  const shown = words_fit(full, steps, docked ? 'Lift' : 'Dock', key.offsetWidth);
  el['dock-word'].textContent = shown.word;
  el['dock-hint'].hidden = !shown.hint;
  last = [docked, crates, bay, enabled, mark];
  key.classList.toggle('lit', lit);
  key.classList.toggle('docked', docked);
  key.setAttribute('aria-disabled', enabled ? 'false' : 'true');
  key.setAttribute('aria-label', docked ? 'Lift the Companion' : lit ? 'Dock the Companion; cargo waits aboard' : 'Dock the Companion');
  if (mark !== '') {
    el['dock-mark'].hidden = false;
    el['dock-mark'].src = mark;
  }
}

// One line under the Dock key (the frame's notice, a save the page could not write), '' to clear it.
export function bar_notice(text) {
  el['frame-notice'].textContent = text;
  el['frame-notice'].hidden = text === '';
}
