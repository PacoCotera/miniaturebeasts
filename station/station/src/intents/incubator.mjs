// The Incubator's intents (incubator.json keys, events, handoff): ✓ on an empty one chooses a pod (a jump
// to Pods' collection), on a growing bud hatches it now (events.growNow, then events.hatch: pay, end the
// wait and open in one press), on a ready one opens it (the hatch, then a jump to one mibi up close, in
// the meet); ← goes Home. The screen's own state is `h.ui.inc.hatch` while the hatch holds: { mibi, species, code, read } of the bud that was opened (the rule has already made the mibi and emptied the chamber).
import * as S from "../state.mjs";
import { openNursery } from "./nursery.mjs";
import { knownChapters } from "../views/incubator-props.mjs";
import { openPanel, openFullPanel } from "./panel.mjs";
import { readyPortraitName } from "../sitting.mjs";
import { openHatchCard } from "./hatchcard.mjs";
import { companionSound } from "../companion-sound.mjs";

// A refusal of the rules on the message plate.
const refused = (h, r) => { if (r.msg) h.say(r.msg); };
// The Incubator, the incubate moment (incubator.json events.incubate: dusk, sealed, then the dither to growing); ← there reads Home. Cross's Cross them goes here.
export function toIncubator(h) {
  h.goto("incubator");
  if (h.motion ? h.motion() : true) { const ev = h.specs.incubator.events.incubate; h.play({ kind: "incubate", target: "room", ms: ev.ms, hold: ev.hold }); }
}
// A refusal for want of a place (the Vivarium full), from any screen: it opens the full panel (panel.json full). Returns true when it answered.
export function noPlace(h) {
  const b = S.placeBlock(h.st, h.settings); if (!b) return false;
  openFullPanel(h);
  return true;
}
// The hatch's cutting key (UI/UX "Hatch cutting key"): on a hatch with a moving set, the first key after the hold and before its end only lands the meet: ✓ opens no namer, ← does not leave, the pad does not end the meet, a room key is used up.
// The face ends its event at that key (its `done`) or the host's kept room key does at the hold's end; the Dock is not a cutting key.
export const cuttingHatch = (h) => { const hh = h.ui.inc?.hatch; return !!(hh && hh.cuttable && !hh.over); };
export function landHatch(h) { const hh = h.ui.inc?.hatch; if (hh && hh.land) hh.land(); }
export function intent(h, target, verb) {
  if (verb === "back") { if (h.ui.inc.hatch) return; const ar = h.ui.arrival; if (ar) { h.ui.arrival = null; openNursery(h, { from: "home" }); return; } h.ui.home.f = "incubator"; h.goto("home"); return; }   // ← reads Home; after a Grow it jump (the arrival mode) it returns to Pods, this pod's place, until another key   // ← Home with the ring on Home's Incubator module
  if (verb !== "confirm") return;
  if (!h.st.bud) {   // empty: Choose a pod
    if (!h.st.tray.length) { h.say(h.specs.incubator.strings.noPodsPlate.join("\n")); return; }   // never a silent ✓ (dead ends B1): the no-pods plate
    openNursery(h, { from: "incubator" }); return;   // Choose a pod: the nursery
  }
  if (S.budReady(h.st, h.settings, h.now())) {
    return openReady(h, false);
  }
  if (!h.settings.instantGrowDev) { h.say(h.specs.pods.strings.nursery.plateGrowing.replace("{n}", Math.max(1, S.budMinutesLeft(h.st, h.settings, h.now())))); return; }   // no "Open now" (station step 5, walk-4 picture 10: a capsule takes time and nothing else is spent): a growing pod waits its time; the developer panel's own skip (S.skipBud) still ends it
  const cost = S.instantGrowCost(h.st, h.settings, h.now());
  // first-session scheme item 6: ✓ Open now never spends ❀ in one press: any price asks first, the ring on Wait (a free one, the "free" preset, acts at once)
  if (cost.s > 0 && S.canPay(h.st, cost.e, cost.d, cost.s)) { openPanel(h, "incubator", "growNow"); if (h.motion ? h.motion() : true) h.play({ kind: "dither", target: "stage", ms: 180, hold: 180 }); return; }   // a large Hatch now asks first: the Hatch now | Wait panel, by the 180 ms stage dither (a cut with reduced motion); short of Essence the refusal plate shows (as Open's words) and the panel does not open
  return growNow(h);
}
// Open on the ready bud (the rule makes the mibi and empties the chamber). `inPlace`: the Nursery's ✓ on a ready capsule goes
// straight to the meet and her hatch card; the Incubator screen is never shown.
export function openReady(host, inPlace) {
  const bud = host.st.bud, res = S.openBud(host.st, host.sv, host.settings, host.now()); if (!res.ok) { refused(host, res); return res; }
  startHatch(host, bud, res.mibi, inPlace); return res;
}
// The hatch both presses play: Open (a ready bud) at once, Hatch now after the leaves have turned. The rule has already made the mibi and emptied the chamber.
function startHatch(h, B, mibi, inPlace = false) {
  companionSound("hatch");   // both presses come here once the rule has opened the bud
  const spec = h.specs.incubator, motion = h.motion ? h.motion() : true;
  {
    // a juvenile with a moving set (R2, R5): the longer hatch, held to the stand (to the stand after the first hop on a save's first hatch, bud.firstEver, kept on the hatch: the bud is cleared at the hand-off), then a key cuts to the meet
    const moving = false, ev = spec.events.hatch, id = mibi.id, hold = ev.hold;   // the moving-set hatch (Station M1 section 2.5) is not built on the capsule: its close atlas is 304 x 312 and the capsule's mibi is 146 tall (open question, T-20261016-222)
    h.ui.meet = id; S.seeRoom(h.st, mibi); h.ui.inc.hatch = { mibi: id, species: B.species, code: B.code, read: B.read, kind: B.kind, moving, hold, cuttable: moving && !!ev.cut, over: false }; h.save();
    // the hatch is over: the meet, and over it her hatch card (hatchcard.json) before
    // anything else; a cut landing draws no dither and the meet holds input 300 ms
    const over = (cut = false) => { const hh = h.ui.inc.hatch; if (!hh || hh.over) return; hh.over = true; h.ui.inc.hatch = null;
      h.ui.hab.id = id; h.ui.hab.f = "resident"; h.goto("habitat", 0, cut ? { cut: true, meetHold: spec.events.hatch.moving.cutMeetHold ??
      300 } : {}); openHatchCard(h, mibi); };
    h.ui.inc.hatch.land = () => over(true);
    const sk = ev.skip === true;   // a skippable hold: ✓ Skip ends the hold and the hatch goes on to its end, the meet
    if (motion && !inPlace) { h.play({ kind: "hatch", target: "room", ms: ev.ms, hold, ...(sk ? { skip: true } : {}) }); h.at(ev.ms, () => over(false), sk); } else over();   // reduced motion: a cut, the meet on the frame of ✓
  }
}
// Hatch now (and the panel's Hatch now card): pay, end the wait and open, in one press. The bar fills in 8 cuts and the door opens (events.growNow, 580 ms), then the hatch plays as on Open.
export function growNow(h) {
  const spec = h.specs.incubator, motion = h.motion ? h.motion() : true;
  const B = h.st.bud, before = { known: knownChapters(h.st, B, h.settings, h.now()), cost: S.instantGrowCost(h.st, h.settings, h.now()),
    need: S.need(h.st, h.sv, h.settings, h.ui, readyPortraitName(h.st, h.settings, h.now())).text ?? "",
    progress: S.budProgress(h.st, h.settings, h.now()), left: S.budMinutesLeft(h.st, h.settings, h.now()), bud: B };
  const r = S.instantGrow(h.st, h.settings, h.now()); if (!r.ok) { refused(h, r); return r; }
  if (motion) {   // the screen shows the bud as it was (the snapshot, `bud` included: the chamber is already empty) until the event is done; the hatch starts when it ends
    const ev = spec.events.growNow; h.ui.inc.grow = { ...before, until: h.now() + ev.ms }; h.ui.meet = r.mibi.id; S.seeRoom(h.st, r.mibi); h.save();
    h.play({ kind: "growNow", target: "room", ms: ev.ms, hold: ev.hold }); h.at(ev.ms, () => { h.ui.inc.grow = null; startHatch(h, B, r.mibi); });
  } else startHatch(h, B, r.mibi);
  return r;
}

// The Incubator's tabs, once a frame: while a founder's bud grows its unread chapters clear one at a time; each tab that turns read plays the wipe (incubator.json events.wipe), which fills its pips over 1000 ms. The first look at a screen plays none, nor do growNow's cut or reduced motion.
export function incubatorTick(h) {
  const inc = h.ui.inc;
  if (h.ui.screen !== "incubator" || !h.st.bud || inc.grow || (h.motion && !h.motion())) { inc.seen = null; return; }
  const known = knownChapters(h.st, h.st.bud, h.settings, h.now()), prev = inc.seen; inc.seen = known;
  if (prev) for (const id of known) if (!prev.includes(id)) { const ev = h.specs.incubator.events.wipe; h.play({ kind: "wipe", target: id, ms: ev.ms, hold: ev.hold }); }
}
