// The pairing screen's intents (station step 8-3; picture 6): ◀ ▶ pick the second mibi (the examples and the chances follow at once, nothing is kept), ✓ Pair them (`state.pairPod`: the pod goes to the nursery's shelf with
// its green, and the player is taken to the shelf), ← the mibi's page. The screen is a view of the Pods screen (`h.ui.pods.view === "pair"`, `h.ui.pods.pair`: { aId, bId }); the rules are state.mjs's and the words are
// the model's (pairing-model.mjs). A room key leaves it as every Pods view does.
import * as S from "../state.mjs";
import { partnersOf } from "../views/pairing-props.mjs";
import { openNursery } from "./nursery.mjs";
import { openPage } from "./pods.mjs";

const pods = (h) => h.ui.pods;

// The way in: every door to a pairing (her up close's key, the Vivarium's card and wall). The first pick is that mibi; the second is the partner the door chose, else the first partner who does not rest (all rest: the first in the list).
export function openPair(h, a, bId = null) {
  const p = pods(h), ps = partnersOf(h.st, h.sv, a, h.settings);
  const free = ps.find((id) => !S.rests(S.mibiById(h.st, id))) ?? ps[0] ?? null;
  h.ui.hab.id = a.id; S.seeRoom(h.st, a);   // the mibi last seen up close is the one he pairs from: ← from the shelf comes back to her
  p.page = null; p.cmp = null; p.view = "pair"; p.from = "habitat"; p.pair = { aId: a.id, bId: ps.includes(bId) ? bId : free };
  h.goto("pods");
}
const leave = (h) => { const p = pods(h), a = p.pair && S.mibiById(h.st, p.pair.aId); p.view = "nursery"; p.pair = null; if (a) { h.ui.hab.id = a.id; openPage(h, a, null); return; } h.goto("vivarium"); };

// A finger on an arrow, or on the other parent's picture (the face's touch areas, views/pairing-props.mjs), steps as the pad does.
const TOUCH_STEP = { prev: "step:left", next: "step:right", other: "step:right" };
export const pairVerb = (target, verb) => (verb === "confirm" ? TOUCH_STEP[target] ?? verb : verb);
// The Two pods button: ↓ chooses it, ↑ goes back to Pair them; a first tap chooses it, a second pairs
// (✓ pairs with what is chosen). true when it was one. It belongs to the pair on screen and only where the button is drawn (`offered`).
function chooseTwo(pair, target, verb, offered) {
  if (!offered) { delete pair.two; return false; }
  const set = verb === "step:down" || (verb === "confirm" && target === "two" && !pair.two) ? true : verb === "step:up" ? false : null;
  if (set === null) return false;
  delete pair.refused; pair.two = set; return true;
}
// The second pick is one the pair can be made with now: among the partners, no block, not resting.
function offeredFor(h, a, second, ps) {
  return !!second && ps.includes(second.id) && !S.pairBlock(h.st, h.sv, a, second, h.settings) && !S.restingLine(h.st, a, second);
}
// ✓ Pair them: the pod, or two when the Two pods button is chosen, goes to the nursery's shelf; a refusal is read on the
// screen's own line (a plate over a page screen shifts and clips it), nothing spent. No message plate otherwise.
function pairNow(host, first, partners) {
  const pair = pods(host).pair, second = S.mibiById(host.st, pair.bId);
  if (!second || !partners.includes(second.id)) { host.say(host.specs.pods.strings.nursery.empty); return; }
  if (S.restingLine(host.st, first, second)) return;
  const made = S.pairPod(host.st, host.sv, first, second, host.settings, host.now(), Math.random, pair.two ? 2 : 1);
  if (!made.ok) { pair.refused = made.msg; return; }
  host.save(); pods(host).pair = null; openNursery(host, { from: "habitat", pod: made.pod.id });
}
export function pairIntent(h, target, verb) {
  const p = pods(h), x = p.pair, a = x && S.mibiById(h.st, x.aId); if (!a) { if (verb === "back") leave(h); return; }
  if (verb === "back") return leave(h);
  const ps = partnersOf(h.st, h.sv, a, h.settings);
  if (chooseTwo(x, target, verb, offeredFor(h, a, S.mibiById(h.st, x.bId), ps))) return;
  if (verb === "step:left" || verb === "step:right") { delete x.refused; delete x.two; if (!ps.length) return;const i = Math.max(0, ps.indexOf(x.bId)); x.bId = ps[(i + (verb === "step:right" ? 1 : ps.length - 1)) % ps.length]; return; }
  if (verb !== "confirm") return;
  pairNow(h, a, ps);
}
export function focus() {}
