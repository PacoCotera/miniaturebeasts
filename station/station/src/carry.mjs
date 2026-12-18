// Carrying keys (keymap option 1, owner ruling 2026-11-07): a colour key goes to its room carrying what the ring is on. Pure: `carryPlan(m, key)` says what a key would carry from the screen as it is
// (m = { st, sv, settings, ui, specs }: the host's `h`, or the page's own parts), `cuesOf(m)` is the bottom line's cues (the key's room icon and a word, one a live carry), and `snapshot` / `restore`
// keep and bring back where a carry started (← after a carry, the lead's ruling). Nothing here draws or spends. The yellow key (Home) never carries.
//   ring on                  green (Vivarium)                    blue (Pods)                           purple (Library)
//   a mibi                   up close (not from Habitat)         -                                     its family (Level 3)
//   a species (Library)      Visit: its mibi up close            -                                     -
import { landNameOf } from "./land.mjs";
import * as S from "./state.mjs";
import * as Lib from "./library.mjs";
import { frameOf, frameIds } from "./genome.mjs";
import { idOf } from "./views/vivarium-props.mjs";
import { measureRole } from "../../ui/specs/measure.mjs";

export const KEYS = ["research", "habitat", "library"];   // blue, green, purple: the order the keys stand in on the device (yellow, blue, green, purple: Home, Pods, Vivarium, Library) and the cues after them
export const ROOM_MARK = { habitat: "vivarium", research: "research", library: "library" };   // the frame's room mark of each key (frame.json regions.marks.room)
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const words = (m) => m.specs?.frame?.strings?.carry ?? {};
const fill = (t, o) => String(t).replace(/\{(\w+)\}/g, (_, k) => (k in o ? o[k] : "{" + k + "}"));
// The face's Inter metrics (face/dist/metrics.json): a filled species word that is wider than a Call tag's room reads "Its page" / "Its pods" (the copywriter's safety net, the same rule as the way back's "Back").
let METRICS = null;
export const setMetrics = (x) => { METRICS = x; };
export function tagRoom(frame) { const A = frame?.regions?.answer ?? frame?.answer; return A ? A.w - 2 * A.pad - 24 - A.capGap : 98; }   // 150 - 2 x 10 - 24 - 8 = 98 px
function fitWord(m, filled, fallback) {
  const metrics = m.metrics ?? METRICS, frame = m.specs?.frame, A = frame?.regions?.answer ?? frame?.answer; if (!metrics || !A) return filled;
  return measureRole(metrics, frame, A.role)(filled) <= tagRoom(frame) ? filled : fallback;
}
const livingMibi =(st, id) => { const x = id != null ? S.mibiById(st, id) : null; return x && !x.released ? x : null; };

// What the ring is on: { kind: "mibi", mibi } | { kind: "bud", species } | { kind: "species", species } | null.
export function subjectOf(m) {
  const { st, ui } = m, sc = ui.screen;
  // her whole view: the green key names it (land-name-1)
  if (sc === "pods" && ui.pods?.view === "land" && !ui.pods.follow && ui.pods.page == null) {
    return ui.pods.offer || ui.pods.landmark ? null : { kind: "land" };   // an ask's foot is its own two words only
  }
  if (sc === "pods" && ui.pods?.view === "land" && ui.pods.follow) {   // her close view on your land (land-diary-1)
    const x = livingMibi(st, ui.pods.follow.id);
    return x ? { kind: "landMibi", mibi: x } : null;
  }
  if (sc === "habitat") { const x = livingMibi(st, ui.hab.id); return x ? { kind: "mibi", mibi: x } : null; }
  if (sc === "vivarium") { const f = ui.viv.f ?? "", id = idOf(f) ?? (/^(?:cell|plate)\./.test(f) ? ui.viv.last : null), x = livingMibi(st, id); return x && !/^room\./.test(f) ? { kind: "mibi", mibi: x } : null; }
  if (sc === "incubator") { const b = st.bud; return b?.species && frameIds().includes(b.species) ? { kind: "bud", species: b.species } : null; }   // the pod that is growing: the purple key shows its species' page once the species is met
  if (sc === "library") { const id = ui.lib.l1; return id && frameIds().includes(id) && Lib.speciesStatus(st, id) !== "unmet" ? { kind: "species", species: id } : null; }
  if (sc === "library.species") { const id = ui.lib.species; return id && frameIds().includes(id) ? { kind: "species", species: id } : null; }
  if (sc === "library.family") { const id = ui.lib.species, n = ui.lib.l3?.[id]?.node, x = /^node\.(\d+)$/.test(n ?? "") ? livingMibi(st, +n.slice(5)) : null; return x ? { kind: "mibi", mibi: x } : null; }
  return null;
}
const homeMibiOf = (st, sid) => st.mibis.find((x) => !x.released && S.speciesOf(x) === sid) ?? null;

// An open panel, namer, placer or hatch card: a room key closes it and acts as everywhere, so nothing carries.
const held = ({ ui }) => ui.idle || ui.panel || ui.hab?.namer || ui.pods?.namer || ui.hab?.placer || ui.hab?.hatchcard;

