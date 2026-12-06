// The live page: the JS screen on LVGL, drawn every animation frame, the mouse or a finger as LVGL's pointer.
import { platform_load, make_blitter, SCR_W, SCR_H } from './platform.mjs';
import { hello_screen_build } from './hello_screen.mjs';

const canvas = document.getElementById('screen');
const M = await platform_load('dist');
const blit = make_blitter(M, canvas);
hello_screen_build();

function pointer(event, down) {
  const box = canvas.getBoundingClientRect();
  const x = Math.floor((event.clientX - box.left) * SCR_W / box.width);
  const y = Math.floor((event.clientY - box.top) * SCR_H / box.height);
  M._plat_pointer(x, y, down);
}
let held = 0;
canvas.addEventListener('pointerdown', (e) => { held = 1; pointer(e, 1); });
canvas.addEventListener('pointermove', (e) => pointer(e, held));
window.addEventListener('pointerup', (e) => { held = 0; pointer(e, 0); });

function frame(now) {
  blit(M._plat_frame(now));
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
document.body.dataset.ready = '1';
