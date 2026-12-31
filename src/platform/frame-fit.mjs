// How the page's frame is sized to the window, as the live page sizes its own (play/src/layout.mjs, the phone held upright): the panels are
// the window's width less 24 each side (at most 402), the keys' step is the largest that fits (frame-plan.mjs), the Companion's screen is
// drawn at the scale that fits the panel's width, or the window's height where that is less, in whole device pixels (1/64 of one at the
// finest). The Companion's panel and the dock row hang as one group centred between the bar and the build line; the Station's panel, with
// its own keys, stands on the Companion's line (station_place). Not C-shaped, never ported (the device has its own screen).
import { pick_a, tray_h, tray_keys, side_cols, side_h, side_keys, EDGE, EDGE_TIGHT } from './frame-plan.mjs';
import { keys_place } from './station-keys.mjs';

const SCREEN_W = 450;
const SCREEN_H = 600;
const FACE_W = 1024;      // the Station's face: its own landscape size
const FACE_H = 600;
// the widest upright window the form is built for (450 wide): the laptop and sideways forms of the live page are not built
const PANEL_MAX = 402;
const GAP = 16;
// the Station's wide form: the D-pad's step is the laptop's (the live page's 44), the window's side margin 48 (24 under 1024 wide)
const STEPS_WIDE = 44;
const SIDE_LAPTOP = 48;
const SIDE_PHONE = 24;
const SIDE_SHORT = 8;     // a short landscape window: the panel's margin to the window's side
const DOCK_H = 44;
const BAR = 52;
const BAR_SHORT = 46;     // a short landscape window: the bar is its 44 px controls and their hairlines (index.html)
// Wide screens and tablets (not phones): the frames grow to the largest size that fits the page. The Companion by whole steps of its own pixels, the Station smoothly.
const GROW_MIN_W = 600;
const SHORT_GAP = 4;      // a short landscape window: the Station's panel stands this far under the bar and above the window's foot
const FOOT = 40;          // the build line's block: 12 above, 12 of text, 16 below
// a short landscape window (a phone held sideways): index.html's bar row and this plan read the same query
const SHORT = '(orientation: landscape) and (max-height: 500px)';
const listeners = [];
let last = null;

// The key columns' and the panel's edge: half in a short landscape window.
function edge_of(short) {
  return short ? EDGE_TIGHT : EDGE;
}

function dpr_get() {
  return window.devicePixelRatio || 1;
}

// A length floored to 1/64 of a device pixel (the live page's snap64).
function snap64(value) {
  const ratio = dpr_get();
  return Math.floor(value * ratio * 64 + 1e-6) / 64 / ratio;
}

// A length rounded up to a whole device pixel: the boxes the screens stand in are never a part pixel tall, so what is under them starts on
// a pixel line (the live page's Z).
function fit_up(value) {
  const ratio = dpr_get();
  return Math.ceil(value * ratio - 1e-6) / ratio;
}

function fit_pos(value) {
  const ratio = dpr_get();
  return Math.round(value * ratio) / ratio;
}

// The scale of the Companion's screen: CSS px per screen px.
function scale_get(bw, fit_h) {
  const ratio = dpr_get();
  const wide = Math.max(1 / 16, Math.min((bw - EDGE) / SCREEN_W, fit_h));
  if (Math.floor(wide * ratio + 1e-6) < 1) return snap64(Math.max(1 / 16, Math.min((bw - 2 * EDGE) / SCREEN_W, fit_h)));
  const whole = Math.floor(wide * ratio + 1e-6) / ratio;
  return snap64(whole < 0.95 * wide ? wide : whole);
}

// The Station's frame hears the zoom it has (CSS px per face px): fn({ zoom }).
export function fit_on(fn) {
  listeners.push(fn);
  if (last !== null) fn(last);
}

// The whole steps of the Companion's own pixels that fit the page below the tabs and above the dock row, by height and by width (0: not a
// wide screen or a tablet, or less than one step fits: today's size).
function grow_steps(fit_h) {
  if (window.innerWidth < GROW_MIN_W) return 0;
  return Math.min(Math.floor(fit_h), Math.floor((window.innerWidth - 2 * SIDE_PHONE - EDGE) / SCREEN_W));
}

// The whole steps that fit with the keys standing a column each side of the screen (the Station's arrangement), by height and by width.
function side_steps(zone, cols) {
  if (window.innerWidth < GROW_MIN_W) return 0;
  return Math.min(
    Math.floor((zone - 3 * GAP - DOCK_H - 2 * EDGE - 1e-6) / SCREEN_H),
    Math.floor((window.innerWidth - 2 * SIDE_PHONE - cols.left - cols.right) / SCREEN_W)
  );
}

