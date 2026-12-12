// Your land's keys (land-build-2c): the Pods page state `land` (views/yourland-props.mjs). The Vivarium's "Your land" row opens it;
// ← returns to the Vivarium as it was (goScreen resets the wall on entry, so it is put back as her page does, intents/pods.mjs
// leavePage). The pad moves the ring (pods.landRing, a mibi id), a finger on a mibi rings her (a place several share: the next one
// there); ✓ (or a second tap on her) opens the close view on her (followTick: she walks, the camera follows); ✓ there opens her
// card, the list's own (the Vivarium's wall filtered to the land, her card up with the ring on Bring back); that card's Bring back
// returns here (viv.landReturn holds the room the land was opened from, intents/vivarium.mjs).
import { landSeed, landPatchOf, walkNext } from "../land.mjs";
import { landPatch } from "../land-files.mjs";
import * as S from "../state.mjs";
import { openLandCard } from "./vivarium.mjs";
import { mibisOf, closeOf, standsOf, ringedOf, ringStep, ringTap, enterPlace, placeAt, groundAt } from "../views/yourland-props.mjs";
const podsOf = (host) => host.ui.pods;
const zoneOf = (host) => host.specs.pods.regions.page.land;
const mibisHere = (host) => mibisOf(host.st, landPatchOf(landSeed(host.st)), host.specs.pods.regions.page.land);

export function openLand(host, back = null) {
  const pods = podsOf(host);
  Object.assign(pods, {
    view: "land", follow: null, page: null, only: null, arrival: null, pageBack: null, landBack: back ?? { ...host.ui.viv },
  });
  delete host.ui.viv.landReturn;
  host.goto("pods");
}

function leave(host) {
  const pods = podsOf(host), back = pods.landBack;
  pods.view = "nursery"; pods.landBack = null; pods.follow = null; host.goto("vivarium");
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

function startFollow(host, mibi) {
  const [x, y] = mibi.tile.split(",").map(Number);
  const gs = S.tuckedAway(host.st).find((one) => one.id === mibi.id).gs >>> 0;
  const follow = {
    id: mibi.id, species: mibi.species, gs, x, y, moving: false, flip: mibi.flip, phase: 0, path: [], pause: pauseFor(mibi.id), count: 0,
  };
  follow.cls = groundAt(landPatch(landPatchOf(landSeed(host.st))), x, y);
  enterPlace(zoneOf(host), follow, x, y);
  Object.assign(podsOf(host), { landRing: mibi.id, follow });
}

// She stands still: when the pause is over she picks the next place; false while she waits or has nowhere to go.
function pickWalk(host, follow) {
  follow.moving = false;
  if ((follow.pause -= STEP_MS) > 0) return false;
  const patch = landPatch(landPatchOf(landSeed(host.st)));
  const next = walkNext(patch, follow.species, follow.gs, [Math.round(follow.x), Math.round(follow.y)], follow.count++);
  if (!next) { follow.pause = PAUSE[1]; return false; }
  follow.path = next.path; follow.moving = true; follow.phase = 0;
  return true;
}

// One whole step along her path: `reach` tiles she can still go.
function walkAlong(follow, reach) {
  while (reach > 0 && follow.path.length) {
    const [tx, ty] = follow.path[0], dx = tx - follow.x, dy = ty - follow.y, far = Math.hypot(dx, dy);
    if (dx) follow.flip = dx < 0;
    if (far <= reach) { follow.x = tx; follow.y = ty; reach -= far; follow.path.shift(); continue; }
    follow.x += (dx / far) * reach; follow.y += (dy / far) * reach; reach = 0;
  }
}

function stepFollow(host, follow) {
  follow.phase += STEP_MS;
  if (!follow.path.length && !pickWalk(host, follow)) return;
  const before = placeAt(zoneOf(host), follow, follow.x, follow.y);
  walkAlong(follow, (SPEED * STEP_MS) / 1000);
  const ground = groundAt(landPatch(landPatchOf(landSeed(host.st))), follow.x, follow.y);
  if (ground !== follow.cls) {   // the ground under her changed: the next painting, the dither between, and she comes in from the side she walked away from
    follow.cls = ground;
    enterPlace(zoneOf(host), follow, follow.x, follow.y, follow.flip ? "right" : "left", before.depth);
    host.play({ kind: "dither", target: "stage", ms: 180, hold: 0 });
  }
  if (!follow.path.length) follow.pause = pauseFor(follow.count * 977 + follow.gs);
}

// Called every frame by the host (core.mjs tick): the walk goes on in whole steps, so what she does does not depend on the frame rate.
export function followTick(host, dt) {
  const pods = host.ui?.pods; if (!pods?.follow || pods.view !== "land") return;
  const owed = (clockOf.get(pods) ?? 0) + Math.min(dt, 500);
  let left = owed; while (left >= STEP_MS) { stepFollow(host, pods.follow); left -= STEP_MS; }
  clockOf.set(pods, left);
}

// The pad in the close view: towards a mibi in view follows that one.
function stepInView(host, pods, mibis, dir) {
  const zone = host.specs.pods.regions.page.land;
  const near = closeOf(host.st, landPatchOf(landSeed(host.st)), zone, pods.follow).mibis;
  const to = ringStep(near, pods.follow.id, dir);
  if (to != null) startFollow(host, mibis.find((one) => one.id === to));
}

// A finger on a mibi: the ring goes there; a second tap on her alone at her place opens the close view.
function touchMibi(host, pods, mibis, id) {
  const ringed = ringedOf(mibis, pods.landRing);
  const alone = standsOf(mibis).find((one) => one.ids.includes(id))?.ids.length === 1;
  if (ringed?.id === id && alone) startFollow(host, ringed); else pods.landRing = ringTap(mibis, ringed?.id, id);
}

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
  const back = pods.landBack; leave(host);
  Object.assign(host.ui.viv, { view: "wall", filter: "tucked", row0: 0, f: null, pick: null, last: ringed.id, landReturn: back });
  openLandCard(host, ringed.id);
}

export function landIntent(host, target, verb) {
  const pods = podsOf(host);
  if (verb === "back" && pods.follow) { pods.follow = null; return; }   // ← from the close view: the whole view, the ring on her
  if (verb === "back") { const back = leave(host); if (back) Object.assign(host.ui.viv, back, { prev: null }); return; }
  const mibis = mibisHere(host);
  if (verb?.startsWith("step:") && pods.follow) { stepInView(host, pods, mibis, verb.slice(5)); return; }
  if (verb?.startsWith("step:")) { const to = ringStep(mibis, pods.landRing, verb.slice(5)); if (to != null) pods.landRing = to; return; }
  if (verb === "confirm") confirmLand(host, pods, mibis, target);
}
