// The hatch's up-close screen (the habitat identifier stays; habitat.json): the young a hatch has just opened, in her capsule, with her hatch card, her namer or her placer over it. Everything else about one mibi up close
// is her page (intents/pods.mjs, page-acts.mjs). The meet's first ✓ opens the namer (intents/namer.mjs); ← goes to the Vivarium's whole, the ring on her.
import * as S from "../state.mjs";
import { habitatShown } from "../trickle.mjs";
import { openNamer } from "./namer.mjs";
import { openForYoung } from "./hatchcard.mjs";

const fill = (t, o) => t.replace(/\{(\w+)\}/g, (_, k) => (k in o ? o[k] : "{" + k + "}"));
// The mibi up close: the chosen one, else the first the Companion does not carry, else the first.
export const shown = (h) => habitatShown(h.st, h.sv, h.ui.hab.id);
// The event of the spec, as the host plays it: reduced motion sends hold 0 (the key's own frame runs what follows).
const play = (h, name, over = {}) => { const e = h.specs.habitat.events[name], hold = h.motion() ? e.hold : 0; h.play({ kind: e.kind, target: e.target, ms: e.ms, hold, ...(e.cut ? { cut: true } : {}), ...(e.levels ? { levels: e.levels } : {}), ...over }); };
// A way into the hatch's screen (the hatch, Home's ✓ Meet): the first draw after a refusal at the dock says it once (events.refused).
export function enter(h, o = {}) {
  const sh = shown(h);
  if (sh && h.ui.meet != null && String(h.ui.meet) === String(sh.id)) play(h, "moment", { hold: o.meetHold ?? 0 });   // the meet plays its moment once (habitat.json events.meet); input is not held, but after the hatch's cutting key 300 ms (events.meet)
  const r = S.seenCarryRefusal(h.st, h.sv); if (!r) return;
  const m = S.mibiById(h.st, r.id); if (m) { h.say(fill(h.specs.habitat.strings.carryRefused, { name: m.name })); h.save(); }
}
// The meet is over at the first press (a cut); the focus message and the intent both end it.
export function endMeet(h) { if (h.ui.meet != null) { h.ui.meet = null; return true; } return false; }

// `target`: resident (the young in her capsule, or the meet's).
export function intent(h, target, verb) {
  const m = shown(h);
  if (!m) { if (verb === "back") h.goto("vivarium"); return; }
  if (verb === "back") { const a = h.ui.hab; if (a.id == null) a.id = m.id; h.ui.viv.last = a.id; endMeet(h); h.goto("vivarium", h.motion() ? h.specs.habitat.events.back.hold : 0); return; }
  if (verb !== "confirm" || target !== "resident") return;
  const meet = h.ui.meet != null && String(h.ui.meet) === String(m.id); endMeet(h);
  if (meet) { openNamer(h, m, "meet"); return; }
  if (S.inCapsule(h.st, m)) openForYoung(h, m);
}
