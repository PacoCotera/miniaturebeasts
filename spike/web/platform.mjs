// The browser's side of the platform: loads the WebAssembly module, binds `lv`, and copies what LVGL redrew
// onto a canvas. Only this file and main.mjs touch the page.
import { lv_bind } from './lv.mjs';

export const SCR_W = 450;
export const SCR_H = 600;

export async function platform_load(dist) {
  const { default: createLvgl } = await import(`./${dist}/lvgl.mjs`);
  const M = await createLvgl();
  lv_bind(M);
  M._plat_init();
  return M;
}

// 16-bit colour (5-6-5) to the canvas's RGBA, one table lookup a pixel.
function make_lut565() {
  const lut = new Uint32Array(65536);
  for (let v = 0; v < 65536; v++) {
    const r5 = (v >> 11) & 31, g6 = (v >> 5) & 63, b5 = v & 31;
    const r = (r5 << 3) | (r5 >> 2), g = (g6 << 2) | (g6 >> 4), b = (b5 << 3) | (b5 >> 2);
    lut[v] = (0xff000000 | (b << 16) | (g << 8) | r) >>> 0;
  }
  return lut;
}

export function make_blitter(M, canvas) {
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(SCR_W, SCR_H);
  const out = new Uint32Array(image.data.buffer);
  const depth = M._plat_depth();
  const fb = M._plat_fb();
  const fb16 = new Uint16Array(M.HEAPU8.buffer, fb, SCR_W * SCR_H);
  const fb32 = new Uint32Array(M.HEAPU8.buffer, fb, depth === 32 ? SCR_W * SCR_H : 0);
  const lut = make_lut565();
  const dirty = new Int32Array(M.HEAPU8.buffer, M._plat_dirty(), 64 * 4);

  function convert(x1, y1, x2, y2) {
    for (let y = y1; y <= y2; y++) {
      let i = y * SCR_W + x1;
      const end = y * SCR_W + x2;
      if (depth === 16) {
        for (; i <= end; i++) out[i] = lut[fb16[i]];
      } else {
        for (; i <= end; i++) {
          const v = fb32[i];
          out[i] = (0xff000000 | ((v & 0xff) << 16) | (v & 0xff00) | ((v >> 16) & 0xff)) >>> 0;
        }
      }
    }
  }

  // Copies the n areas LVGL redrew in the last frame; returns the pixels copied.
  return function blit(n) {
    let pixels = 0;
    for (let k = 0; k < n; k++) {
      const x1 = dirty[k * 4], y1 = dirty[k * 4 + 1], x2 = dirty[k * 4 + 2], y2 = dirty[k * 4 + 3];
      convert(x1, y1, x2, y2);
      ctx.putImageData(image, 0, 0, x1, y1, x2 - x1 + 1, y2 - y1 + 1);
      pixels += (x2 - x1 + 1) * (y2 - y1 + 1);
    }
    return pixels;
  };
}
