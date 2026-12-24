// Your land's keys (land-build-2c): the Pods page state `land` (views/yourland-props.mjs). The Vivarium's "Your land" row opens it;
// ← returns to the Vivarium as it was (goScreen resets the wall on entry, so it is put back as her page does, intents/pods.mjs
// leavePage). The pad moves the ring (pods.landRing, a mibi id), a finger on a mibi rings her (a place several share: the next one
// there); ✓ (or a second tap on her) opens the close view on her (followTick: she walks, the camera follows); ✓ there opens her
// diary beside her (pods.diary = { first (the row at the top), max }; the stage is carried left so she stays in view, holdCam) and ✓ again
// closes it; the green key there opens her card, the list's own (the Vivarium's wall filtered to the land, her card up with the ring on
// Bring back, seeHer); that card's Bring back returns here (viv.landReturn holds the room the land was opened from, intents/vivarium.mjs).
import {
  landSeed, landPatchOf, walkNext, joinPatch, freePlaces, dryNear, LANDMARKS, landmarkWaiting, setLandmark, spotWhere,
} from "../land.mjs";
import { landPatch } from "../land-files.mjs";
import * as S from "../state.mjs";
import { openLandCard } from "./vivarium.mjs";
import { openLandNamer } from "./namer.mjs";
import {
  landMibis, waitingOf, byLand, standsOf, ringedOf, ringStep, ringAround, ringTap, groundAt, ratioOf, settleOthers,
} from "../views/yourland-props.mjs";
import { asleepIds } from "../views/land-sleep.mjs";
import { watchSaid } from "./habitat.mjs";
import { filledLine } from "../views/diary-lines.mjs";
import { enterPlace, placeAt, restShift, herPoint } from "../land-stand.mjs";
import { MasterPending } from "../../../ui/assets.mjs";
const podsOf = (host) => host.ui.pods;
const zoneOf = (host) => host.specs.pods.regions.page.land;
// Who is asleep now by the Station time (views/land-sleep.mjs asleepIds): { <id>: true }; nobody while there is no clock.
const asleepNow = (host) => (host.time ? asleepIds(host.st, host.settings, host.time(), host.specs.vivarium?.rules?.rest) : {});
export const mibisHere = (host) => landMibis(host.st, zoneOf(host), asleepNow(host));   // every mibi on the land, patch by patch
const patchOf = (host, follow) => follow.patch ?? landPatchOf(landSeed(host.st));

export function openLand(host, back = null) {
  const pods = podsOf(host);
  Object.assign(pods, {
    view: "land", follow: null, diary: null, page: null, only: null, arrival: null, pageBack: null, landBack: back ?? { ...host.ui.viv },
    waits: false,
    offer: waitingOf(host.st),   // a kind is home with no patch of its own: the whole view draws back and offers one
    place: 0,                    // which of the free places is ringed
    landmark: null,              // the ask for a landmark ({ patch, at }), after any patch offer
  });
  // the first time its whole view opens with someone living there: the namer asks its name, once; a landmark is asked the next time
  const naming = !host.st.landAsked && S.tuckedAway(host.st).length;
  if (!pods.offer && !naming) askLandmark(host, pods);
  delete host.ui.viv.landReturn;
  host.goto("pods");
  if (naming) openLandNamer(host);
}

function leave(host) {
  const pods = podsOf(host), back = pods.landBack;
  pods.view = "nursery"; pods.offer = null; pods.landBack = null; pods.follow = null; pods.diary = null; host.goto("vivarium");
  return back;
}

// --- following her (land-follow-1): the close view. pods.follow = { id, x, y (her tile, fractions on the way), moving, flip,
// phase (ms), path, pause (ms left), count } lives only while the view is open: nothing of where she walked is kept.
// followTick moves her at a fixed step.
const STEP_MS = 100, SPEED = 1.1, PAUSE = [1500, 3500], clockOf = new WeakMap();   // tiles a second; a pause at each place
const hashOf = (n) => {
  let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
  return (h ^ (h >>> 12)) >>> 0;
};
const pauseFor = (seed) => PAUSE[0] + hashOf(seed) % (PAUSE[1] - PAUSE[0]);

