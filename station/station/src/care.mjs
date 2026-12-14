// The care moment (S5 step 4; care.json): a mibi AT HOME, in the room view, once between two expeditions (the Station's turn is the clock),
// right after she has used one of her features, does her kind's care habit where she stands for `showMs`. A ring is on her while it lasts;
// staying with her for `holdMs` (a hold on ✓ or a finger on her) finishes it and leaves ONE sample of her on her page. Letting go, or letting it
// pass, loses nothing and counts nothing. Only a kind named in care.json (its pose picture placed) has care moments: no code per kind.
// Saved, additive (an older save holds none): `mibi.care = { turn }` the turn she was last offered one; `mibi.samples = [{ kind, feat, turn, at?, line }]`.
// Not saved: the moment itself (`CareMoment`), which a reload ends: nothing is lost by that.
import * as S from "./state.mjs";
import CARE from "../../ui/specs/station/care.json" with { type: "json" };
import { atHome } from "./features.mjs";
import { fill } from "./views/words.mjs";

export const SPEC = CARE;
export const kindOf = (mibi) => CARE.kinds[S.speciesOf(mibi)] ?? null;
export const hasCare = (mibi) => !!kindOf(mibi);
// The turn she was last offered a moment (-1 when never).
export const lastTurn = (mibi) => (Number.isInteger(mibi?.care?.turn) ? mibi.care.turn : -1);
export const samplesOf = (mibi) => (Array.isArray(mibi?.samples) ? mibi.samples : []);

// May a moment be offered to her now? `active` = the moment on in her room, if any (one mibi in a room at a time).
export function canOffer(st, mibi, room, active = null, now = Date.now(), settings = S.DEFAULT_SETTINGS) {
  if (!mibi || mibi.released || !hasCare(mibi) || mibi.room !== room) return false;
  if (active && active.room === room) return false;
  if (S.inStore(mibi) || S.mibiStage(st, mibi, settings) === "juvenile") return false;
  return lastTurn(mibi) !== (st.turn | 0) && atHome(st, mibi, now);
}
// The word of where she was: "at the pool".
export const whereOf = (feat) => CARE.where[feat] ?? "here";

// A feature's behaviour has just ended for her: offer her moment if the rules allow. Returns the moment { id, room, kind, feat, start, until, done } or null.
// The offer is marked on her now (once between two expeditions): the ring passing loses nothing, and nothing is counted anywhere else.
export function offer(st, mibi, room, feat, active = null, now = Date.now(), settings = S.DEFAULT_SETTINGS) {
  if (!canOffer(st, mibi, room, active, now, settings)) return null;
  if (!mibi.care || typeof mibi.care !== "object") mibi.care = {};
  mibi.care.turn = st.turn | 0;
  return { id: String(mibi.id), room, kind: S.speciesOf(mibi), feat, start: now, until: now + CARE.showMs, done: false };
}
// The ring is on her while the moment has not ended or been finished.
export const isOn = (moment, now = Date.now()) => !!moment && !moment.done && now < moment.until;
// How far her ring is filled when she has been stayed with since `heldSince` (ms), 0..1.
export const fillOf = (heldSince, now) => (heldSince == null ? 0 : Math.max(0, Math.min(1, (now - heldSince) / CARE.holdMs)));
// The ring's picture by how full it is: the four signed steps.
export const stepOf = (f) => Math.min(CARE.ring.fill.length - 1, Math.floor(f * CARE.ring.fill.length));
// A finished moment: ONE sample of her, kept on her page. Once per moment (`done`). Returns { ok, sample } or { ok: false }.
export function finish(st, mibi, moment, now = Date.now()) {
  const k = mibi && kindOf(mibi);
  if (!k || !moment || moment.done || String(mibi.id) !== moment.id) return { ok: false };
  moment.done = true;
  if (!Array.isArray(mibi.samples)) mibi.samples = [];
  const sample = { kind: moment.kind, feat: moment.feat, turn: st.turn | 0, ...(now >= S.GOOD_CLOCK ? { at: now } : {}) };
  mibi.samples.push(sample);
  S.logEv(st, mibi.name + " · " + k.sample + " kept");
  return { ok: true, sample };
}
// The line of a sample ("A tuft from Wren, shaken dry at the pool"); "" for a kind that is not (or no longer) switched on.
export function lineOf(mibi, sample) {
  const k = CARE.kinds[sample.kind];
  return k ? fill(k.line, { Name: mibi.name, where: whereOf(sample.feat) }) : "";
}
// What her page shows: the newest line, how many she has, and the look (chapter) it sits beside. null when she has none.
export function pageSample(mibi) {
  const list = samplesOf(mibi).filter((one) => CARE.kinds[one.kind]);
  if (!list.length) return null;
  const last = list[list.length - 1], k = CARE.kinds[last.kind];
  const count = fill(CARE.strings.pageCount, { n: list.length });
  return { line: lineOf(mibi, last), n: list.length, chapter: k.chapter, glyph: k.glyph, noun: list.length > 1 ? `${k.sample} · ${count}` : k.sample, note: fill(CARE.strings.pageNote, { the: k.the, look: k.look }), count };
}
// The words of the moment: the foot line, the offer on ✓, the close view's card.
export function wordsOf(mibi) {
  const k = kindOf(mibi), s = CARE.strings, v = { Name: mibi.name, what: k.what, look: k.look };
  return { foot: fill(s.foot, v), offer: fill(s.offer, v), title: fill(s.title, v), stay: s.stay, letGo: s.letGo, up: fill(s.up, v), holdLine: s.holdLine, context: s.context };
}
