// Everything the browser gives the game: the WebAssembly module, the canvas, the keys and the pad's buttons, the frame clock, fetch.
// Only this file touches the page. It knows nothing of the game's rules; keys leave it as the small codes of input/keys.mjs.
import { lv_bind } from '../lvgl/lv.mjs';
import { station_code } from './station-keys.mjs';

export async function platform_load() {
  const { default: create_lvgl } = await import('../lvgl/dist/lvgl.mjs');
  const module = await create_lvgl();
  lv_bind(module);
  module._plat_init();
  return module;
}

// The view picture the module holds: its descriptor handle, its view_w x view_h palette numbers and the
// 256-entry palette (blue, green, red, alpha).
export function platform_view(module, view_w, view_h) {
  const heap = module.HEAPU8.buffer;
  return {
    image: module._plat_view_image(),
    pixels: new Uint8Array(heap, module._plat_view_pixels(), view_w * view_h),
    palette: new Uint8Array(heap, module._plat_view_palette(), 256 * 4),
  };
}

// The palette of the place (256 x red, green, blue bytes) written into a picture's palette bytes (the view's, the cover's) where LVGL
// reads it: blue, green, red, opaque.
export function platform_view_palette(palette, rgb) {
  for (let i = 0; i < 256; i++) {
    palette[i * 4] = rgb[i * 3 + 2];
    palette[i * 4 + 1] = rgb[i * 3 + 1];
    palette[i * 4 + 2] = rgb[i * 3];
    palette[i * 4 + 3] = 255;
  }
}

// A picture of 32-bit pixels (blue, green, red, alpha a byte each) put in the module's memory and made an LVGL image descriptor
// by the module's own plat_image_make, for the screens to show: returns the descriptor's handle. The pixels and the descriptor
// live as long as the page.
export function platform_image(module, width, height, bgra) {
  const data = module._malloc(bgra.length);
  module.HEAPU8.set(bgra, data);
  return module._plat_image_make(width, height, data);
}

// The reply to a request. A request that fails says so in the reference's words and names the file ("Failed to fetch
// meadow.json"), the failure screen's detail line.
async function reply_get(url) {
  const file = url.slice(url.lastIndexOf('/') + 1);
  let reply = null;
  try { reply = await fetch(url); } catch { throw new Error('Failed to fetch ' + file); }
  if (!reply.ok) throw new Error('Failed to fetch ' + file + ' (' + reply.status + ')');
  return reply;
}

export async function platform_fetch(url) {
  const reply = await reply_get(url);
  return new Uint8Array(await reply.arrayBuffer());
}

export async function platform_fetch_json(url) {
  const reply = await reply_get(url);
  return reply.json();
}

// The address of a file beside the page.
export function platform_page_url(name) {
  return new URL(name, document.baseURI).href;
}

// The page starts again (what ✓ does on a screen that says reload).
export function platform_reload() {
  window.location.reload();
}

// Which screen the page is on, for the played test and the stills: the element's data-stage.
export function platform_stage(name) {
  document.body.dataset.stage = name;
}

// 16-bit colour (5-6-5) to the canvas's RGBA, one table lookup a pixel.
function lut565_make() {
  const lut = new Uint32Array(65536);
  for (let packed = 0; packed < 65536; packed++) {
    const r5 = (packed >> 11) & 31;
    const g6 = (packed >> 5) & 63;
    const b5 = packed & 31;
    const red = (r5 << 3) | (r5 >> 2);
    const green = (g6 << 2) | (g6 >> 4);
    const blue = (b5 << 3) | (b5 >> 2);
    lut[packed] = (0xff000000 | (blue << 16) | (green << 8) | red) >>> 0;
  }
  return lut;
}

// Returns frame(now_ms): runs LVGL for one frame and copies what it redrew to the canvas (the screen is screen_w x screen_h).
export function platform_screen(module, canvas, screen_w, screen_h) {
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(screen_w, screen_h);
  const out = new Uint32Array(image.data.buffer);
  const fb16 = new Uint16Array(module.HEAPU8.buffer, module._plat_fb(), screen_w * screen_h);
  const dirty = new Int32Array(module.HEAPU8.buffer, module._plat_dirty(), 64 * 4);
  const lut = lut565_make();
  return function frame(now_ms) {
    const count = module._plat_frame(now_ms);
    for (let k = 0; k < count; k++) {
      const x1 = dirty[k * 4];
      const y1 = dirty[k * 4 + 1];
      const x2 = dirty[k * 4 + 2];
      const y2 = dirty[k * 4 + 3];
      for (let y = y1; y <= y2; y++) {
        for (let i = y * screen_w + x1; i <= y * screen_w + x2; i++) out[i] = lut[fb16[i]];
      }
      ctx.putImageData(image, 0, 0, x1, y1, x2 - x1 + 1, y2 - y1 + 1);
    }
  };
}

