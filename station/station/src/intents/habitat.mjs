// One mibi up close, the Vivarium's closest level (the habitat identifier stays; habitat.json): ✓ on the resident, the name, the species word, the story's origin lines (See the family), a chapter plate, the Companion, Portrait, Cross, Wild or a tile. The events are the spec's
// (events.moment, read, release, back): no constant of time lives here. ✓ on Wild opens the Return panel (`returnNow` is its Return card). The meet's first ✓ opens the namer (intents/namer.mjs).
import * as S from "../state.mjs";
import * as T from "../sitting.mjs";
import { portraitOffered } from "../views/sitting-props.mjs";
import { frameOf } from "../genome.mjs";
import { habitatShown, watchFrame, watchPending } from "../trickle.mjs";
import { openNamer } from "./namer.mjs";
import { openForYoung } from "./hatchcard.mjs";
import { openSpecies, openFamily } from "./library.mjs";
import { openPanel } from "./panel.mjs";
import { openPage } from "./pods.mjs";
import { focus as focusRoom } from "./vivarium.mjs";
import { doorOpen } from "../nav.mjs";
import { openPair } from "./pairing.mjs";
import { modulesOf } from "../views/habitat-props.mjs";

const fill = (t, o) => t.replace(/\{(\w+)\}/g, (_, k) => (k in o ? o[k] : "{" + k + "}"));
// The mibi up close: the chosen one, else the first the Companion does not carry, else the first.
export const shown = (h) => habitatShown(h.st, h.sv, h.ui.hab.id);
// The event of the spec, as the host plays it: reduced motion sends hold 0 (the key's own frame runs what follows).
const play = (h, name, over = {}) => { const e = h.specs.habitat.events[name], hold = h.motion() ? e.hold : 0; h.play({ kind: e.kind, target: e.target, ms: e.ms, hold, ...(e.cut ? { cut: true } : {}), ...(e.levels ? { levels: e.levels } : {}), ...over }); };
// ✓ on an action held while the mibi is carried, docked or away (habitat.json heldRule; the owner, R4b): the message plate says why: one plate with both lines (the reason, and under it the way out; frame.json regions.plate, showMs, once), never silent.
function heldPlate(h, m) {
  const lines = h.specs.habitat.strings.travellerPlate[S.docked(h.st) ? "docked" : "away"];
  h.say(lines.map((l) => fill(l, { name: m.name })).join("\n"));
}
// ✓ on a module that is held (the house rule, habitat.json notes.houseRule: Wild, Cross, Portrait, the Companion when full): its message plate, the lines the rule gave it (views/habitat-props.mjs modulesOf, the same rows the props draw); true when it played.
function heldModule(h, m, target) {
  const row = modulesOf({ st: h.st, sv: h.sv, settings: h.settings, docked: S.docked(h.st), now: h.now() }, m, h.specs.habitat.strings, h.specs.sitting).rows[target];
  if (!row) return false;
  h.say(row.plate.join("\n")); return true;
}
// ✓ on a Portrait card whose crate is ready: the crate opens here, the plate says the portrait has come; a portrait that can be looked at goes on into the sitting's portrait state.
function openPortraitCrate(h, m) {
  const mods = modulesOf({ st: h.st, sv: h.sv, settings: h.settings, docked: S.docked(h.st), now: h.now() }, m, h.specs.habitat.strings, h.specs.sitting);
  if (!mods.open) return false;
  const r = T.openSittingCrate(h.st, m.portrait.crate, h.settings, h.now()); if (!r.ok) return false;
  h.ui.caddyOpened = { crates: 1, newPods: 0 }; h.save();
  h.say(fill(h.specs.habitat.strings.portraitCameLine, { name: m.name }));
  // the scene she sat for is made now, on this device, from the save; the portrait opens when it is held
  const look = () => { if (portraitOffered(m) && h.enterSitting) h.enterSitting(m, { state: "portrait", from: "habitat" }); };
  (h.keepScenes ? h.keepScenes(m) : Promise.resolve()).then(look);
  return true;
}
// The held Portrait before the welcome sitting says an expedition earns one; when Take is live, the ring moves onto it (dead ends B5): the way out is one ✓ away on the same card.
function ringToTake(h, m) {
  const mods = modulesOf({ st: h.st, sv: h.sv, settings: h.settings, docked: S.docked(h.st), now: h.now() }, m, h.specs.habitat.strings, h.specs.sitting);
  if (mods.noSit && !h.st.welcomeGiven && mods.dKind === "take" && !mods.rows.door) h.ui.hab.f = "door";
}
// The mibi's chapter ids in ring order: the plate a target names.
const chapterAt = (m, target) => frameOf(S.speciesOf(m))?.chapters[+target.slice(6)];
// A way into one mibi up close (the whole's resident or tile, the hatch, Home's ✓ Meet): the first draw after a refusal at the dock says it once (events.refused).
export function enter(h, o = {}) {
  h.ui.hab.greet = null;
  const sh = shown(h);
  if (sh?.portrait?.state === "delivered") h.keepScenes?.(sh);   // its scene, made again when its opening is not kept
  if (sh && h.ui.meet != null && String(h.ui.meet) === String(sh.id)) play(h, "moment", { hold: o.meetHold ?? 0 });   // the meet plays its moment once (habitat.json events.meet); input is not held, but after the hatch's cutting key 300 ms (events.meet)
  const r = S.seenCarryRefusal(h.st, h.sv); if (!r) return;
  const m = S.mibiById(h.st, r.id); if (m) { h.say(fill(h.specs.habitat.strings.carryRefused, { name: m.name })); h.save(); }
}
// The meet is over at the first press (a cut); the focus message and the intent both end it.
export function endMeet(h) { if (h.ui.meet != null) { h.ui.meet = null; return true; } return false; }

