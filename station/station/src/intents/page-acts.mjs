// What her page does with her picture and its two buttons (ui-older-page-out-2): ✓ on her picture is Greet, Portrait starts the sitting (or opens its crate), Rename opens the namer.
// These were the older page's acts; the words and the numbers are the same (habitat.json strings, events.moment.heart).
import * as S from "../state.mjs";
import * as T from "../sitting.mjs";
import { portraitOffered, portraitKnown } from "../views/sitting-props.mjs";
import { modulesOf, restingNow } from "../views/habitat-props.mjs";
import { openNamer } from "./namer.mjs";
import { doorOpen } from "../nav.mjs";

const fill = (t, o) => t.replace(/\{(\w+)\}/g, (_, k) => (k in o ? o[k] : "{" + k + "}"));
const modsOf = (h, m) => modulesOf({ st: h.st, sv: h.sv, settings: h.settings, docked: S.docked(h.st), now: h.now(), time: h.time(), restRules: h.specs.vivarium?.rules?.rest }, m, h.specs.habitat.strings, h.specs.sitting);

// ✓ on an act held while she is carried, docked or away (habitat.json heldRule): the message plate says why, one plate with both lines.
export function heldPlate(h, m) {
  const lines = h.specs.habitat.strings.travellerPlate[S.docked(h.st) ? "docked" : "away"];
  h.say(lines.map((l) => fill(l, { name: m.name })).join("\n"));
}

// ✓ on her picture: Greet. The heart and "{Name} greets you back" (asleep: "stirs, then sleeps on") over the still for greetShowMs, and the sighting of what she does (state.mjs pageSight).
// A Greet that counted then says so for the same time: her page is a little clearer, and how far it has come (n of PAGE_SIGHTS).
// Nothing else is rewarded or said.
export function greet(h, m) {
  if (S.isCarried(h.st, h.sv, m)) { heldPlate(h, m); return; }
  const sight = S.pageSight(h.st, m), words = h.specs.pods.strings.read;
  if (!sight.ok && h.ui.hab.greet?.counted) return;   // an extra Greet that counts nothing leaves the line of the one that did
  if (sight.ok) h.save();
  const g = { asleep: restingNow(h.st, h.sv, h.settings, h.time(), h.specs.vivarium?.rules?.rest, m), note: "", counted: sight.ok }, ms = h.specs.habitat.events.moment.heart?.greetShowMs ?? 2500;
  const end = () => { if (h.ui.hab.greet === g) h.ui.hab.greet = null; };
  h.ui.hab.greet = g;
  h.at(ms, () => {
    if (h.ui.hab.greet !== g || !sight.ok) return end();
    g.note = fill(words.pageClearer, { done: sight.count, total: S.PAGE_SIGHTS }); h.at(ms, end);
  });
}

// ✓ on Portrait whose crate is ready: the crate opens here, the plate says the portrait has come; a portrait that can be looked at goes on into the sitting's portrait state.
function openPortraitCrate(h, m) {
  if (!modsOf(h, m).open) return false;
  const r = T.openSittingCrate(h.st, m.portrait.crate, h.settings, h.now()); if (!r.ok) return false;
  h.ui.caddyOpened = { crates: 1, newPods: 0 }; h.save();
  h.say(fill(h.specs.habitat.strings.portraitCameLine, { name: m.name }));
  // the scene she sat for is made now, on this device, from the save; the portrait opens when it is held
  const look = () => (h.keepScenes ? h.keepScenes(m) : Promise.resolve());
  afterLookup(h, m, look, () => { if (portraitOffered(m) && h.enterSitting) h.enterSitting(m, { state: "portrait", from: "page" }); });
  return true;
}
// A slow lookup never opens the portrait behind the player's back: it opens only if her page is still the screen,
// on the rail, with the ring on her Portrait button. A second check on the same mibi while one waits is ignored;
// a check on another mibi is the last one asked and wins.
const looking = new WeakMap();
function afterLookup(host, mibi, lookup, go) {
  if (looking.get(host) === mibi.id) return;
  looking.set(host, mibi.id);
  const last = () => looking.get(host) === mibi.id && looking.delete(host);
  const waiting = () => {
    const pods = host.ui.pods;
    return host.ui.screen === "pods" && pods.page === mibi.id && pods.at === "rail" && pods.ring === "btn.portrait";
  };
  lookup().then(() => { if (last() && waiting()) go(); }, last);
}
// Her portrait, or the pose step: a portrait not held (only the last few are) is made again from the save when it is asked for.
function enterPortrait(host, mibi) {
  const enter = () => host.enterSitting(mibi, { state: mibi.portrait ? "portrait" : "pose", from: "page" });
  if (!portraitKnown(mibi) || portraitOffered(mibi) || !host.keepScenes) { enter(); return; }
  afterLookup(host, mibi, () => host.keepScenes(mibi), enter);
}
export function portrait(h, m) {
  if (openPortraitCrate(h, m)) return;
  const mods = modsOf(h, m), row = mods.rows.portrait;
  if (row) { h.say(row.plate.join("\n")); return; }   // held: the message plate gives the reason (no Take on her page, so the ring stays)
  if (doorOpen("sitting") && !S.isCarried(h.st, h.sv, m) && (m.portrait || h.st.sitting) && h.enterSitting) enterPortrait(h, m);
}

// ✓ on Rename: the namer over her page (held while she is carried).
export function rename(h, m) {
  if (S.isCarried(h.st, h.sv, m)) { heldPlate(h, m); return; }
  openNamer(h, m, "rename");
}
