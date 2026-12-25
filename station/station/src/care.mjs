// The care moment (care.json): a mibi AT HOME, in the room view, once between two expeditions (the Station's turn is the clock),
// right after she has used one of her features, does her kind's care habit where she stands for `showMs`. A ring is on her
// while it lasts; staying with her for `holdMs` (a hold on ✓ or a finger on her) finishes it and leaves ONE sample of her
// on her page. Letting go, or letting it pass, loses nothing and counts nothing. Only a kind named in care.json (its pose
// picture placed) has care moments: no code per kind.
// Saved, additive (an older save holds none): `mibi.care = { turn }`, the turn she was last offered one;
// `mibi.samples = [{ kind, feat, turn, at? }]`. Not saved: the moment itself, which a reload ends: nothing is lost by that.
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

// May a moment be offered to her now? `where` = { room, active (the moment on in her room, if any: one mibi at a time),
// now, settings }. A moment is offered once.
export function canOffer(st, mibi, where) {
  const { room, active = null, now = Date.now(), settings = S.DEFAULT_SETTINGS } = where;
  if (!mibi || mibi.released || !hasCare(mibi) || mibi.room !== room) return false;
  if (active && active.room === room) return false;
  if (S.inStore(mibi) || S.mibiStage(st, mibi, settings) === "juvenile") return false;
  return lastTurn(mibi) !== (st.turn | 0) && atHome(st, mibi, now);
}
// The word of where she was: "at the pool".
export const whereOf = (feat) => CARE.where[feat] ?? "here";

// A feature's behaviour has just ended for her: offer her moment if the rules allow (`where` as canOffer's, plus `feat`,
// the kind of feature). Returns the moment { id, room, kind, feat, start, until, done } or null. The offer is marked on her
// now (once between two expeditions): the ring passing loses nothing, and nothing is counted anywhere else.
export function offer(st, mibi, where) {
  if (!canOffer(st, mibi, where)) return null;
  const now = where.now ?? Date.now();
  if (!mibi.care || typeof mibi.care !== "object") mibi.care = {};
  mibi.care.turn = st.turn | 0;
  const { room, feat } = where;
  return { id: String(mibi.id), room, kind: S.speciesOf(mibi), feat, start: now, until: now + CARE.showMs, done: false };
}
// The ring is on her while the moment has not ended or been finished.
export const isOn = (moment, now = Date.now()) => !!moment && !moment.done && now < moment.until;
// How far her ring is filled when she has been stayed with since `heldSince` (ms), 0..1.
export const fillOf = (heldSince, now) => (heldSince == null ? 0 : Math.max(0, Math.min(1, (now - heldSince) / CARE.holdMs)));
// The ring's picture by how full it is: the four signed steps.
export const stepOf = (full) => Math.min(CARE.ring.fill.length - 1, Math.floor(full * CARE.ring.fill.length));
// A finished moment: ONE sample of her, kept on her page. Once per moment (`done`). Returns { ok, sample } or { ok: false }.
export function finish(st, mibi, moment, now = Date.now()) {
  const kind = mibi && kindOf(mibi);
  if (!kind || !moment || moment.done || String(mibi.id) !== moment.id) return { ok: false };
  moment.done = true;
  if (!Array.isArray(mibi.samples)) mibi.samples = [];
  const sample = { kind: moment.kind, feat: moment.feat, turn: st.turn | 0, ...(now >= S.GOOD_CLOCK ? { at: now } : {}) };
  mibi.samples.push(sample);
  S.logEv(st, mibi.name + " · " + kind.sample + " kept");
  return { ok: true, sample };
}
// The line of a sample ("A tuft from Wren, shaken dry at the pool"); "" for a kind that is not (or no longer) switched on.
export function lineOf(mibi, sample) {
  const kind = CARE.kinds[sample.kind];
  return kind ? fill(kind.line, { Name: mibi.name, where: whereOf(sample.feat) }) : "";
}
// What her page shows: the newest line, how many she has, and the look (chapter) it sits beside. null when she has none.
export function pageSample(mibi) {
  const list = S.careSamples(mibi);
  if (!list.length) return null;
  const last = list[list.length - 1], kind = CARE.kinds[last.kind], count = fill(CARE.strings.pageCount, { kept: list.length });
  const note = fill(CARE.strings.pageNote, { the: kind.the, look: kind.look });
  return { line: lineOf(mibi, last), total: list.length, chapter: kind.chapter, glyph: kind.glyph, noun: kind.sample, note, count };
}
// How far her ring moves along x from the middle of her figure ("close" or "room"; px, + to the right), as her kind's pose needs:
// the glow pose's lit tail ball sits at one side, so the ring goes over the other side of her head. 0 for a kind with none.
export const ringDx = (mibi, view) => kindOf(mibi).ringDx?.[view] ?? 0;
// How far her ring is lowered from the top of her figure in the room (px), for a pose whose figure reaches above her head
// (the glow pose's lit tail ball), which would leave the ring floating clear of her. 0 for a kind with none.
export const ringDy = (mibi, view) => kindOf(mibi).ringDy?.[view] ?? 0;
// The foot's subject on her page: on the row that holds a sample, what it can answer (the lens uses it); else `fallback`.
export const footNote = (sample, chapter, fallback) => (sample && chapter && sample.chapter === chapter.id ? sample.note : fallback);
// ✓'s word for the lens on a trait: `base` when it is free (a chapter's first, a doing's own), else it says it uses up one of her samples.
export function lensWord(mibi, chapter, trait, base) {
  if (S.lensIsFree(mibi, chapter, trait)) return base;
  const list = S.careSamples(mibi);
  return list.length ? fill(CARE.strings.lensUses, { sample: CARE.kinds[list[0].kind].sample }) : base;
}
// The words of the moment: the foot line, the offer on ✓, the close view's card.
export function wordsOf(mibi) {
  const kind = kindOf(mibi), strings = CARE.strings, vals = { Name: mibi.name, what: kind.what, look: kind.look };
  return {
    foot: fill(strings.foot, vals), offer: fill(strings.offer, vals), title: fill(strings.title, vals),
    stay: strings.stay, letGo: strings.letGo, up: fill(strings.up, vals), holdLine: strings.holdLine, context: strings.context,
  };
}
// Her ring's numbers for a host: the moment up close and how full it is now ({ id, fill }) or null.
export const upCloseOf = (ui, now = Date.now()) => {
  const up = ui.screen === "pods" && ui.pods.page != null ? ui.hab.care : null;
  return up ? { id: up.moment.id, fill: up.moment.done ? 1 : fillOf(up.heldSince, now), done: !!up.moment.done } : null;
};

// Her page: the sample line as a prop (nothing when she has none).
// With more than one sample the count is drawn with the line ("{kept} kept"); one sample shows the line alone. Its glyph stands before it.
export const sampleProp = (sample) =>
  (sample ? { sample: sample.total > 1 ? `${sample.line} · ${sample.count}` : sample.line, sampleGlyph: sample.glyph } : {});

// The room's foot line while the ring is on her: ✓ Be with her, and what she is doing.
export function offerLine(line, mibi, moment) {
  if (!mibi || !moment || moment.id !== String(mibi.id) || !hasCare(mibi)) return;
  const words = wordsOf(mibi);
  line.ok = words.offer;
  line.subject = words.foot;
}
