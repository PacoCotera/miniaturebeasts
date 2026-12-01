// The measuring page (a test harness, not the game): plays the same scripted click as src/main_native.c on a
// clock it steps itself, then times frames. Writes one JSON object into the page for tools/shoot.mjs to read.
// ?dist=dist32 measures the 32-bit build.
import { platform_load, make_blitter } from './platform.mjs';
import { lv, calls } from './lv.mjs';
import { hello_screen_build } from './hello_screen.mjs';

const BUTTON_X = 225;
const BUTTON_Y = 358;
const dist = new URLSearchParams(location.search).get('dist') || 'dist';
const canvas = document.getElementById('screen');
const M = await platform_load(dist);
const blit = make_blitter(M, canvas);
const hex = (v) => (v >>> 0).toString(16).padStart(8, '0');

function run(from_ms, frames) {
  for (let i = 0; i < frames; i++) blit(M._plat_frame(from_ms + i * 33));
  return hex(M._plat_fb_hash());
}

function stats(samples) {
  const sorted = Float64Array.from(samples).sort();
  const sum = sorted.reduce((a, b) => a + b, 0);
  const at = (q) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];
  return { mean: +(sum / sorted.length).toFixed(4), p95: +at(0.95).toFixed(4), max: +sorted[sorted.length - 1].toFixed(4) };
}

// Times `frames` frames; before each, `prepare` makes something to redraw. Returns LVGL's time and the copy's.
function time_frames(from_ms, frames, prepare) {
  const draw = [], copy = [];
  let pixels = 0;
  for (let i = 0; i < frames; i++) {
    prepare(i);
    const t0 = performance.now();
    const n = M._plat_frame(from_ms + i * 33);
    const t1 = performance.now();
    pixels += blit(n);
    const t2 = performance.now();
    draw.push(t1 - t0);
    copy.push(t2 - t1);
  }
  return { lvgl_ms: stats(draw), canvas_ms: stats(copy), pixels_a_frame: Math.round(pixels / frames) };
}

const out = { dist, depth: M._plat_depth(), wasm_memory_bytes: M.HEAPU8.length };

// 1. the scripted click, on the JS screen
calls.n = 0;
const t_build = performance.now();
const scr = hello_screen_build();
out.build_ms = +(performance.now() - t_build).toFixed(3);
out.build_calls = calls.n;
out.initial = run(0, 3);
M._plat_pointer(BUTTON_X, BUTTON_Y, 1);
out.pressed = run(99, 3);
M._plat_pointer(BUTTON_X, BUTTON_Y, 0);
out.clicked = run(198, 3);
out.mem_used = M._plat_mem_used();
out.mem_max = M._plat_mem_max();

// 2. frame costs on that screen
let t = 1000;
out.idle = time_frames(t, 300, () => {});
t += 300 * 33;
out.full_redraw = time_frames(t, 300, () => M._plat_invalidate_all());
t += 300 * 33;
let n = 1;
out.label_change = time_frames(t, 300, () => { M._plat_pointer(BUTTON_X, BUTTON_Y, n & 1); n += 1; });
t += 300 * 33;
M._plat_pointer(BUTTON_X, BUTTON_Y, 0);
blit(M._plat_frame(t));

// 3. building the screen 200 times from JS, and 200 times from the C twin inside the module
const BUILDS = 200;
let t0 = performance.now();
for (let i = 0; i < BUILDS; i++) lv.obj_delete(hello_screen_build_detached());
out.build_js_ms = +((performance.now() - t0) / BUILDS).toFixed(4);
t0 = performance.now();
for (let i = 0; i < BUILDS; i++) {
  const made = M._hello_screen_build();
  M._lv_screen_load(scr);
  M._lv_obj_delete(made);
}
out.build_c_ms = +((performance.now() - t0) / BUILDS).toFixed(4);

// hello_screen_build loads the screen it made; put the first one back before the new one is deleted.
function hello_screen_build_detached() {
  const made = hello_screen_build();
  lv.screen_load(scr);
  return made;
}

// 4. the world view's route: one 450 x 532 indexed picture under the top bar, every pixel rewritten each frame
// (a test pattern stands in for the place renderer's own drawing)
const VIEW_W = 450;
const VIEW_H = 532;
const pixels = new Uint8Array(M.HEAPU8.buffer, M._plat_view_pixels(), VIEW_W * VIEW_H);
const palette = new Uint8Array(M.HEAPU8.buffer, M._plat_view_palette(), 256 * 4);
for (let i = 0; i < 256; i++) {
  palette[i * 4] = 40 + (i >> 2);
  palette[i * 4 + 1] = 60 + (i >> 1);
  palette[i * 4 + 2] = 30 + (i >> 2);
  palette[i * 4 + 3] = 255;
}
function fill_view(shift) {
  for (let y = 0; y < VIEW_H; y++) {
    const row = y * VIEW_W;
    for (let x = 0; x < VIEW_W; x++) pixels[row + x] = (((x + shift) >> 3) ^ (y >> 3)) & 255;
  }
}
const view = lv.obj_create(lv.NULL);
lv.obj_set_scrollable(view, 0);
const picture = lv.image_create(view);
lv.image_set_src(picture, M._plat_view_image());
lv.obj_set_pos(picture, 0, 32);
lv.screen_load(view);
const fill = [];
out.view_redraw = time_frames(t + 33, 300, (i) => {
  const f0 = performance.now();
  fill_view(i);
  fill.push(performance.now() - f0);
  lv.obj_invalidate(picture);
});
out.view_redraw.fill_ms = stats(fill);
out.view_mem_max = M._plat_mem_max();

document.getElementById('out').textContent = JSON.stringify(out);
document.body.dataset.ready = '1';
