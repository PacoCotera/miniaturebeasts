// The Case's face (the Cargo screen) painted into the view's picture of palette numbers: the paper page, the lid with the crates' places,
// the tray with the pod cradles, the supplies' hollows, the satchel's eight places, the Fruit place on a walk, the brackets over the chosen
// one and the panel under the tray. As the reference's drawCargo and src/ui/pieces.mjs (commit f901589), in whole numbers. What is
// code-drawn here is UI (wood, brass, hollows, dashes, brackets), as the owner allowed; the pods and the fruit are the art desk's signed
// pictures (store/holdart.mjs, store/walkart.mjs). The words are the screen's (ui/cargo.mjs sets them on LVGL labels). Coordinates are the
// page's own, 450 x 600: the view starts BAR_H down.
import { VIEW_W, VIEW_H, BAR_H, FRUIT_W, FRUIT_H, BAYER4 } from '../data/walk.mjs';
import { CELL_CRATE, CELL_POD, CELL_SUPPLY, CELL_SAMPLE, CELL_FRUIT } from '../data/cargo.mjs';
import { blit_raw } from './blit.mjs';

// The page's colour numbers (its C table).
const INK = 1;
const BONE = 7;
const PAPER = 9;
const SAND = 10;
const CLAY = 11;
const BARK = 12;
const SOIL = 13;
const RUST = 38;
const ORANGE = 39;
const GOLD = 41;
const YELLOW = 42;

// A rectangle in the page's coordinates, clipped to the view.
export function fill(view, x, y, w, h, c) {
  for (let j = 0; j < h; j++) {
    const vy = y + j - BAR_H;
    if (vy < 0 || vy >= VIEW_H) continue;
    for (let i = 0; i < w; i++) {
      const vx = x + i;
      if (vx >= 0 && vx < VIEW_W) view[vy * VIEW_W + vx] = c;
    }
  }
}

// A panel with its corners cut: a border colour round a fill (the reference's panel).
export function cut(view, x, y, w, h, c) {
  fill(view, x + 2, y, w - 4, h, c);
  fill(view, x + 1, y + 1, w - 2, h - 2, c);
  fill(view, x, y + 2, w, h - 4, c);
}

export function panel(view, x, y, w, h, body, border) {
  if (border >= 0) {
    cut(view, x, y, w, h, border);
    cut(view, x + 1, y + 1, w - 2, h - 2, body);
    return;
  }
  cut(view, x, y, w, h, body);
}

// An ordered-dither fill: `level` of the 16 pixels of each 4 x 4 take the colour (the page's Bayer matrix, anchored on the screen).
export function dither(view, x, y, w, h, c, level) {
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const vy = y + j - BAR_H;
      const vx = x + i;
      if (vy < 0 || vy >= VIEW_H || vx < 0 || vx >= VIEW_W) continue;
      if (BAYER4[((y + j) & 3) * 4 + ((x + i) & 3)] < level) view[vy * VIEW_W + vx] = c;
    }
  }
}

// A free place: a 1 px dashed outline, dash 2 and 2.
export function dashed(view, x, y, w, h, c) {
  for (let i = 0; i < w; i += 4) {
    const n = w - i < 2 ? w - i : 2;
    fill(view, x + i, y, n, 1, c);
    fill(view, x + i, y + h - 1, n, 1, c);
  }
  for (let j = 0; j < h; j += 4) {
    const n = h - j < 2 ? h - j : 2;
    fill(view, x, y + j, 1, n, c);
    fill(view, x + w - 1, y + j, 1, n, c);
  }
}

function brass(view, x, y, w, h) {
  fill(view, x, y, w, h, GOLD);
  fill(view, x, y, w, 1, YELLOW);
  fill(view, x, y, 1, h, YELLOW);
  fill(view, x, y + h - 1, w, 1, RUST);
  fill(view, x + w - 1, y, 1, h, RUST);
}

// One half of the case: its shadow on the page, a wooden rim lit from the top left, the lining.
function half(view, x, y, w, h) {
  dither(view, x + 4, y + h, w - 2, 4, CLAY, 8);
  dither(view, x + w, y + 4, 4, h, CLAY, 8);
  panel(view, x, y, w, h, SOIL, -1);
  panel(view, x + 2, y + 2, w - 4, h - 4, BARK, -1);
  fill(view, x + 4, y + 2, w - 8, 1, CLAY);
  fill(view, x + 2, y + 4, 1, h - 8, CLAY);
  fill(view, x + 8, y + 8, w - 16, h - 16, SOIL);
  fill(view, x + 10, y + 10, w - 18, h - 18, SAND);
  dither(view, x + 10, y + 10, w - 18, h - 18, PAPER, 3);
}

function hollow(view, x, y, w, h) {
  panel(view, x, y, w, h, CLAY, -1);
  panel(view, x + 2, y + 2, w - 2, h - 2, BONE, -1);
  panel(view, x + 2, y + 2, w - 4, h - 4, PAPER, -1);
}

// A round cradle of radius r about (cx, cy): a lit rim of 3 px, paper in the middle. d is measured from the pixel's centre.
function cradle(view, cx, cy, r) {
  for (let yy = -r; yy <= r; yy++) {
    for (let xx = -r; xx <= r; xx++) {
      const d4 = (2 * xx + 1) * (2 * xx + 1) + (2 * yy + 1) * (2 * yy + 1);   // four times the squared distance
      if (d4 > 4 * r * r) continue;
      const rim = r > 3 && d4 > 4 * (r - 3) * (r - 3);
      fill(view, cx + xx, cy + yy, 1, 1, rim ? (xx + yy < 0 ? CLAY : BONE) : PAPER);
    }
  }
}