const NAME_OF_KEY = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  w: 'up', s: 'down', a: 'left', d: 'right',
  c: 'call', Enter: 'confirm', ' ': 'confirm', i: 'case', m: 'back', Escape: 'back', Backspace: 'back',
};

// The Call key as the reference has it: held for hold_ms it is a hold (on_hold(1) at the end of the time, on_hold(0) when it is let go);
// let go sooner it is a press of the key, fired on its release. Where the game cannot hold (can_hold() is 0 when the key goes down) the
// press is made at once. A key repeat, a second finger or the page losing its focus never starts a second hold.
const call = { down: 0, on: 0, timer: null };

function call_down(on_key, on_hold, can_hold, key, hold_ms) {
  if (call.down) return;
  if (!can_hold()) { on_key(key); return; }
  call.down = 1;
  call.on = 0;
  call.timer = setTimeout(() => { call.timer = null; if (call.down) { call.on = 1; on_hold(1); } }, hold_ms);
}

function call_up(on_key, on_hold, key) {
  if (!call.down) return;
  clearTimeout(call.timer);
  call.timer = null;
  call.down = 0;
  if (call.on) { call.on = 0; on_hold(0); } else on_key(key);
}

// A held arrow as the reference has it: the press steps at once (on_step(code, 0)), the same step again after `delay` ms and then every
// `every` ms (on_step(code, 1)) while the arrow is down. on_step answers 1 when the walk may go on and 0 when it stops (a refused step, a
// screen that opens, a place left). The keyboard's own repeat is not used, so a pad button held by touch walks the same. A second arrow
// stops the first. A direction is held from its key going down to its key coming up (held[code]); the game asks whether one still is.
// The check button (confirm) is held the same way, with its own `arrows.rest` (delay, every(count): the gap before a repeat, on_step,
// on_up): the game stops the repeat unless the button is a rest (main-rest.mjs).
const ARROWS = { up: 1, down: 1, left: 1, right: 1, confirm: 1 };
const walk = { code: 0, timer: null, held: new Uint8Array(8) };

function walk_stop() {
  clearTimeout(walk.timer);
  walk.timer = null;
  walk.code = 0;
}

export function platform_arrow_held(code) {
  return walk.held[code];
}

function arrow_down(code, arrows) {
  walk_stop();
  walk.held[code] = 1;
  walk.code = code;
  let count = 0;
  const loop = () => {
    walk.timer = null;
    if (walk.code !== code) return;
    const began = performance.now();
    if (arrows.on_step(code, 1) === 0) { walk_stop(); return; }
    count++;
    // a gap that is a function of the repeat is the time from one press to the next, so the work of a press is part of it
    const wait = typeof arrows.every === 'function' ? Math.max(0, arrows.every(count) - (performance.now() - began)) : arrows.every;
    walk.timer = setTimeout(loop, wait);
  };
  if (arrows.on_step(code, 0) === 0) { if (walk.code === code) walk_stop(); return; }
  if (walk.code === code) walk.timer = setTimeout(loop, arrows.delay);
}

function arrow_up(code, arrows) {
  if (walk.held[code] === 0) return;
  walk.held[code] = 0;
  if (walk.code === code) walk_stop();
  arrows.on_up(code);
}

function arrows_free(codes, arrows) {
  walk_stop();
  for (const name of Object.keys(ARROWS)) arrow_up(codes[name], name === 'confirm' ? arrows.rest : arrows);
}

// A key goes down or comes up: only Call is a hold and the arrows repeat; every other key is a press at once.
function key_down(name, on_key, codes, hold, arrows) {
  if (name === 'call') call_down(on_key, hold.on_hold, hold.can_hold, codes.call, hold.ms);
  else if (name === 'confirm') {   // the check button repeats as a rest; an arrow's walk goes on
    if (walk.code !== 0) on_key(codes.confirm); else arrow_down(codes.confirm, arrows.rest);
  }
  else if (ARROWS[name] === 1) arrow_down(codes[name], arrows);
  else on_key(codes[name]);
}

