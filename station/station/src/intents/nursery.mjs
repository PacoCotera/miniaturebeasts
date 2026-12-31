// The nursery's intents (station step 5): the pad moves the ring over the capsules and the shelf's rows (and changes the order on a row), ✓ looks closer at a row, hatches a ready capsule; a pod's page has one act, Grow it, and
// letting the pod go. ← goes back the way the player came. The rules are state.mjs's (growPod, openBud, returnPod) and nursery.mjs's; the keys arrive as `step:<dir>`, `confirm` and `back` (pods.json focus.page).
import * as S from "../state.mjs";
import * as N from "../nursery.mjs";
import { shelfRowsBy, ordersOf } from "../goal-rows.mjs";
import { arrivingPods, ringMoved, newPodAhead, firstShown } from "../arrival-card.mjs";
import { ringOf } from "../views/nursery-props.mjs";
import { dims, slots, firstFor, maxFirst } from "../shelf-layout.mjs";
import { cassetteRows } from "../cassette-shelf.mjs";
import { podOfRow, rowRefusal, putIn, takeOut, growPod, ownParents, essenceOf } from "../cassette-use.mjs";
import { fill, counted } from "../views/words.mjs";
import { openReady } from "./incubator.mjs";
import { backToHolds } from "./holds.mjs";
import { openForYoung } from "./hatchcard.mjs";

const pods = (h) => h.ui.pods;
const strings = (h) => h.specs.pods.strings;
// The order the player chose stays in the save beside the aim (st.face); one the chip no longer offers is newest first.
const savedOrder = ({ st }) => (ordersOf(st).includes(st.face?.shelfOrder) ? st.face.shelfOrder : "newest");
const rowsOf = (h) => shelfRowsBy(h.st, pods(h).order ?? "newest", N.shownKeys(pods(h)));
// The cassettes waiting under the pod rows (none on the arrival or when "Show the pods" limits
// the shelf), and the shelf's list: the pods, then the cassettes, one list for the ring and the drag.
// the ring on the shelf, at the row `index` of its one list
const ringAt = (zone, index) => ({ z: zone, i: index });
const onShelf = (index) => ringAt("shelf", index);
const cassOf = (host) => (pods(host).arrival || pods(host).only ? [] : cassetteRows(host.st));
const dimsOf = (host, rows) => dims(host.specs.pods.regions.page.nursery.shelf, rows.length, cassOf(host).length);
const MINUTES = (Sg, n) => (n >= 60 ? Sg.hour : n <= 1 ? Sg.minOne : fill(Sg.min, { n }));

// The shelf shows every pod: none is new any more (the room's line says "new" only for a pod the Nursery has not shown).
// A pod shown for the first time is saved as seen: a reload does not say "A new pod" once more.
const markSeen = (h) => { const fresh = h.st.tray.filter((q) => !q.seen); for (const q of fresh) q.seen = 1; if (fresh.length) h.save(); };

// The ways in: the blue key, Home's pod modules, the walk's arrival, Create's and the room's ✓ on a ready pod. `from` is the screen ← returns to (Home is the Vivarium room); `pod` puts the ring on that pod's row (and `open` opens its page), `cap` on that capsule, `last` on the last row.
export function openNursery(h, opts = {}) {
  const p = pods(h), from = opts.from ?? (h.ui.screen !== "pods" ? h.ui.screen : p.from ?? "home");
  p.page = null;
  p.cmp = null;
  p.hand = null;
  p.view = "nursery";
  p.only = null;
  p.arrival = opts.arrival ?? null;
  p.from = from === "pods" ? "home" : from;
  p.podKey = null;
  p.act = "grow";
  p.askGo = false;
  p.chosenCap = null;
  const left = [p.ring, p.lastRow];
  p.lastRow = null;
  p.order = savedOrder(h);
  const rows = rowsOf(h), k = opts.pod ? rows.findIndex((r) => r.ids.includes(opts.pod)) : -1;
  p.ring = startRing(h, opts, k, rows.length, left); p.first = 0;
  markSeen(h);
  h.goto("pods");
  if (opts.pod && k >= 0 && opts.open) openPod(h, rows[k]);
}
// Where the ring starts: the named capsule, else the named pod's row, else the last row; none leaves the nursery's own default.
function entryRing(opts, row, count) {
  const at = opts.cap != null ? ["caps", opts.cap] : row >= 0 ? ["shelf", row] : opts.last && count ? ["shelf", count - 1] : null;
  return at ? { z: at[0], i: at[1] } : undefined;
}
const startRing = (host, opts, row, count, left) => (opts.cap == null && !opts.open && !opts.arrival && readyRing(host))
  || entryRing(opts, row, count) || keptRing(host, ...left);
