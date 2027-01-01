// The frame's intents: the room keys (Home, Research, Library, Habitat open the top of their room from anywhere), the Companion's Dock key, and the wake from Idle. The tops of the rooms are the screens' own openTop,
// as their state in `h.ui`: nothing here draws.
import * as S from "../state.mjs";
import * as T from "../sitting.mjs";
import { roomTop, ROOM_KEYS } from "../nav.mjs";
import { arrive, endArrival } from "./arrival.mjs";
import { aboardWords } from "../views/goal-words.mjs";
import * as home from "./home.mjs";
import { openRest } from "./land-rest.mjs";
import * as mapRoom from "./map.mjs";
import { researchKey, openPage } from "./pods.mjs";
import { openSpecies, openFamily } from "./library.mjs";
import { frameOf } from "../genome.mjs";
import { map_pane_open, map_pane_keep } from "../map-pane.mjs";
import { seeHer } from "./land.mjs";
import { openLandNamer } from "./namer.mjs";
import * as C from "../care.mjs";
import { carryPlan, snapshot, restore, subjectOf, cuesOf, ROOM_MARK } from "../carry.mjs";

// What the controls have taught (saved: st.taught.carry.{research,habitat,library}, st.taught.call, st.taught.carries, the carries made so far); additive, never a schema bump.
export const taughtOf = (st) => { const t = st.taught ?? (st.taught = {}); if (!t.carry) t.carry = {}; if (!Number.isInteger(t.carries)) t.carries = 0; return t; };
const CUES = (h) => h.specs?.frame?.regions?.cues ?? {};

