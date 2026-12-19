// The key trays on the page, drawn from the pin's own key look (ui/keys.css, served with the Station), laid out as the live page lays them
// (frame-plan.mjs; the live page's play/src/keyplan.mjs). The Companion's keys are the game's pad buttons, put in that look; the Station's
// are its own tray (four room keys, the D-pad, call, back, ok), whose presses go to the Station's frame as the keys of the keyboard. Page
// chrome: UI components by code, no art. Not C-shaped, never ported.

// The glyph's size on each key as a share of the key (the live page's: the D-pad's triangles 0.4, Call's wave
// 0.46, Back and the check half).
const GLYPH = { up: 0.4, down: 0.4, left: 0.4, right: 0.4, call: 0.46, back: 0.5, confirm: 0.5 };
// The glyphs are the live page's own paths (play/options/src/keytray.jsx) for the arrows and Call; ← and ✓ are strokes standing in for the
// signed cap pictures (ui/exploration/shell/cap-*-10mm.png), which the staged Station tree does not carry (differences.md).
const ARROW = { left: 'M3 8l7-5v10z', up: 'M8 3l5 7H3z', down: 'M8 13L3 6h10z', right: 'M13 8L6 3v10z' };
const GLYPH_CONFIRM = '<svg viewBox="-8 -8 64 64"><path stroke-width="6" d="M10 26 L20 36 L39 13"/></svg>';
const GLYPH_BACK = '<svg viewBox="-8 -8 64 64" style="fill:none;stroke:var(--mb-bone);stroke-linecap:round;stroke-linejoin:round">' +
  '<path stroke-width="4.5" d="M27 10 L13 24 L27 38 M13 24 H39"/></svg>';
const GLYPH_CALL = '<svg viewBox="0 0 26 26"><path d="M7 8a7 7 0 0 1 0 10M11.5 5a11 11 0 0 1 0 16M16 2.5a14.5 14.5 0 0 1 0 21"/>' +
  '<circle cx="4" cy="13" r="1.6" fill="#fff" stroke="none"/></svg>';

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

// The keyboard's code each Station key sends, as the live page's tray does (play/src/shell.mjs DEFS).
const CODE = {
  up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', home: 'KeyH', research: 'KeyR', vivarium: 'KeyB',
  library: 'KeyL', call: 'KeyC', back: 'Escape', confirm: 'Enter'
};

// A keyboard code the Station answers to: the tray's own (CODE) and the number keys 1 to 4 (its rooms), as its window's key map has them.
export function station_code(code) {
  return Object.values(CODE).includes(code) || /^Digit[1-4]$/.test(code);
}

const ROUND_GLYPH = { call: GLYPH_CALL, back: GLYPH_BACK, confirm: GLYPH_CONFIRM };

// A Companion key's picture and classes, in the pin's look (its own look for the D-pad and Back).
function key_dress(el, name) {
  if (ROUND_GLYPH[name] !== undefined) {
    el.className = 'fk round ' + (name === 'back' ? 'cback' : name);
    el.innerHTML = ROUND_GLYPH[name];
  } else {
    el.className = 'fk arm cpad ' + name;
    el.innerHTML = '<svg viewBox="0 0 16 16"><path d="' + ARROW[name] + '"/></svg>';
  }
}

// Every key of a tray put where the plan says (step = the D-pad's arm, plan = frame-plan's boxes for the tray, snap = a length made whole
// device pixels: pos for a place, up for a size); the hub with it.
export function keys_place(tray, step, plan, snap) {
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

// The Companion's keys: the buttons the game's pad already binds (by data-key), put in the pin's look. A key held lights as the live page's
// does (the class `dn`); what it sends is the pad's own.
export function companion_keys_dress(pad) {
  pad.classList.add('fktray', 'co', 'dressed');
  const hub = document.createElement('div');
  hub.className = 'hub';
  pad.appendChild(hub);
  for (const el of pad.querySelectorAll('button[data-key]')) {
    if (el.hidden) continue;
    key_dress(el, el.dataset.key);
    el.addEventListener('pointerdown', () => el.classList.add('dn'));
    for (const kind of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(kind, () => el.classList.remove('dn'));
  }
}

// The Station's keys: the tray's buttons in the Station's look. A press is the keyboard's key going down on the Station's frame
// (send(code, true)), its release the key coming up, as the live page's tray does.
export function station_keys_dress(pad, root, send) {
  pad.classList.add('fktray', 'st', 'dressed');
  const hub = document.createElement('div');
  hub.className = 'hub';
  pad.appendChild(hub);
  for (const el of pad.querySelectorAll('button[data-key]')) {
    const name = el.dataset.key;
    if (ROUND_GLYPH[name] !== undefined) {
      el.className = 'fk round ' + name;
      el.innerHTML = ROUND_GLYPH[name];
    } else if (ARROW[name] !== undefined) {
      el.className = 'fk arm pad ' + name;
      el.innerHTML = '<svg viewBox="0 0 16 16"><path d="' + ARROW[name] + '"/></svg>';
    } else {
      el.className = 'fk room ' + name;
      const mark = name === 'research' ? 'pods' : name;
      el.innerHTML = '<img alt="" src="' + root + 'ui/assets/masters/shell/shell-key-' + mark + '-24.png">';
    }
    key_press_bind(el, () => send(CODE[name], true), () => send(CODE[name], false));
  }
}

// A key held lights (the class `dn`): down once on the press, up once on the release; the finger's capture keeps both on this key.
function key_press_bind(el, down, up) {
  let held = false;
  el.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    if (held) return;
    held = true;
    el.setPointerCapture(event.pointerId);
    el.classList.add('dn');
    down();
  });
  for (const kind of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    el.addEventListener(kind, () => {
      if (!held) return;
      held = false;
      el.classList.remove('dn');
      up();
    });
  }
}

