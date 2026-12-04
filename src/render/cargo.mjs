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

// The Case's layout, page pixels (450 x 600): each number is the reference's own at the line named (prototypes/exploration/index.html,
// f901589).
const TAB_X = 12;         // the Case's tab, faceFrame 6759: 92 wide (the word and its padding), 30 high, on the paper's top edge
const TAB_Y = 36;
const TAB_W = 92;
const TAB_H = 30;
const PAPER_X = 6;        // the paper page under everything, faceFrame 6761, with a sand strip down its left edge
const PAPER_Y = 62;
const PAPER_W = 438;
const PAPER_H = 496;
const PAPER_STRIP_Y = 66;
const PAPER_STRIP_W = 2;
const PAPER_STRIP_H = 488;
const CASE_X = 16;        // the Case's two halves share a left edge and a width, drawCargo 7121 and 7126: the lid above, the tray below
const CASE_W = 418;
const LID_Y = 72;
const LID_H = 100;
const TRAY_Y = 180;
const TRAY_H = 370;
const HINGE_Y = 166;      // the two brass hinges between lid and tray, 7127: 40 x 20 with a rust seam 9 px down
const HINGE_W = 40;
const HINGE_H = 20;
const HINGE_SEAM_DY = 9;
const HINGE_SEAM_H = 2;
const HINGE_X = [70, 340];
const BRASS_CORNER = 12;  // the brass corners, 7128, with a 2 x 2 soil rivet 5 px in
const RIVET_AT = 5;
const RIVET_SIZE = 2;
const CLASP_X = 209;      // the clasp at the tray's foot, 7129: 32 x 12 with a 8 x 4 soil slot
const CLASP_Y = 542;
const CLASP_W = 32;
const CLASP_H = 12;
const SLOT_DX = 12;
const SLOT_DY = 4;
const SLOT_W = 8;
const SLOT_H = 4;
const CRADLE_POD_DX = 15;   // a pod's picture stands 15 left of and 16 above its cradle's middle, 7132
const CRADLE_POD_DY = 16;
const FRUIT_FROM_RIGHT = 30;   // the fruit in its place: 30 in from the hollow's right edge and 6 down, 7134, at 2x
const FRUIT_DOWN = 6;
const LABEL_X = 36;       // the label panel under the chosen place, 7152 (and, from End expedition, the tally's, 7140)
const LABEL_Y = 412;
const LABEL_W = 378;
const LABEL_H = 88;
const STRING_X = 30;      // the label's string, 7150 and 7151: down the left edge to the label's line (432), then right to x 50
const STRING_LINE_Y = 432;
const STRING_END_X = 50;
const MARK_X = 46;        // the label's marker: an 8 x 8 clay square with a 4 x 4 sand square 2 px in, 7152
const MARK_Y = 428;
const MARK_SIZE = 8;
const MARK_IN = 2;

// A box in the page's coordinates: its top left corner and its size.
export function rect(x, y, width, height) {
  return { x, y, w: width, h: height };
}

// A rectangle in the page's coordinates, clipped to the view.
export function fill(view, box, colour) {
  const { x, y, w: width, h: height } = box;
  for (let j = 0; j < height; j++) {
    const vy = y + j - BAR_H;
    if (vy < 0 || vy >= VIEW_H) continue;
    for (let i = 0; i < width; i++) {
      const vx = x + i;
      if (vx >= 0 && vx < VIEW_W) view[vy * VIEW_W + vx] = colour;
    }
  }
}

// A panel with its corners cut: a border colour round a fill (the reference's panel).
export function cut(view, box, colour) {
  const { x, y, w: width, h: height } = box;
  fill(view, rect(x + 2, y, width - 4, height), colour);
  fill(view, rect(x + 1, y + 1, width - 2, height - 2), colour);
  fill(view, rect(x, y + 2, width, height - 4), colour);
}

export function panel(view, box, body, border) {
  const { x, y, w: width, h: height } = box;
  if (border >= 0) {
    cut(view, rect(x, y, width, height), border);
    cut(view, rect(x + 1, y + 1, width - 2, height - 2), body);
    return;
  }
  cut(view, rect(x, y, width, height), body);
}

// An ordered-dither fill: `level` of the 16 pixels of each 4 x 4 take the colour (the page's Bayer matrix, anchored on the screen).
export function dither(view, box, colour, level) {
  const { x, y, w: width, h: height } = box;
  for (let j = 0; j < height; j++) {
    for (let i = 0; i < width; i++) {
      const vy = y + j - BAR_H;
      const vx = x + i;
      if (vy < 0 || vy >= VIEW_H || vx < 0 || vx >= VIEW_W) continue;
      if (BAYER4[((y + j) & 3) * 4 + ((x + i) & 3)] < level) view[vy * VIEW_W + vx] = colour;
    }
  }
}