// The ring on a capsule that is ready to hatch (the first), else nothing: it goes there before a shelf row or a capsule still growing.
function readyRing(host) {
  const at = S.readyCapsule(host.st, host.settings, host.now());
  return at >= 0 ? ringAt("caps", at) : null;
}
// Coming back with no place named: the capsule or row he left (from the chip, the row he came from); a ready capsule still comes first.
// Only a ring of its own counts: her page keeps a word in the same field ('pic', 'rail'), which is no place here.
function keptRing(host, was, wasRow) {
  const own = ["chip", "caps", "shelf"].includes(was?.z);
  if (!own || pods(host).arrival || S.readyCapsule(host.st, host.settings, host.now()) >= 0) return undefined;
  return was.z === "chip" ? onShelf(wasRow ?? 0) : was;
}
// ✓ on the arrival: the pods that came home are on the shelf (the dock put them there); the Nursery shows the whole shelf, the ring on the
// first row that brings a look new to the player, else on the first that came.
export function shelve(h) {
  const p = pods(h), keys = p.arrival.keys, rows = rowsOf(h);
  const row = rows.find((r) => r.isNew && keys.includes(r.key)) ?? rows.find((r) => keys.includes(r.key));
  openNursery(h, { from: p.from, pod: row?.ids[0] });   // ends the arrival (openNursery clears it) and puts the ring on that row
}
// The pad on the arrival: left and right move the ring over the pods that came home; the row scrolls with it.
function ringArrival(h, at) {
  const arrival = pods(h).arrival, visible = h.specs.pods.regions.page.nursery.arrival.pods.visible;
  arrival.at = at;
  arrival.first = firstShown(at, arrival.first, visible, arrivingPods(h.st, arrival).length);
}
// ✓ on the arrival: when the ring is off a new look and another pod has one, the first press moves the ring there; then ✓ shelves.
function arrivalPress(h, verb, target = "") {
  const arrival = pods(h).arrival, count = arrivingPods(h.st, arrival).length;
  if (verb === "confirm" && target.startsWith("pod.")) ringArrival(h, +target.slice(4));   // a finger on a pod: the ring goes to it, then ✓
  if (verb === "step:left" || verb === "step:right") return ringArrival(h, ringMoved(arrival.at, verb === "step:left" ? -1 : 1, count));
  if (verb !== "confirm") return;
  const ahead = newPodAhead(h.st, arrival);
  if (ahead == null) return shelve(h);
  ringArrival(h, ahead);
}
function openCassette(host, cassette) { const ui = pods(host); ui.view = "cassette"; ui.cassetteKey = cassette.key; }
function openPod(h, row) { const p = pods(h); p.view = "pod"; p.podKey = row.key; p.act = "grow"; p.askGo = false; }
// A pod's page on a pod (the Incubator's old Choose a pod, Create's door): the nursery, the ring on its row, its page open.
export const openPodPage = (h, podId, from) => openNursery(h, { from, pod: podId, open: true });