const LAND_STEPS = { landcard: seeHer, landname: openLandNamer };
const SCREEN_OF = { home: "home", research: "pods", library: "library", habitat: "vivarium" };
// A room key: the unpaid choices of Create and the sitting are dropped, and the room's own top opens (Pods: the
// collection with the ring on the pod that most needs the player; Library: Level 1 with the ring on the species
// it was last on (ui.lib.l1); Vivarium: the whole, the ring per vivarium.json focus.entry.vivariumKey).
export function roomKey(h, key) {
  if (!roomTop(key)) return false;
  const ui = h.ui, was = ui.carry; ui.carry = null; ui.teach = null;
  const plan = key === "home" || was?.key === key ? null : carryPlan(h, key);   // Home never carries; a second tap of the key just carried is the room's top, as today
  // the land's own steps, not carries: her card from the close view; the namer on the whole view
  const step = LAND_STEPS[plan?.act];
  if (step) { step(h); return true; }
  if (plan) { const f = startFlight(h, key, plan); return f ? true : carry(h, key, plan); }
  // a room key closes the overlays
  ui.sit = null;
  ui.hab.namer = null;
  ui.pods.namer = null;
  ui.hab.placer = null;
  ui.hab.hatchcard = null;
  ui.panel = null;
  endArrival(h);    // a room key on the arrival is Later, and then it acts
  if (key === "home") return home.homeKey(h);   // the room (station step 4): from anywhere the room with the ring on one of its own; in the room what the Idle line says waits, the Probe bench when docked, else rest
  else if (key === "research") { researchKey(h); return true; }   // the nursery
  // the Vivarium key: the ring on the mibi last seen up close, its resident else its tile (vivarium.json focus.entry.vivariumKey)
  else if (key === "habitat") { ui.viv.f = null; ui.viv.view = "wall"; ui.viv.page = 0; ui.viv.pick = null; }
  h.goto(SCREEN_OF[key]);
  return true;
}
// A colour key that carries (carry.mjs; keymap option 1): the key's room, opened on what the ring was on. A carry is a peek: the screen it started on is kept for ← (uncarry); nothing is spent.
// The room's other drops stay as a room key's (the sitting, the namer, a panel, Cargo's opening, the arrival).
function carry(h, key, plan) {
  const ui = h.ui, from = snapshot(h);
  ui.sit = null; ui.hab.namer = null; ui.pods.namer = null; ui.hab.placer = null; ui.hab.hatchcard = null;
  ui.panel = null; endArrival(h);
  if (plan.act === "page") openSpecies(h, plan.species);
  else if (plan.act === "close") { ui.hab.id = plan.mibi; openPage(h, S.mibiById(h.st, plan.mibi), null); }
  else if (plan.act === "family") openFamily(h, plan.mibi);
  ui.carry = { key, to: ui.screen, from };
  return true;
}
// The carry's flight (frame.json cues.flight): the ringed thing's picture goes from the ring to the key's cue (200 ms; 400 ms for the first three carries of a save), then the room cuts in (landFlight). The carry's state change waits
// for it; a press during it lands the carry at once (host.mjs onFaceMessage). A host with no `flightPic` (the Node tests), a subject with no picture, or reduced motion carries at once.
function startFlight(h, key, plan) {
  if (typeof h.flightPic !== "function" || !(h.motion ? h.motion() : false)) return false;
  const sub = subjectOf(h), pic = sub && h.flightPic(sub); if (!pic) return false;
  const T = taughtOf(h.st), C = CUES(h).flight ?? {}, ms = T.carries < (C.firstCarries ?? 3) ? (C.firstMs ?? 400) : (C.ms ?? 200), room = ROOM_MARK[key];
  h.ui.flight = { key, plan, sub, room, ms, screen: h.ui.screen };
  h.play({ kind: "flight", target: room, ms }); h.at(ms, () => landFlight(h));
  return true;
}
export function landFlight(h) {
  const f = h.ui.flight; if (!f) return false;
  h.ui.flight = null; if (f.screen !== h.ui.screen) return false;   // the screen changed under it (an arrival): nothing to carry
  const T = taughtOf(h.st), C = CUES(h).flight ?? {}; T.carries++; if (T.carries <= (C.firstCarries ?? 3)) h.save();
  return carry(h, f.key, f.plan);
}
// The first time a colour key has a live cue (once a frame, host.frame): its cue hops and the middle slot says its line (ui.teach, for frame.json cues.teachMs); saved, so never again.
export function teachTick(h) {
  const ui = h.ui, st = h.st; if (!st || ui.idle || ui.flight || ui.noTeach) return;
  // your land: the green key is the land's own (Name it / See her), not "visit";
  // nothing taught, so the line still comes where the key does visit
  if (ui.screen === "pods" && ui.pods?.view === "land") return;
  const C = CUES(h); if (ui.teach && h.now() - ui.teach.at > (C.teachMs ?? 5000)) ui.teach = null;
  const T = taughtOf(st), c = cuesOf(h).find((q) => !q.second && !T.carry[q.key]); if (!c) return;
  T.carry[c.key] = true; ui.teach = { key: c.key, at: h.now() }; h.play({ kind: "hop", target: c.room, ms: C.hop?.ms ?? 300 }); h.save();
}
// ← after a carry: back where it started, the ring and the screen's choices as they were; then ← is what it is today (frame.json navigation: a colour key's carry is a peek).
export function uncarry(h) { const c = h.ui.carry; h.ui.carry = null; if (c) restore(h, c.from); return true; }
// The Call key (the controls scheme): things answer. A view state only (ui.answer): never saved, nothing spent, no screen change. The pad still moves the ring and the answer follows it; ← or Call puts it away and does nothing
// else; ✓ or a colour key puts it away and then acts as usual (answerOff, from dispatch); it fades ANSWER_MS after the last press (idleTick) and with any screen change. `t` is the clock the press came on.
export const ANSWER_MS = 8000;
// The one exception to Call's one meaning: on the Map room Call is the map's own key, the whole land and back, as on the Companion, and it
// shows no key tags there. The pad on that screen moves a cursor over a map, so the map's keys must be the ones the Companion's map has;
// every other screen keeps Call as it is.
// the first press ends Home's first-day line (taught.call: kept in memory and written with the next save, Call itself writes nothing)
export function call(h, t = h.now()) { const ui = h.ui; if (ui.idle) return false; if (ui.screen === "map") return mapRoom.call(h);
  ui.answer = !ui.answer; ui.answerAt = t; if (h.st) taughtOf(h.st).call = true; return true; }
// A lift or a dock on the Map room or the bench, a cut to the new state: the Map room is open only while docked, so lifted the door is gone and the
// bench is where he is; on the bench, lifted, the plates and the door are gone and the ring moves to the switch; docked, the ring stays.
function benchAfter(h, docked) {
  if (docked) return;
  if (h.ui.screen === "map") { h.ui.bench.f = "switch"; h.goto("bench"); }
  const bench = h.ui.bench;
  if (h.ui.screen === "bench" && (bench.f === "plates" || bench.f === "door")) bench.f = "switch";
}

