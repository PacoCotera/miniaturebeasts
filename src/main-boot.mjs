// The screens outside the game and what a key does on each, kept out of main.mjs: the wait while the files load (a ✓ that reloads once
// it has gone on 10 s), the failure screens (a load that failed, a newer save, a save that cannot be shown) and the notice that comes
// over the game after a file of his is opened. The saves are never lost: a save that cannot be shown stays where it is until he has
// chosen a new world twice, and is then copied whole under a key of its own (never over an older one) before the slot is emptied.
// hooks: { new_world() starts a new game (a promise of the failure record, code LOAD_OK when it is on) }.
import { face_build, face_enter, face_leave } from './ui/boot-face.mjs';
import { boot_pips, boot_wait, boot_notice } from './ui/boot.mjs';
import { fail_newer, fail_broken, fail_load, fail_close, fail_refuse, fail_key, fail_frame, FAIL_RELOAD, FAIL_NEW } from './ui/fail.mjs';
import { LOAD_FAILED } from './data/boot-words.mjs';
import { type_wrap } from './ui/type.mjs';
import { screen_game } from './ui/screen.mjs';
import { ACT_CONFIRM } from './data/codes.mjs';
import { load_why, load_part_name } from './main-load.mjs';
import { LOAD_OK, LOAD_FILE_PARTS } from './data/load.mjs';
import {
  platform_image, platform_store_get, platform_store_set, platform_store_remove, platform_wall, platform_reload, platform_stage,
  platform_now, platform_reduced_motion
} from './platform/browser.mjs';

// a save that could not be shown, copied whole: one key a move, an older one is never replaced
const KEPT_KEY = 'mbrw-companion-save-kept';
const WAIT_LONG_MS = 10000;
const NOTICE_ROOM = 420;
const NOTICE_LINES = 6;

const STAGE_WAIT = 0;
const STAGE_FAIL = 1;
const STAGE_NOTICE = 2;
const STAGE_GAME = 3;
const NAMES = ['wait', 'fail', 'notice', 'game'];

const boot = { stage: STAGE_WAIT, at: 0, pips: 0, long: 0, build: null, hooks: null, key: '' };

function stage_set(stage) {
  boot.stage = stage;
  platform_stage(NAMES[stage]);
}

// The face is built and the wait is up; the files are read from now on. module: the LVGL module.
export function boot_open(module, hooks) {
  boot.hooks = hooks;
  boot.at = platform_now();
  face_build((width, height, bgra) => platform_image(module, width, height, bgra));
  boot_wait(0, '');
  stage_set(STAGE_WAIT);
}

export function boot_build_set(build) {
  boot.build = build;
}

// The pips follow the files read (never back, never all ten while the wait is on).
export function boot_progress(prog) {
  if (boot.stage !== STAGE_WAIT) return;
  const lit = Math.max(boot.pips, boot_pips(prog.done, LOAD_FILE_PARTS));
  if (lit === boot.pips) return;
  boot.pips = lit;
  boot_wait(lit, boot.long === 1 ? LOAD_FAILED.button : '');
}

// A walk has come to land the page has not read yet: the wait ("The Probe is reading the land") comes over the game until the place is
// in (boot_land_done) or its file did not come (boot_failed).
export function boot_land_wait() {
  boot.at = platform_now();
  boot.long = 0;
  boot_wait(boot.pips, '');
  face_enter();
  stage_set(STAGE_WAIT);
}

// The land is in: the game is on screen again.
export function boot_land_done() {
  face_leave(screen_game());
  stage_set(STAGE_GAME);
}

// 1 while one of these screens is up (the game's keys, the hold of Call and the walk are not to run).
export function boot_active() {
  return boot.stage === STAGE_GAME ? 0 : 1;
}

// The game is on screen: the wait is over.
export function boot_game_on() {
  stage_set(STAGE_GAME);
}

// A load failed: its part and why, as the reference's detail line. fail: the failure record of main-load.mjs.
export function boot_failed(fail) {
  fail_load(load_part_name(fail), load_why(fail), boot.build);
  stage_set(STAGE_FAIL);
}

export function boot_newer() {
  fail_newer(boot.build);
  stage_set(STAGE_FAIL);
}

export function boot_broken(key) {
  boot.key = key;
  fail_broken(boot.build);
  stage_set(STAGE_FAIL);
}

// The words of a notice over the game: lines wrapped to the room (the words are the page's own), ✓ says Explore.
export function boot_say(text) {
  boot_notice(type_wrap(text, NOTICE_ROOM, NOTICE_LINES));
  face_enter();
  stage_set(STAGE_NOTICE);
}

// The release's own notice, in the reference's words.
export function boot_reset_notice() {
  boot_notice(null);
  face_enter();
  stage_set(STAGE_NOTICE);
}

// The save that cannot be shown is copied whole under its own key and the slot emptied; 1 when that was done, 0 when nothing was changed.
function keep_aside() {
  const text = platform_store_get(boot.key);
  if (text === null) return 1;
  let at = platform_wall();
  while (platform_store_get(KEPT_KEY + '-' + at) !== null) at += 1;
  const copy = KEPT_KEY + '-' + at;
  if (platform_store_set(copy, text) === 0 || platform_store_get(copy) !== text) return 0;
  platform_store_remove(boot.key);
  return platform_store_get(boot.key) === null ? 1 : 0;
}

function fail_press(action) {
  const now = platform_now();
  const what = fail_key(action === ACT_CONFIRM ? 1 : 0, now);
  if (what === FAIL_RELOAD) platform_reload();
  if (what !== FAIL_NEW) return;
  if (keep_aside() === 0) { fail_refuse(now); return; }
  fail_close();
  stage_set(STAGE_WAIT);
  boot.at = platform_now();
  boot.long = 0;
  boot_wait(boot.pips, '');
  boot.hooks.new_world().then((fail) => { if (fail.code !== LOAD_OK) boot_failed(fail); });
}

// A key while a screen of this file is up: 1 when it took it (every key does, but while the game is on), 0 when the game's own keys
// are to run.
export function boot_press(action) {
  if (boot.stage === STAGE_GAME) return 0;
  if (boot.stage === STAGE_WAIT) {
    if (boot.long === 1 && action === ACT_CONFIRM) platform_reload();
  } else if (boot.stage === STAGE_FAIL) fail_press(action);
  else if (action === ACT_CONFIRM) {
    face_leave(screen_game());
    stage_set(STAGE_GAME);
  }
  return 1;
}

// Each frame: a refused press shakes, and a wait that has gone on 10 s answers ✓ with a reload.
export function boot_frame(now) {
  fail_frame(now, platform_reduced_motion());
  if (boot.stage === STAGE_WAIT && boot.long === 0 && now - boot.at > WAIT_LONG_MS) {
    boot.long = 1;
    boot_wait(boot.pips, LOAD_FAILED.button);
  }
}
