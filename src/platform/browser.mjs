// Everything the browser gives the game: the WebAssembly module, the canvas, the keys and the pad's buttons, the frame clock, fetch.
// Only this file touches the page. It knows nothing of the game's rules; keys leave it as the small codes of input/keys.mjs.
import { lv_bind } from '../lvgl/lv.mjs';
import { SCREEN_W, SCREEN_H, VIEW_W, VIEW_H } from '../data/walk.mjs';
import { KEY_UP, KEY_DOWN, KEY_LEFT, KEY_RIGHT } from '../input/keys.mjs';

export async function platform_load() {
  const { default: create_lvgl } = await import('../lvgl/dist/lvgl.mjs');
  const module = await create_lvgl();
  lv_bind(module);
  module._plat_init();
  return module;
}

// The view picture the module holds: its descriptor handle, the 450 x 532 palette numbers and the 256-entry palette (blue, green, red, alpha).
export function platform_view(module) {
  const heap = module.HEAPU8.buffer;
  return {
    image: module._plat_view_image(),
    pixels: new Uint8Array(heap, module._plat_view_pixels(), VIEW_W * VIEW_H),
    palette: new Uint8Array(heap, module._plat_view_palette(), 256 * 4),
  };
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

// Returns frame(now_ms): runs LVGL for one frame and copies what it redrew to the canvas.
export function platform_screen(module, canvas) {
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(SCREEN_W, SCREEN_H);
  const out = new Uint32Array(image.data.buffer);
  const fb16 = new Uint16Array(module.HEAPU8.buffer, module._plat_fb(), SCREEN_W * SCREEN_H);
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
        for (let i = y * SCREEN_W + x1; i <= y * SCREEN_W + x2; i++) out[i] = lut[fb16[i]];
      }
      ctx.putImageData(image, 0, 0, x1, y1, x2 - x1 + 1, y2 - y1 + 1);
    }
  };
}

const KEY_OF_NAME = {
  ArrowUp: KEY_UP, ArrowDown: KEY_DOWN, ArrowLeft: KEY_LEFT, ArrowRight: KEY_RIGHT,
  w: KEY_UP, s: KEY_DOWN, a: KEY_LEFT, d: KEY_RIGHT,
};

// The keyboard and the pad's four buttons (the page's, outside the 450 x 600 frame) both give key codes. A held key repeats at the keyboard's own rate.
export function platform_keys(pad, on_key) {
  window.addEventListener('keydown', (e) => {
    const key = KEY_OF_NAME[e.key];
    if (key === undefined || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    on_key(key);
  });
  const pad_keys = { up: KEY_UP, down: KEY_DOWN, left: KEY_LEFT, right: KEY_RIGHT };
  for (const name of Object.keys(pad_keys)) {
    const button = pad.querySelector('[data-key="' + name + '"]');
    button.addEventListener('pointerdown', (e) => { e.preventDefault(); on_key(pad_keys[name]); });
  }
}

export function platform_frames(on_frame) {
  const loop = (now) => { on_frame(now); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}

// A read-only look at the game's numbers for the played test and the stills; nothing in the game reads it back.
export function platform_expose(look) {
  window.__mbw = { look };
}
