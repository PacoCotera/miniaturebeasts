// The page's side of the Station: its frame, the words the two pages speak (the Station's own, kept as they are: `mb-dock` and `mb-view` to
// it; `mb-caddy`, `mb-notice`, `mb-sleep` and `mb-focus` from it; of `mb-focus` only the page flag is heard; and the three words
// of a sleeping realm
// that wakes, `mb-wake`, `mb-wake-done` and `mb-wake-cancel`, answered by `mb-wake-answer`). The Station is a device
// of its own: its pointer events are the frame's own, and its own key tray (station-keys.mjs) speaks to it through frame_key. From the play
// page's shell (play/src/shell.mjs, commit f901589) without the Caddy service: the page senses the cradle itself. Of the `mb-sleep` asks
// only the file's (op "file": the Companion signs the realm file the Station took out) is answered, by the page (on.sleep); every other
// is answered "lifted" so no request waits.
// Both ends check the origin and the source, as the Station does (station/src/main.mjs). It knows nothing of the game: main hands it what
// to say and takes what the Station says. Not C-shaped, never ported (the device has a link in its place).
import { fit_on } from './frame-fit.mjs';
// the Station's face is its own landscape size, shown whole: scaled by the page to its width (frame-fit.mjs), never cropped or panned
const FACE_W = 1024;
const FACE_H = 600;
// a page screen (the Nursery, her page, a pod's page) is drawn by the Station in the left 530 of its face and is not resized: the frame
// slides it to the middle of the face so the margins are even
const PAGE_W = 530;
const PAGE_SHIFT = (FACE_W - PAGE_W) / 2;

const st = { frame: null, origin: '', on: null, loaded: 0, zoom: 1, page: false, namer: false };

function post(msg) {
  if (!st.frame || !st.frame.contentWindow) return;
  try { st.frame.contentWindow.postMessage(msg, st.origin); } catch { /* the frame is loading: its load event says it all again */ }
}

// The Station's focus word: a page screen slides to the middle, and the screen's name tells the page which room the sound is in.
function focus_heard(message) {
  st.namer = message.namer === true;
  page_set(message.page === true);
  st.on.screen(String(message.screen || ''));
}

// The Station's words, one at a time. Anything from another origin or another window is ignored.
function heard(event) {
  if (event.origin !== st.origin || !st.frame || event.source !== st.frame.contentWindow) return;
  const message = event.data || {};
  const word = WORDS[message.t];
  if (word) word(message);
}
const WORDS = {
  'mb-caddy': (message) => st.on.caddy(message),
  'mb-focus': (message) => focus_heard(message),
  'mb-sound': (message) => st.on.sound(String(message.sound || '')),
  'mb-wake': (message) => st.on.wake(message),
  'mb-wake-done': () => st.on.woke(),
  'mb-wake-cancel': () => st.on.wakeCancel(),
  'mb-notice': (message) => st.on.notice(String(message.text || '').slice(0, 120)),
  'mb-sleep': (message) => sleep_heard(message),
};

// The Station's ask: the op "file" goes to the page (on.sleep) and the op "proof" (on.proof);
// anything else, or a page with no answer, is "lifted".
async function sleep_heard(message) {
  let answer = { ok: false, why: 'lifted' };
  try {
    if (message.op === 'file' && st.on.sleep) answer = await st.on.sleep(String(message.signed || ''));
    else if (message.op === 'proof' && st.on.proof) answer = await st.on.proof(String(message.challenge || ''));
  } catch {
    answer = { ok: false, why: 'error' };
  }
  post({ t: 'mb-sleep-ack', nonce: message.nonce, op: message.op, ok: answer.ok === true, why: answer.why, sig: answer.sig });
}

// The Companion's save is written as the Station asked: the Station may go on.
export function frame_wake_answer() {
  post({ t: 'mb-wake-answer' });
}

// The Station's view told to it: the whole face, no window (Home draws its wide form).
function view_tell() {
  post({ t: 'mb-view', narrow: false, window: false, w: 0, h: 0, smooth: false });
}

// The face scaled by the zoom the page has now (frame-fit.mjs); a page screen slides to the middle of the face.
function transform_apply() {
  const shift = st.page ? PAGE_SHIFT * st.zoom : 0;
  st.frame.style.transform = 'translateX(' + shift + 'px) scale(' + st.zoom + ')';
}

function zoom_set(frame) {
  st.zoom = frame.zoom;
  transform_apply();
}

function page_set(page) {
  if (page === st.page) return;
  st.page = page;
  transform_apply();
}

// Is the Station's page on this server? A HEAD for its address: the page offers the Station only where it answers.
export async function frame_present(url) {
  try { return (await fetch(url, { method: 'HEAD' })).ok; } catch { return false; }
}

// Opens the frame `frame` on `url` (inside the page's window for it).
// on = { caddy(m), notice(text), screen(name), sound(name), sleep(signed) -> Promise<{ ok, sig?, why? }> }.
export function frame_open(frame, url, on) {
  st.frame = frame;
  st.origin = window.location.origin;
  st.on = on;
  frame.style.width = FACE_W + 'px';
  frame.style.height = FACE_H + 'px';
  frame.style.transformOrigin = '0 0';
  fit_on(zoom_set);
  window.addEventListener('message', heard);
  frame.addEventListener('load', () => { st.loaded = 1; view_tell(); });
  frame.src = url;
}

// The Dock control's word to the Station: docked (want 1) or lifted (0), and who docked. keys_elsewhere: the keys are not on the Station
// while it docks (the page's own seat). who: { id, name, pub (the Companion's signing key, station-sign.mjs, null until the browser
// has made it), wid (the world it plays), began (when its realm did), played (1 once it has walked in it) }: the Station asks about
// a Companion that is not the household's, so it takes the realm and whether it was walked in.
export function frame_dock(want, keys_elsewhere, who) {
  post({ t: 'mb-dock', want: want === 1, keysElsewhere: keys_elsewhere === 1, companion: { ...who, played: who.played === 1 } });
}

// A key of the Station's own tray: the keyboard's key going down or up on the Station's window, as the live page's tray fires it; the
// Station hears it as it hears the keyboard.
export function frame_key(code, down, repeat = false, key = code) {
  try {
    const type = down ? 'keydown' : 'keyup';
    st.frame.contentWindow.dispatchEvent(new KeyboardEvent(type, { code, key, repeat, bubbles: true, cancelable: true }));
  } catch { /* the frame is loading */ }
}

// The Station's namer is open (its focus word says so): the page passes it Backspace, Enter and every typed character.
export function frame_namer() {
  return st.namer;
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

// The frame, still loading, takes the keyboard (nothing of ours listens in it yet): while `companion()` says 1 the keys are handed back to
// the page. After the blur has settled, as the focus moves only then.
export function frame_keys_stay(companion) {
  window.addEventListener('blur', () => {
    if (document.activeElement !== st.frame || companion() === 0) return;
    setTimeout(() => { if (companion() === 1) frame_focus_set(0); }, 0);
  });
}