export function startFollow(host, mibi) {
  const [x, y] = mibi.tile.split(",").map(Number);
  const gs = S.tuckedAway(host.st).find((one) => one.id === mibi.id).gs >>> 0;
  const follow = {
    id: mibi.id, species: mibi.species, patch: mibi.patch, gs, x, y, moving: false, flip: mibi.flip, phase: 0, path: [],
    pause: pauseFor(mibi.id), count: 0,
  };
  follow.cls = groundAt(landPatch(mibi.patch, host.st), x, y);
  arrive(host, follow);
  Object.assign(podsOf(host), { landRing: mibi.id, follow, waits: false });
  if (podsOf(host).diary) { podsOf(host).diary.first = 0; holdCam(host, follow); }   // her diary stays open on the next one: from its top
}

// With her diary open the stage is carried left just far enough to keep her in the part the panel leaves (the spec's `keep`, px from the
// stage's left); it moves only when she walks out of that part, and never past the painted place's end.
function holdCam(host, follow) {
  const tag = zoneOf(host).close.diary, [low, high] = tag.keep, at = herPoint(zoneOf(host), follow, follow.ratio).x;
  let cam = follow.cam ?? 0;
  if (at - cam > high) cam = at - high; else if (at - cam < low) cam = at - low;
  follow.cam = Math.max(0, Math.min(tag.cam.max, Math.round(cam)));
}

// A place opens round her: she enters (from a side, at a depth, or in the middle) and the others settle clear of her.
function arrive(host, follow, from = null, depth = 0.5) {
  const zone = zoneOf(host);
  enterPlace(zone, follow, from, depth);
  settle(host, follow);
}

// The others settle round her. One whose picture is not in yet (MasterPending: its ink box is measured from the picture) is left out and
// follow.waiting holds the throw: followTick passes it to the loop, which fetches the file, and settles again each frame until it is in.
function settle(host, follow) {
  follow.others = []; follow.waiting = null;
  const who = { ratios: ratioOf(host.st, host.settings), asleep: asleepNow(host) };
  try { settleOthers(host.st, patchOf(host, follow), zoneOf(host), follow, who); }
  catch (pending) { if (!(pending instanceof MasterPending)) throw pending; follow.waiting = pending; }
}

// Her way to rest: the walk's end tile may lie on another figure, so her end point is the nearest free spot and the shift to it grows
// along the way (leg: tiles in all, tiles done, the shift she began with, the shift she ends with): she never jumps and never rests on one.
function planLeg(host, follow) {
  const points = [[follow.x, follow.y], ...follow.path], last = points[points.length - 1];
  const total = points.slice(1).reduce((sum, [x, y], at) => sum + Math.hypot(x - points[at][0], y - points[at][1]), 0);
  follow.leg = { total, done: 0, from: { ...follow.off }, to: restShift(zoneOf(host), follow, last) };
}

// The shift now: the way done so far between the shift she began the leg with and the one she ends it with.
function easeOff(follow) {
  const leg = follow.leg; if (!leg) return;
  const at = leg.total && follow.path.length ? Math.min(1, leg.done / leg.total) : 1;
  follow.off = { x: leg.from.x + (leg.to.x - leg.from.x) * at, y: leg.from.y + (leg.to.y - leg.from.y) * at };
}

// She stands still: when the pause is over she picks the next place; false while she waits or has nowhere to go.
function pickWalk(host, follow) {
  follow.moving = false;
  if ((follow.pause -= STEP_MS) > 0) return false;
  const patch = landPatch(patchOf(host, follow), host.st);
  const next = walkNext(patch, follow.species, follow.gs, [Math.round(follow.x), Math.round(follow.y)], follow.count++);
  if (!next) { follow.pause = PAUSE[1]; return false; }
  follow.path = next.path; follow.moving = true; follow.phase = 0;
  planLeg(host, follow);
  return true;
}

// One whole step along her path: `reach` tiles she can still go.
function walkAlong(follow, reach) {
  while (reach > 0 && follow.path.length) {
    const [tx, ty] = follow.path[0], dx = tx - follow.x, dy = ty - follow.y, far = Math.hypot(dx, dy);
    if (dx) follow.flip = dx < 0;
    if (far <= reach) { follow.x = tx; follow.y = ty; reach -= far; follow.path.shift(); if (follow.leg) follow.leg.done += far; continue; }
    follow.x += (dx / far) * reach; follow.y += (dy / far) * reach; if (follow.leg) follow.leg.done += reach; reach = 0;
  }
}

