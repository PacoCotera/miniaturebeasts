// The page's side of the Station: its frame, the words the two pages speak (the Station's own, kept as they are: `mb-dock` and `mb-view` to
// it; `mb-caddy`, `mb-focus`, `mb-notice` and `mb-sleep` from it), and its keys. From the play page's shell (play/src/shell.mjs, commit
// f901589) without the Caddy service: the page senses the cradle itself, and every `mb-sleep` is answered "not seated" so no request waits.
// Both ends check the origin and the source, as the Station does (station/src/main.mjs). It knows nothing of the game: main hands it what
// to say and takes what the Station says. Not C-shaped, never ported (the device has a link in its place).
import { fit_zoom, fit_on } from './frame-fit.mjs';
// the Station on a phone held upright: the screen at x0.6 in a window this wide (play/src/layout.mjs NARROW_W), the window panned to
// the focus ring
const WINDOW_LP = 530;
const FACE_W = 1024;
const FACE_H = 600;
let ZOOM = 0.6;              // snapped to whole device pixels at open (frame-fit.mjs), as the live page's
const PAN_PAD = 12;

// view_h: how many face px of the screen's height the window shows (all of it where the window is as tall as the screen; less where the
// keys and the bar leave less room: the window pans over it)
const st = { frame: null, win: null, origin: '', on: null, pan: 0, pan_y: 0, view_h: FACE_H, box: null, focus: null, loaded: 0 };

function post(msg) {
  if (!st.frame || !st.frame.contentWindow) return;
  try { st.frame.contentWindow.postMessage(msg, st.origin); } catch { /* the frame is loading: its load event says it all again */ }
}

// The Station's words, one at a time. Anything from another origin or another window is ignored.
function heard(event) {
  if (event.origin !== st.origin || !st.frame || event.source !== st.frame.contentWindow) return;
  const message = event.data || {};
  if (message.t === 'mb-caddy') st.on.caddy(message);
  else if (message.t === 'mb-focus') frame_focus(message);
  else if (message.t === 'mb-notice') st.on.notice(String(message.text || '').slice(0, 120));
  // nothing here puts a realm to sleep: the Station shows its own dimmed state
  else if (message.t === 'mb-sleep') post({ t: 'mb-sleep-ack', nonce: message.nonce, op: message.op, ok: false, why: 'lifted' });
}

// Where the window's edge goes along one axis (lp) to keep the focus ring's box whole with its padding, moving as little as it can from
// `at` (the reference's panFor): b0 and bl the box's start and length, vl the window's length, fl the face's.
function pan_axis(at, b0, bl, vl, fl) {
  const lo = b0 - PAN_PAD;
  const hi = b0 + bl + PAN_PAD;
  let pos = at;
  if (hi - lo > vl) pos = lo;
  else if (hi <= vl) pos = 0;
  else if (lo < pos) pos = lo;
  else if (hi > pos + vl) pos = hi - vl;
  return Math.max(0, Math.min(Math.max(0, fl - vl), Math.round(pos)));
}

function pan_set(box) {
  st.box = box;
  st.pan = box === null ? 0 : pan_axis(st.pan, box[0], box[2], WINDOW_LP, FACE_W);
  st.pan_y = box === null ? 0 : pan_axis(st.pan_y, box[1], box[3], st.view_h, FACE_H);
}

function place() {
  st.frame.style.transform = 'translate(' + (-st.pan * ZOOM) + 'px, ' + (-st.pan_y * ZOOM) + 'px) scale(' + ZOOM + ')';
}

function frame_focus(message) {
  pan_set(Array.isArray(message.box) && message.box.length === 4 ? message.box.map(Number) : null);
  place();
  st.on.focus(message);
}

// The Station's view told to it: the phone held upright, a window of the screen 530 lp wide at x0.6 and as tall as the page leaves it (Home
// draws its narrow form).
function view_tell() {
  post({ t: 'mb-view', narrow: true, window: true, w: WINDOW_LP, h: st.view_h, smooth: false });
}

// The window the page has now (frame-fit.mjs): its height in face px; the pan is made again for it and the Station told.
function window_set(frame) {
  ZOOM = frame.zoom;
  const changed = st.view_h !== frame.view_h;
  st.view_h = frame.view_h;
  if (changed) {
    pan_set(st.box);
    if (st.loaded === 1) view_tell();
  }
  if (st.frame !== null) place();
}

// Is the Station's page on this server? A HEAD for its address: the page offers the Station only where it answers.
export async function frame_present(url) {
  try { return (await fetch(url, { method: 'HEAD' })).ok; } catch { return false; }
}

// Opens the frame `frame` on `url` inside `win` (the clipped window). on = { caddy(m), focus(m), notice(text) }.
export function frame_open(frame, win, url, on) {
  st.frame = frame;
  st.win = win;
  st.origin = window.location.origin;
  st.on = on;
  ZOOM = fit_zoom();
  fit_on(window_set);
  frame.style.width = FACE_W + 'px';
  frame.style.height = FACE_H + 'px';
  frame.style.transformOrigin = '0 0';
  place();
  window.addEventListener('message', heard);
  frame.addEventListener('load', () => { st.loaded = 1; view_tell(); });
  frame.src = url;
}

// The Dock control's word to the Station: docked (want 1) or lifted (want 0), and who docked. keys_elsewhere: the keys are not on the
// Station while it docks (the page's own seat).
export function frame_dock(want, keys_elsewhere, id, name) {
  post({ t: 'mb-dock', want: want === 1, keysElsewhere: keys_elsewhere === 1, companion: { id, name, pub: null } });
}

// A key of the Station's tray: a keydown or keyup on the frame's window, as the live page fires it.
export function frame_key(code, down) {
  const target = st.frame && st.frame.contentWindow;
  if (!target) return;
  try { target.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, key: code === 'Enter' ? 'Enter' : code === 'Escape' ? 'Escape' : code, bubbles: true, cancelable: true })); } catch { /* reloading */ }
}

// The keyboard goes to the Station while it is in view, to the page's own window while it is not.
export function frame_focus_set(on) {
  try {
    if (on === 1) { st.frame.focus(); st.frame.contentWindow.focus(); } else { st.frame.blur(); window.focus(); }
  } catch { /* not loaded yet */ }
}

// A change of the page that keeps the Station's keys: the storage key of the shared save changed in the other frame (the `storage` event
// reaches this window for the frame's writes).
export function frame_on_storage(key, fn) {
  window.addEventListener('storage', (event) => { if (event.key === key || event.key === null) fn(); });
}
