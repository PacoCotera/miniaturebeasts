// The Companion's dock at the Station (station step 6, picture 8): the crates cross (the rule, state.mjs dockKey) and, with pods in them,
// the Nursery opens on the arrival over the screen the player is on. One crate with something in it opens the crate screen first.
// An empty trip says "Nothing came back" and stays where it is. Docked mid-decision (a decision panel, the namer, Create open) the arrival
// waits for the player's next screen change: the plate says so for 2000 ms.
import * as S from "../state.mjs";
import * as N from "../nursery.mjs";
import { arrivalOf, tallyThings } from "../arrival.mjs";
import { openNursery } from "./nursery.mjs";
import { crateOf, emptyCrateOf, startCrate, keepLastTrip, withPair, withLoose } from "../crate.mjs";
import { holdCounters } from "./crate.mjs";
import { fill } from "../views/words.mjs";
import { ensureMasters, screenGroup } from "../masters.mjs";
import { podLayerIds } from "../podmasters.mjs";
import { frameOf } from "../genome.mjs";

// Her page and the Nursery: the crate waits until he leaves them.
const onPodsViews = (ui) => ui.screen === "pods" && (ui.pods.view === "room" || ui.pods.view === "nursery");

// A decision open in the habitat (the namer, Create, a hatch card) stays open when the frame says so.
const decidingInHabitat = (ui, d) => d.namerStays && ui.screen === "habitat" && (ui.hab?.namer || ui.hab?.placer || ui.hab?.hatchcard);

// The screens whose open work the arrival never interrupts (frame.json navigation.dock): Home and Cargo are in `stays` for navigation only.
export function interrupted(h) {
  const ui = h.ui, d = h.specs.frame.navigation.dock;
  if (ui.panel || decidingInHabitat(ui, d) || onPodsViews(ui)) return true;
  const open = { sitting: true };
  return d.stays.some((s) => s !== "home" && s !== "cargo" && s === ui.screen && open[s]);
}

// The crates the dock crossed are opened at the dock, as the Bay did one by one: their pods go to the Nursery's shelf, their supplies and
// samples to the counters (S.openCrates). With pods, the Nursery opens on the
// arrival, picture 8 (ui.pods.arrival: the pods that came home and the ring on one, where from, what else the crates brought); with none, one line says what
// else came, said in the room's status line, and the Station stays where it is.
// The crates are no longer a screen: only a ready portrait crate still waits at the Bay (cargo.mjs).
export function startShow(h, r, over) {
  const a = arrivalOf(h.st, h.sv, r);
  const empties = S.emptyWaiting(h.st);
  if (!a.crates && !empties.length) {   // an ended empty trip, or the Probe broke: the Companion's line says it, nothing is shown
    if (!h.sv.expOut) h.say(h.specs.cargo.strings.empty, 2500);   // (no line while the expedition is still out)
    habitPlates(h, a); return true;
  }
  const opened = a.crates ? S.openCrates(h.st, h.sv, h.settings, h.now(), S.bayCrates(h.st)) : { plays: [] }, plays = opened.plays;
  const emptied = empties.map((rec) => { rec.shown = true; return emptyCrateOf(rec); });
  const fresh = [...plays.map((play) => withPair(crateOf(play), h.st.tripRecs.find((rec) => rec.num === play.c.n))), ...emptied];
  const kept = unseen(h.st).filter((old) => !fresh.some((one) => one.num === old.num));   // shown at the last dock, never left
  const crates = [...kept, ...fresh].sort((x, y) => x.num - y.num);   // oldest first
  addLoose(h.st, r, crates);
  const pods = plays.flatMap((play) => play.ids).map((id) => S.podById(h.st, id)).filter(Boolean), tally = talliedOf(plays);
  keepLastTrip(h.st, crates);
  warmCassettes(crates);
  const things = tallyThings(tally), arrival = arrivalFor(pods, tally);
  const suppliesHome = h.specs.pods.strings.nursery.suppliesHome;   // the room's status line, until his next key press
  const said = things.length && !arrival ? fill(suppliesHome, { things: things.join(", ") }) : null;
  const back = { from: over === "pods" || over === "crate" ? "home" : over, arrival, said, first: h.ui.homeFirst };
  h.st.show = { crates, back };   // kept in the save until he leaves the crate screen, so a reload does not lose it (resume)
  h.save();
  habitPlates(h, a);
  showFirst(h, crates, back);
  warmAhead(h, plays, arrival ? "pods" : "vivarium");
  return true;
}

// The crates the last dock showed and he has not left (st.show): still to be shown, oldest first.
const unseen = (st) => (st.show && Array.isArray(st.show.crates) ? st.show.crates : []);

// The crate screen the page lost (a reload) comes back sealed again: what the crates held is already in the Station.
export function resume(host) {
  const crates = unseen(host.st);
  if (!crates.length) { host.st.show = null; return false; }
  const [first, ...queue] = crates;
  host.ui.crate = startCrate(first, host.st.show.back, queue);
  holdCounters(host); host.goto("crate");
  return true;
}