function key_up(name, on_key, codes, hold, arrows) {
  if (name === 'call') call_up(on_key, hold.on_hold, codes.call);
  else if (ARROWS[name] === 1) arrow_up(codes[name], name === 'confirm' ? arrows.rest : arrows);
}

// While a page dialog is open (active() says so) the keyboard's arrow, check and back keys are the dialog's, not the game's:
// on_key(name) gets each one, once per press, and no other listener hears it. The press is used up to its key-up and its repeats, so
// the key that closes the dialog does not also reach the game. Escape stays the dialog's own close, its press used up the same way.
const DIALOG_KEYS = ['up', 'down', 'left', 'right', 'confirm', 'back'];
function dialog_key(event) {
  if (!DIALOG_KEYS.includes(NAME_OF_KEY[event.key]) || event.ctrlKey || event.metaKey || event.altKey) return false;
  return !(event.target instanceof Element && event.target.closest('textarea, input[type="text"]') !== null);
}
export function platform_dialog_keys(active, on_key) {
  const used = new Set();
  window.addEventListener('keydown', (event) => {
    if (!event.repeat) used.delete(event.code);   // a key-up that landed in another frame left its code here
    if (!used.has(event.code) && !(dialog_key(event) && active())) return;
    used.add(event.code);
    event.stopImmediatePropagation();
    if (event.key === 'Escape') return;
    event.preventDefault();
    if (!event.repeat && active()) on_key(NAME_OF_KEY[event.key]);
  }, true);
  window.addEventListener('keyup', (event) => {
    if (used.delete(event.code)) event.stopImmediatePropagation();
  }, true);
}

// The page shows one device at a time: while the Station is in view the Companion's keys are not the keyboard's. The gate answers 1
// while the Companion is the device in view.
let keys_gate = () => 1;
export function platform_keys_gate(gate) {
  keys_gate = gate;
}

// A keyboard key: its name in the game, or undefined (a key the game does not use, or one held with Ctrl, Meta or Alt,
// or the Companion not in view, or the key pressed in a field or as Enter or Space on a page button: the control's own).
function key_name(event) {
  if (event.ctrlKey || event.metaKey || event.altKey || keys_gate() === 0 || on_control(event.target, event.key)) return undefined;
  return NAME_OF_KEY[event.key];
}

// A field keeps every key; a page button keeps only Enter and Space (its own press), the game's other keys pass it.
export function on_control(target, key) {
  if (!(target instanceof Element)) return false;
  if (target.closest('input, textarea, select, [contenteditable]') !== null) return true;
  return target.closest('button') !== null && (key === 'Enter' || key === ' ');
}

// The Station in view while a page button holds the focus (a tab, Out): the game's keys go to the Station from there, as from a fresh
// page; Enter, Space and Tab stay the button's. in_view() says the Station has the keys; send(code, down, repeat) gives it one.
// While the Station's namer is open (namer() says so) it also gets Backspace, Enter and every typed character, from wherever the focus is
// but a field, and the page acts on none of them.
export function platform_button_keys(in_view, send, namer = () => false) {
  const pass = (down) => (event) => {
    if (!in_view()) return;
    const typed = namer() && namer_key(event);
    if (!typed && !button_key(event)) return;
    event.preventDefault();
    send(event.code, down, event.repeat, typed ? event.key : event.code);
  };
  window.addEventListener('keydown', pass(true));
  window.addEventListener('keyup', pass(false));
}