// A finger on the shelf page (the face's touch areas, views/nursery-props.mjs): the ring goes to what it touched, and then it is ✓ there.
// `cap.<i>` and `row.<k>` are the capsule and the row; `order` is the chip (as its key); the shelf's own gaps do nothing.
function touchRing(host, target) {
  const state = pods(host), [kind, index] = target.split(".");
  if (kind === "cap") state.ring = entryRing({ cap: +index }, -1, 0);
  else if (kind === "row") state.ring = entryRing({}, +index, 0);
}
// A drag on the shelf (`scroll:<gesture>:<travel>`, travel px down from where the finger began; a travelX follows): the rows follow
// the finger, whole rows; the ring stays on a row in view.
function dragShelf(host, verb) {
  const state = pods(host), [, gesture, travel] = verb.split(":").map(Number), rows = rowsOf(host);
  const dim = dimsOf(host, rows), room = maxFirst(dim);
  if (state.drag?.gesture !== gesture) state.drag = { gesture, first: state.first ?? 0 };
  state.first = clamp(state.drag.first + Math.round(-travel / host.specs.pods.regions.page.nursery.shelf.pitch), 0, room);
  const ready = S.readyCapsule(host.st, host.settings, host.now());
  const ring = ringOf(host.st, state, dim.count, ready), last = slots(dim, state.first).at(-1)?.index ?? 0;
  if (ring.z === "shelf") state.ring = entryRing({}, clamp(ring.i, state.first, last), 0);
}
const clamp = (value, low, high) => (value < low ? low : value > high ? high : value);