// A free place: a 1 px dashed outline, dash 2 and 2.
export function dashed(view, box, colour) {
  const { x, y, w: width, h: height } = box;
  for (let i = 0; i < width; i += 4) {
    const dash = width - i < 2 ? width - i : 2;
    fill(view, rect(x + i, y, dash, 1), colour);
    fill(view, rect(x + i, y + height - 1, dash, 1), colour);
  }
  for (let j = 0; j < height; j += 4) {
    const dash = height - j < 2 ? height - j : 2;
    fill(view, rect(x, y + j, 1, dash), colour);
    fill(view, rect(x + width - 1, y + j, 1, dash), colour);
  }
}

function brass(view, x, y, width, height) {
  fill(view, rect(x, y, width, height), GOLD);
  fill(view, rect(x, y, width, 1), YELLOW);
  fill(view, rect(x, y, 1, height), YELLOW);
  fill(view, rect(x, y + height - 1, width, 1), RUST);
  fill(view, rect(x + width - 1, y, 1, height), RUST);
}

// One half of the case: its shadow on the page, a wooden rim lit from the top left, the lining.
function half(view, x, y, width, height) {
  dither(view, rect(x + 4, y + height, width - 2, 4), CLAY, 8);
  dither(view, rect(x + width, y + 4, 4, height), CLAY, 8);
  panel(view, rect(x, y, width, height), SOIL, -1);
  panel(view, rect(x + 2, y + 2, width - 4, height - 4), BARK, -1);
  fill(view, rect(x + 4, y + 2, width - 8, 1), CLAY);
  fill(view, rect(x + 2, y + 4, 1, height - 8), CLAY);
  fill(view, rect(x + 8, y + 8, width - 16, height - 16), SOIL);
  fill(view, rect(x + 10, y + 10, width - 18, height - 18), SAND);
  dither(view, rect(x + 10, y + 10, width - 18, height - 18), PAPER, 3);
}

function hollow(view, x, y, width, height) {
  panel(view, rect(x, y, width, height), CLAY, -1);
  panel(view, rect(x + 2, y + 2, width - 2, height - 2), BONE, -1);
  panel(view, rect(x + 2, y + 2, width - 4, height - 4), PAPER, -1);
}

// A round cradle of `radius` about (cx, cy): a lit rim of 3 px, paper in the middle. d is measured from the pixel's centre.
function cradle(view, cx, cy, radius) {
  for (let yy = -radius; yy <= radius; yy++) {
    for (let xx = -radius; xx <= radius; xx++) {
      const d4 = (2 * xx + 1) * (2 * xx + 1) + (2 * yy + 1) * (2 * yy + 1);   // four times the squared distance
      if (d4 > 4 * radius * radius) continue;
      const rim = radius > 3 && d4 > 4 * (radius - 3) * (radius - 3);
      fill(view, rect(cx + xx, cy + yy, 1, 1), rim ? (xx + yy < 0 ? CLAY : BONE) : PAPER);
    }
  }
}

// The string from a cell to its label: 2 x 2 dots every 4 px along a straight line (the cases here run along an axis). `run` is the line
// as its start and the way it goes: width and height are the signed steps from the start to the end.
function string(view, run, colour) {
  const dx = Math.sign(run.w);
  const dy = Math.sign(run.h);
  const length = run.w * dx + run.h * dy;
  for (let step = 0; step < length; step += 4) fill(view, rect(run.x + dx * step, run.y + dy * step, 2, 2), colour);
}

// The corner marks over the chosen place.
export function brackets(view, box, colour) {
  const { x, y, w: width, h: height } = box;
  const arm = width / 3 < 8 ? (width / 3) | 0 : 8;
  fill(view, rect(x, y, arm, 2), colour); fill(view, rect(x, y, 2, arm), colour);
  fill(view, rect(x + width - arm, y, arm, 2), colour); fill(view, rect(x + width - 2, y, 2, arm), colour);
  fill(view, rect(x, y + height - 2, arm, 2), colour); fill(view, rect(x, y + height - arm, 2, arm), colour);
  fill(view, rect(x + width - arm, y + height - 2, arm, 2), colour); fill(view, rect(x + width - 2, y + height - arm, 2, arm), colour);
}

