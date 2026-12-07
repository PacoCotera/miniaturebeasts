// The faces of the end of the expedition painted into a picture of palette numbers (the view's; the cover's for the menu's box): the field
// menu's box, the marks that rise round the tally's counts, the sealed screen's ground and its crates. As the reference's drawMenu,
// crateIcon and drawSealed (commit f901589), in whole numbers; the words are the screens' (ui/end.mjs, ui/menu.mjs set them on LVGL
// labels). What is code-drawn here is UI (panels, rims, dashes, marks), as the owner allowed; the pods in a crate are the art desk's
// signed pictures (store/holdart.mjs).
// Coordinates are the page's own, 450 x 600: the view starts BAR_H down.
import { VIEW_W, VIEW_H, BAR_H, COVER_CLEAR } from '../data/walk.mjs';
import { fill, panel, dashed, brackets, dither } from './cargo.mjs';
import { blit_raw, rect } from './blit.mjs';

const VOID = 0;
const INK = 1;
const NIGHT = 2;
const SLATE = 3;
const STONE = 4;
const PAPER = 9;
const CLAY = 11;
const BARK = 12;
const RED = 34;
const BLUSH = 37;
const ORANGE = 39;

export const MENU_ROW_H = 44;
const CRATE_W = 130;
const CRATE_H = 66;

// The cover (the picture over the screens' words) with nothing on it: every number see-through.
export function cover_clear(cover) {
  fill(cover, rect(0, BAR_H, VIEW_W, VIEW_H), COVER_CLEAR);
}

// The menu's box: its shadow, the paper with an ink rim, the chosen row on blush with an orange bar and each row's icon (icons[i], a
// 28 x 28 picture). box: the corner (x, y) in page coordinates, w wide, rows row_h high; one row for each icon.
export function menu_draw(view, box, sel, icons) {
  const row_count = icons.length;
  const height = row_count * box.row_h + 20;
  panel(view, rect(box.x, box.y + 4, box.w, height), VOID, -1);
  panel(view, rect(box.x, box.y, box.w, height), PAPER, INK);
  if (sel >= 0 && sel < row_count) {
    const row = box.y + 10 + sel * box.row_h;
    panel(view, rect(box.x + 10, row + 3, box.w - 20, box.row_h - 6), BLUSH, -1);
    fill(view, rect(box.x + 10, row + 7, 5, box.row_h - 14), ORANGE);
  }
  for (let i = 0; i < row_count; i++) {   // each row's icon (28 x 28) in the column before its words
    const icon = icons[i];
    const icon_y = box.y + 10 + i * box.row_h + ((box.row_h - 28) >> 1);
    blit_raw(view, box.x + 24, icon_y - BAR_H, icon, null);
  }
}

// The empty haunt card's box (picture 07): its shadow, the night colour with an orange rim, and the empty slot of the haunt's picture.
// box: the corner (x, y) in page coordinates, w wide, h high; pic: the slot's corner and size, from the box's corner.
export function haunt_card_draw(view, box, pic) {
  panel(view, rect(box.x, box.y + 4, box.w, box.h), VOID, -1);
  panel(view, rect(box.x, box.y, box.w, box.h), NIGHT, ORANGE);
  panel(view, rect(box.x + pic.x, box.y + pic.y, pic.w, pic.h), INK, -1);
}

// The sealed screen's menu (the reference's drawMenu off the field): the screen behind it dimmed by the void's dither, the box large and
// centred, and a dotted rule above its last row (New world).
export function menu_big_draw(view, box, sel, icons) {
  dither(view, rect(0, BAR_H, VIEW_W, VIEW_H), VOID, 10);
  menu_draw(view, box, sel, icons);
  const rule_y = box.y + 10 + (icons.length - 1) * box.row_h - 1;
  for (let k = box.x + 16; k < box.x + box.w - 16; k += 6) fill(view, rect(k, rule_y, 3, 2), STONE);
}

// The orange corners round a count that is rising in the tally: x the count's left, `width` its width.
export function tally_mark(view, x, width) {
  brackets(view, rect(x - 4, 428, width + 8, 28), ORANGE);
}

// The sealed screen's ground (the reference's viewBg: the night colour).
export function sealed_back(view) {
  fill(view, rect(0, BAR_H, VIEW_W, VIEW_H), NIGHT);
}

// A free place in the Bay: a dashed outline.
export function crate_free_draw(view, x, y) {
  dashed(view, rect(x, y, CRATE_W, CRATE_H), SLATE);
}

// A crate: its shadow, the clay box with a bark rim and its ruled lines; a crate that holds something has a red tag and its pods (up to
// three, one picture each at 1x) in a row. `crate` says what it holds: { holds: 1 when it is a crate of the Bay, pods: how many pods,
// grounds: the pods' ground numbers }.
// The words and the supplies' numbers are the screen's. pod_one: the pods' pictures at 1x (store/holdart.mjs).
export function crate_draw(view, x, y, pod_one, crate) {
  const { holds, pods, grounds } = crate;
  panel(view, rect(x, y + 3, CRATE_W, CRATE_H), VOID, -1);
  panel(view, rect(x, y, CRATE_W, CRATE_H), CLAY, BARK);
  for (let i = 8; i < 62; i += 10) fill(view, rect(x + 3, y + i, CRATE_W - 6, 1), BARK);
  if (!holds) return;
  fill(view, rect(x + CRATE_W - 14, y + 6, 8, 8), RED);
  let px = x + 34;
  const shown = pods < 3 ? pods : 3;
  for (let i = 0; i < shown; i++) {
    const pod = pod_one[grounds[i]];
    blit_raw(view, px + pod.dx, y + 2 + pod.dy - BAR_H, pod, null);
    px += 18;
  }
}