// The ring goes to the list, onto the row it was last on (the first row shown when that row is gone); `podRows` limits it to the pod rows.
function toList(host, set, dim, podRows = dim.count) {
  const ui = pods(host);
  if (!dim.count) return;
  const shown = Math.max(0, Math.min(podRows - 1, ui.firstShown ?? ui.first ?? 0));
  set(onShelf(ui.lastRow != null && ui.lastRow < podRows ? ui.lastRow : shown));
}
// The pad on a capsule: left and right between the capsules (right on the last one onto the list), down onto the list.
function stepFromCaps(host, way, at) {
  const { ring, dim, set } = at, ui = pods(host);
  if (way === "left") set(ringAt("caps", Math.max(0, ring.i - 1)));
  else if (way === "right" && ring.i < S.CAPSULES - 1) set(ringAt("caps", ring.i + 1));
  else if (way === "right" || way === "down") { ui.lastCap = ring.i; toList(host, set, dim); }
}
// The pad on the order chip: left and right change the order, down goes back to the row he left.
function stepOnChip(host, way, at) {
  if (way === "down") toList(host, at.set, at.dim);
  else changeOrder(host, way);
}
// The pad on the list: down and up the one list, up from the top row onto the order chip, left onto the capsules (the one last on),
// right on a pod row onto the order chip; the chip's own left and right change the order, down goes back to the row he left.
function stepOnShelf(host, way, at) {
  const { ring, dim, set } = at;
  if (ring.z === "chip") return stepOnChip(host, way, at);
  if (way === "down") set(onShelf(Math.min(dim.count - 1, ring.i + 1)));
  else if (way === "up") stepUp(host, ring, at);
  else if (way === "right") toChip(host, ring.i, at);
  else if (way === "left" && !pods(host).hand) { pods(host).lastRow = ring.i; set(ringAt("caps", pods(host).lastCap ?? 0)); }
}
function stepUp(host, ring, { set, rows }) {
  if (ring.i > 0) return set(onShelf(ring.i - 1));
  if (rows.length < 2) return set(ringAt("caps", pods(host).lastCap ?? 0));
  toChip(host, 0, { set, rows });
}
// The ring goes to the order chip (when there is one, with more than one row), the row it left kept for ▼.
function toChip(host, row, { set, rows }) {
  const ui = pods(host);
  if (rows.length < 2 || ui.hand) return;
  ui.lastRow = row;
  set(ringAt("chip", 0));
}
// The pad changes the order: newest first, by parents; the ring stays on the chip.
function changeOrder(host, way) {
  const ui = pods(host), orders = ordersOf(host.st), k = Math.max(0, orders.indexOf(ui.order ?? "newest"));
  if (way !== "left" && way !== "right") return;
  ui.order = orders[(k + (way === "right" ? 1 : orders.length - 1)) % orders.length];
  host.st.face.shelfOrder = ui.order;
  host.save();
  ui.first = 0;
  ui.ring = ringAt("chip", 0);
}
export function nurseryIntent(h, target, verb) {
  if (verb?.startsWith("scroll:")) return pods(h).arrival ? undefined : dragShelf(h, verb);
  if (pods(h).arrival && verb !== "back") return arrivalPress(h, verb, target);
  if (verb === "confirm" && target === "order") return changeOrder(h, "right");   // a tap on the chip sorts, wherever the ring is
  if (verb === "confirm") { if (target === "shelf") return; touchRing(h, target); }
  const p = pods(h), rows = rowsOf(h), caps = N.capsulesOf(h.st, h.settings, h.now()), dim = dimsOf(h, rows);
  const ready = S.readyCapsule(h.st, h.settings, h.now());
  const ring = ringOf(h.st, p, dim.count, ready, rows.length), set = (r) => { p.ring = r; p.first = firstFor(dim, r, p.first); };
  const hand = p.hand ? cassOf(h).find((c) => c.id === p.hand) : null;
  if (p.hand && !hand) p.hand = null;   // it left the shelf
  if (hand && verb === "back") return putDown(h, hand);
  if (hand && verb === "confirm" && ring.z === "shelf") return putInPod(h, hand, rows[ring.i]);
  if (verb === "back") p.chosenCap = null;
  if (verb === "back" && p.only) return backToHolds(h);   // "Show the pods": ← returns to the board, on the same row
  if (verb === "back") { p.arrival = null; const to = p.from && p.from !== "pods" ? p.from : "home"; p.view = "nursery"; h.goto(to === "habitat" || to === "incubator" || to === "store" ? "home" : to, 0, { back: true }); return; }   // ← the way the player came
  if (verb && verb.startsWith("step:")) return (ring.z === "caps" ? stepFromCaps : stepOnShelf)(h, verb.slice(5), { ring, dim, set, rows });
  if (verb !== "confirm") return;
  if (ring.z === "chip") return changeOrder(h, "right");
  if (ring.z === "shelf") {
    const row = rows[ring.i], cassette = cassOf(h)[ring.i - rows.length];
    if (row) openPod(h, row);
    else if (cassette) openCassette(h, cassette);
    return;
  }
  return confirmCapsule(h, { ring, caps, rows, set, dim });
}
// ✓ on a capsule: a ready one hatches, a young one is met, a free one is chosen for the pod (when there are pods), a growing one says how long.
function confirmCapsule(h, { ring, caps, rows, set, dim }) {
  const ui = pods(h), Sg = strings(h).nursery, cap = caps[ring.i];
  if (cap.state === "ready") { S.setWorking(h.st, ring.i); return openReady(h, true); }   // the same rule as the Incubator's Open, then straight to her and her hatch card: no Incubator screen
  // ✓ on her capsule: her hatch card until she is named (hatchcard.json), then where will she live (placer.json)
  if (cap.state === "young") {
    const young = S.mibiById(h.st, h.st.caps[ring.i].young); h.ui.hab.id = young.id; h.goto("habitat"); openForYoung(h, young); return;
  }
  // ✓ on a free capsule: choose a pod for it (a pod row, never a cassette row)
  if (cap.state === "free" && rows.length) { ui.chosenCap = ring.i; ui.lastCap = ring.i; return toList(h, set, dim, rows.length); }
  // nothing on the shelf and nobody can pair: when the next pairing time comes
  if (cap.state === "free" && S.anyRests(h.st) && !S.pairableNow(h.st, h.sv, h.settings)) {
    return h.say(fill(Sg.plateFreeRests, counted(S.pairTimeAway(h.st))));
  }
  h.say(cap.state === "growing" ? fill(Sg.plateGrowing, { n: Math.max(1, cap.left) }) : Sg.plateFree);
}
// A cassette's page: ← goes back to the shelf with the ring on its row; ✓ "Choose a pod"
// takes it in hand: the shelf with the pods that can take it marked, the ring on the first of them.
export function cassetteIntent(host, target, verb) {
  const ui = pods(host), rows = rowsOf(host), at = cassOf(host).findIndex((cas) => cas.key === ui.cassetteKey);
  if (verb === "back" || at < 0) { ui.view = "nursery"; ui.ring = at >= 0 ? onShelf(rows.length + at) : undefined; return; }
  if (verb !== "confirm") return;
  const cassette = cassOf(host)[at], first = rows.findIndex((each) => !rowRefusal(host.st, each, cassette.row)), Sc = strings(host).cassette;
  if (first < 0) {
    const Kind = cassette.kind_name;
    host.say(fill(Sc.hand.noPod, { Kind, art: /^[AEIOU]/.test(Kind) ? "an" : "a" }));
    return;
  }
  ui.view = "nursery"; ui.hand = cassette.id; ui.ring = onShelf(first); ui.first = firstFor(dimsOf(host, rows), ui.ring, 0);
}
// ← with a cassette in hand: it is put down, back on its shelf row; nothing is spent.
function putDown(host, hand) {
  const ui = pods(host), rows = rowsOf(host), at = cassOf(host).findIndex((cas) => cas.id === hand.id);
  ui.hand = null;
  ui.ring = at >= 0 ? onShelf(rows.length + at) : undefined;
  ui.first = firstFor(dimsOf(host, rows), ui.ring ?? onShelf(0), ui.first ?? 0);
}
// ✓ on a row with a cassette in hand: a pod that can take it takes it and its page opens (the
// slot); another says why not, in the game's usual held message. ✓ on a Cassettes row says to choose a pod.
function putInPod(host, hand, row) {
  const ui = pods(host), Sc = strings(host).cassette;
  if (!row) { host.say(Sc.hand.pickPod); return; }
  const pod = podOfRow(host.st, row), why = rowRefusal(host.st, row, hand.row);
  if (why) { host.say(Sc.refuse[why] ?? why); return; }
  const done = putIn(host.st, pod, hand.id); if (!done.ok) { host.say(Sc.refuse[done.why] ?? done.why); return; }
  host.save(); ui.hand = null; openPod(host, row);
}
// The pad moves the ring between the page's two acts: up and left to Grow it, down and right to Let it go.
const STEP_ACT = { "step:up": "grow", "step:left": "grow", "step:down": "letgo", "step:right": "letgo" };
// With a cassette in the slot the slot button is the third act, at the right of Let it go.
function stepAct(act, verb, held) {
  if (!held) return STEP_ACT[verb];
  if (verb === "step:right") return act === "grow" ? "letgo" : "slot";
  if (verb === "step:left") return act === "slot" ? "letgo" : "grow";
  if (verb === "step:down") return act === "slot" ? "slot" : "letgo";
  return STEP_ACT[verb];
}