// The Companion's Dock key: it docks or lifts. Docked, the arrival plays (intents/arrival.mjs; specs/station-dock-arrival-spec.md): over the screen the player is on, over Home when the screen slept, or after their next screen change when they are
// mid-decision (frame.json navigation.dock). A lift never moves the Station's screen; a lift during the arrival ends it, back to the screen it came over.
// again: the expedition ended while the Companion sits docked and its crate waits (core.mjs redockEnded): the crate crosses as at a dock.
export function dock(h, fromIdle = false, keysElsewhere = false, again = false) {
  const r = T.dock(h.st, h.sv, h.settings, h.now(), again);
  if (!r.ok) { h.say(r.msg); return r; }
  h.ui.caddyOpened = null;   // a dock or a lift: the Caddy's "after the opening" lines are over
  if (r.back && r.back.length) h.ui.arrived = [...new Set([...(h.ui.arrived ?? []), ...r.back.map(String)])];   // R4b: the travellers home walk in from their room's rest edge
  if (r.docked) {
    h.play({ kind: "tick", target: "dock", ms: 0 });
    T.sayFirstHome(h.ui, h.st, r, h.specs.cargo);
    arrive(h, r, fromIdle);
    const aboard = aboardWords(h.sv, h.specs.frame);
    // docked mid-expedition: what stays aboard, a few seconds; the foot keeps the whole line
    if (aboard) h.say(aboard, h.specs.frame.navigation.dock.plates.aboardMs);
  }
  else { h.ui.pendingArrival = null; h.ui.homeSaid = null; sendOff(h); keepMapSeen(h); }
  if (h.ui.screen !== "home" && !r.docked) h.say(r.msg);   // on Home and Cargo the Dock key leaves no plate (home.json keys.dock, cargo.json keys.dock): the top bar, the bed, the bay and the line say it; a refusal (above) shows its plate
  benchAfter(h, r.docked);
  h.save(r.docked);   // a dock: the Caddy's mirror takes a copy of the save it wrote
  return r;
}
// At a lift the Station keeps what the docked save showed of the land (map-pane.mjs), so the map room can outline what the next trip
// adds. The land's files are read off the key's path; the record is written when ready, to the dock it was made at. A save the dock did
// not carry, or a land that did not come, leaves no record and the room draws no outline.
function keepMapSeen(host) {
  const doc = host.sv, dockN = host.st.dockN;
  if (typeof doc.save !== "string") return;
  const keep = (kept) => {
    if (kept === null || host.st.dockN !== dockN) return;
    host.st.mapSeen = kept.text;
    host.st.mapSeenExp = kept.exp;
    host.save();
  };
  map_pane_open().then((files) => map_pane_keep(files, doc)).then(keep)
    .catch((error) => console.warn("the map room's record of the land was not kept: " + error.message));
}
// The lift's send-off (frame.json navigation.dock.plates; specs/station-dock-arrival-spec.md §4, amended by R4b): the frame only, the screen never changes and nothing in the living window moves (the carried set is never drawn in a room: its tiles' glyph
// cuts from solid to outline). The plate says what went unfinished: the crates that went out unopened, a Take or Bring asked and not yet done.
export function sendOff(h) {
  const P = h.specs.frame.navigation.dock.plates;
  const lines = [];
  if (S.aboardCrates(h.st, h.sv).length) lines.push(P.crates);
  for (const q of S.pendingCarry(h.st, h.sv)) { const m = S.mibiById(h.st, q.id); if (m && !m.released) lines.push(P.goes.replace("{Name}", m.name)); }
  if (lines.length) { h.say(lines[0], P.ms); lines.slice(1, 2).forEach((t) => h.at(P.ms, () => h.say(t, P.ms))); }
}
// The idle timer, once a frame: the 60 s count from the later of the last press and the end of a hold or an arrival; the screen goes idle after a minute without a press, never in a hold or an arrival.
// The rest view takes it he is watching for frame.json idle.watchMs after his last touch (wall time; never touched: from the rest's start):
// her doings are said and written there, then nothing until he touches it.
export function watching(ui, frame, now) {
  const from = ui.touchWall || ui.idleAt;
  return !!ui.idle && from > 0 && now - from <= frame.idle.watchMs;
}
// Only a plain room goes idle (the UI desk, bus 05d7362b04): the Vivarium's room with nothing over it. Every other screen is a card or a
// panel (a pod's page, a species' page, a mibi up close, the crate, the bench), and so are the decision panel, the namer, the placer and
// the hatch card, and inside the Vivarium the pick (Pick several), the partner pick, the room list (Move to) and the spot choice
// (Add a feature). The picture never covers one, so the wake press never has to lift it first.
function coverOpen(host) {
  const { screen, panel, hab, pods, viv = {} } = host.ui;
  return screen !== "vivarium" || !!(panel || hab.namer || pods.namer || hab.placer || hab.hatchcard
    || viv.move || viv.pair || viv.feat || viv.pick);
}
// A hold the idle timer waits for: the rest, the dither in, an arrival, a hold, a care ring (it counts as a hold), or a card or panel open.
const inHold = (host) => host.ui.resting || host.ui.entering || host.arriving() || host.holding()
  || C.isOn(host.ui.viv?.care, host.now()) || coverOpen(host);
