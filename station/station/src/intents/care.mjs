// The care moment up close (care.mjs; walkthrough picture 7): her close view opens with her doing her habit large. Staying
// with her (✓ held, or a finger on her) for `holdMs` finishes it and leaves one sample; letting go ends the hold, ← goes back to
// the room. No score, no timing test, nothing to fail. `host.ui.hab.care = { moment, heldSince (ms or null), shownAt }`; the
// moment is the room's (intents/vivarium.mjs), kept there until its ring passes.
import * as S from "../state.mjs";
import * as C from "../care.mjs";
import { openPage } from "./pods.mjs";

export const careOf = (host) => (host.ui.screen === "pods" && host.ui.pods.page != null && (host.ui.pods.at ?? "rail") === "rail" ? host.ui.hab.care ?? null : null);   // the care moment runs on her page
// ✓ on her (or a tap on her) while the ring is on her in the room.
export function openCare(host, mibi, moment) {
  const hab = host.ui.hab;
  hab.id = mibi.id; hab.care = { moment, heldSince: null, shownAt: host.now() };
  openPage(host, mibi, null, "vivarium");   // her page, the room kept to go back to; the ring on her picture
}
// A hold begins (✓ down, or a finger on her) or ends (let go).
export function hold(host, on) {
  const care = careOf(host);
  if (!care || host.ui.bar) return false;   // the ring is on the cog (only once the moment is done): ✓ is the cog's, it opens Settings
  if (care.moment.done) return true;   // completed: a press or a hold does nothing (no second sample)
  care.heldSince = on ? care.heldSince ?? host.now() : null;
  return true;
}
// A finger on her (inside the picture's rectangle) or lifted: the same hold.
export function touch(host, on, spot) {
  if (on) {
    const across = spot[0], down = spot[1], [left, top, width, height] = host.specs.pods.regions.page.wide.left;
    if (!careOf(host) || across < left || across >= left + width || down < top || down >= top + height) return false;
  }
  return hold(host, on);
}
// The props' view of the moment up close.
export const propsOf = (ui) => C.upCloseOf(ui);
// Each frame: a hold that has lasted long enough finishes the moment and keeps the sample; the close view's card shows its line.
export function tick(host) {
  const care = careOf(host);
  if (!care || care.heldSince == null || care.moment.done) return;
  const now = host.now();
  if (C.fillOf(care.heldSince, now) < 1) return;
  const mibi = S.mibiById(host.st, +care.moment.id);
  care.heldSince = null;
  const done = mibi && C.finish(host.st, mibi, care.moment, now);
  if (done?.ok) host.save();
}
