// The namer, an overlay over one mibi up close (namer.json): the state is `h.ui.hab.namer` while it is open, null otherwise. The keys, the modifier keys and the two actions are targets of its own graph (the face walks it);
// ✓ and ← on them are the intents here, with `screen: "namer"`. Nothing is written until Done; a room key or Idle closes it, writing nothing (intents/frame.mjs). The only event is `named`, the flash.
import * as S from "../state.mjs";
import { MARKS, gridOf, full, namerOf } from "../views/namer-props.mjs";
import { openPlacer } from "./placer.mjs";
import { landNameOf, nameLand } from "../land.mjs";

const fill = (t, o) => t.replace(/\{(\w+)\}/g, (_, k) => (k in o ? o[k] : "{" + k + "}"));
// Opens over your land: the field holds the land's name selected ("Your land" until it has one).
export function openLandNamer(host) {
  host.ui.pods.namer = fresh("land", null, landNameOf(host.st) ?? "Your land");
}
// Opens over the mibi up close: the field holds its name selected, capitals, the letters page, the ring on Done (focus.initial).
// `mode`: "meet" (the first ✓ of the meet) or "rename" (✓ on the name tag).
export function openNamer(h, mibi, mode) { const n = fresh(mode, mibi.id, mibi.name); if (h.ui.screen === "pods") h.ui.pods.namer = n; else h.ui.hab.namer = n; }   // on her page (Rename) the namer is the Pods screen's, as the land's is
const fresh = (mode, id, text) => ({ mode, id, text, fs: "selected", page: "letters", shift: false, f: "act.done", say: null, sugg: -1 });
// Closes: nothing written. The ring goes back to the screen beneath: the resident after the meet, the name after a rename (habitat.json focus.entry.namerClosed).
export function closeNamer(h) {
  const n = namerOf(h); if (!n) return;
  if (n.mode === "land") { h.ui.pods.namer = null; return; }
  if (h.ui.screen === "pods") { h.ui.pods.namer = null; h.ui.pods.ring = "btn.rename"; return; }   // closed on her page: the ring returns to Rename
  h.ui.hab.namer = null; h.ui.hab.f = n.mode === "meet" ? "resident" : "name";
}
const mibiOf = (h, n) => (n.mode === "land" ? null : S.mibiById(h.st, n.id));
// A refused press: the reason in amber for the message plate's time (frame.json regions.plate.showMs), then the line returns to what the field says.
function refuse(h, n, text) {
  const say = { text, tone: "refused" }; n.say = say;
  h.at(h.specs.frame.regions.plate.showMs, () => { if (namerOf(h) === n && n.say === say) n.say = null; });
}
// A character typed: it replaces a selection, is appended to typed text and starts an empty field; a mark first or beside another mark and anything past NAME_MAX is refused in words.
function type(h, n, c) {
  const Sg = h.specs.namer.strings.refuse, mark = MARKS.includes(c), typed = n.fs === "typed" ? n.text : "";
  if (mark && (!typed.length)) return refuse(h, n, Sg.first);
  if (mark && MARKS.includes([...typed].at(-1))) return refuse(h, n, Sg.twice);
  if (n.fs === "typed" && full(n)) return refuse(h, n, Sg.full);
  n.text = typed + c; n.fs = "typed"; n.shift = false; n.say = null; n.sugg = -1;   // after one letter the grid returns to small letters
}

// A keyboard character (core.mjs namerKey): a name starts with a capital, as the grid's keys do; the apostrophe is the grid's ’.
function typeKey(host, state, ch) {
  type(host, state, ch === "'" ? "’" : state.fs === "typed" && !state.shift ? ch : ch.toUpperCase());
}

// The phone's keyboard (main.mjs nameField): the input's whole text replaces the field, typed from an empty one a character at a
// time, so each follows the keys' rules: a letter the grid does not offer is dropped; a mark first or twice, or a letter past
// NAME_MAX, is refused in words, as a key is.
const offered = (spec, char) => MARKS.includes(char)
  || Object.values(spec.keys.pages).flat().some((key) => key != null && (key === char.toLowerCase() || key.toUpperCase() === char));
export function typeText(host, state, text) {
  Object.assign(state, { text: "", fs: "empty", shift: false, say: null, sugg: -1 });
  state.f = "act.done";   // the phone's Done (Enter) keeps the typed name
  for (const char of [...text.normalize("NFC").replace(/'/g, "’")]) if (offered(host.specs.namer, char)) typeKey(host, state, char);
}

// `target`: key.<i> | mod.shift | mod.space | mod.page | act.done | act.suggest.
export function intent(h, target, verb) {
  const n = namerOf(h); if (!n) return;
  const spec = h.specs.namer, m = mibiOf(h, n); if (!m && n.mode !== "land") { closeNamer(h); return; }
  n.f = target;
  if (verb === "back") {   // a selection is cleared, typed text loses its last character, an empty field closes the namer writing nothing
    if (n.fs === "selected") { n.text = ""; n.fs = "empty"; n.say = null; n.sugg = -1; }
    else if (n.fs === "typed") { n.text = [...n.text].slice(0, -1).join(""); n.fs = n.text.length ? "typed" : "empty"; n.say = null; n.sugg = -1; }
    else closeNamer(h);
    return;
  }
  if (verb?.startsWith("type:")) { typeKey(h, n, verb.slice(5)); return; }
  if (verb !== "confirm") return;
  if (target.startsWith("key.")) { const c = gridOf(spec, n)[+target.slice(4)]; if (c != null) type(h, n, c); }
  else if (target === "mod.shift") { if (n.fs === "typed") n.shift = !n.shift; }   // at the start of a name it does nothing
  else if (target === "mod.space") type(h, n, " ");
  else if (target === "mod.page") n.page = n.page === "letters" ? "accents" : "letters";
  else if (target === "act.suggest") {
    const names = S.peekNames(h.st, m, 12); if (!names.length) return;
    n.sugg = (n.sugg + 1) % names.length; n.text = names[n.sugg]; n.fs = "selected"; n.say = null;
  }
  else if (target === "act.done") {
    const why = S.nameProblem(h.st, m, n.text, true);
    if (why) { const R = spec.strings.refuse; refuse(h, n, fill(R[why.key], { holder: why.holder ?? "" })); return; }
    if (n.mode === "land") { nameLand(h.st, n.text); closeNamer(h); h.save(); return; }   // the land's name: no flash, nothing else follows
    const r = S.renameMibi(h.st, m, n.text); if (!r.ok) return;
    closeNamer(h);
    if (S.inCapsule(h.st, m)) openPlacer(h, m);   // a young still in her capsule: where will she live (placer.json)
    if (!r.kept) { h.save(); const e = h.specs.namer.events.named; h.play({ kind: e.kind, target: h.specs.habitat.events.named.target, ms: e.ms, hold: h.motion() ? e.hold : 0 }); }   // the name stands with the frame's 240 ms flash behind it; reduced motion: no flash
  }
}