// The plan of one key: { act, word, ...what } or null where the key has nothing to carry (it does what it does today).
export function carryPlan(m, key) {
  const { st, settings, ui } = m; if (held(m)) return null;
  const sub = subjectOf(m), W = words(m); if (!sub || !KEYS.includes(key)) return null;
  if (sub.kind === "land") {   // the green key on the whole view: the land's name, in the namer
    const words = m.specs?.pods?.strings?.nursery?.land;
    return key === "habitat" ? { act: "landname", word: landNameOf(st) ? words?.rename ?? "Rename it" : words?.name ?? "Name it" } : null;
  }
  if (sub.kind === "landMibi") {   // the green key: her card, with Bring back
    const word = fill(m.specs?.pods?.strings?.nursery?.land?.diary?.see ?? "See {name}", { name: S.cap(sub.mibi.name) });
    return key === "habitat" ? { act: "landcard", word, mibi: sub.mibi.id } : null;
  }
  if (sub.kind === "bud") return key === "library" && Lib.speciesStatus(st, sub.species) !== "unmet" ? { act: "page", word: fitWord(m, fill(W.page ?? "{Name} page", { Name: S.cap(frameOf(sub.species).species.name) }), W.itsPage ?? "Its page"), species: sub.species } : null;
  if (sub.kind === "mibi") {
    const x = sub.mibi, sid = S.speciesOf(x);
    if (key === "habitat") return ui.screen === "habitat" ? null : { act: "close", word: W.look ?? W.visit ?? "Visit", mibi: x.id };
    if (key === "research") return null;
    return ui.screen === "library.family" ? null : Lib.speciesStatus(st, sid) === "found" ? { act: "family", word: W.family ?? "Family", mibi: x.id } : null;
  }
  if (sub.kind === "species") {
    const sid = sub.species;
    if (key === "habitat") { const x = homeMibiOf(st, sid); return x ? { act: "close", word: W.visit ?? "Visit", mibi: x.id } : null; }
    return null;
  }
  return null;
}
// A carry that does what ✓ already says needs no cue (the controls scheme): green on a mibi in the Vivarium (✓ goes up close). The key still carries.
export const sameAsConfirm = (m, plan) => plan.act === "close" && m.ui.screen === "vivarium";
// The bottom line's cues: [{ key, room, word }] in key order, one for each live carry that is not what ✓ says. A carry that was just made shows its own key as a second-tap cue ({ ..., second: true }: the room's name; a second tap is the room's top).
export function cuesOf(m) {
  if (held(m)) return [];
  const out = []; for (const key of KEYS) {
    if (m.ui.carry?.key === key) { const word = m.specs?.frame?.strings?.answer?.rooms?.[key]; if (word && word !== originWord(m)) out.push({ key, room: ROOM_MARK[key], word, second: true }); continue; }   // the key just carried: a second tap is its room's top; its cue is the room's name in mist (dropped when ← already says that word: originWord), the first thing dropped when the line is full
    const c = carryPlan(m, key); if (c && !sameAsConfirm(m, c)) out.push({ key, room: ROOM_MARK[key], word: c.word }); }
  return out;
}

// The way back's word while a carry is live (← goes back to where the carry started, not up): the place's own name, its title, or the mibi's label where the place is one thing (up close).
export function originWord(m) {
  const c = m.ui.carry; if (!c || m.ui.screen !== c.to) return null;
  const from = c.from.screen, T = m.specs?.frame?.strings?.titles ?? {};
  if (from === "habitat") return S.mibiById(m.st, c.from.hab?.id)?.name ?? T.habitat ?? null;
  return T[from] ?? null;
}
// Call's answer, as the frame carries it (props frame.answer): a tag over each key in the order they stand on the device (Home, Pods, Vivarium, Library): the key's room mark and what it would do now (the carry's word, else its room's name),
// then ✓'s and ←'s words from the bottom line and Call's own. The face draws the tags where the keys are (frame.json answer).
export const KEY_ORDER = ["home", "research", "habitat", "library"];
export function answerOf(m, line = {}) {
  const A = m.specs?.frame?.strings?.answer ?? {}, R = A.rooms ?? {};
  return { keys: KEY_ORDER.map((k) => ({ room: k === "home" ? "home" : ROOM_MARK[k], word: k === "home" ? R.home ?? "Home" : carryPlan(m, k)?.word ?? R[k] ?? k })), ok: line.ok ?? "", back: line.back ?? "", call: A.hide ?? "Hide this" };
}
// ---- where a carry started ----
const plain = (o) => { const r = {}; for (const k of Object.keys(o ?? {})) if (k !== "focus" && k !== "f" && typeof o[k] !== "function") r[k] = structuredClone(o[k]); return r; };
export function snapshot(h) {
  const ui = h.ui, p = ui.pods;
  return { screen: ui.screen, pods: plain(p), podsFocus: p.focus.cur ?? null, hab: plain(ui.hab), viv: plain(ui.viv), lib: plain(ui.lib), homeF: ui.home?.f ?? null };
}
export function restore(h, from) {
  const ui = h.ui; Object.assign(ui.pods, structuredClone(from.pods)); ui.pods.focus.set(from.podsFocus);
  Object.assign(ui.hab, structuredClone(from.hab)); Object.assign(ui.viv, structuredClone(from.viv)); Object.assign(ui.lib, structuredClone(from.lib));
  h.goto(from.screen);   // the screen's own state was kept: a carry is a peek
}
