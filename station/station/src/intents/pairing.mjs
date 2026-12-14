// The pairing screen's intents (station step 8-3; picture 6): ◀ ▶ pick the second mibi (the examples and the chances follow at once, nothing is kept), ✓ Pair them (`state.pairPod`: the pod goes to the nursery's shelf with
// its green, and the player is taken to the shelf), ← the mibi's page. The screen is a view of the Pods screen (`h.ui.pods.view === "pair"`, `h.ui.pods.pair`: { aId, bId }); the rules are state.mjs's and the words are
// the model's (pairing-model.mjs). A room key leaves it as every Pods view does.
import * as S from "../state.mjs";
import { partnersOf } from "../views/pairing-props.mjs";
import { openNursery } from "./nursery.mjs";

const pods = (h) => h.ui.pods;

// The way in: every door to a pairing (her up close's key, the Vivarium's card and wall). The first pick is that mibi; the second is the partner the door chose, else the first pairable one.
export function openPair(h, a, bId = null) {
  const p = pods(h), ps = partnersOf(h.st, h.sv, a, h.settings);
  p.page = null; p.cmp = null; p.view = "pair"; p.from = "habitat"; p.pair = { aId: a.id, bId: ps.includes(bId) ? bId : ps[0] ?? null };
  h.goto("pods");
}
const leave = (h) => { const p = pods(h), a = p.pair && S.mibiById(h.st, p.pair.aId); p.view = "nursery"; p.pair = null; if (a) h.ui.hab.id = a.id; h.goto(a ? "habitat" : "vivarium"); };

// A finger on an arrow, or on the other parent's picture (the face's touch areas, views/pairing-props.mjs), steps as the pad does.
const TOUCH_STEP = { prev: "step:left", next: "step:right", other: "step:right" };
export const pairVerb = (target, verb) => (verb === "confirm" ? TOUCH_STEP[target] ?? verb : verb);
export function pairIntent(h, target, verb) {
  const p = pods(h), x = p.pair, a = x && S.mibiById(h.st, x.aId); if (!a) { if (verb === "back") leave(h); return; }
  if (verb === "back") return leave(h);
  const ps = partnersOf(h.st, h.sv, a, h.settings);
  // the Two pods button (s1b-pods-1): ↓ chooses it, ↑ goes back to Pair them; a tap on it chooses it, a second tap pairs; ✓ pairs with what is chosen
  if (verb === "step:down") { delete x.refused; x.two = true; return; }
  if (verb === "step:up") { delete x.refused; x.two = false; return; }
  if (verb === "confirm" && target === "two" && !x.two) { delete x.refused; x.two = true; return; }
  if (verb === "step:left" || verb === "step:right") { delete x.refused; if (!ps.length) return;const i = Math.max(0, ps.indexOf(x.bId)); x.bId = ps[(i + (verb === "step:right" ? 1 : ps.length - 1)) % ps.length]; return; }
  if (verb !== "confirm") return;
  const b = S.mibiById(h.st, x.bId); if (!b || !ps.includes(b.id)) { h.say(h.specs.pods.strings.nursery.empty); return; }
  const r = S.pairPod(h.st, h.sv, a, b, h.settings, h.now(), Math.random, x.two ? 2 : 1); if (!r.ok) { x.refused = r.msg; return; }   // item 6: the refusal is read on the screen's own line (a plate over a page screen shifts and clips it), nothing spent
  h.save(); p.pair = null; openNursery(h, { from: "habitat", pod: r.pod.id });
  // No message plate here: a plate over a `page` screen leaves the page's window shifted and clipped in the real shell (seen in the step 8-3 stills); the pod on the shelf, with its green, is the answer. The words `crossed` wait.
}
export function focus() {}
