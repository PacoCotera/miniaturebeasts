// The chips that float up over a thing taken (the reference's FX.floats): an ink panel with a slate rim, the supply's icon and "+N" in the
// reference's type, or a pod's picture alone. A chip rises a pixel every 60 ms to twelve, stands to 960 ms and blinks out by 1200; with
// less motion asked for it stands eight pixels up and shows for its whole time. A chip for the tile he faces, when he faces south, would
// sit on him: it starts just below that tile and drifts the same twelve pixels down, and stops above the bottom line and the message
// box. A chip for that tile ends at once when he stands on the tile under its middle. Only LVGL's own calls.
import { lv } from '../lvgl/lv.mjs';
import { SCREEN_H, BAR_H, VIEW_H, DIR_DOWN, TILE, APRON } from '../data/walk.mjs';
import { HUD_ENERGY, HUD_DATA, HUD_ESSENCE } from '../data/hud.mjs';
import { FLOAT_MS, FLOAT_RISE_MS, FLOAT_RISE_MAX, FLOAT_BLINK_FROM, FLOAT_BLINK_MS, FX_FLOAT_MAX } from '../data/effects.mjs';
import { FLOAT_POD } from '../render/fx.mjs';
import { type_w } from './type.mjs';
import { message_rect } from './screen.mjs';
import { COL_INK, COL_SLATE, COL_BONE, image_make, type_label_make, TYPE_NORMAL } from './parts.mjs';

const ICONS = [HUD_ENERGY, HUD_DATA, HUD_ESSENCE];
const CHIP_H = 24;
const STILL_RISE = 8;
const BOX_GAP = 2;     // between a chip and the message box under it
const TOP_ROOM = 14;   // never above the view's top edge

const chip = { box: [], icon: [], pod: [], label: [] };
const msg = { x: 0, y: 0, w: 0, h: 0 };
const shape = { hud: null, pod_w: 0, pod_h: 0 };

// parent: the screen; hud: the top bar's pieces; pod: { dsc, width, height } the pod's picture as an LVGL image.
export function floats_build(parent, hud, pod) {
  shape.hud = hud;
  shape.pod_w = pod.width;
  shape.pod_h = pod.height;
  for (let i = 0; i < FX_FLOAT_MAX; i++) {
    const box = lv.obj_create(parent);
    lv.obj_set_scrollable(box, 0);
    lv.obj_set_size(box, 20, CHIP_H);
    lv.obj_set_pos(box, 0, SCREEN_H);
    lv.obj_set_style_bg_color(box, lv.color_hex(COL_INK), 0);
    lv.obj_set_style_bg_opa(box, lv.OPA_COVER, 0);
    lv.obj_set_style_radius(box, 2, 0);
    lv.obj_set_style_border_width(box, 1, 0);
    lv.obj_set_style_border_color(box, lv.color_hex(COL_SLATE), 0);
    chip.box.push(box);
    chip.icon.push(ICONS.map((k) => image_make(box, hud[k].dsc, 0, SCREEN_H)));
    chip.pod.push(image_make(box, pod.dsc, 0, SCREEN_H));
    chip.label.push(type_label_make(box, COL_BONE, TYPE_NORMAL));
  }
}

function hide(i) {
  lv.obj_set_pos(chip.box[i], 0, SCREEN_H);
}

// The floats of the record at `now`, over the view the camera shows (place pixels cam); on 0 hides them all (another screen is in front).
export function floats_show(fx, cam, now, motion, on) {
  for (let i = 0; i < FX_FLOAT_MAX; i++) {
    if (on === 0 || i >= fx.float_n || !float_lit(now - fx.float_at[i], motion)) hide(i);
    else float_put(fx, i, cam, now - fx.float_at[i], motion);
  }
}

// Whether a float of this age is on the screen: alive, and not in the blink's dark half near its end (less motion asked for: no blink).
function float_lit(age, motion) {
  if (age < 0 || age >= FLOAT_MS) return false;
  return !(motion === 1 && age > FLOAT_BLINK_FROM && Math.floor(age / FLOAT_BLINK_MS) % 2 === 1);
}

// The lowest a chip may reach (view y): the view's bottom, or just above the message box when it stands low.
function view_floor() {
  message_rect(msg);
  return msg.h > 0 && msg.y > BAR_H + (VIEW_H >> 1) ? msg.y - BOX_GAP - BAR_H : VIEW_H;
}

// The top of a chip (in the view) for the tile whose top edge is `tile_y`, `rise` along: up off the tile, or (he faces south) down on it.
function chip_top(tile_y, face, rise) {
  if (face === DIR_DOWN) return Math.min(view_floor() - CHIP_H, tile_y + TILE + 2 + rise);
  return Math.max(TOP_ROOM, tile_y - 6 - rise) - 12;
}

// How far a chip of this age has risen.
function rise_of(age, motion) {
  return motion === 1 ? Math.min(FLOAT_RISE_MAX, Math.floor(age / FLOAT_RISE_MS)) : STILL_RISE;
}

// The chips for the tile he faces end at once when he stands on the tile under their middle (the chip's column is its tile's; its
// middle is half a chip below its top): a step onto the place the chip is over. look: { cam, now, motion }; game: where he stands.
// Under a full-screen page there is no field camera (look.cam is null) and nothing is under a chip: it does nothing.
export function floats_end(fx, look, game) {
  if (look.cam === null) return;
  for (let i = 0; i < fx.float_n; i++) {
    if (fx.float_face[i] < 0 || fx.float_x[i] !== game.x) continue;
    const top = chip_top((fx.float_y[i] + APRON) * TILE - look.cam.y, fx.float_face[i], rise_of(look.now - fx.float_at[i], look.motion));
    if (Math.floor((top + look.cam.y + (CHIP_H >> 1)) / TILE) - APRON === game.y) fx.float_at[i] -= FLOAT_MS;
  }
}

// Float i's chip: its icon and number, rising with its age from its tile.
function float_put(fx, i, cam, age, motion) {
  const pod = fx.float_k[i] === FLOAT_POD;
  const k = fx.float_k[i];
  const iw = pod ? shape.pod_w : shape.hud[ICONS[k]].width;
  const ih = pod ? shape.pod_h : shape.hud[ICONS[k]].height;
  const text = pod ? '' : '+' + fx.float_v[i];
  const width = iw + (pod ? 0 : type_w(text, 0) + 6) + 14;
  const rise = rise_of(age, motion);
  const cx = (fx.float_x[i] + APRON) * TILE + (TILE >> 1) - cam.x;
  lv.obj_set_size(chip.box[i], width, CHIP_H);
  lv.obj_set_pos(chip.box[i], cx - (width >> 1), BAR_H + chip_top((fx.float_y[i] + APRON) * TILE - cam.y, fx.float_face[i], rise));
  for (let j = 0; j < ICONS.length; j++) lv.obj_set_pos(chip.icon[i][j], 7, j === k && !pod ? 12 - (ih >> 1) : SCREEN_H);
  lv.obj_set_pos(chip.pod[i], 7, pod ? 12 - (ih >> 1) : SCREEN_H);
  lv.label_set_text(chip.label[i], text);
  lv.obj_set_pos(chip.label[i], 7 + iw + 6, 5);
}
