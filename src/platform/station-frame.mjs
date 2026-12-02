// The page's side of the Station: its frame, the words the two pages speak (the Station's own, kept as they are: `mb-dock` and `mb-view` to it; `mb-caddy`, `mb-focus`, `mb-notice` and `mb-sleep` from it), and its
// keys. From the play page's shell (play/src/shell.mjs, commit f901589) without the Caddy service: the page senses the cradle itself, and every `mb-sleep` is answered "not seated" so no request waits.
// Both ends check the origin and the source, as the Station does (station/src/main.mjs). It knows nothing of the game: main hands it what to say and takes what the Station says. Not C-shaped, never ported (the
// device has a link in its place).
const WINDOW_LP = 530;       // the Station on a phone held upright: the screen at x0.6 in a window this wide (play/src/layout.mjs NARROW_W), the window panned to the focus ring
const FACE_W = 1024;
const FACE_H = 600;
const ZOOM = 0.6;
const PAN_PAD = 12;

const st = { frame: null, win: null, origin: '', on: null, pan: 0, focus: null, loaded: 0 };

function post(msg) {
  if (!st.frame || !st.frame.contentWindow) return;
  try { st.frame.contentWindow.postMessage(msg, st.origin); } catch (e) { /* the frame is loading: its load event says it all again */ }
}

// The Station's words, one at a time. Anything from another origin or another window is ignored.
function heard(e) {
  if (e.origin !== st.origin || !st.frame || e.source !== st.frame.contentWindow) return;
  const m = e.data || {};
  if (m.t === 'mb-caddy') st.on.caddy(m);
  else if (m.t === 'mb-focus') frame_focus(m);
  else if (m.t === 'mb-notice') st.on.notice(String(m.text || '').slice(0, 120));
  else if (m.t === 'mb-sleep') post({ t: 'mb-sleep-ack', nonce: m.nonce, op: m.op, ok: false, why: 'lifted' });   // nothing here puts a realm to sleep: the Station shows its own dimmed state
}

// Where the window's left edge goes (lp) to keep the focus ring's box whole with its padding, moving as little as it can from `at` (the reference's panFor, along the one axis the window has).
function pan_for(box, at) {
  const lo = box[0] - PAN_PAD;
  const hi = box[0] + box[2] + PAN_PAD;
  let p = at;
  if (hi - lo > WINDOW_LP) p = lo;
  else if (hi <= WINDOW_LP) p = 0;
  else if (lo < p) p = lo;
  else if (hi > p + WINDOW_LP) p = hi - WINDOW_LP;
  return Math.max(0, Math.min(FACE_W - WINDOW_LP, Math.round(p)));
}

function place() {
  st.frame.style.transform = 'translate(' + (-st.pan * ZOOM) + 'px, 0) scale(' + ZOOM + ')';
}

function frame_focus(m) {
  const box = Array.isArray(m.box) && m.box.length === 4 ? m.box.map(Number) : null;
  st.pan = box === null ? 0 : pan_for(box, st.pan);
  place();
  st.on.focus(m);
}

// The Station's view told to it: the phone held upright, a window of the screen 530 lp wide at x0.6 (Home draws its narrow form).
function view_tell() {
  post({ t: 'mb-view', narrow: true, window: true, w: WINDOW_LP, h: FACE_H, smooth: false });
}

// Is the Station's page on this server? A HEAD for its address: the page offers the Station only where it answers.
export async function frame_present(url) {
  try { return (await fetch(url, { method: 'HEAD' })).ok; } catch (e) { return false; }
}

// Opens the frame `frame` on `url` inside `win` (the clipped window). on = { caddy(m), focus(m), notice(text) }.
export function frame_open(frame, win, url, on) {
  st.frame = frame;
  st.win = win;
  st.origin = window.location.origin;
  st.on = on;
  win.style.width = Math.round(WINDOW_LP * ZOOM) + 'px';
  win.style.height = Math.round(FACE_H * ZOOM) + 'px';
  frame.style.width = FACE_W + 'px';
  frame.style.height = FACE_H + 'px';
  frame.style.transformOrigin = '0 0';
  place();
  window.addEventListener('message', heard);
  frame.addEventListener('load', () => { st.loaded = 1; view_tell(); });
  frame.src = url;
}

// The Dock control's word to the Station: docked (want 1) or lifted (want 0), and who docked. keys_elsewhere: the keys are not on the Station while it docks (the page's own seat).
export function frame_dock(want, keys_elsewhere, id, name) {
  post({ t: 'mb-dock', want: want === 1, keysElsewhere: keys_elsewhere === 1, companion: { id, name, pub: null } });
}

// A key of the Station's tray: a keydown or keyup on the frame's window, as the live page fires it.
export function frame_key(code, down) {
  const w = st.frame && st.frame.contentWindow;
  if (!w) return;
  try { w.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, key: code === 'Enter' ? 'Enter' : code === 'Escape' ? 'Escape' : code, bubbles: true, cancelable: true })); } catch (e) { /* reloading */ }
}

// The keyboard goes to the Station while it is in view, to the page's own window while it is not.
export function frame_focus_set(on) {
  try {
    if (on === 1) { st.frame.focus(); st.frame.contentWindow.focus(); } else { st.frame.blur(); window.focus(); }
  } catch (e) { /* not loaded yet */ }
}

// A change of the page that keeps the Station's keys: the storage key of the shared save changed in the other frame (the `storage` event reaches this window for the frame's writes).
export function frame_on_storage(key, fn) {
  window.addEventListener('storage', (e) => { if (e.key === key || e.key === null) fn(); });
}
