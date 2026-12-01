// Everything the browser gives the game: the WebAssembly module, the canvas, the keys and the pad's buttons, the frame clock, fetch.
// Only this file touches the page. It knows nothing of the game's rules; keys leave it as the small codes of input/keys.mjs.
import { lv_bind } from '../lvgl/lv.mjs';

export async function platform_load() {
  const { default: create_lvgl } = await import('../lvgl/dist/lvgl.mjs');
  const module = await create_lvgl();
  lv_bind(module);
  module._plat_init();
  return module;
}

// The view picture the module holds: its descriptor handle, its view_w x view_h palette numbers and the 256-entry palette (blue, green, red, alpha).
export function platform_view(module, view_w, view_h) {
  const heap = module.HEAPU8.buffer;
  return {
    image: module._plat_view_image(),
    pixels: new Uint8Array(heap, module._plat_view_pixels(), view_w * view_h),
    palette: new Uint8Array(heap, module._plat_view_palette(), 256 * 4),
  };
}

// A picture of 32-bit pixels (blue, green, red, alpha a byte each) put in the module's memory as an LVGL image descriptor, for the screens to show: returns the descriptor's handle.
// The descriptor is 28 bytes: the header (magic and colour format, then width and height, then the row's bytes), the data's size, its address and two reserved words. It lives as long as the page.
const IMAGE_MAGIC = 0x19;          // LV_IMAGE_HEADER_MAGIC
const IMAGE_ARGB8888 = 0x10;       // LV_COLOR_FORMAT_ARGB8888
export function platform_image(module, w, h, bgra) {
  const data = module._malloc(bgra.length);
  module.HEAPU8.set(bgra, data);
  const dsc = module._malloc(28);
  const words = new DataView(module.HEAPU8.buffer, dsc, 28);
  words.setUint32(0, IMAGE_MAGIC | (IMAGE_ARGB8888 << 8), true);
  words.setUint32(4, w | (h << 16), true);
  words.setUint32(8, w * 4, true);
  words.setUint32(12, bgra.length, true);
  words.setUint32(16, data, true);
  words.setUint32(20, 0, true);
  words.setUint32(24, 0, true);
  return dsc;
}

export async function platform_fetch(url) {
  const reply = await fetch(url);
  if (!reply.ok) throw new Error('fetch ' + url + ': ' + reply.status);
  return new Uint8Array(await reply.arrayBuffer());
}

export async function platform_fetch_json(url) {
  const reply = await fetch(url);
  if (!reply.ok) throw new Error('fetch ' + url + ': ' + reply.status);
  return reply.json();
}

// 16-bit colour (5-6-5) to the canvas's RGBA, one table lookup a pixel.
function lut565_make() {
  const lut = new Uint32Array(65536);
  for (let v = 0; v < 65536; v++) {
    const r5 = (v >> 11) & 31;
    const g6 = (v >> 5) & 63;
    const b5 = v & 31;
    const r = (r5 << 3) | (r5 >> 2);
    const g = (g6 << 2) | (g6 >> 4);
    const b = (b5 << 3) | (b5 >> 2);
    lut[v] = (0xff000000 | (b << 16) | (g << 8) | r) >>> 0;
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
    const n = module._plat_frame(now_ms);
    for (let k = 0; k < n; k++) {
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

// The keyboard and the pad's buttons (the page's, outside the 450 x 600 frame) both give the game's key codes; codes = { up, down, left, right, call, confirm } as the game numbers them.
// A held key repeats at the keyboard's own rate.
export function platform_keys(pad, on_key, codes) {
  window.addEventListener('keydown', (e) => {
    const name = NAME_OF_KEY[e.key];
    if (name === undefined || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    on_key(codes[name]);
  });
  for (const name of Object.keys(codes)) {
    const button = pad.querySelector('[data-key="' + name + '"]');
    button.addEventListener('pointerdown', (e) => { e.preventDefault(); on_key(codes[name]); });
  }
}

export function platform_frames(on_frame) {
  const loop = (now) => { on_frame(now); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}

// The clock in milliseconds, for what counts up on it (the end's tally).
export function platform_now() {
  return performance.now();
}

// A value from the page's address, for a test harness (the played test and the stills): '' when it is not there. Not an option for a player.
export function platform_query(name) {
  return new URLSearchParams(window.location.search).get(name) || '';
}

// Step 8b: the browser's storage, a line of text on the page, and the file chooser. Storage that cannot be read or written (a private window, a full disk) answers null / 0 and the game goes on unsaved.
export function platform_store_get(key) {
  try { return window.localStorage.getItem(key); } catch (e) { return null; }
}

export function platform_store_set(key, text) {
  try { window.localStorage.setItem(key, text); return 1; } catch (e) { return 0; }
}

export function platform_store_remove(key) {
  try { window.localStorage.removeItem(key); } catch (e) { return; }
}

// The text of the page's element `id`.
export function platform_say(id, text) {
  document.getElementById(id).textContent = text;
}

// The file chooser `input`: each file he picks is read as text and handed to on_text(text); the chooser is emptied so the same file can be picked again. The file is only read, never written.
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
  window.__mbw = { look, ...tools };   // tools: what the played test and the stills may do besides look (step 2: pass some light)
}