// She is asleep (the rule that stops the counting): she does not walk. She lies where she stood, on the nearest dry tile when that was
// shallow water, and the pause to her next walk starts again when she wakes.
function lieDown(host, follow) {
  follow.moving = false; follow.path = []; follow.leg = null; follow.pause = Math.max(follow.pause, PAUSE[0]);
  const patch = landPatch(patchOf(host, follow), host.st), at = [Math.round(follow.x), Math.round(follow.y)];
  const [x, y] = dryNear(patch, follow.species, at);
  if (x === at[0] && y === at[1]) return;
  const before = placeAt(zoneOf(host), follow, follow.x, follow.y);
  follow.x = x; follow.y = y; follow.cls = groundAt(patch, x, y);
  arrive(host, follow, null, before.depth);
  host.play({ kind: "dither", target: "stage", ms: 180, hold: 0 });
}

function stepFollow(host, follow) {
  follow.phase += STEP_MS;
  const mibi = S.mibiById(host.st, follow.id);
  if (mibi && asleepOnLand(host, mibi)) { lieDown(host, follow); return; }
  if (!follow.path.length && !pickWalk(host, follow)) return;
  const before = placeAt(zoneOf(host), follow, follow.x, follow.y);
  walkAlong(follow, (SPEED * STEP_MS) / 1000);
  const ground = groundAt(landPatch(patchOf(host, follow), host.st), follow.x, follow.y);
  if (ground !== follow.cls) {   // the ground changed: the next painting, the dither, and she comes in from the side she walked away from
    follow.cls = ground;
    arrive(host, follow, follow.flip ? "right" : "left", before.depth);
    planLeg(host, follow);
    host.play({ kind: "dither", target: "stage", ms: 180, hold: 0 });
  }
  easeOff(follow);
  if (!follow.path.length) follow.pause = pauseFor(follow.count * 977 + follow.gs);
}

// The close view is for watching her walk: while it is open the Station does not go to rest (core.mjs tick holds the idle clock).
export const closeHolds = (host) => host.ui.screen === "pods" && host.ui.pods?.view === "land" && !!host.ui.pods.follow;

// Watching her counts as watching her in a room (land-doings-1): the same clock, the same rule, the day's one paid watch shared.
// She is asleep by the Station time as in a room (restOf over the land's mibis) and then nothing is watched;
// a habit that needs a room's bed is not given here (S.ROOM_ONLY_HABITS).
export const asleepOnLand = (host, mibi) => !!asleepNow(host)[String(mibi.id)];
// Each full minute followed awake is one sighting, what one Greet in her room gives (S.pageSight): a chapter it fills is said in her line's
// place in the diary's own words, after the habit plate if both fall on the same minute (follow.then waits its turn).
function say(host, follow, text) {
  follow.said = { text, until: host.now() + zoneOf(host).close.line.saidMs };
}
// A done minute: one sighting, the habit's words, then each chapter that filled.
function minuteDone(host, follow, mibi, result) {
  const sight = S.pageSight(host.st, mibi), words = host.specs.pods.strings.nursery.land.diary;
  const near = (follow.others ?? []).map((one) => one.id);
  const where = spotWhere(host.st, patchOf(host, follow), follow.x, follow.y);
  const own = S.landOwn(host.st, mibi, { ground: follow.cls, ...where }, near);   // the land's own two lines
  if (result.earned || result.habit || sight.ok || own) host.save();
  const lines = [watchSaid(host, mibi, result), ...sight.filled.map((id) => filledLine(mibi, id, words))].filter(Boolean);
  if (!lines.length) return;
  follow.then = lines.slice(1); say(host, follow, lines[0]);
}
function watchHer(host, follow, dt) {
  if (follow.then?.length && !(follow.said && host.now() < follow.said.until)) say(host, follow, follow.then.shift());
  const mibi = S.mibiById(host.st, follow.id); if (!mibi || asleepOnLand(host, mibi)) return;
  const result = S.landWatch(host.st, host.sv, mibi, dt, host.settings);
  if (result.done) minuteDone(host, follow, mibi, result);
}