// The Companion's panel width and the scale of its screen, by the kind of window. side: the keys stand beside the face (a short window,
// or a wide one where that gives the face a bigger whole step than the keys under it).
function panel_size({ harness, short, cols, short_scale, fit_h, upright_w, side_grow }) {
  if (harness) return { bw: SCREEN_W + 2 * EDGE, scale: 1 };
  if (short) return { bw: cols.left + cols.right + fit_up(SCREEN_W * short_scale), scale: short_scale, side: true };
  const grow = grow_steps(fit_h);
  if (side_grow > Math.max(grow, 1)) return { bw: cols.left + cols.right + SCREEN_W * side_grow, scale: side_grow, side: true, centred: true };
  if (grow >= 1) return { bw: SCREEN_W * grow + EDGE, scale: grow };
  return { bw: upright_w, scale: scale_get(upright_w, fit_h) };
}

export function frame_fit() {
  // A test harness's page (tools/serve-pair.mjs marks it) keeps the Companion's screen 450 x 600 on the page, one pixel to a pixel, in a
  // panel wide enough for it: the stills of `#screen` are compared with the reference's.
  const harness = document.documentElement.dataset.harness === '1';
  // a short landscape window: the Companion's keys stand a column each side of its screen, as the Station's do, and the screen is as tall
  // as the window leaves room for under the bar
  const short = !harness && window.matchMedia(SHORT).matches;
  const step = short ? STEPS_WIDE : pick_a(Math.min(PANEL_MAX, window.innerWidth - 48));
  const cols = side_cols(step, short);
  const edge = edge_of(short);
  const room = window.innerHeight - BAR_SHORT - 2 * SHORT_GAP;
  const wide = (window.innerWidth - 2 * SIDE_SHORT - cols.left - cols.right) / SCREEN_W;
  const short_scale = snap64(Math.max(1 / 16, Math.min(wide, (room - 2 * edge) / SCREEN_H)));
  const upright_w = Math.min(PANEL_MAX, window.innerWidth - 48);
  const tray_c = tray_h(step);
  const zone = window.innerHeight - BAR - FOOT;
  const fit_h = (zone - 3 * GAP - DOCK_H - EDGE - tray_c - 1e-6) / SCREEN_H;
  const wide_cols = side_cols(STEPS_WIDE);
  const side_grow = harness || short ? 0 : side_steps(zone, wide_cols);
  const { bw, scale, side, centred } = panel_size({ harness, short, cols: short ? cols : wide_cols, short_scale, fit_h, upright_w, side_grow });
  // raw: the live page centres the group by the panel before its whole-pixel rounding
  const plan = {
    bw, step: side && centred ? STEPS_WIDE : step, scale, tray_c, zone, side, centred, short, edge: edge_of(short),
    raw: side ? 2 * EDGE + SCREEN_H * scale : EDGE + SCREEN_H * scale + tray_c
  };
  document.documentElement.style.setProperty('--col-w', bw + 'px');
  const snap = { pos: fit_pos, up: fit_up };
  station_place(bw, companion_place(plan, snap), snap);
  for (const fn of listeners) fn(last);
}

// The Companion's screen, its panel and its pad, the page's top padding centring the group.
function companion_place(plan, snap) {
  const { bw, scale, tray_c } = plan;
  const sw = Math.min(SCREEN_W * scale, bw - EDGE);
  const screen = document.getElementById('screen');
  screen.style.width = sw + 'px';
  screen.style.height = SCREEN_H * scale + 'px';
  // Nearest-pixel sampling at a part-pixel scale drops and doubles columns, and the dither wash of the watch view breaks into noise; smooth
  // sampling averages it to the tone it is meant to give (the Station's rule, tellNarrow in play/src/shell.mjs): nearest only where whole.
  screen.style.imageRendering = Math.abs(scale * dpr_get() - Math.round(scale * dpr_get())) < 1e-6 ? 'pixelated' : 'auto';
  const co = document.getElementById('co-window');
  co.style.height = fit_up(SCREEN_H * scale) + 'px';
  co.style.width = sw + 'px';
  co.style.marginLeft = fit_pos(plan.short ? side_cols(plan.step, true).left : (bw - sw) / 2) + 'px';
  const pad = document.getElementById('pad');
  pad.style.width = bw + 'px';
  document.getElementById('companion-view').classList.toggle('keys-side', plan.centred === true);
  // A side panel's keys are laid over it, a column each side of the screen. A short window's panel stands a little under the bar; any other
  // panel and the dock row hang as one group, centred
  const panel = plan.edge + fit_up(SCREEN_H * scale) + (plan.side ? plan.edge : tray_c);
  const fixed = plan.side && !plan.centred;
  const top = fixed ? SHORT_GAP : Math.max(0, Math.floor((plan.zone - (plan.raw + GAP + DOCK_H)) / 2));
  document.getElementById('devices').style.height = panel + 'px';
  document.getElementById('frame').style.paddingTop = top + 'px';
  pad.style.height = (plan.side ? panel : tray_c) + 'px';
  keys_place(pad, plan.step, plan.side ? side_keys(plan.step, bw, panel, plan.short) : tray_keys(plan.step, bw), snap);
  // the Station stands on the Companion's bottom line and may rise to the page's top margin above it
  return fixed ? panel : Math.max(panel, top + panel - GAP);
}

