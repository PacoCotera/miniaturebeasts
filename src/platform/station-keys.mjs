// The key trays on the page, drawn from the pin's own key look (ui/keys.css and its key pictures, served with the Station): the Station's
// four room keys over the D-pad, Call, Back and the check button, and the Companion's D-pad row alone, laid out as the play page's phone
// held upright lays them (frame-plan.mjs; the live page's play/src/keyplan.mjs). A Station key pressed is a keydown on the Station's frame
// and its release a keyup (station-frame.mjs); the Companion's are the game's pad buttons, put in the same look. Page chrome: UI components
// by code, no art; the four room pictures are the game's signed files at the pin. Not C-shaped, never ported.
import { tray_keys } from './frame-plan.mjs';

const CODE = {
  up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', home: 'KeyH', research: 'KeyR', vivarium: 'KeyB',
  library: 'KeyL', call: 'KeyC', back: 'Escape', confirm: 'Enter',
};
const NAME = {
  up: 'Up', down: 'Down', left: 'Left', right: 'Right', home: 'Home', research: 'Pods', vivarium: 'Vivarium', library: 'Library',
  call: 'Call', back: 'Back', confirm: 'Confirm',
};
// The glyph's size on each key as a share of the key (the live page's: the D-pad's triangles 0.4, Call's wave 0.46, Back and the check
// half); the room marks stay 24.
const GLYPH = { up: 0.4, down: 0.4, left: 0.4, right: 0.4, call: 0.46, back: 0.5, confirm: 0.5 };
// The glyphs are the live page's own paths (play/options/src/keytray.jsx) for the arrows and Call; ← and ✓ are strokes standing in for the
// signed cap pictures (ui/exploration/shell/cap-*-10mm.png), which the staged Station tree does not carry (differences.md).
const ARROW = { left: 'M3 8l7-5v10z', up: 'M8 3l5 7H3z', down: 'M8 13L3 6h10z', right: 'M13 8L6 3v10z' };
const GLYPH_CONFIRM = '<svg viewBox="-8 -8 64 64"><path stroke-width="6" d="M10 26 L20 36 L39 13"/></svg>';
const GLYPH_BACK = '<svg viewBox="-8 -8 64 64" style="fill:none;stroke:var(--mb-bone);stroke-linecap:round;stroke-linejoin:round"><path stroke-width="4.5" d="M27 10 L13 24 L27 38 M13 24 H39"/></svg>';
const GLYPH_CALL = '<svg viewBox="0 0 26 26"><path d="M7 8a7 7 0 0 1 0 10M11.5 5a11 11 0 0 1 0 16M16 2.5a14.5 14.5 0 0 1 0 21"/><circle cx="4" cy="13" r="1.6" fill="#fff" stroke="none"/></svg>';

// The pin's key look: the page's own link tags, from the Station's tree (root: its address, ending in a slash).
let styled = 0;
export function station_keys_style(root) {
  if (styled === 1) return;
  styled = 1;
  for (const href of [root + 'ui/tokens/out/tokens.css', root + 'ui/keys.css']) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    document.head.appendChild(link);
  }
}

const ROOM_KEYS = ['home', 'research', 'vivarium', 'library'];
const ROUND_GLYPH = { call: GLYPH_CALL, back: GLYPH_BACK, confirm: GLYPH_CONFIRM };

// A key's picture and classes, in the pin's look. co: the Companion's tray (its own look for the D-pad and Back).
function key_dress(el, name, root, co) {
  if (ROOM_KEYS.includes(name)) {
    el.className = 'fk room ' + name;
    el.innerHTML = '<img alt="" src="' + root + 'ui/assets/masters/shell/shell-key-' + (name === 'research' ? 'pods' : name) + '-24.png">';
  } else if (ROUND_GLYPH[name] !== undefined) {
    el.className = 'fk round ' + (co && name === 'back' ? 'cback' : name);
    el.innerHTML = ROUND_GLYPH[name];
  } else {
    el.className = 'fk arm ' + (co ? 'cpad ' : 'pad ') + name;
    el.innerHTML = '<svg viewBox="0 0 16 16"><path d="' + ARROW[name] + '"/></svg>';
  }
}

// Every key of a tray put where the plan says (a = the D-pad's arm, w = the tray's width, snap = a length made whole device pixels: pos for
// a place, up for a size); the hub with it.
export function keys_place(tray, station, step, width, snap) {
  const plan = tray_keys(station, step, width);
  tray.style.setProperty('--pk', step + 'px');
  const hub = tray.querySelector('.hub');
  if (hub !== null)
    hub.style.cssText = 'left:' + snap.pos(plan.hub[0]) + 'px;top:' + snap.pos(plan.hub[1]) + 'px;width:' + snap.up(step) + 'px;height:' +
      snap.up(step) + 'px';
  for (const el of tray.querySelectorAll('button[data-key]')) {
    const box = plan.keys[el.dataset.key];
    if (box === undefined) continue;
    const glyph = GLYPH[el.dataset.key] === undefined ? 24 : Math.round(snap.up(box[2]) * GLYPH[el.dataset.key]);
    el.style.cssText = 'left:' + snap.pos(box[0]) + 'px;top:' + snap.pos(box[1]) + 'px;width:' + snap.up(box[2]) +
      'px;height:' + snap.up(box[3]) +
      'px;--g:' + glyph + 'px';
  }
}

function key_make(name, root) {
  const el = document.createElement('button');
  el.type = 'button';
  el.dataset.key = name;
  el.setAttribute('aria-label', NAME[name]);
  key_dress(el, name, root, false);
  return el;
}

function hub_make(tray) {
  const hub = document.createElement('div');
  hub.className = 'hub';
  tray.appendChild(hub);
}

// The Companion's keys: the buttons the game's pad already binds (by data-key), put in the pin's look. A key held lights as the live page's
// does (the class `dn`); what it sends is the pad's own.
export function companion_keys_dress(pad, root) {
  pad.classList.add('fktray', 'co', 'dressed');
  hub_make(pad);
  for (const el of pad.querySelectorAll('button[data-key]')) {
    if (el.hidden) continue;
    key_dress(el, el.dataset.key, root, true);
    el.addEventListener('pointerdown', () => el.classList.add('dn'));
    for (const kind of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(kind, () => el.classList.remove('dn'));
  }
}

// Builds the Station's tray into `tray` (an empty box): press(code, 1) on a key going down, press(code, 0) when it comes up (or the pointer
// is lost). Where the keys stand is keys_place's.
export function station_keys_build(tray, root, press) {
  tray.classList.add('fktray', 'st');
  hub_make(tray);
  for (const name of Object.keys(CODE)) {
    const el = key_make(name, root);
    const down = (event) => { event.preventDefault(); try { el.setPointerCapture(event.pointerId); } catch (err) { /* a release off the key may be missed */ } el.classList.add('dn'); press(CODE[name], 1); };
    const up = () => { if (!el.classList.contains('dn')) return; el.classList.remove('dn'); press(CODE[name], 0); };
    el.addEventListener('pointerdown', down);
    for (const kind of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(kind, up);
    tray.appendChild(el);
  }
}