// A key the namer takes: Backspace, Enter, or a letter, digit, space, dash or apostrophe (not in a field, not with Ctrl, Meta or Alt).
function namer_key(event) {
  if (event.ctrlKey || event.metaKey || event.altKey || !(event.target instanceof Element)) return false;
  if (event.target.closest('input, textarea, select, [contenteditable]') !== null) return false;
  return event.key === 'Backspace' || event.key === 'Enter' || (event.key.length === 1 && /^[\p{L}\p{N} '’-]$/u.test(event.key));
}

// A Station key (not with Ctrl, Meta or Alt, not Enter or Space) pressed on a page button.
function button_key(event) {
  if (event.ctrlKey || event.metaKey || event.altKey || !station_code(event.code)) return false;
  if (event.key === 'Enter' || event.key === ' ') return false;
  return event.target instanceof Element && event.target.closest('button') !== null;
}

// One of the pad's buttons: down on it is the key down, up (or the pointer lost or cancelled) the key up.
function pad_bind(button, down, up) {
  button.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    try { button.setPointerCapture(event.pointerId); } catch (err) { /* a release off the key may be missed */ }
    down();
  });
  for (const kind of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(kind, up);
}

// The keyboard and the pad's buttons (the page's, outside the 450 x 600 frame) both give the game's key codes; codes = { up, down, left,
// right, call, confirm } as the game numbers them. The keyboard's own repeat is not used: Call is the hold above (hold = { ms, can_hold,
// on_hold }) and the arrows repeat as above (arrows = { delay, every, on_step, on_up }).
export function platform_keys(pad, on_key, codes, hold, arrows) {
  window.addEventListener('keydown', (event) => {
    const name = key_name(event);
    if (name === undefined) return;
    event.preventDefault();
    if (!(event.repeat && (name === 'call' || ARROWS[name] === 1))) key_down(name, on_key, codes, hold, arrows);
  });
  window.addEventListener(
    'keyup', (event) => { const name = NAME_OF_KEY[event.key]; if (name !== undefined) key_up(name, on_key, codes, hold, arrows); }
  );
  window.addEventListener('blur', () => { key_up('call', on_key, codes, hold, arrows); arrows_free(codes, arrows); });
  for (const name of Object.keys(codes)) {
    pad_bind(
      pad.querySelector('[data-key="' + name + '"]'),
      () => key_down(name, on_key, codes, hold, arrows), () => key_up(name, on_key, codes, hold, arrows),
    );
  }
}

// A press on the screen: on_tap(x, y) in the screen's own pixels, whatever size the page shows it at.
export function platform_taps(canvas, on_tap) {
  canvas.addEventListener('pointerdown', (event) => {
    const box = canvas.getBoundingClientRect();
    on_tap(((event.clientX - box.left) * canvas.width) / box.width, ((event.clientY - box.top) * canvas.height) / box.height);
  });
}

export function platform_frames(on_frame) {
  const loop = (now) => { on_frame(now); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}

// The clock in milliseconds, for what counts up on it (the end's tally).
export function platform_now() {
  return performance.now();
}

// 1 when the player's system asks for less motion (the reference's `prefers-reduced-motion: reduce`), else 0.
export function platform_reduced_motion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 0;
}

// The wall clock in milliseconds (a crate's time of sealing for the Station's save), and a random number from 0 up to
// 1 (the Companion's id, made once).
export function platform_wall() {
  return Date.now();
}

export function platform_random() {
  return Math.random();
}

// An element of the page by its id (the screen's canvas, the pad, the Station's frame): the handle the platform_*
// functions and the page's bars take.
export function platform_element(id) {
  return document.getElementById(id);
}

// The page has its game in play: the played tests wait for this mark.
export function platform_ready() {
  document.body.dataset.ready = '1';
}

// 1 when the page is served from this machine, where the played tests' hooks may load; 0 on the web host.
export function platform_local() {
  return location.hostname === '127.0.0.1' || location.hostname === 'localhost' ? 1 : 0;
}

// The Station's tree, where the page finds it (a path from the page, ending in a slash): the page's own <meta name="station-root">. ''
// where the build carries no Station.
export function platform_station_root() {
  const meta = document.querySelector('meta[name="station-root"]');
  if (!meta || meta.content === '') return '';
  return new URL(meta.content, window.location.href).href;
}

// The browser's storage, a line of text on the page, and the file chooser. Storage that cannot be read or written (a private window, a full
// disk) answers null / 0 and the game goes on unsaved.
export function platform_store_get(key) {
  try { return window.localStorage.getItem(key); } catch { return null; }
}

export function platform_store_set(key, text) {
  try { window.localStorage.setItem(key, text); return 1; } catch { return 0; }
}

export function platform_store_remove(key) {
  try { window.localStorage.removeItem(key); } catch { return; }
}

// The text of the page's element `id`.
export function platform_say(id, text) {
  document.getElementById(id).textContent = text;
}

// The file chooser `input`: each file he picks is read as text and handed to on_text(text); the chooser is emptied so the same file can be
// picked again. The file is only read, never written.
export function platform_file_text(input, on_text) {
  input.addEventListener('change', async () => {
    const file = input.files && input.files[0];
    input.value = '';
    if (!file) return;
    on_text(await file.text());
  });
}

// A read-only look at the game's numbers for the played test and the stills; nothing in the game reads it back.
export function platform_expose(look, tools) {
  window.__mbw = { look, ...tools };   // tools: what the played test and the stills may do besides look (pass some light)
}