export function idleTick(h, t, idleMs) {
  const ui = h.ui; if (ui.idle) return;
  if (ui.answer && (h.arriving() || t - ui.answerAt > ANSWER_MS)) ui.answer = false;   // Call's answer fades 8 s after the last press, and an arrival ends it
  if (inHold(h)) ui.lastInput = Math.max(ui.lastInput, t);
  else if (t - ui.lastInput > idleMs) enterIdle(h);
}
// The idle timer's enter (frame.json idle.enter): the dither closes over the stage for 180 ms with input held, and Idle shows at its end; with reduced motion it is a cut, Idle on this frame, hold 0.
export function enterIdle(h) {
  // what happened after the last touch is what Idle says of the time away (away.mjs); a save from before, never touched: nothing counts
  const touched = h.ui.touchWall || h.st?.touchedAt;
  if (touched > 0) { h.st.touchedAt = touched; h.save(); }
  h.ui.idleAt = Date.now();
  if (h.ui.viv) h.ui.viv.wading = [];   // the rest view's residents start anew: what the room view said they do is dropped
  h.ui.landRest = openRest(h);   // the choice in Settings: your land (somebody lives there) or a room, as today
  // the overlays close before Idle starts
  h.ui.hab.namer = null; h.ui.pods.namer = null; h.ui.hab.placer = null; h.ui.hab.hatchcard = null; h.ui.panel = null; h.ui.answer = false;
  h.ui.bar = null;
  const ev = h.specs.frame.idle.enter.transition;
  const motion = h.motion ? h.motion() : true, hold = motion ? h.specs.frame.idle.enter.hold : 0;
  h.play({ kind: "dither", target: "stage", ms: ev.ms, from: 0, to: ev.levels, hold });
  if (!motion) { h.ui.idle = true; return; }   // a cut: Idle on the frame the timer fires, nothing held
  h.pendingRoom = null; h.ui.entering = true; h.ui.resting = true;   // a room key in the hold is dropped, as in the rest: the next press wakes
  h.at(ev.ms, () => { h.ui.entering = false; h.ui.resting = false; h.pendingRoom = null; h.ui.idle = true; });
}
// The first press on Idle only wakes the screen (a landed painting shows from here); the Dock key is a world event: it wakes and docks.
// a wake returns to the screen under Idle with its focus as it was (frame.json idle.wake.to)
// the Home key wakes to Settings (its only door in play), and ← there goes to the room
export function wake(h, verb) {
  // a wake clears what Idle said of the time away (away.mjs), and is kept: a reload does not bring it back
  if (h.st) { h.st.touchedAt = Date.now(); h.save(); }
  h.ui.idle = false; h.ui.landRest = null;
  if (verb === "settings") h.goto("settings", 0, { cut: true });
  return verb === "dock" ? dock(h, true) : { ok: true, woke: true };
}
// The verbs a face intent carries to the frame's functions: "room:<key>" | "wake". The Dock key is not a face verb: the host calls dock(h) itself.
export function intent(h, target, verb) {
  if (verb && verb.startsWith("room:")) return roomKey(h, verb.slice(5));
  if (verb === "wake") return wake(h);
  return false;
}
export { ROOM_KEYS };
