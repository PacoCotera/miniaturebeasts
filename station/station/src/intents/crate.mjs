// The crate screen's intents (crate.json): the sealed crate an ended expedition brought, one thing lifted a press.
// The state is `host.ui.crate` while it shows: { crate, at, opened, back } (crate.mjs). One target: the thing that comes out next.
//   ✓  opens the crate; then lifts the next pod, the supplies (all at once: the three counters count up) or the next find;
//      then What you learned (the kinds met, the habits noted, the landmarks found; skipped when the trip taught nothing), then the receipt.
//   ←  at any step (What you learned too) goes to the receipt (the same screen, all of it said); on the receipt ← goes to the room.
//   ✓  on the receipt is the next step: the Nursery on the first pod when pods came, else the room with the supplies line.
// Everything has arrived either way: nothing is written here but the screen (the stores changed at the dock, intents/arrival.mjs).
import { stepOf, counters, toReceipt } from "../crate.mjs";
import { openNursery } from "./nursery.mjs";

// The counters the top bar shows: held at what the stores held before the crate until its supplies are lifted.
export const holdCounters = (host) => { const shown = host.ui.crate; host.ui.cargo.shown = shown ? counters(host.st, shown) : null; };

// The receipt's ✓: the Nursery on the first pod when pods came, else the room.
// `room`: the receipt's ← (the room; the pods stay on the shelf).
export function leave(host, room = false) {
  const shown = host.ui.crate; if (!shown) return;
  host.ui.crate = null; host.ui.cargo.shown = null;
  const { from, arrival, said } = shown.back;
  if (said) host.ui.homeSaid = said;
  if (arrival && !room) openNursery(host, { from, arrival });
  else host.goto(from === "pods" ? "home" : from);
}

// `target`: crate.next.
export function intent(host, target, verb) {
  const shown = host.ui.crate; if (!shown) return;
  if (verb === "back") { if (shown.receipt) leave(host, true); else { toReceipt(shown); holdCounters(host); } return; }
  if (verb !== "confirm") return;
  const step = stepOf(shown);
  if (step === "open") shown.opened = true;
  else if (step === "lift") { shown.at++; holdCounters(host); }
  else if (step === "learned") { shown.learned = true; holdCounters(host); }
  else if (step === "receipt") { toReceipt(shown); holdCounters(host); }
  else leave(host);
}
