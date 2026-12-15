// Settings' intents (settings.json keys): ← goes Home with the ring on the Settings knob; the rows have three steps of their own (UI.settings.mode):
//   rows   ✓ on The Station rests on changes it; ✓ on Copies of your realm opens the list (when there are copies). ✓ does nothing on the other rows yet: the plates that Put this realm to sleep opens come with the sleep's own screens.
//   list   the copies, newest first: ✓ on one opens its bring-back; the pad past the ten shown moves the list (the face says edge:up / edge:down); ← goes back to the rows
//   bring  the copy against now: a ✓ held for 3 seconds (the frame's hold ring, only while the Companion is docked) brings it back; a short ✓ says why not when it is not docked; ← goes back to the list
// The pad is the face's (focus.graph, graphList, graphBring); the host keeps the ring (`focus`).
import * as S from "../state.mjs";
import { SLOTS } from "../views/settings-props.mjs";
import { restoredLine } from "../views/words.mjs";

// The ring moved to a row or a copy (the face says `realm`, `copies`, ... `copy3`, `bring`): Settings keeps it.
export function focus(h, target) { h.ui.settings.f = target; }

const copyIndex = (h, id) => Math.max(0, h.copies.list.findIndex((e) => e.id === id));
const toRows = (u) => Object.assign(u, { mode: "rows", f: "copies", pick: null });

// `target`: realm | copies | companion | sleeping | rest | sleep, copy0 to copy9 in the list, bring.
export function intent(h, target, verb) {
  const u = h.ui.settings;
  if (u.mode === "bring") {
    if (verb === "back") { const at = copyIndex(h, u.pick); u.mode = "list"; u.pick = null; u.f = "copy" + Math.max(0, at - u.row0); return; }
    if (verb === "confirm" && !S.docked(h.st)) h.say(h.specs.settings.strings.reasons["not docked"]);   // the same words as Put this realm to sleep
    return;   // docked: only the held ✓ acts (held, below)
  }
  if (u.mode === "list") {
    if (verb === "back") { toRows(u); return; }
    const at = u.row0 + Number(String(target).replace("copy", "")), n = h.copies.list.length;
    if (verb === "edge:down") { if (u.row0 + SLOTS < n) u.row0++; return; }
    if (verb === "edge:up") { if (u.row0 > 0) u.row0--; return; }
    if (verb === "confirm" && h.copies.list[at]) { u.pick = h.copies.list[at].id; u.mode = "bring"; u.f = "bring"; }
    return;
  }
  if (verb === "confirm" && target === "rest") {   // The Station rests on: a room (today's rest) or your land, saved with the settings
    h.saveSettings({ restOn: h.settings.restOn === "land" ? "room" : "land" }); return;
  }
  if (verb === "confirm" && target === "copies" && h.copies.list.length) { Object.assign(u, { mode: "list", row0: 0, f: "copy0" }); return; }
  if (verb === "back") { h.ui.home.f = "settings"; h.goto("home"); return; }
}

// The hold ring is full on a copy's bring-back: today's realm is kept as a copy first, then the copy is put in as the realm and Home opens with the line of the realm brought back.
export async function held(h) {
  const u = h.ui.settings, copy = h.copies.list.find((e) => e.id === u.pick);
  if (u.mode !== "bring" || !copy || u.busy || !S.docked(h.st)) return false;
  u.busy = true;
  try {
    const r = await h.copies.bring(copy);
    if (!r.ok) { h.say(h.specs.settings.strings.copies.failed[r.why] ?? h.specs.settings.strings.copies.failed["not written"]); return true; }
    h.goto("home"); h.say(restoredLine(r.day));
  } finally { u.busy = false; }
  return true;
}