// Called every frame by the host (core.mjs tick): the walk goes on in whole steps, so what she does does not depend on the frame rate.
export function followTick(host, dt) {
  const pods = host.ui?.pods; if (!pods?.follow || pods.view !== "land") return;
  watchHer(host, pods.follow, dt);
  walkTick(host, pods, dt);
}
// Her walk alone, on the pods state it is given (the Station's rest on the land has its own: land-rest.mjs, where nobody is watched).
export function walkTick(host, pods, dt) {
  if (pods.follow.waiting) settle(host, pods.follow);
  const owed = (clockOf.get(pods) ?? 0) + Math.min(dt, 500);
  let left = owed; while (left >= STEP_MS) { stepFollow(host, pods.follow); left -= STEP_MS; }
  clockOf.set(pods, left);
  if (pods.diary) holdCam(host, pods.follow);
  if (pods.follow?.waiting) throw pods.follow.waiting;   // core.mjs tick: holdMaster fetches the file
}

// The pad in the close view: ◀ ▶ go round the whole land (ringAround), and the one it reaches is followed.
function stepInView(host, pods, mibis, dir) {
  const to = ringAround(mibis, pods.follow.id, dir) ?? ringStep(mibis, pods.follow.id, dir);
  if (to != null) startFollow(host, mibis.find((one) => one.id === to));
}

// A finger on a mibi: the ring goes there; a second tap on her alone at her place opens the close view.
function touchMibi(host, pods, all, id) {
  const mibis = onPatch(all, pods.landRing);
  const ringed = ringedOf(mibis, pods.landRing);
  const alone = standsOf(mibis).find((one) => one.ids.includes(id))?.ids.length === 1;
  if (ringed?.id === id && alone) startFollow(host, ringed); else { pods.landRing = ringTap(mibis, ringed?.id, id); pods.waits = false; }
}

// The mibis on the patch the ringed one stands on: what the whole view shows.
const onPatch = (all, ring) => { const here = ringedOf(all, ring); return all.filter((one) => one.patch === here?.patch); };

// ✓ or a tap: a mibi touched is rung or followed; ✓ alone follows the ringed one, and ✓ in the close view opens her card.
function confirmLand(host, pods, mibis, target) {
  const touched = /^mibi\.(\d+)$/.exec(target ?? "");
  if (touched && pods.follow) {   // another mibi in view: follow that one
    const to = mibis.find((one) => one.id === +touched[1]);
    if (to) startFollow(host, to);
    return;
  }
  if (touched) { touchMibi(host, pods, mibis, +touched[1]); return; }
  const ringed = ringedOf(mibis, pods.landRing); if (!ringed) return;
  if (!pods.follow) { startFollow(host, ringed); return; }   // ✓ on the whole view follows her
  if (pods.diary) { closeDiary(pods); return; }   // ✓ in the close view opens her diary beside her, and again closes it
  pods.diary = { first: 0, max: 0 }; holdCam(host, pods.follow);
}

// Her diary closes and the stage is whole again.
function closeDiary(pods) { pods.diary = null; pods.follow.cam = 0; }

// The green key in the close view: her card, the list's own, with Bring back (carry.mjs "landcard").
export function seeHer(host) {
  const pods = podsOf(host), follow = pods.follow; if (!follow) return;
  const back = pods.landBack, viv = host.ui.viv, was = { ...viv };
  const card = { view: "wall", filter: "tucked", row0: 0, f: null, pick: null, last: follow.id, landReturn: back };
  // Her card's picture may not be in yet: the card throws MasterPending, and core.mjs presses this key again when the file is in.
  // That must find the close view as it was, so the card is asked for first and put back; only then does the view change.
  try { Object.assign(viv, card); openLandCard(host, follow.id); } finally { Object.assign(viv, was); }
  leave(host);
  Object.assign(viv, card);
  openLandCard(host, follow.id);
}

// The rows of her list move on to `first`, never before the first or past the last row that still fills the panel.
const moveDiary = (diary, first) => { diary.first = Math.max(0, Math.min(diary.max | 0, first)); };

// A finger dragging her diary (`scroll:<gesture>:<travel>`, px down from where it began): the rows follow it, a row to about 44 px.
function dragDiary(pods, verb) {
  const [, gesture, travel] = verb.split(":").map(Number), diary = pods.diary;
  if (diary.drag?.gesture !== gesture) diary.drag = { gesture, first: diary.first };
  moveDiary(diary, diary.drag.first + Math.round(-travel / 44));
}

