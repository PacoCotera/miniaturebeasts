// The Probe's plates in the top bar, as the reference's drawHUD lays them out: one bar for each plate the tier has (exp_smax), the
// first exp_shield of them full and the rest empty (a dark outline, a stone edge and the ink inside), and after the bars the pod
// slots (the reference's `x += smax * 9 + 3`). The plate last lost blinks its fill red for 700 ms in the blinks of Lift's (120 ms on,
// 120 off), steady when less motion is asked for (the reference's drawHUD, FX.plateLost). Pictures are the baked shield bar and slot
// (data/hud.mjs); the rects are the reference's own.
import { lv } from '../lvgl/lv.mjs';
import { SCREEN_H } from '../data/walk.mjs';
import { HUD_SHIELD, HUD_POD_EMPTY } from '../data/hud.mjs';
import { PLATE_BLINK_MS, PLATE_NONE } from '../data/strike.mjs';
import { COL_INK, COL_STONE, COL_CLAY, rect_make, image_make } from './parts.mjs';

const BARS_MAX = 6;           // the most plates a tier could have; a bar past exp_smax is parked below the screen
const BAR_X = 31;             // the first bar's outline (the grid ends at 27, 4 before it, and the outline stands a pixel left of the bar)
const BAR_STEP = 9;
const BAR_Y = 9;              // the outline's top; the bar's own rows start a pixel in
const PODS_X = 62;            // the first pod slot after three bars; each bar more moves them 9
const POD_STEP = 18;
const POD_Y = 6;
const PODS_N = 2;
const POD_FILL_INSET = 2;     // a held pod's slot: the pod's own clay (as her page's pod dot) inside the slot's dashed edge
const POD_FILL_W = 12;
const POD_FILL_H = 16;
const BLINK_STEP_MS = 120;
const COL_VOID = 0x0c0a12;
const COL_RED = 0xc93440;     // the core red: a lost plate's fill

const ui = { full: [], rim: [], edge: [], ink: [], loss: [], pod: [], pod_full: [] };

// hud: the top bar's pieces ({ dsc, width, height }) in the order of data/hud.mjs; parent: the top bar.
export function plates_build(parent, hud) {
  for (let i = 0; i < BARS_MAX; i++) {
    ui.full.push(image_make(parent, hud[HUD_SHIELD].dsc, 0, SCREEN_H));
    ui.rim.push(rect_make(parent, { x: 0, y: SCREEN_H, w: 8, h: 14 }, COL_VOID));
    ui.edge.push(rect_make(parent, { x: 0, y: SCREEN_H, w: 6, h: 12 }, COL_STONE));
    ui.ink.push(rect_make(parent, { x: 0, y: SCREEN_H, w: 4, h: 10 }, COL_INK));
    ui.loss.push(rect_make(parent, { x: 0, y: SCREEN_H, w: 4, h: 10 }, COL_RED));
  }
  for (let k = 0; k < PODS_N; k++) ui.pod.push(image_make(parent, hud[HUD_POD_EMPTY].dsc, 0, SCREEN_H));
  for (let k = 0; k < PODS_N; k++) ui.pod_full.push(rect_make(parent, { x: 0, y: SCREEN_H, w: POD_FILL_W, h: POD_FILL_H }, COL_CLAY));
}

function put(obj, x, y) {
  lv.obj_set_pos(obj, x, y);
}

// Is the plate that was lost on show: its fill is red during the blink's first 700 ms, in 120 ms steps (always with less motion asked for).
function plate_blink_on(age, motion) {
  if (age < 0 || age >= PLATE_BLINK_MS) return 0;
  return motion === 0 || Math.floor(age / BLINK_STEP_MS) % 2 === 0 ? 1 : 0;
}

// One bar: full (the baked piece), or empty (the three rects), the red fill over an empty one while it blinks;
// `on` is 0 for a bar the tier does not have.
function bar_show(i, on, full, red) {
  const x = BAR_X + BAR_STEP * i;
  const empty = on === 1 && full === 0 ? 1 : 0;
  put(ui.full[i], x, on === 1 && full === 1 ? BAR_Y : SCREEN_H);
  put(ui.rim[i], x, empty === 1 ? BAR_Y : SCREEN_H);
  put(ui.edge[i], x + 1, empty === 1 ? BAR_Y + 1 : SCREEN_H);
  put(ui.ink[i], x + 2, empty === 1 ? BAR_Y + 2 : SCREEN_H);
  put(ui.loss[i], x + 2, empty === 1 && red === 1 ? BAR_Y + 2 : SCREEN_H);
}

// The pod slots after the bars: each bar past three moves them 9 px (the reference's x += smax * 9 + 3);
// with no bars there is no expedition and none show. The first `held` slots (the pods in the case) are full.
function pods_show(bars, held) {
  const shift = (bars - 3) * BAR_STEP;
  for (let k = 0; k < PODS_N; k++) {
    const x = PODS_X + shift + POD_STEP * k;
    put(ui.pod[k], x, bars > 0 ? POD_Y : SCREEN_H);
    put(ui.pod_full[k], x + POD_FILL_INSET, bars > 0 && k < held ? POD_Y + POD_FILL_INSET : SCREEN_H);
  }
}

// plates: { have: the plates left, max: the plates the tier has, lost: the place in the bar of the plate last lost (-1 for none), at:
// when (ms; -1 for never), pods: the pods in the case }.
export function plates_show(plates, now, motion) {
  const { have, max, lost, at, pods } = plates;
  const bars = max < BARS_MAX ? max : BARS_MAX;
  const blink = lost !== PLATE_NONE && at >= 0 ? plate_blink_on(now - at, motion) : 0;
  for (let i = 0; i < BARS_MAX; i++) bar_show(i, i < bars ? 1 : 0, i < have ? 1 : 0, blink === 1 && i === lost ? 1 : 0);
  pods_show(bars, pods);
}
