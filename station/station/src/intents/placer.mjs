// The placer, an overlay over one mibi up close (placer.json; picture 12): where a hatched young will live. The state is `h.ui.hab.placer` while it is open, null otherwise: `{ id (the young in her capsule), f (the ring's target),
// pick (the Make room pick is open), room (the full room it is about) }`. The ring is the face's: its targets are the rail's cards (room.<i>, room.land) and, in the pick, the residents (res.<id>); ✓ and ← on them are the intents here, with `screen: "placer"`.
// The rules are state.mjs's (placeYoung, makeRoomFor, youngToLand); nothing is written until a ✓ that does one. ← leaves her in her capsule; a room key or Idle closes it writing nothing (intents/frame.mjs).
import * as S from "../state.mjs";
import { fill } from "../views/words.mjs";
import { LAND, roomOf, doorOf } from "../views/placer-props.mjs";

// Opens over the young up close, the ring on the room she would take: the room shown if it has a free place, else the first that has, else the room shown.
export function openPlacer(h, young) {
  const shown = h.st.face?.room ?? 0, at = S.freePlace(h.st, h.settings, shown);
  h.ui.hab.placer = { id: young.id, f: "room." + (at ? at.room : shown), pick: false, room: null };
}
// Closes: nothing written, she stays where she is. The ring goes back to her on the screen beneath.
export function closePlacer(h) { h.ui.hab.placer = null; h.ui.hab.f = "resident"; }

// A rule's refusal in words: Tuck away's own blocks, nothing spent.
function refuse(h, why, name) {
  const Sg = h.specs.placer.strings;
  if (why.key === "short") h.say(fill(Sg.short, { p: why.price, e: why.have }));
  else if (why.key === "last") h.say(Sg.last);
  else h.say(fill(Sg.gone, { name }));
}
// Done: the player is told, the placer closes.
function done(h, text) { h.save(); closePlacer(h); h.say(text); }
// She went to the land: nothing of hers stands in a room, so the Vivarium's whole is where the player is.
function doneOnLand(h, text) { done(h, text); h.goto("vivarium"); }

// ✓ on a card of the rail.
function onCard(h, p, young, target) {
  const Sg = h.specs.placer.strings, name = S.cap(young.name);
  if (target === LAND) { const r = S.youngToLand(h.st, h.sv, young.id, h.settings, h.now()); if (r.ok) doneOnLand(h, fill(Sg.sent, { name })); else refuse(h, r, name); return; }
  const room = roomOf(target), door = doorOf(h.st, target);
  if (door === "free") { const r = S.placeYoung(h.st, young.id, room, h.settings, h.now()); if (r.ok) done(h, fill(Sg.placed, { name, room: S.cap(S.roomName(h.st, r.room)) })); else refuse(h, r, name); }
  else if (door === "settling") h.say(fill(Sg.settlingNo, { room: S.cap(S.roomName(h.st, room)) }));
  else { p.pick = true; p.room = room; p.f = "res." + S.inRoom(h.st, room)[0].id; }   // a full room: choose who goes to the land
}
// ✓ on a resident in the pick: that one goes to the land at Tuck away's price and she takes the place.
function onResident(h, p, young, target) {
  const victim = S.mibiById(h.st, +target.slice(4)), Sg = h.specs.placer.strings, name = S.cap(young.name);
  if (!victim) { p.pick = false; return; }
  const r = S.makeRoomFor(h.st, h.sv, young.id, victim, h.settings);
  if (r.ok) done(h, fill(Sg.madeRoom, { victim: S.cap(victim.name), name, room: S.cap(S.roomName(h.st, r.room)) })); else refuse(h, r, name);
}

// The ring landed on a target (the face's `focus`).
export function focus(h, target) { const p = h.ui.hab.placer; if (p) p.f = target; }

// `target`: room.<i> | room.land | res.<mibi id>.
export function intent(h, target, verb) {
  const p = h.ui.hab.placer; if (!p) return;
  const young = S.mibiById(h.st, p.id); if (!young || !S.inCapsule(h.st, young)) { closePlacer(h); return; }
  p.f = target;
  if (verb === "back") { if (p.pick) { p.pick = false; p.f = "room." + p.room; } else closePlacer(h); return; }
  if (verb !== "confirm") return;
  if (p.pick) onResident(h, p, young, target); else onCard(h, p, young, target);
}
