// The three counters of the top bar (Energy, Data, Essence) as the reference's drawCounter draws them: the icon, the count in the
// reference's type, right-anchored so the group grows to the left; a count that rises climbs a number every 90 ms with an amber flash
// behind it for 260 ms, and a cream bracket stands round it for a second after a take (render/fx.mjs pop_at). Only LVGL's own calls.
import { lv } from '../lvgl/lv.mjs';
import { SCREEN_H } from '../data/walk.mjs';
import { HUD_ENERGY, HUD_DATA, HUD_ESSENCE } from '../data/hud.mjs';
import { MAT_COUNT } from '../data/hold.mjs';
import { POP_MS, COUNT_STEP_MS, COUNT_FLASH_MS } from '../data/effects.mjs';
import { type_w } from './type.mjs';
import { COL_INK, COL_AMBER, COL_BONE, rect_make, image_make, type_label_make, TYPE_NORMAL } from './parts.mjs';

const COL_CREAM = 0xfff4a6;
const ICONS = [HUD_ENERGY, HUD_DATA, HUD_ESSENCE];
const ICON_DX = [1, 0, 0];     // the Energy piece is 12 wide and stands a pixel in and down in its 14 x 14 place
const ICON_DY = [10, 9, 9];
const TEXT_DX = 18;            // the count's left from the counter's left
// where the group ends when every count is a single digit, the reference's own place (battery and radio stand right of it)
const RIGHT = 310;
const GAP = 4;
const BRACKET_N = 6;

const ui = { icon: [0, 0, 0], flash: [0, 0, 0], label: [0, 0, 0], bracket: [[], [], []] };
const shown = new Int16Array(MAT_COUNT);   // what each counter reads now
const rose = new Int32Array(MAT_COUNT);    // when it last climbed a number, and when it last rose (the flash)
const flash = new Int32Array(MAT_COUNT).fill(-1000000);
let fresh = 1;                              // the next show reads the hold as it stands (a game just begun does not count up from nothing)

function width(value) {
  return 14 + 3 + type_w('' + value, 0) + 2;
}

// hud: the top bar's pieces ({ dsc, width, height }) in the order of data/hud.mjs; parent: the top bar.
export function counters_build(parent, hud) {
  for (let k = 0; k < MAT_COUNT; k++) {
    ui.flash[k] = rect_make(parent, { x: 0, y: SCREEN_H, w: 8, h: 18 }, COL_AMBER);
    ui.icon[k] = image_make(parent, hud[ICONS[k]].dsc, 0, SCREEN_H);
    ui.label[k] = type_label_make(parent, COL_BONE, TYPE_NORMAL);
    lv.obj_set_pos(ui.label[k], 0, SCREEN_H);
    for (let j = 0; j < BRACKET_N; j++) ui.bracket[k].push(rect_make(parent, { x: 0, y: SCREEN_H, w: 2, h: 2 }, COL_CREAM));
  }
}

function bracket_put(k, x, width, on) {
  const bracket = ui.bracket[k];
  const at = [[x - 3, 5, 3, 2], [x - 3, 5, 2, 22], [x - 3, 25, 3, 2],
    [x + width - 2, 5, 3, 2], [x + width - 1, 5, 2, 22], [x + width - 2, 25, 3, 2]];
  for (let j = 0; j < BRACKET_N; j++) {
    lv.obj_set_pos(bracket[j], on === 1 ? at[j][0] : 0, on === 1 ? at[j][1] : SCREEN_H);
    lv.obj_set_size(bracket[j], at[j][2], at[j][3]);
  }
}

// The counters at `now`: mat the hold's Energy, Data and Essence; pops when each last rose (-1: never); motion 0 when less is asked for
// (the count stands at its value at once).
export function counters_show(mat, pops, now, motion) {
  if (fresh === 1) {
    fresh = 0;
    for (let k = 0; k < MAT_COUNT; k++) { shown[k] = mat[k]; flash[k] = -1000000; }
  }
  for (let k = 0; k < MAT_COUNT; k++) count_step(k, mat[k], now, motion);
  let x = RIGHT - (width(shown[0]) + width(shown[1]) + width(shown[2]) + 2 * GAP);
  for (let k = 0; k < MAT_COUNT; k++) {
    counter_put(k, x, now);
    bracket_put(k, x, width(shown[k]) + 2, pops[k] >= 0 && now - pops[k] >= 0 && now - pops[k] < POP_MS ? 1 : 0);
    x += width(shown[k]) + GAP;
  }
}

// Counter k's shown count moves toward `value`: a fall or less motion shows it at once, a rise climbs one a step and flashes.
function count_step(k, value, now, motion) {
  if (value < shown[k] || motion === 0) {
    if (value > shown[k]) flash[k] = now;
    shown[k] = value;
  } else if (value > shown[k] && now - rose[k] >= COUNT_STEP_MS) {
    shown[k] += 1;
    rose[k] = now;
    flash[k] = now;
  }
}

// Counter k's icon, count and flash at x.
function counter_put(k, x, now) {
  const text = '' + shown[k];
  const lit = now - flash[k] < COUNT_FLASH_MS;
  lv.obj_set_pos(ui.icon[k], x + ICON_DX[k], ICON_DY[k]);
  lv.label_set_text(ui.label[k], text);
  lv.obj_set_style_text_color(ui.label[k], lv.color_hex(lit ? COL_INK : COL_BONE), 0);
  lv.obj_set_pos(ui.label[k], x + TEXT_DX, 9);
  lv.obj_set_size(ui.flash[k], type_w(text, 0) + 6, 18);
  lv.obj_set_pos(ui.flash[k], lit ? x + 15 : 0, lit ? 7 : SCREEN_H);
}

// A game begins or another is opened: the counters read it as it stands.
export function counters_reset() {
  fresh = 1;
}

// Is a counter still climbing, flashing or bracketed (the page redraws each frame while one is)?
export function counters_busy(mat, pops, now) {
  for (let k = 0; k < MAT_COUNT; k++) {
    if (mat[k] !== shown[k] || now - flash[k] < COUNT_FLASH_MS + COUNT_STEP_MS) return 1;
    if (pops[k] >= 0 && now - pops[k] < POP_MS + COUNT_STEP_MS) return 1;
  }
  return 0;
}
