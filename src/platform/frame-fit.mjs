// How the page's frame is sized to the window, as the live page sizes its own (play/src/layout.mjs, the phone held upright): the panels are
// the window's width less 24 each side (at most 402), the keys' step is the largest that fits (frame-plan.mjs), the Companion's screen is
// drawn at the scale that fits the panel's width, or the window's height where that is less, in whole device pixels (1/64 of one at the
// finest). The Companion's panel and the dock row hang as one group centred between the bar and the build line; the Station's panel, with
// its own keys, stands on the Companion's line (station_place). Not C-shaped, never ported (the device has its own screen).
import { pick_a, tray_h, tray_keys, side_cols, side_h, side_keys, EDGE } from './frame-plan.mjs';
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
const DOCK_H = 44;
const BAR = 52;
const SHORT_GAP = 8;      // a short landscape window: the Station's panel stands this far under the bar and above the window's foot
const FOOT = 40;          // the build line's block: 12 above, 12 of text, 16 below
// a short landscape window (a phone held sideways): index.html's bar row and this plan read the same query
const SHORT = '(orientation: landscape) and (max-height: 500px)';
const listeners = [];
let last = null;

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

export function frame_fit() {
  // A test harness's page (tools/serve-pair.mjs marks it) keeps the Companion's screen 450 x 600 on the page, one pixel to a pixel, in a
  // panel wide enough for it: the stills of `#screen` are compared with the reference's.
  const harness = document.documentElement.dataset.harness === '1';
  const bw = harness ? SCREEN_W + 2 * EDGE : Math.min(PANEL_MAX, window.innerWidth - 48);
  const step = pick_a(bw);
  const tray_c = tray_h(step);
  const zone = window.innerHeight - BAR - FOOT;
  const scale = harness ? 1 : scale_get(bw, (zone - 3 * GAP - DOCK_H - EDGE - tray_c - 1e-6) / SCREEN_H);
  // raw: the live page centres the group by the panel before its whole-pixel rounding
  const plan = { bw, step, scale, tray_c, zone, raw: EDGE + SCREEN_H * scale + tray_c };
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
  const co = document.getElementById('co-window');
  co.style.height = fit_up(SCREEN_H * scale) + 'px';
  co.style.width = sw + 'px';
  co.style.marginLeft = fit_pos((bw - sw) / 2) + 'px';
  const panel = EDGE + fit_up(SCREEN_H * scale) + tray_c;
  // a short landscape window: the dock row is in the bar, so the panels stand a little under it, the Station's as tall as the window allows
  const top = window.matchMedia(SHORT).matches ? SHORT_GAP : Math.max(0, Math.floor((plan.zone - (plan.raw + GAP + DOCK_H)) / 2));
  document.getElementById('devices').style.height = panel + 'px';
  document.getElementById('frame').style.paddingTop = top + 'px';
  const pad = document.getElementById('pad');
  pad.style.width = bw + 'px';
  pad.style.height = tray_c + 'px';
  keys_place(pad, plan.step, tray_keys(plan.step, bw), snap);
  return panel;
}

// The Station's panel (the live page's two forms of it): its whole 1024 x 600 face, never cropped, panned or stretched, scaled down
// uniformly where it must, with the Station's own key tray: under the face in the Companion's panel width (a window taller than wide),
// or a key column each side of it (a wide window). cap: the tallest the panel may be, the Companion's. -> { zoom, panel: [w, h],
// face: [x, y, h] (its width is FACE_W * zoom), tray: [x, y, w, h], step, keys }
function station_plan(bw, cap) {
  if (window.innerWidth <= window.innerHeight) {
    const step = pick_a(bw);
    const tray_s = tray_h(step, true);
    const zoom = snap64(Math.max(1 / 16, Math.min(1, (bw - 2 * EDGE) / FACE_W, (cap - EDGE - tray_s) / FACE_H)));
    const face_h = fit_up(FACE_H * zoom);
    const face_x = fit_pos((bw - FACE_W * zoom) / 2);
    return {
      zoom, panel: [bw, EDGE + face_h + tray_s], face: [face_x, EDGE, face_h], tray: [0, EDGE + face_h, bw, tray_s],
      step, keys: tray_keys(step, bw, true)
    };
  }
  const step = STEPS_WIDE;
  const cols = side_cols(step);
  const side = window.innerWidth >= FACE_W ? SIDE_LAPTOP : SIDE_PHONE;
  const by_width = (window.innerWidth - 2 * side - cols.left - cols.right) / FACE_W;
  const room = window.matchMedia(SHORT).matches ? window.innerHeight - BAR - 2 * SHORT_GAP : cap;
  const zoom = snap64(Math.max(1 / 16, Math.min(1, by_width, (room - 2 * EDGE) / FACE_H)));
  const face_h = fit_up(FACE_H * zoom);
  const panel = [cols.left + FACE_W * zoom + cols.right, Math.max(face_h, side_h(step)) + 2 * EDGE];
  return {
    zoom, panel, face: [cols.left, fit_pos((panel[1] - face_h) / 2), face_h], tray: [0, 0, panel[0], panel[1]], step,
    keys: side_keys(step, panel[0], panel[1])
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
  for (const id of ['companion-view', 'asleep']) document.getElementById(id).style.width = bw + 'px';
  last = { zoom: plan.zoom };
}

export function fit_open() {
  frame_fit();
  window.addEventListener('resize', frame_fit);
}