// `target`: resident | name | species | plate.<i> | door | portrait | cross | wild | tile.<mibi id>.
export function intent(h, target, verb, first = false) {
  const a = h.ui.hab;
  // ✓ on another mibi's tile makes her the one up close; her menu is then reached from the ring as the first one's
  if (verb === "confirm" && target.startsWith("tile.")) {
    const to = S.mibiById(h.st, +target.slice(5));
    if (to && !to.released) a.id = to.id;
  }
  const m = shown(h);
  if (!m) { if (verb === "back") h.goto("vivarium"); return; }
  if (verb === "back") {   // the Vivarium's whole, the ring on this mibi's resident (its tile while it is out); the dither is held 180 ms
    a.care = null;
    if (a.id == null) a.id = m.id; endMeet(h); const e = h.specs.habitat.events.back; h.goto("vivarium", h.motion() ? e.hold : 0); return;
  }
  if (verb !== "confirm") return;
  if (a.care && target === "resident") return;   // a care moment: a tap or ✓ on her does nothing; staying with her (a hold) is its act
  if (first && (target === "door" || target === "portrait" || target === "cross" || target === "wild")) { a.f = target; return; }   // a first tap on a module only rings it; a second on the ringed module acts
  const meet = h.ui.meet != null && String(h.ui.meet) === String(m.id); endMeet(h);
  a.f = target;
  if (target === "resident" || target.startsWith("tile.")) {
    if (meet) { openNamer(h, m, "meet"); return; }
    if (S.inCapsule(h.st, m)) { openForYoung(h, m); return; }
    if (S.pageSight(h.st, m).ok) h.save();   // she was seen doing something: a sighting of each trait about what she does (her page's stretch narrows; state.mjs pageSight)
    const g = { asleep: !!h.ui.hab.asleep }, ms = h.specs.habitat.events.moment.heart?.greetShowMs ?? 2500; h.ui.hab.greet = g; h.at(ms, () => { if (h.ui.hab.greet === g) h.ui.hab.greet = null; });   // F5a: the heart and "{Name} greets you back" for greetShowMs; the line is the props'
    if (h.ui.hab.asleep) { const e = h.specs.habitat.events.moment, a = e.asleep; h.play({ kind: e.kind, target: e.target, ms: a.ms, hold: h.motion() ? a.hold : 0, ...(a.cut ? { cut: true } : {}) }); }   // a sleeper's Greet: wake, the hops, curl again
    else play(h, "moment");   // Greet: the species' moment (its moving set's hops, or the placeholder's two until a set lands); nothing rewarded, nothing said
  }
  else if (target === "name") { if (S.isCarried(h.st, h.sv, m)) { heldPlate(h, m); return; } openNamer(h, m, "rename"); }   // Rename is held while carried
  else if (target === "species") openSpecies(h, S.speciesOf(m));   // ✓ Open the guide (frame.json navigation.jumps): the Library's Level 2 of this species
  else if (target === "family") openFamily(h, m.id);   // ✓ See the family (frame.json navigation.jumps): Level 3 of its species, close on this mibi
  else if (target.startsWith("room.")) {   // a chip: its room shows in the Vivarium; the new-room chip opens the Add a room? panel, as the whole's
    if (target === "room.new") { if (S.roomPrice(h.st, h.settings) !== null) openPanel(h, "habitat", "addRoom"); return; }
    const i = +target.slice(5);   // a room's chip: that room in the Vivarium; the chip of the mibi's own room does what Back does
    if (i === m.room) { intent(h, target, "back"); return; }
    // the ring on the chip shows its room, as in the Vivarium
    Object.assign(h.ui.viv, { view: "room", fromWall: false, pin: null }); endMeet(h);
    h.goto("vivarium", h.motion() ? h.specs.habitat.events.back.hold : 0); focusRoom(h, target); return;
  }
  else if (target.startsWith("plate.")) {
    if (!chapterAt(m, target)) return;
    openPage(h, m, +target.slice(6));   // ✓ on a chapter: her page, the rail on that chapter (station step 2a); the paid read of a plate retires with it
  }
  else if (target === "door") {   // ✓ takes the resident with you or brings it home, whichever the set as it will be offers; a request for it already waits: nothing
    if (S.pendingCarry(h.st, h.sv).some((r) => r.id === m.id)) return;
    if (heldModule(h, m, "door")) return;   // Bring {name} home is live only while docked (the owner, R4b): away it is held like the rest; a full set holds Take (the house rule)
    const bring = S.projectCarried(h.st, h.sv).includes(m.id), r = bring ? S.carryHome(h.st, h.sv, m) : S.carryAdd(h.st, h.sv, m);
    if (r.ok) h.save(); else if (r.why === "full") h.say(fill(h.specs.habitat.strings.carryRefused, { name: m.name }));
  }
  else if (target === "portrait") { if (openPortraitCrate(h, m)) return; if (heldModule(h, m, "portrait")) { ringToTake(h, m); return; } if (doorOpen("sitting") && !S.isCarried(h.st, h.sv, m) && (m.portrait || h.st.sitting) && h.enterSitting) h.enterSitting(m, { state: m.portrait ? "portrait" : "pose", from: "habitat" }); }   // the sitting (its door shut until the screen is listed in nav.mjs BUILT): Portray opens the pose step; portrayed, the portrait, only while its picture is held (host.mjs enterSitting)
  else if (target === "cross") {
    if (heldModule(h, m, "cross")) return;   // no breeding while carried (the owner); young, alone, partners away: the house rule
    if (!S.isAdult(h.st, m, h.settings)) return;
    if (S.crossPartners(h.st, h.sv, m, h.settings).some((p) => !p.away && !p.family)) openPair(h, m);   // the pairing screen (picture 6); only partners at home, and not family, can be picked
  }
  else if (target === "wild") {
    if (heldModule(h, m, "wild")) return;   // no freeing while carried (the owner); bonded, going at the next dock: the house rule, never silent
    if (S.returnMibiBlock(h.st, h.sv, m)) return;
    openPanel(h, "habitat", "wildMibi");   // ✓ opens the Return panel (decision panel spec §1.6); its Return card runs returnNow
  }
}
// The Return card's act: the rule gives the mibi back to the wild (+2 Essence), the plate says where, and the resident dithers out to the next housed mibi in bay order, or the whole shows empty.
export function returnNow(h) {
  const a = h.ui.hab, m = shown(h); if (!m) return;
  const young = S.mibiStage(h.st, m, h.settings) === "juvenile";   // before it goes: a young mibi's plate says it grows up in her place (the rooms words C13e), a grown one's that her pod comes in two turns (C13d)
  const r = S.returnMibi(h.st, h.sv, m, h.settings);
  if (!r.ok) return;
  h.save(); const next = S.housed(h.st).sort((x, y) => x.bay - y.bay)[0] ?? null, ev = h.specs.habitat.events.release;
  h.say(h.specs.habitat.strings.releasePlate[young ? "young" : "grown"].map((l) => fill(l, { name: m.name, place: S.PLACE_WORD[m.from?.g] || "wild" })).join("\n"));
  if (next) { a.id = next.id; a.f = S.isCarried(h.st, h.sv, next) ? "name" : "resident"; play(h, "release"); }
  else { a.id = null; h.goto("vivarium", h.motion() ? ev.hold : 0); }
}
// What the watch says (events: a host rule, not an event): the shown mibi is watched while this level shows and the face is awake; the first habit it has not been seen doing is recorded at 60 s, with +1 Data and the plate.
// While a watch is on and has still to pay, the shown screen counts as being there: the Station does not go to rest until it has paid.
export function watchHolds(host) {
  return watchPending({ st: host.st, sv: host.sv, screen: host.ui.screen, idle: host.ui.idle, habId: host.ui.hab.id });
}
// The words of a finished watch (the same in a room and on your land), or null: a habit with no words shows no plate (it is still
// recorded, the tick counts); the day's one with no new habit is still said.
export function watchSaid(host, mibi, result) {
  const habit = result.habit ? host.specs.habitat.strings.watchHabits[result.habit] : null;
  if (habit) return fill(host.specs.habitat.strings.watchPlate, { name: mibi.name, habit });
  return result.earned ? fill(host.specs.habitat.strings.watchPaid, { name: mibi.name }) : null;
}
export function watch(h, dt) {
  const m = shown(h);
  const w = watchFrame({ st: h.st, sv: h.sv, settings: h.settings, screen: h.ui.screen, idle: h.ui.idle, habId: h.ui.hab.id, dt });
  if (!w || !m) return null;
  const said = watchSaid(h, m, w); if (said) h.say(said);
  if (w.earned || w.habit) h.save();
  return w;
}
