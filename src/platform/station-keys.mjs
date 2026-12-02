// The Station's key tray on the page, drawn from the pin's own key look (ui/keys.css and its key pictures, served with the Station): the four room keys over the D-pad, Call, Back and the check button, laid out as the
// play page's phone held upright lays them (play/src/keyplan.mjs). A key pressed is a keydown on the Station's frame and its release a keyup (station-frame.mjs). Page chrome: UI components by code, no art; the
// four room pictures are the game's signed files at the pin. Not C-shaped, never ported.
const ARM = 48;
const CODE = {
  up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', home: 'KeyH', research: 'KeyR', vivarium: 'KeyB', library: 'KeyL', call: 'KeyC', back: 'Escape', confirm: 'Enter',
};
const NAME = {
  up: 'Up', down: 'Down', left: 'Left', right: 'Right', home: 'Home', research: 'Pods', vivarium: 'Vivarium', library: 'Library', call: 'Call', back: 'Back', confirm: 'Confirm',
};
// Where each key stands in the 364 x 224 tray: [x, y, w, h].
const BOX = {
  home: [53, 0, 55, 55], research: [121, 0, 55, 55], vivarium: [189, 0, 55, 55], library: [257, 0, 55, 55],
  up: [60, 70, ARM, ARM], left: [12, 118, ARM, ARM], right: [108, 118, ARM, ARM], down: [60, 166, ARM, ARM],
  call: [205, 82, 56, 56], back: [205, 150, 56, 56], confirm: [272, 103, 80, 80],
};
const ROTATE = { up: 0, right: 90, down: 180, left: 270 };
const GLYPH_ARROW = '<svg viewBox="0 0 24 24" width="24" height="24" style="transform:rotate(%deg)"><path d="M12 6 L19 17 H5 Z"/></svg>';
const GLYPH_CONFIRM = '<svg viewBox="0 0 48 48" width="46" height="46"><path d="M10 25 L20 35 L39 14"/></svg>';
const GLYPH_BACK = '<svg viewBox="0 0 48 48" width="28" height="28"><path d="M27 12 L15 24 L27 36 M15 24 H37"/></svg>';
const GLYPH_CALL = '<svg viewBox="0 0 28 28" width="26" height="26"><circle cx="6" cy="14" r="2.4" fill="#fff" stroke="none"/><path d="M11 9 A7 7 0 0 1 11 19 M16 5 A12 12 0 0 1 16 23 M21 2 A17 17 0 0 1 21 26"/></svg>';

// The pin's key look: the page's own link tags, from the Station's tree (root: its address, ending in a slash).
export function station_keys_style(root) {
  for (const href of [root + 'ui/tokens/out/tokens.css', root + 'ui/keys.css']) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    document.head.appendChild(link);
  }
}

function key_make(name, root) {
  const b = BOX[name];
  const el = document.createElement('button');
  el.type = 'button';
  el.dataset.key = name;
  el.setAttribute('aria-label', NAME[name]);
  el.style.cssText = 'left:' + b[0] + 'px;top:' + b[1] + 'px;width:' + b[2] + 'px;height:' + b[3] + 'px;--g:24px';
  if (name === 'home' || name === 'research' || name === 'vivarium' || name === 'library') {
    el.className = 'fk room ' + name;
    el.innerHTML = '<img alt="" src="' + root + 'ui/assets/masters/shell/shell-key-' + (name === 'research' ? 'pods' : name) + '-24.png">';
  } else if (name === 'call' || name === 'back' || name === 'confirm') {
    el.className = 'fk round ' + name;
    el.innerHTML = name === 'call' ? GLYPH_CALL : name === 'back' ? GLYPH_BACK : GLYPH_CONFIRM;
  } else {
    el.className = 'fk arm pad ' + name;
    el.innerHTML = GLYPH_ARROW.replace('%', ROTATE[name]);
  }
  return el;
}

// Builds the tray into `tray` (an empty box 364 px wide): press(code, 1) on a key going down, press(code, 0) when it comes up (or the pointer is lost).
export function station_keys_build(tray, root, press) {
  tray.classList.add('fktray', 'st');
  tray.style.setProperty('--pk', ARM + 'px');
  const hub = document.createElement('div');
  hub.className = 'hub';
  hub.style.cssText = 'left:60px;top:118px;width:' + ARM + 'px;height:' + ARM + 'px';
  tray.appendChild(hub);
  for (const name of Object.keys(CODE)) {
    const el = key_make(name, root);
    const down = (e) => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (err) { /* a release off the key may be missed */ } el.classList.add('dn'); press(CODE[name], 1); };
    const up = () => { if (!el.classList.contains('dn')) return; el.classList.remove('dn'); press(CODE[name], 0); };
    el.addEventListener('pointerdown', down);
    for (const kind of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(kind, up);
    tray.appendChild(el);
  }
}