export function podIntent(h, target, verb) {
  // the ask before growing with a cassette lasts one press: any other key, Back or a tap elsewhere disarms it
  const armed = !!pods(h).armGrow, justOut = !!pods(h).justOut; pods(h).armGrow = false; pods(h).justOut = false;
  lightButton(h, target, verb);
  const p = pods(h), st = h.st, rows = rowsOf(h), row = rows.find((r) => r.key === p.podKey);
  const back = () => { const k = rows.findIndex((r) => r.key === p.podKey); p.view = "nursery"; p.askGo = false; p.ring = k >= 0 ? onShelf(k) : undefined; };
  if (!row) { back(); return; }
  if (verb === "back") return back();
  const pod = podOfRow(st, row); if (!pod && verb === "confirm") return back();
  if (leanTo(h, pod, target, verb)) return;
  const next = stepAct(p.act, verb, !!pod?.cassette);
  if (next) { p.act = next; p.askGo = p.askGo && p.act === "letgo"; return; }
  if (verb === "confirm") return pressAct(h, pod, armed, justOut);
}
// The lean of a cassette in a pod of your own pair (pictures 6a, 6b): ◀ and ▶ on the resting page (Grow it lit) lean it toward the first and the second
// parent, a tap on a parent's face (`lean.<0|1>`) the same; the parent leaned to is the one whose copy gives way. Kept on the pod, saved. true when it was one.
function leanTo(host, pod, target, verb) {
  const ids = pod?.cassette ? ownParents(pod) : null; if (!ids) return false;
  const at = leanAt(host, target, verb); if (at < 0) return false;
  pod.lean = ids[at];
  host.save();
  return true;
}
// Which parent a press leans toward: the face tapped, or ◀ / ▶ on the resting page; -1 when it is neither.
function leanAt(host, target, verb) {
  if (verb === "confirm") return /^lean\.[01]$/.test(target ?? "") ? +target.slice(5) : -1;
  if (verb !== "step:left" && verb !== "step:right") return -1;
  if ((pods(host).act ?? "grow") !== "grow") return -1;
  return verb === "step:left" ? 0 : 1;
}
// A finger on a button of the page: lit, then ✓ on it.
function lightButton(host, target, verb) {
  if (verb !== "confirm" || !["grow", "letgo", "slot"].includes(target)) return;
  pods(host).act = target;
  if (target === "grow") pods(host).askGo = false;
}
// ✓ on the lit button: the cassette comes out of the slot, the pod is let go, or it is grown.
// Taking it out leaves the ring on Grow it, which now grows at once: the ✓ that follows it straight away (a double press) is the one press
// that does nothing, so a pod is never grown without the cassette that was just taken out of it by a press meant for the slot.
function pressAct(host, pod, armed, justOut) {
  const ui = pods(host);
  if (ui.act === "slot" && pod.cassette) {
    takeOut(host.st, pod); host.save(); ui.act = "grow"; ui.justOut = true; host.say(strings(host).cassette.with.tookOut);
    return;
  }
  if (justOut && (ui.act ?? "grow") === "grow") return;
  return (ui.act ?? "grow") === "letgo" ? letGoAct(host, pod) : growAct(host, pod, armed);
}
// ✓ on Grow it: the pod goes into a free capsule and the nursery shows that capsule.
// With a cassette in the slot growing spends Essence, so the first ✓ asks ("Again: grow
// it" with the price) and the second grows it; short of Essence says so and spends nothing.
function growAct(host, pod, armed) {
  const state = pods(host), Sg = strings(host).podpage;
  const price = essenceOf(pod.cassette);
  if (pod.cassette) {
    if (S.capsuleFree(host.st, state.chosenCap) < 0) { host.say(Sg.noCapsule); return; }
    if (!S.canPay(host.st, 0, 0, price)) {
      host.say(fill(strings(host).needMore, { icons: S.shortIcons(host.st, 0, 0, price) }));
      return;
    }
    if (!armed) { state.armGrow = true; return; }
  }
  const result = growPod(host.st, pod, host.settings, host.now(), state.chosenCap);
  if (!result.ok) {
    host.say(result.why === "short" ? fill(
      strings(host).needMore, { icons: S.shortIcons(host.st, 0, 0, price) }
    ) : Sg.noCapsule);
    return;
  }
  host.save(); state.view = "nursery"; state.askGo = false; state.chosenCap = null; state.first = 0;
  state.ring = readyRing(host) ?? ringAt("caps", result.capsule);
  host.say(fill(Sg.grew, { when: MINUTES(Sg, N.capsuleOf(host.st, result.capsule, host.settings, host.now()).left) }));   // the capsule's own wall-clock minutes left (one number, as its label and plate show), not the bud's full-pace minutes
}
// ✓ on Let it go: two presses of ✓ (the page's act; the old held ✓ lived on the rack).
function letGoAct(host, pod) {
  const state = pods(host), Sg = strings(host).podpage;
  if (!state.askGo) { state.askGo = true; host.say(Sg.letGoAsk); return; }
  S.returnPod(host.st, pod); host.save(); host.say(Sg.letGone);
  if (!rowsOf(host).some((row) => row.key === state.podKey)) { state.view = "nursery"; state.askGo = false; state.ring = undefined; state.first = 0; } else state.askGo = false;
}