// The cassettes that came home outside a crate join the crate that opens last, so the arrival names each (the dock's `loose`).
function addLoose(st, r, crates) {
  const held = ((r && r.loose) || []).map((key) => S.cassetteHeld(st, key)).filter(Boolean);
  if (held.length && crates.length) crates.push(withLoose(crates.pop(), held));
}

// The cassettes a crate lifts are drawn from the signed cut-out of the case: its master comes in before the press that lifts it.
function warmCassettes(crates) {
  const held = crates.flatMap((crate) => crate.things).filter((thing) => thing.kind === "cassette");
  const cuts = new Set(held.map((thing) => (thing.cassette.rare ? "cassette-case-rare-cut" : "cassette-case-cut")));
  if (cuts.size) ensureMasters([...cuts]).catch(() => {});
}

// He unpacks for many seconds: the pictures of where ✓ and ← go from here (the Nursery's group, or the room's) and the layers the crate's
// pods are drawn from come in meanwhile, not at the press. The later ask goes ahead of the earlier: the large pod's layers, then the
// collection pod's (the receipt's), the receipt being the next screen.
function warmAhead(h, plays, next) {
  const pods = plays.flatMap((play) => play.ids).map((id) => S.podById(h.st, id)).filter(Boolean);
  const patterns = h.specs.pods.podLayers.patterns;
  const layers = (cls) => [...new Set(pods.flatMap((pod) => podLayerIds(cls, frameOf(S.speciesOf(pod)), patterns)))];
  ensureMasters(screenGroup(next), { family: true }).catch(() => {});
  for (const cls of ["large", "collection"]) ensureMasters(layers(cls)).catch(() => {});
}

// The crate screen shows the crates one after another, oldest first (an empty trip's crate among them), a thing a press; ← goes to today's
// Home again page (the Nursery on the arrival, or the room with the supplies' line).
function showFirst(h, crates, back) {
  const [first, ...queue] = crates;
  h.ui.crate = startCrate(first, back, queue);
  holdCounters(h); h.goto("crate");
}

// what the opened crates brought, for the arrival and the room's line
function talliedOf(plays) {
  const tally = { energy: 0, data: 0, essence: 0, samples: plays.reduce((total, play) => total + (play.c.samples || []).length, 0) };
  for (const play of plays) { tally.energy += play.gained.e; tally.data += play.gained.d; tally.essence += play.gained.s; }
  return tally;
}

// the Nursery's arrival for the pods that came home: where from, where they lay and the ring on the first (null: no pod came)
function arrivalFor(pods, tally) {
  if (!pods.length) return null;
  const keys = [...new Set(pods.map(N.originKey))], places = [...new Set(pods.map((pod) => pod.g).filter(Boolean))];
  return { keys, ids: pods.map((pod) => pod.id), at: 0, first: 0, count: pods.length, places, tally };
}

// The field habits the Companion's mibis did on the walk: once, after the show, the home watch's own plate ("{name} is seen {habit}"), no new words. At most two at a time.
export function habitPlates(h, a) {
  if (!(a.habits || []).length) return;
  const hs = h.specs.habitat.strings, lines = [];
  for (const q of (a.habits || []).slice(0, 2)) { const m = S.mibiById(h.st, q.id), habit = hs.watchHabits[q.habit]; if (m && habit) lines.push(hs.watchPlate.replace("{name}", m.name).replace("{habit}", habit)); }
  a.habits = []; if (lines.length) h.say(lines.join("\n"));
}

// The arrival is over without going anywhere (a room key, a screen change): Cargo is as it was, and an open crate is closed.
export function endArrival(h) { h.ui.cargo.arrival = null; h.ui.crate = null; h.ui.cargo.shown = null; if (h.st.show) { h.st.show = null; h.save(); } }   // a crate left by a room key lifts nothing more and is not shown again after a reload: the top bar shows the stores again
export function later(h) { endArrival(h); }

// The dock while docked: the Bay now, or waits for the player's next screen change when they are mid-decision (the plate says so for 2000 ms).
export function arrive(h, r, fromIdle) {
  if (fromIdle) { h.ui.home.f = "room"; if (h.ui.screen !== "home") h.goto("home"); }
  if (interrupted(h)) { h.ui.pendingArrival = r; h.say(h.specs.cargo.strings.ribbon, 2000); return false; }
  h.ui.pendingArrival = null;
  return startShow(h, r, h.ui.screen);
}
// The player's next screen change shows a waiting arrival over the screen they arrive on.
export function arrivePending(h) {
  const r = h.ui.pendingArrival; if (!r || interrupted(h)) return false;
  h.ui.pendingArrival = null; return startShow(h, r, h.ui.screen);
}
