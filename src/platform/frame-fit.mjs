// How the page's frame is sized to the window, as the live page sizes its own (play/src/layout.mjs, the phone held upright): the panels are
// the window's width less 24 each side (at most 402), the keys' step is the largest that fits (frame-plan.mjs), the Companion's screen is
// drawn at the scale that fits the panel's width, or the window's height where that is less, in whole device pixels (1/64 of one at the
// finest). The Companion's panel and the dock row hang as one group centred between the bar and the build line; the Station's panel ends on
// the Companion's line, its window as tall as is left under the bar (and the asleep note) above its keys, panned over the face where it is
// shorter. Not C-shaped, never ported (the device has its own screen).
import { pick_a, tray_h, EDGE } from './frame-plan.mjs';
import { keys_place } from './station-keys.mjs';

const SCREEN_W = 450;
const SCREEN_H = 600;
const FACE_H = 600;
// the widest upright window the form is built for (450 wide): the laptop and sideways forms of the live page are not built
const PANEL_MAX = 402;
const GAP = 16;
const DOCK_H = 44;
const NOTE_H = 56;
const BAR = 52;
const FOOT = 40;          // the build line's block: 12 above, 12 of text, 16 below
const ZOOM = 0.6;
const NARROW_W = 530;     // the Station's window is this many face px wide (play/src/layout.mjs NARROW_W)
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

// The Station's zoom (CSS px per face px) at this screen's pixel density.
export function fit_zoom() {
  return snap64(ZOOM);
}

// The Station's frame hears the window it has: fn({ zoom, w, h, view_h }), view_h the window's height in face px.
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
  const tray_c = tray_h(false, step);
  const zone = window.innerHeight - BAR - FOOT;
  const scale = harness ? 1 : scale_get(bw, (zone - 3 * GAP - DOCK_H - EDGE - tray_c - 1e-6) / SCREEN_H);
  // raw: the live page centres the group by the panel before its whole-pixel rounding
  const plan = { bw, step, scale, tray_c, tray_s: tray_h(true, step), zone, raw: EDGE + SCREEN_H * scale + tray_c };
  document.documentElement.style.setProperty('--col-w', bw + 'px');
  const snap = { pos: fit_pos, up: fit_up };
  const top = companion_place(plan, snap);
  station_place(plan, top, snap);
  for (const fn of listeners) fn(last);
}

// The Companion's screen, its panel and its pad. Returns the page's top padding that centres the group.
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
  keys_place(pad, false, plan.step, bw, snap);
  return top;
}

// The Station's window: what is left above its keys under the bar (and the asleep note), at most the screen at the zoom; its tray.
function station_place(plan, top, snap) {
  const { bw, tray_s } = plan;
  const view = document.getElementById('station-view');
  const asleep = view.dataset.asleep === '1';
  const zoom = fit_zoom();
  const top_min = BAR + GAP + (asleep ? NOTE_H + GAP : 0);
  const sh = Math.max(0, Math.min(FACE_H * zoom, Math.floor(BAR + top + plan.raw - tray_s - EDGE - top_min)));
  const st_tray = document.getElementById('st-tray');
  st_tray.style.width = bw + 'px';
  st_tray.style.height = tray_s + 'px';
  keys_place(st_tray, true, plan.step, bw, snap);
  for (const id of ['companion-view', 'station-view', 'asleep']) document.getElementById(id).style.width = bw + 'px';
  const win = document.getElementById('st-window');
  win.style.width = NARROW_W * zoom + 'px';
  win.style.height = fit_up(sh) + 'px';
  last = { zoom, view_h: Math.floor(sh / zoom + 1e-6) };
}

export function fit_open() {
  frame_fit();
  window.addEventListener('resize', frame_fit);
}
