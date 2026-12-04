// How the page's frame is sized to the window, as the live page sizes its own (play/src/layout.mjs, the phone held upright): the panels are
// the window's width less 24 each side (at most 402), the keys' step is the largest that fits (frame-plan.mjs), the Companion's screen is
// drawn at the scale that fits the panel's width, or the window's height where that is less, in whole device pixels (1/64 of one at the
// finest). The Companion's panel and the dock row hang as one group centred between the bar and the build line; the Station's face stands on
// the Companion's line, in a frame of its own (station_place). Not C-shaped, never ported (the device has its own screen).
import { pick_a, tray_h, EDGE } from './frame-plan.mjs';
import { keys_place } from './station-keys.mjs';

const SCREEN_W = 450;
const SCREEN_H = 600;
const FACE_W = 1024;      // the Station's face: its own landscape size
const FACE_H = 600;
// the widest upright window the form is built for (450 wide): the laptop and sideways forms of the live page are not built
const PANEL_MAX = 402;
const GAP = 16;
const DOCK_H = 44;
const BAR = 52;
const FOOT = 40;          // the build line's block: 12 above, 12 of text, 16 below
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
  companion_place(plan, { pos: fit_pos, up: fit_up });
  station_place(bw);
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
  const top = Math.max(0, Math.floor((plan.zone - (plan.raw + GAP + DOCK_H)) / 2));
  document.getElementById('devices').style.height = panel + 'px';
  document.getElementById('frame').style.paddingTop = top + 'px';
  const pad = document.getElementById('pad');
  pad.style.width = bw + 'px';
  pad.style.height = tray_c + 'px';
  keys_place(pad, plan.step, bw, snap);
}

// The Station is its own device, not the Companion's: its whole 1024 x 600 face at 1x where the window is wide enough, scaled down
// uniformly to the window's width less 12 each side where it is not; never cropped, panned or stretched. Nothing stands round it.
function station_place(bw) {
  const zoom = snap64(Math.min(1, (window.innerWidth - 2 * EDGE) / FACE_W));
  const view = document.getElementById('station-view');
  view.style.width = FACE_W * zoom + 'px';
  view.style.height = fit_up(FACE_H * zoom) + 'px';
  for (const id of ['companion-view', 'asleep']) document.getElementById(id).style.width = bw + 'px';
  last = { zoom };
}

export function fit_open() {
  frame_fit();
  window.addEventListener('resize', frame_fit);
}
