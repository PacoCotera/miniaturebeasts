// The placer, an overlay over one mibi up close (placer.json; picture 12): where a hatched young will live. The state is
// `host.ui.hab.placer` while it is open, null otherwise:
// `{ id (the young in her capsule), ring (the ring's target), pick (the Make room pick is open), room (the full room it is about)
// }`. The ring is the face's: its targets are
// the rail's cards (room.<index>, room.land) and, in the pick, the residents (res.<id>); ✓ and ← on them are the intents here, with
// `screen: "placer"`. The rules are state.mjs's (placeYoung, makeRoomFor, youngToLand); nothing is written until a ✓ that does one.
// ← leaves her in her capsule; a room key or Idle closes it, writing nothing (intents/frame.mjs).
import { landWord } from "../land.mjs";
import * as S from "../state.mjs";
import { fill } from "../views/words.mjs";
import { LAND, roomOf, doorOf, leftToRight } from "../views/placer-props.mjs";
import { roomName as spotsKey } from "../views/room-props.mjs";
import { openNursery } from "./nursery.mjs";

// Opens over the young up close, the ring on the room she would take: the room shown if it has a free place, else the first
// that has one, else the room shown.
export function openPlacer(host, young) {
  const shown = host.st.face?.room ?? 0, place = S.freePlace(host.st, host.settings, shown);
  host.ui.hab.placer = { id: young.id, ring: "room." + (place ? place.room : shown), pick: false, room: null };
}
// Closes: nothing written, she stays where she is. The ring goes back to her on the screen beneath.
export function closePlacer(host) { host.ui.hab.placer = null; host.ui.hab.f = "resident"; }

// A rule's refusal in words: Tuck away's own blocks.
function refuse(host, why, name) {
  const words = host.specs.placer.strings;
  if (why.key === "last") host.say(words.last);
  else host.say(fill(words.gone, { name }));
}
// Done: the player is told, the placer closes.
function done(host, text) { host.save(); closePlacer(host); host.say(text); }
// She lives here: the room she was put in, the ring on her (picture 2).
function doneInRoom(host, id, room, text) {
  done(host, text);
  const v = host.ui.viv; v.view = "room"; v.fromWall = false; v.pin = null; v.f = "resident." + id;
  host.goto("vivarium"); host.showRoom(room);
}
// She goes to the land, or waits in her capsule ("Not yet"): the Nursery, where the capsules are.
function leaveToNursery(host) { closePlacer(host); openNursery(host, { from: "home" }); }

// ✓ on a card of the rail.
function onCard(host, state, young, target) {
  const words = host.specs.placer.strings, name = S.cap(young.name), roomName = (room) => S.cap(S.roomName(host.st, room));
  if (target === LAND) {
    const sent = S.youngToLand(host.st, host.sv, young.id, host.settings, host.now());
    if (sent.ok) { done(host, landWord(host.st, fill(words.sent, { name }))); leaveToNursery(host); } else refuse(host, sent, name);
    return;
  }
  const room = roomOf(target), door = doorOf(host.st, target);
  if (door === "free") {
    const placed = S.placeYoung(host.st, young.id, room, host.settings, host.now());
    if (!placed.ok) refuse(host, placed, name);
    else doneInRoom(host, young.id, placed.room, fill(words.placed, { name, room: roomName(placed.room) }));
  } else {   // a full room: choose who goes to the land
    const leftmost = [...S.inRoom(host.st, room)].sort(leftToRight(host.specs.placer.regions.room.spots[spotsKey(room)]))[0];
    state.pick = true; state.room = room; state.ring = "res." + leftmost.id;   // ▶ goes left to right from the leftmost
  }
}
// ✓ on a resident in the pick: that one goes to your land and she takes the place.
function onResident(host, state, young, target) {
  const victim = S.mibiById(host.st, +target.slice(4)), words = host.specs.placer.strings, name = S.cap(young.name);
  if (!victim) { state.pick = false; return; }
  const made = S.makeRoomFor(host.st, host.sv, young.id, victim, host.settings);
  if (!made.ok) { refuse(host, made, name); return; }
  doneInRoom(host, young.id, made.room, landWord(host.st, fill(words.madeRoom, { victim: S.cap(victim.name), name, room: S.cap(S.roomName(host.st, made.room)) })));
}

// The ring landed on a target (the face's `focus`).
export function focus(host, target) { const state = host.ui.hab.placer; if (state) state.ring = target; }

// `target`: room.<index> | room.land | res.<mibi id>.
export function intent(host, target, verb, first) {
  const state = host.ui.hab.placer; if (!state) return;
  const young = S.mibiById(host.st, state.id); if (!young || !S.inCapsule(host.st, young)) { closePlacer(host); return; }
  state.ring = target;
  if (verb === "confirm" && first) return;   // a first tap only rings the target; the tap on the ringed one does what ✓ does
  if (verb === "back") {
    if (state.pick) { state.pick = false; state.ring = "room." + state.room; } else leaveToNursery(host);
    return;
  }
  if (verb !== "confirm") return;
  if (state.pick) onResident(host, state, young, target); else onCard(host, state, young, target);
}