// The Station's panel (the live page's two forms of it): its whole 1024 x 600 face, never cropped, panned or stretched, scaled down
// uniformly where it must, with the Station's own key tray: under the face in the Companion's panel width (a window taller than wide),
// or a key column each side of it (a wide window). cap: the tallest the panel may be, the Companion's panel or the room above its bottom line. -> { zoom, panel: [w, h],
// face: [x, y, h] (its width is FACE_W * zoom), tray: [x, y, w, h], step, keys }
function station_plan(bw, cap) {
  if (window.innerWidth <= window.innerHeight) {
    // a tablet held upright: the panel is as wide as the window allows (a phone keeps the Companion's width)
    const wide = window.innerWidth >= GROW_MIN_W ? Math.max(bw, window.innerWidth - 2 * SIDE_PHONE) : bw;
    const step = pick_a(wide);
    const tray_s = tray_h(step, true);
    const zoom = snap64(Math.max(1 / 16, Math.min(wide > bw ? Infinity : 1, (wide - 2 * EDGE) / FACE_W, (cap - EDGE - tray_s) / FACE_H)));
    const face_h = fit_up(FACE_H * zoom);
    const pw = wide > bw ? Math.max(bw, Math.ceil(FACE_W * zoom) + 2 * EDGE) : bw;
    const face_x = fit_pos((pw - FACE_W * zoom) / 2);
    return {
      zoom, panel: [pw, EDGE + face_h + tray_s], face: [face_x, EDGE, face_h], tray: [0, EDGE + face_h, pw, tray_s],
      step, keys: tray_keys(step, pw, true)
    };
  }
  const step = STEPS_WIDE;
  const short = window.matchMedia(SHORT).matches;
  const cols = side_cols(step, short);
  const edge = edge_of(short);
  const side = short ? SIDE_SHORT : window.innerWidth >= FACE_W ? SIDE_LAPTOP : SIDE_PHONE;
  const by_width = (window.innerWidth - 2 * side - cols.left - cols.right) / FACE_W;
  const room = short ? window.innerHeight - BAR_SHORT - 2 * SHORT_GAP : cap;
  const zoom = snap64(Math.max(1 / 16, Math.min(by_width, (room - 2 * edge) / FACE_H)));
  const face_h = fit_up(FACE_H * zoom);
  const panel = [cols.left + FACE_W * zoom + cols.right, Math.max(face_h, side_h(step, short)) + 2 * edge];
  return {
    zoom, panel, face: [cols.left, fit_pos((panel[1] - face_h) / 2), face_h], tray: [0, 0, panel[0], panel[1]], step,
    keys: side_keys(step, panel[0], panel[1], short)
  };
}

function station_place(bw, cap, snap) {
  const plan = station_plan(bw, cap);
  const view = document.getElementById('station-view');
  view.style.width = plan.panel[0] + 'px';
  view.style.height = plan.panel[1] + 'px';
  const face = document.getElementById('st-window');
  face.style.cssText =
    'left:' + plan.face[0] + 'px;top:' + plan.face[1] + 'px;width:' + FACE_W * plan.zoom + 'px;height:' + plan.face[2] + 'px';
  const pad = document.getElementById('st-pad');
  pad.style.cssText = 'left:' + plan.tray[0] + 'px;top:' + plan.tray[1] + 'px;width:' + plan.tray[2] + 'px;height:' + plan.tray[3] + 'px';
  keys_place(pad, plan.step, plan.keys, snap);
  document.getElementById('companion-view').style.width = bw + 'px';
  last = { zoom: plan.zoom };
}

export function fit_open() {
  frame_fit();
  window.addEventListener('resize', frame_fit);
}
