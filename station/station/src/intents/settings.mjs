// Settings' intents (settings.json keys): ← goes Home with the ring on the Settings knob; the rows have three steps (UI.settings.mode):
//   rows   ✓ on The Station rests on changes it; ✓ on Copies of your realm opens the list (when there are copies). ✓ does nothing on the
//          other rows yet: the plates that Put this realm to sleep opens come with the sleep's own screens.
//   list   the copies, newest first: ✓ on one opens its bring-back; the pad past the ten shown moves the list (the face says edge:up and
//          edge:down); ← goes back to the rows
//   bring  the copy against now: a ✓ held for 3 seconds (the frame's hold ring, only while the Companion is docked) brings it back; a short
//          ✓ says why not when it is not docked; ← goes back to the list
// The pad is the face's (focus.graph, graphList, graphBring); the host keeps the ring (`focus`).
import { enterBar } from "./bar.mjs";
import * as S from "../state.mjs";
import { SLOTS } from "../views/settings-props.mjs";
import { restoredLine } from "../views/words.mjs";

// The ring moved to a row or a copy (the face says `realm`, `copies`, ... `copy3`, `bring`): Settings keeps it.
export function focus(h, target) { h.ui.settings.f = target; }

const slotOf = (target) => Number(String(target).replace("copy", ""));
// a step: its mode, where the ring is, the copy picked
const go = (ui, mode, ring, pick = null) => { ui.mode = mode; ui.f = ring; ui.pick = pick; };

// Back to the list with the ring on the copy that was open (when it is in the window).
const ringBack = (host, ui) => "copy" + Math.max(0, host.copies.list.findIndex((one) => one.id === ui.pick) - ui.row0);

// A short ✓ on a bring-back says why not when the Companion is not docked (as Put this realm to sleep); docked, only the held ✓ acts.
function refuseAway(host) { if (!S.docked(host.st)) host.say(host.specs.settings.strings.reasons["not docked"]); }

function bringStep(host, ui, verb) {
  if (verb === "back") go(ui, "list", ringBack(host, ui));
  else if (verb === "confirm") refuseAway(host);
}

function listStep(host, ui, target, verb) {
  const list = host.copies.list;
  const pick = list[ui.row0 + slotOf(target)];
  if (verb === "back") go(ui, "rows", "copies");
  else if (verb === "edge:down" && ui.row0 + SLOTS < list.length) ui.row0++;
  else if (verb === "edge:up") { if (ui.row0 > 0) ui.row0--; else enterBar(host, "settings", target); }   // list at its top: onto the cog
  else if (verb === "confirm" && pick) go(ui, "bring", "bring", pick.id);
}

// ← goes Home; the room's ring goes back on what it was on when the cog was pressed (a mibi only while it is still in the room).
function leave(host, ring) {
  host.ui.home.f = "settings"; host.goto("home");
  if (!ring) return;
  const viv = host.ui.viv, id = /^resident\.(.+)$/.exec(ring)?.[1];
  const there = id && S.inRoom(host.st, host.st.face?.room ?? 0).find((one) => String(one.id) === id);
  if (id && !there) return;
  viv.f = ring;
  if (there) { viv.pin = viv.last = there.id; host.ui.hab.id = there.id; }
}

// `target`: realm | copies | companion | sleeping | rest | sleep, copy0 to copy9 in the list, bring.
export function intent(host, target, verb) {
  const ui = host.ui.settings;
  if (ui.mode === "bring") return bringStep(host, ui, verb);
  if (ui.mode === "list") return listStep(host, ui, target, verb);
  if (verb === "confirm" && target === "rest") {   // a room or your land
    host.saveSettings({ restOn: host.settings.restOn === "land" ? "room" : "land" });
  }
  else if (verb === "confirm" && target === "copies" && host.copies.list.length) { go(ui, "list", "copy0"); ui.row0 = 0; }
  else if (verb === "back") leave(host, ui.ret);
}

// The hold ring is full on a copy's bring-back: today's realm is kept as a copy first, then the copy is put in as the realm
// and Home opens with the line of the realm brought back.
export async function held(host) {
  const ui = host.ui.settings, copy = host.copies.list.find((one) => one.id === ui.pick);
  if (ui.mode !== "bring" || !copy || ui.busy || !S.docked(host.st)) return false;
  ui.busy = true;
  try {
    const done = await host.copies.bring(copy);
    if (done.ok) { host.goto("home"); host.say(restoredLine(done.day, "snapshot", done.time)); return true; }
    const words = host.specs.settings.strings.copies.failed;
    host.say(words[done.why] ?? words["not written"]);
  } finally { ui.busy = false; }
  return true;
}
