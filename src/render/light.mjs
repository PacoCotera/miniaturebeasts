// The day's light on the world picture: which table each layer is drawn through at the clock's level (clear, dusk, night), and the night's
// lamp. As the reference's baked view draws it (places/src/ground.mjs applyLight, page.mjs spriteCanvas): by day nothing; at dusk the seen
// land, the props and the crowns take the dusk table (the palette is full, so the seen land has no colours of its own) and the veil is a
// flat step darker; at night the ground takes the night table, a tree's trunk and every crown the dark2 table, the veil keeps its dither
// over the dark step of the night table, and the land past the lamp goes dark. The explorer (and what he carries) is drawn through the
// dusk's own colour at dusk and at night, so he does not vanish; the bushes through the night table at night. Whole numbers only; writes
// palette numbers into the view picture; no LVGL call.
import { VIEW_W, VIEW_H, BAYER4 } from '../data/walk.mjs';
import { LEVEL_NIGHT, LEVEL_DUSK, LAMP_R, LAMP_BAND } from '../data/day.mjs';

// tables: store/light.mjs's. The record holds the table each layer takes now; light_set changes them when the clock's level changes.
export function light_new(tables) {
  const veil_night = new Uint8Array(256);
  const veil_dusk = new Uint8Array(256);
  for (let c = 0; c < 256; c++) {
    veil_night[c] = tables.dark[tables.night[c]];
    veil_dusk[c] = tables.dark[tables.dusk[c]];
  }
  return {
    tables: tables, veil_night: veil_night, veil_dusk: veil_dusk, level: 0,
    ground: null, veil: tables.dark, dots: 1, prop: null, trunk: null, crown: null, pawn: null, art: null, lamp: 0,
  };
}

export function light_set(L, level) {
  const t = L.tables;
  L.level = level;
  L.ground = null; L.veil = t.dark; L.dots = 1; L.prop = null; L.trunk = null; L.crown = null; L.pawn = null; L.art = null; L.lamp = 0;
  if (level === LEVEL_DUSK) {
    L.ground = t.dusk_lit; L.veil = L.veil_dusk; L.dots = 0;
    L.prop = t.dusk; L.trunk = t.dusk; L.crown = t.dusk; L.pawn = t.lit_near; L.art = t.lit_near;
  } else if (level === LEVEL_NIGHT) {
    L.ground = t.night; L.veil = L.veil_night;
    L.prop = t.night; L.trunk = t.dark2; L.crown = t.dark2; L.pawn = t.lit_near; L.art = t.night; L.lamp = 1;
  }
}

// The reference's lampHit in whole numbers: a pixel past the lamp's inner radius goes dark where the 4 x 4 matrix reads under ten times the
// share of the band it has crossed. Squared: 100 d^2 > (10 r0 + band b)^2
// for a matrix number b under 10, d from the pixel's centre to the lamp's centre (cx, cy), which doubling the coordinates keeps whole.
export function lamp_hit(px, py, cx, cy) {
  const b = BAYER4[(py & 3) * 4 + (px & 3)];
  if (b >= 10) return 0;
  const dx2 = 2 * px + 1 - 2 * cx;
  const dy2 = 2 * py + 1 - 2 * cy;
  const lim = 10 * (LAMP_R - LAMP_BAND) + LAMP_BAND * b;
  return 25 * (dx2 * dx2 + dy2 * dy2) > lim * lim ? 1 : 0;
}

// The land past the lamp (r the inner radius plus the band) is dark, over whatever the ground is there; (cx, cy) the explorer's tile centre
// in picture pixels, (cam_x, cam_y) the view's corner.
const LAMP_SAFE = 84;   // 84 * 84 * 2 is under the inner radius (120) squared

export function light_lamp(view, L, cam_x, cam_y, cx, cy) {
  if (L.lamp === 0) return;
  for (let vy = 0; vy < VIEW_H; vy++) {
    const py = cam_y + vy;
    for (let vx = 0; vx < VIEW_W; vx++) {
      const o = vy * VIEW_W + vx;
      if (view[o] === 0) continue;
      const px = cam_x + vx;
      // inside the square inscribed in the inner circle no pixel is past it
      if (Math.abs(px - cx) < LAMP_SAFE && Math.abs(py - cy) < LAMP_SAFE) continue;
      if (lamp_hit(px, py, cx, cy)) view[o] = 0;
    }
  }
}