// With her diary open it takes the keys that are its own: ← closes it, a finger drags its list, the pad's up and down move it.
// True when used.
const DIARY_STEPS = { "step:up": -1, "step:down": 1 };
function diaryKey(pods, verb) {
  if (verb === "back") closeDiary(pods);
  else if (verb?.startsWith("scroll:")) dragDiary(pods, verb);
  else if (DIARY_STEPS[verb]) moveDiary(pods.diary, pods.diary.first + DIARY_STEPS[verb]);
  else return false;
  return true;
}

// The offer (land-places-1): ← and → ring another of the free places (a tap on an outline rings it); ✓ "Join here" joins the patch at the
// ringed place for good and rings the first of the kind on it; ← "Not yet" joins nothing (the offer comes again the next time the land is
// opened: there is no free key for it on the whole view). Other keys do nothing.
function offerKey(host, pods, verb, target) {
  const free = freePlaces(host.st), at = Math.min(pods.place ?? 0, free.length - 1), touched = /^place\.(\d+)$/.exec(target ?? "");
  if (touched) { if (+touched[1] < free.length) pods.place = +touched[1]; return; }
  if (verb === "step:left" || verb === "step:right") pods.place = (at + (verb === "step:right" ? 1 : -1) + free.length) % free.length;
  else if (verb === "confirm") joinAt(host, pods, free[at].cell);
  else if (verb === "back") { pods.offer = null; pods.waits = true; }   // the foot says a patch waits until the ring first moves
}

// The ask for a landmark (land-landmark-1): the oldest patch whose ground has pieces and none picked; one ask at a time. ← and → ring
// another of its three (a tap on the place of one rings it); ✓ "Set it here" saves it with the patch for good; ← "Not yet" saves nothing
// (the ask comes again the next time the land is opened).
function askLandmark(host, pods) {
  const patch = landmarkWaiting(host.st);
  pods.landmark = patch ? { patch, at: 0 } : null;
}
function landmarkKey(host, pods, verb, target) {
  const ask = pods.landmark, choices = LANDMARKS[ask.patch], touched = /^mark\.(\d+)$/.exec(target ?? "");
  if (touched) { if (+touched[1] < choices.length) ask.at = +touched[1]; return; }
  if (verb === "step:left" || verb === "step:right") ask.at = (ask.at + (verb === "step:right" ? 1 : -1) + choices.length) % choices.length;
  else if (verb === "confirm") {
    setLandmark(host.st, ask.patch, choices[Math.min(ask.at, choices.length - 1)]); pods.landmark = null; host.save();
  }
  else if (verb === "back") pods.landmark = null;
}

// ✓ on the offer: the kind's patch joins at `cell` and the ring goes to the first of the kind on it.
function joinAt(host, pods, cell) {
  const kind = pods.offer; pods.offer = null;
  if (!joinPatch(host.st, kind, cell)) return;
  host.save();
  const mine = mibisHere(host).find((one) => one.species === kind);
  if (mine) pods.landRing = mine.id;
  askLandmark(host, pods);   // right after a patch joins: a landmark for its ground, if it has pieces
}

// The keys of the ask that is open (the patch offer, else the landmark ask); false when none is.
function askKeys(host, pods, verb, target) {
  if (pods.offer) offerKey(host, pods, verb, target); else if (pods.landmark) landmarkKey(host, pods, verb, target); else return false;
  return true;
}

export function landIntent(host, target, verb) {
  const pods = podsOf(host);
  if (askKeys(host, pods, verb, target)) return;
  if (pods.diary && diaryKey(pods, verb)) return;
  if (verb === "back" && pods.follow) { pods.follow = null; return; }   // ← from the close view: the whole view, the ring on her
  if (verb === "back") { const back = leave(host); if (back) Object.assign(host.ui.viv, back, { prev: null }); return; }
  const mibis = mibisHere(host);
  if (verb?.startsWith("step:")) stepLand(host, pods, mibis, verb.slice(5));
  else if (verb === "confirm") confirmLand(host, pods, mibis, target);
}

// The pad: in the close view the next or the previous one is followed, on the whole view the ring moves.
function stepLand(host, pods, mibis, dir) {
  if (pods.follow) { stepInView(host, pods, mibis, dir); return; }
  const to = ringStep(mibis, pods.landRing, dir);
  if (to != null) { pods.landRing = to; pods.waits = false; }
}

