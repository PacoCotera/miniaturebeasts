// The hatch card, an overlay over the young up close (hatchcard.json; picture 11): she is in her capsule, whose she is, where she
// landed. The state is `host.ui.hab.hatchcard` while it is open, null otherwise: `{ id (the young in her capsule) }`. It has one
// target, ✓ Name her, and no ring; ✓ and ← on it are the intents here, with `screen: "hatchcard"`. Nothing is written here: ✓ opens the
// namer (naming her is what ends the card, state.mjs renameMibi); ← leaves her in her capsule, unnamed, in the Nursery, and ✓ on that capsule opens the
// card again; a room key or Idle closes it (intents/frame.mjs).
import * as S from "../state.mjs";
import { openNamer } from "./namer.mjs";
import { openPlacer } from "./placer.mjs";
import { openNursery } from "./nursery.mjs";

// Opens over the young up close: the card of a young who is not yet named. The meet (the first look at a new mibi) is
// over: the card is that look.
export function openHatchCard(host, young) { host.ui.meet = null; host.ui.hab.hatchcard = { id: young.id }; }
// Closes: nothing written, she stays in her capsule, the ring back on her.
export function closeHatchCard(host) { host.ui.hab.hatchcard = null; host.ui.hab.f = "resident"; }
// A young in her capsule asks where she goes: the card until she is named, then the rooms.
export function openForYoung(host, young) { if (S.unnamedYoung(host.st, young)) openHatchCard(host, young); else openPlacer(host, young); }

// `target`: card.name.
export function intent(host, target, verb) {
  const state = host.ui.hab.hatchcard; if (!state) return;
  const young = S.mibiById(host.st, state.id); if (!young || !S.inCapsule(host.st, young)) { closeHatchCard(host); return; }
  if (verb === "back") { closeHatchCard(host); openNursery(host, { from: "home" }); return; }   // she waits in her capsule: the Nursery shows it
  if (verb !== "confirm") return;
  host.ui.hab.hatchcard = null; openNamer(host, young, "meet");
}
