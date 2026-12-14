// The care moment up close (care.mjs; picture 7): her close view opens with her doing her habit large. Staying with her (✓ held, or a finger on her) for
// `holdMs` finishes it and leaves one sample; letting go ends the hold, ← goes back to the room. No score, no timing test, nothing to fail.
// `h.ui.hab.care = { moment, heldSince (ms or null), shownAt }`; the moment is the room's (intents/vivarium.mjs), kept there until its ring passes.
import * as S from "../state.mjs";
import * as C from "../care.mjs";

export const careOf = (h) => (h.ui.screen === "habitat" ? h.ui.hab.care ?? null : null);
// ✓ on her (or a tap on her) while the ring is on her in the room.
export function openCare(h, mibi, moment) {
  const a = h.ui.hab; a.id = mibi.id; a.f = "resident"; a.care = { moment, heldSince: null, shownAt: h.now() };
  h.goto("habitat");
}
// A hold begins (✓ down, or a finger on her) or ends (let go).
export function hold(h, on) {
  const care = careOf(h); if (!care || care.moment.done) return false;
  care.heldSince = on ? (care.heldSince ?? h.now()) : null;
  return true;
}
// Each frame: the hold that has lasted long enough finishes the moment; the sample is kept and her page says so.
export function tick(h) {
  const care = careOf(h); if (!care || care.heldSince == null || care.moment.done) return;
  const now = h.now(); if (C.fillOf(care.heldSince, now) < 1) return;
  const mibi = S.mibiById(h.st, +care.moment.id); care.heldSince = null;
  const done = mibi && C.finish(h.st, mibi, care.moment, now);
  if (done?.ok) { h.say(C.lineOf(mibi, done.sample)); h.save(); }
}
export const fillNow = (h) => { const care = careOf(h); return care && !care.moment.done ? C.fillOf(care.heldSince, h.now()) : care ? 1 : 0; };
