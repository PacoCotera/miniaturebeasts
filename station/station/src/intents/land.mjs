// Your land's keys (land-build-2c): the Pods page state `land` (views/yourland-props.mjs). The Vivarium's "Your land" row opens it;
// ← returns to the Vivarium
// as it was (goScreen resets the wall on entry, so it is put back as her page does, intents/pods.mjs leavePage). The pad moves the ring
// (pods.landRing, a mibi id), a finger on a mibi rings her (a place several share: the next one there); ✓ opens the ringed mibi's card, the
// list's own (the Vivarium's wall filtered to the land, her card up with the ring on Bring back); that card's Bring back returns here
// (viv.landReturn holds the room the land was opened from, intents/vivarium.mjs).
import { landSeed, landPatchOf } from "../land.mjs";
import { openLandCard } from "./vivarium.mjs";
import { mibisOf, ringedOf, ringStep, ringTap } from "../views/yourland-props.mjs";
const podsOf = (host) => host.ui.pods;
const mibisHere = (host) => mibisOf(host.st, landPatchOf(landSeed(host.st)), host.specs.pods.regions.page.land);

export function openLand(host, back = null) {
  const pods = podsOf(host);
  Object.assign(pods, { view: "land", page: null, only: null, arrival: null, pageBack: null, landBack: back ?? { ...host.ui.viv } });
  delete host.ui.viv.landReturn;
  host.goto("pods");
}

function leave(host) {
  const pods = podsOf(host), back = pods.landBack;
  pods.view = "nursery"; pods.landBack = null; host.goto("vivarium");
  return back;
}

export function landIntent(host, target, verb) {
  const pods = podsOf(host);
  if (verb === "back") { const back = leave(host); if (back) Object.assign(host.ui.viv, back, { prev: null }); return; }
  const mibis = mibisHere(host);
  if (verb?.startsWith("step:")) { const to = ringStep(mibis, pods.landRing, verb.slice(5)); if (to != null) pods.landRing = to; return; }
  if (verb !== "confirm") return;
  const touched = /^mibi\.(\d+)$/.exec(target ?? "");
  if (touched) {   // a finger on a mibi: the ring goes there (✓ is the key's)
    pods.landRing = ringTap(mibis, ringedOf(mibis, pods.landRing)?.id, +touched[1]); return;
  }
  const ringed = ringedOf(mibis, pods.landRing); if (!ringed) return;
  const back = pods.landBack; leave(host);
  Object.assign(host.ui.viv, { view: "wall", filter: "tucked", row0: 0, f: null, pick: null, last: ringed.id, landReturn: back });
  openLandCard(host, ringed.id);
}