// The string from a cell to its label: 2 x 2 dots every 4 px along a straight line (the cases here run along an axis).
function string(view, ax, ay, bx, by, c) {
  const dx = bx > ax ? 1 : bx < ax ? -1 : 0;
  const dy = by > ay ? 1 : by < ay ? -1 : 0;
  const d = (bx - ax) * dx + (by - ay) * dy;
  for (let t = 0; t < d; t += 4) fill(view, ax + dx * t, ay + dy * t, 2, 2, c);
}

// The corner marks over the chosen place.
export function brackets(view, x, y, w, h, c) {
  const l = w / 3 < 8 ? (w / 3) | 0 : 8;
  fill(view, x, y, l, 2, c); fill(view, x, y, 2, l, c);
  fill(view, x + w - l, y, l, 2, c); fill(view, x + w - 2, y, 2, l, c);
  fill(view, x, y + h - 2, l, 2, c); fill(view, x, y + h - l, 2, l, c);
  fill(view, x + w - l, y + h - 2, l, 2, c); fill(view, x + w - 2, y + h - l, 2, l, c);
}

// A picture at 2x, each pixel a whole block (the fruit in its place).
function blit_double(view, x, y, src, w, h) {
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const c = src[j * w + i];
      if (c !== 0) fill(view, x + 2 * i, y + 2 * j, 2, 2, c);
    }
  }
}

const CORNER_X = [16, 422, 16, 422];   // the four brass corners of the Case
const CORNER_Y = [72, 72, 538, 538];

// The crates of the lid: a dashed place for an empty one, the sealed picture for a full one.
function lid_draw(view, hart, cv) {
  const lid = hart.crate_lid;
  for (let i = 0; i < cv.n; i++) {
    if (cv.kind[i] !== CELL_CRATE) continue;
    if (cv.what[i] < 0) dashed(view, cv.x[i], cv.y[i], cv.w[i], cv.h[i], BARK);
    else blit_raw(view, VIEW_W, VIEW_H, 0, BAR_H, cv.x[i], cv.y[i], lid.pixels, 0, lid.w, lid.h, false, null);
  }
}

// The tray, the hinges between it and the lid, the corners, the clasp.
function tray_draw(view) {
  half(view, 16, 180, 418, 370);
  brass(view, 70, 166, 40, 20); fill(view, 70, 175, 40, 2, RUST);
  brass(view, 340, 166, 40, 20); fill(view, 340, 175, 40, 2, RUST);
  for (let i = 0; i < 4; i++) { brass(view, CORNER_X[i], CORNER_Y[i], 12, 12); fill(view, CORNER_X[i] + 5, CORNER_Y[i] + 5, 2, 2, SOIL); }
  brass(view, 209, 542, 32, 12); fill(view, 221, 546, 8, 4, SOIL);
}

// A pod's cradle with the pod in it, or the hollow of a supply, a sample or the fruit.
function cell_draw(view, hart, art, cv, i) {
  const kind = cv.kind[i];
  if (kind === CELL_POD) {
    const cx = cv.x[i] + cv.r[i];
    const cy = cv.y[i] + cv.r[i];
    cradle(view, cx, cy, cv.r[i]);
    if (cv.what[i] < 0) return;
    const p = hart.pod_two[cv.what[i]];
    blit_raw(view, VIEW_W, VIEW_H, 0, BAR_H, cx - 15 + p.dx, cy - 16 + p.dy, p.pixels, 0, p.w, p.h, false, null);
  } else if (kind === CELL_SUPPLY || kind === CELL_SAMPLE || kind === CELL_FRUIT) {
    hollow(view, cv.x[i], cv.y[i], cv.w[i], cv.h[i]);
    if (kind === CELL_FRUIT && cv.carry) blit_double(view, cv.x[i] + cv.w[i] - 30, cv.y[i] + 6, art.fruit, FRUIT_W, FRUIT_H);
  }
}

// The label's panel under the chosen place, with the string that ties it to the place (from End expedition the tally takes the panel and no
// string ties it to a place).
function label_draw(view, cv) {
  const sel = cv.sel;
  if (!cv.end) {
    // the label of the chosen place, tied to it by its string
    if (cv.kind[sel] !== CELL_CRATE) string(view, 30, cv.y[sel] + (cv.h[sel] >> 1), 30, 432, SOIL);
    string(view, 30, 432, 50, 432, SOIL);
  }
  panel(view, 36, 412, 378, 88, BONE, CLAY);
  if (!cv.end) {
    fill(view, 46, 428, 8, 8, CLAY);
    fill(view, 48, 430, 4, 4, SAND);
  }
}

// cv: the screen's model (ui/cargo.mjs): the places (kind, index, box), the chosen one, what is in each, and whether a fruit is in the
// hand. hart: the pods' pictures; art: the fruit's.
export function cargo_draw(view, hart, art, cv) {
  fill(view, 0, BAR_H, VIEW_W, VIEW_H, INK);
  panel(view, 12, 36, 92, 30, PAPER, -1);   // the Case's tab (its word is the screen's)
  panel(view, 6, 62, 438, 496, PAPER, -1);
  fill(view, 6, 66, 2, 488, SAND);
  half(view, 16, 72, 418, 100);   // the lid: the crates sealed for home
  lid_draw(view, hart, cv);
  tray_draw(view);
  for (let i = 0; i < cv.n; i++) cell_draw(view, hart, art, cv, i);
  const sel = cv.sel;
  brackets(view, cv.x[sel] - 4, cv.y[sel] - 4, cv.w[sel] + 8, cv.h[sel] + 8, ORANGE);
  label_draw(view, cv);
}
