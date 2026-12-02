// The failure screens, as the reference's drawKept and drawLoadFailed and its actReadOnly: a load that failed (✓ reloads), a save from a newer page (✓ reloads; the save is never touched) and a save that cannot be
// shown (✓ arms, ✓ again keeps the old bytes aside and starts a new world). A key that is not ✓ shakes the lines and clears the arm. The save itself is the caller's: this holds what the screen says and what a key means.
import { COL_BONE, COL_AMBER } from './parts.mjs';
import { face_set } from './boot-face.mjs';
import { small_w } from './boot-small.mjs';
import { breakLines, buildTag } from './boot-break.mjs';
import { KEPT_TEXT, LOAD_FAILED } from './boot-words.mjs';

export const FAIL_NONE = 0;
export const FAIL_RELOAD = 1;       // ✓ reloads the page
export const FAIL_NEW = 2;          // the second ✓ on a broken save: keep it aside, start a new world

const KIND_NEWER = 0;
const KIND_BROKEN = 1;
const KIND_LOAD = 2;
const LINE_Y = 289;
const ARMED_Y = 311;
const BUILD_Y = 333;
const DETAIL_Y = 313;
const DETAIL_STEP = 10;
const DETAIL_ROOM = 420;
const SHAKE_MS = 160;
const SHAKE_STEP = 40;

const fail = { kind: -1, armed: 0, bump: -1e9, build: null, lead: '', why: '', dx: 0 };

function kept_show() {
  const broken = fail.kind === KIND_BROKEN;
  const lines = [{ text: broken ? KEPT_TEXT.broken : KEPT_TEXT.newer, y: LINE_Y, colour: COL_BONE }];
  if (fail.armed === 1) lines.push({ text: KEPT_TEXT.armed, y: ARMED_Y, colour: COL_AMBER });
  face_set({
    lines, small: broken ? [{ text: buildTag(fail.build), y: BUILD_Y }] : [], pips: -1, dx: fail.dx,
    ok: broken ? (fail.armed === 1 ? KEPT_TEXT.confirm : KEPT_TEXT.start) : KEPT_TEXT.reload,
  });
}

function load_show() {
  const out = breakLines({ lead: fail.lead, why: fail.why, build: fail.build, measure: small_w, maxW: DETAIL_ROOM, maxLines: 2 });
  face_set({
    lines: [{ text: LOAD_FAILED.line, y: LINE_Y, colour: COL_BONE }],
    small: out.lines.map((text, i) => ({ text, y: DETAIL_Y + i * DETAIL_STEP })), pips: -1, dx: fail.dx, ok: LOAD_FAILED.button,
  });
}

function show() {
  if (fail.kind === KIND_LOAD) load_show(); else kept_show();
}

// A save from a newer page: kept as stored. build: { short } or null (the page's build, "local" when it has none).
export function fail_newer(build) {
  Object.assign(fail, { kind: KIND_NEWER, armed: 0, bump: -1e9, build, dx: 0 });
  show();
}

// A save that cannot be shown: kept as stored, a new world only on a second ✓.
export function fail_broken(build) {
  Object.assign(fail, { kind: KIND_BROKEN, armed: 0, bump: -1e9, build, dx: 0 });
  show();
}

// The land did not load: the part, why and the build, one way on.
export function fail_load(lead, why, build) {
  Object.assign(fail, { kind: KIND_LOAD, armed: 0, bump: -1e9, build, lead, why, dx: 0 });
  show();
}

export function fail_is_on() {
  return fail.kind >= 0 ? 1 : 0;
}

// The screen is done with (a new world starts).
export function fail_close() {
  fail.kind = -1;
  fail.armed = 0;
}

// A refused press: the lines shake and the arm is cleared (a new world was not started).
export function fail_refuse(now) {
  fail.armed = 0;
  fail.bump = now;
  show();
}

// One press while the screen is on: ✓ is the action (a newer save or a load that failed reloads, a broken save arms and then asks the caller to keep it aside and begin again), any other key is refused.
export function fail_key(confirm, now) {
  if (confirm === 0) { fail_refuse(now); return FAIL_NONE; }
  if (fail.kind !== KIND_BROKEN) return FAIL_RELOAD;
  if (fail.armed === 0) {
    fail.armed = 1;
    show();
    return FAIL_NONE;
  }
  return FAIL_NEW;
}

// Each frame: a refused press shakes the lines for 160 ms (not under reduced motion), one pixel either side every 40 ms.
export function fail_frame(now, reduced) {
  if (fail.kind < 0) return;
  const t = now - fail.bump;
  const dx = t < SHAKE_MS && reduced === 0 ? (Math.floor(t / SHAKE_STEP) % 2 === 1 ? 1 : -1) : 0;
  if (dx === fail.dx) return;
  fail.dx = dx;
  show();
}