// A picture at 2x, each pixel a whole block (the fruit in its place): `box` its corner and its size in the picture's own pixels.
function blit_double(view, box, src) {
  const { x, y, w: width, h: height } = box;
  for (let j = 0; j < height; j++) {
    for (let i = 0; i < width; i++) {
      const colour = src[j * width + i];
      if (colour !== 0) fill(view, rect(x + 2 * i, y + 2 * j, 2, 2), colour);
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
    if (cv.what[i] < 0) dashed(view, rect(cv.x[i], cv.y[i], cv.w[i], cv.h[i]), BARK);
    else blit_raw(view, cv.x[i], cv.y[i] - BAR_H, lid, null);
  }
}

// The tray, the hinges between it and the lid, the corners, the clasp.
function tray_draw(view) {
  half(view, CASE_X, TRAY_Y, CASE_W, TRAY_H);
  for (const x of HINGE_X) {
    brass(view, x, HINGE_Y, HINGE_W, HINGE_H);
    fill(view, rect(x, HINGE_Y + HINGE_SEAM_DY, HINGE_W, HINGE_SEAM_H), RUST);
  }
  for (let i = 0; i < 4; i++) {
    brass(view, CORNER_X[i], CORNER_Y[i], BRASS_CORNER, BRASS_CORNER);
    fill(view, rect(CORNER_X[i] + RIVET_AT, CORNER_Y[i] + RIVET_AT, RIVET_SIZE, RIVET_SIZE), SOIL);
  }
  brass(view, CLASP_X, CLASP_Y, CLASP_W, CLASP_H);
  fill(view, rect(CLASP_X + SLOT_DX, CLASP_Y + SLOT_DY, SLOT_W, SLOT_H), SOIL);
}

// A pod's cradle with the pod in it, or the hollow of a supply, a sample or the fruit.
function cell_draw(view, hart, art, cv, i) {
  const kind = cv.kind[i];
  if (kind === CELL_POD) {
    const cx = cv.x[i] + cv.r[i];
    const cy = cv.y[i] + cv.r[i];
    cradle(view, cx, cy, cv.r[i]);
    if (cv.what[i] < 0) return;
    const pod = hart.pod_two[cv.what[i]];
    blit_raw(view, cx - CRADLE_POD_DX + pod.dx, cy - CRADLE_POD_DY + pod.dy - BAR_H, pod, null);
  } else if (kind === CELL_SUPPLY || kind === CELL_SAMPLE || kind === CELL_FRUIT) {
    hollow(view, cv.x[i], cv.y[i], cv.w[i], cv.h[i]);
    if (kind === CELL_FRUIT && cv.carry) {
      blit_double(view, rect(cv.x[i] + cv.w[i] - FRUIT_FROM_RIGHT, cv.y[i] + FRUIT_DOWN, FRUIT_W, FRUIT_H), art.fruit);
    }
  }
}

// The label's panel under the chosen place, with the string that ties it to the place (from End expedition the tally takes the panel and no
// string ties it to a place).
function label_draw(view, cv) {
  const sel = cv.sel;
  if (!cv.end) {
    // the label of the chosen place, tied to it by its string
    const cell_mid = cv.y[sel] + (cv.h[sel] >> 1);
    if (cv.kind[sel] !== CELL_CRATE) string(view, rect(STRING_X, cell_mid, 0, STRING_LINE_Y - cell_mid), SOIL);
    string(view, rect(STRING_X, STRING_LINE_Y, STRING_END_X - STRING_X, 0), SOIL);
  }
  panel(view, rect(LABEL_X, LABEL_Y, LABEL_W, LABEL_H), BONE, CLAY);
  if (!cv.end) {
    fill(view, rect(MARK_X, MARK_Y, MARK_SIZE, MARK_SIZE), CLAY);
    fill(view, rect(MARK_X + MARK_IN, MARK_Y + MARK_IN, MARK_SIZE - 2 * MARK_IN, MARK_SIZE - 2 * MARK_IN), SAND);
  }
}

// cv: the screen's model (ui/cargo.mjs): the places (kind, index, box), the chosen one, what is in each, and whether a fruit is in the
// hand. hart: the pods' pictures; art: the fruit's.
export function cargo_draw(view, hart, art, cv) {
  fill(view, rect(0, BAR_H, VIEW_W, VIEW_H), INK);
  panel(view, rect(TAB_X, TAB_Y, TAB_W, TAB_H), PAPER, -1);   // the Case's tab (its word is the screen's)
  panel(view, rect(PAPER_X, PAPER_Y, PAPER_W, PAPER_H), PAPER, -1);
  fill(view, rect(PAPER_X, PAPER_STRIP_Y, PAPER_STRIP_W, PAPER_STRIP_H), SAND);
  half(view, CASE_X, LID_Y, CASE_W, LID_H);   // the lid: the crates sealed for home
  lid_draw(view, hart, cv);
  tray_draw(view);
  for (let i = 0; i < cv.n; i++) cell_draw(view, hart, art, cv, i);
  const sel = cv.sel;
  brackets(view, rect(cv.x[sel] - 4, cv.y[sel] - 4, cv.w[sel] + 8, cv.h[sel] + 8), ORANGE);
  label_draw(view, cv);
}
