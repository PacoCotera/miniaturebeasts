// The care moment (S5 step 4): once between two expeditions, only at home, only a kind with a pose, one sample per finished moment, an old save loads.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setFrames } from "../src/genome.mjs";
import * as S from "../src/state.mjs";
import * as F from "../src/features.mjs";
import * as C from "../src/care.mjs";
S.useNameList("en-short-1");

const here = path.dirname(fileURLToPath(import.meta.url)), fdir = path.resolve(here, "../../species/frames/language");
setFrames(readdirSync(fdir).filter((f) => f.startsWith("species-")).map((f) => JSON.parse(readFileSync(path.join(fdir, f), "utf8"))));
const settings = { ...S.DEFAULT_SETTINGS, economy: "decided" };
const T0 = Date.UTC(2026, 11, 13, 12, 0, 0), LATER = T0 + 4 * 60000, REEDS = 1;
// Reeds with a done pool: a Loika there is at home (reeds and shallow water).
function world() {
  const st = S.freshSt("w1", 5, 1000); S.normalize(st); st.rooms = 2; st.e = 9; st.firstMibi = false;
  S.seedAdults(st, "S01", 7, 2, settings); for (const m of st.mibis) { m.born = 1; m.room = REEDS; }
  F.buildFeature(st, settings, { room: REEDS, spot: 0, kind: "pool", now: T0 });
  return st;
}
const reload = (st) => { const c = JSON.parse(JSON.stringify(st)); S.normalize(c); return c; };

test("a moment is offered once between two expeditions, and the next turn offers one again", () => {
  const st = world(), m = st.mibis[0];
  const one = C.offer(st, m, { room: REEDS, feat: "pool", now: LATER });
  assert.ok(one, "offered"); assert.equal(one.until - one.start, C.SPEC.showMs);
  assert.equal(C.offer(st, m, { room: REEDS, feat: "pool", now: LATER + 60000 }), null, "not twice in the same turn");
  st.turn += 1;
  assert.ok(C.offer(st, m, { room: REEDS, feat: "pool", now: LATER + 120000 }), "after the next expedition");
});
test("only at home: a room without her first two likes offers nothing", () => {
  const st = world(), m = st.mibis[0];
  assert.equal(C.canOffer(st, m, { room: REEDS, now: T0 }), false, "the pool is still being built");
  assert.equal(C.canOffer(st, m, { room: REEDS, now: LATER }), true);
  m.room = 0; assert.equal(C.canOffer(st, m, { room: 0, now: LATER }), false, "a room with neither reeds nor water");
});
test("only a kind whose pose is in the game: no ring for a kind not named in care.json", () => {
  const st = world(); S.seedAdults(st, "S04", 9, 1, settings);
  const o = st.mibis.find((x) => S.speciesOf(x) === "S04"); if (!o) return;
  o.room = REEDS; assert.equal(C.hasCare(o), false); assert.equal(C.canOffer(st, o, { room: REEDS, now: LATER }), false);
});
test("one mibi in a room at a time", () => {
  const st = world(), [a, b] = st.mibis, on = C.offer(st, a, { room: REEDS, feat: "pool", now: LATER });
  assert.equal(C.canOffer(st, b, { room: REEDS, active: on, now: LATER + 1000 }), false); assert.equal(C.canOffer(st, b, { room: REEDS, now: LATER + 1000 }), true);
});
test("the moment ends by itself and nothing is lost: no sample, no count", () => {
  const st = world(), m = st.mibis[0], on = C.offer(st, m, { room: REEDS, feat: "pool", now: LATER });
  assert.equal(C.isOn(on, LATER + 19999), true); assert.equal(C.isOn(on, LATER + 20000), false);
  assert.equal(C.samplesOf(m).length, 0); assert.equal(C.pageSample(m), null);
});
test("a finished moment leaves ONE sample, once, with its line", () => {
  const st = world(), m = st.mibis[0], on = C.offer(st, m, { room: REEDS, feat: "pool", now: LATER });
  const r = C.finish(st, m, on, LATER + 9000); assert.equal(r.ok, true);
  assert.equal(C.finish(st, m, on, LATER + 9500).ok, false, "the same moment leaves no second"); assert.equal(C.samplesOf(m).length, 1);
  assert.equal(C.pageSample(m).line, `A tuft from ${m.name}, shaken dry at the pool`); assert.equal(C.pageSample(m).total, 1);
  const c = reload(st); assert.equal(C.pageSample(c.mibis[0]).total, 1, "kept in the save");
  assert.equal(C.canOffer(c, c.mibis[0], { room: REEDS, now: LATER + 1 }), false, "no second moment this turn after reload");
});
test("the ring fills as she is stayed with, in four signed steps", () => {
  assert.equal(C.fillOf(null, 5), 0); assert.equal(C.fillOf(0, C.SPEC.holdMs / 2), 0.5); assert.equal(C.fillOf(0, 99999), 1);
  assert.deepEqual([0, 0.25, 0.5, 0.99, 1].map(C.stepOf), [0, 1, 2, 3, 3]);
});
test("an old save loads: no care, no samples, nothing changed", () => {
  const st = world(); delete st.mibis[0].care; delete st.mibis[0].samples; const c = reload(st), m = c.mibis[0];
  assert.equal(C.lastTurn(m), -1); assert.deepEqual(C.samplesOf(m), []); assert.equal(C.pageSample(m), null);
});
test("every kind switched on has its pose picture placed in the masters", () => {
  const index = JSON.parse(readFileSync(path.resolve(here, "../../ui/assets/masters/index.json"), "utf8")).masters;
  for (const [sp, k] of Object.entries(C.SPEC.kinds)) assert.ok(index[`mibi-adult-${sp}-${k.pose}-304x312`], `${sp} ${k.pose}`);
  for (const sp of ["S17", "S20"]) assert.ok(index[`mibi-juvenile-${sp}-${C.SPEC.kinds[sp].pose}-304x312`], `${sp} young`);
});
test("her page and the close view read the moment", () => {
  const st = world(), m = st.mibis[0], on = C.offer(st, m, { room: REEDS, feat: "pool", now: LATER });
  const up = { screen: "pods", pods: { page: m.id }, hab: { care: { moment: on, heldSince: LATER } } };   // the moment runs on her page
  assert.deepEqual(C.upCloseOf(up, LATER + 4000), { id: on.id, fill: 0.5, done: false });
  assert.equal(C.upCloseOf({ ...up, screen: "vivarium" }, LATER), null);
  C.finish(st, m, on, LATER + 9000);
  const page = C.pageSample(m);
  assert.ok(page.noun && page.count, "the page has its noun and its count");
  assert.deepEqual(C.sampleProp(page), { sample: page.line, sampleGlyph: "sample-tuft-24" }); assert.deepEqual(C.sampleProp(null), {});
  assert.equal(C.upCloseOf({ ...up, hab: { care: { moment: on, heldSince: null } } }, LATER).done, true, "a finished moment reads as done");
  m.samples.push({ ...m.samples[0] }); const two = C.sampleProp(C.pageSample(m));
  assert.equal(two.sample, `${page.line} · 2 kept`, "with more than one sample the count is drawn with the line");
  const line = { ok: null, subject: "" }; C.offerLine(line, m, { id: String(m.id) });
  assert.ok(line.ok && line.subject);
});

// The lens on her own page (S5 step 4): the first lens in each chapter is free; each further one uses up a care sample.
import { frameOf } from "../src/genome.mjs";
const lensWorld = () => {
  const st = world(), m = st.mibis[0], chs = frameOf(S.speciesOf(m)).chapters.filter((c) => !S.isDoingChapter(c) && c.traits.length >= 3);
  const ch = chs[0]; S.pageOf(m).looked.push(...chs.map((c) => c.id)); return { st, m, ch, chs };
};
const sampleOf = (m, n = 1) => { m.samples = Array.from({ length: n }, (_, i) => ({ kind: "S01", feat: "pool", turn: i })); };
test("the lens: the first in a chapter is free, the next asks for a sample and uses it up", () => {
  const { st, m, ch } = lensWorld(); sampleOf(m, 2);
  const [a, b, c] = ch.traits;
  assert.deepEqual([S.lensIsFree(m, ch, a), S.lensHeld(m, ch, a)], [true, false]);
  assert.equal(S.pageLens(st, m, ch.id, a.id).spent, false, "free"); assert.equal(m.samples.length, 2, "nothing spent");
  assert.equal(S.lensIsFree(m, ch, ch.traits[0]), false);
  assert.equal(S.pageLens(st, m, ch.id, b.id).spent, true); assert.equal(m.samples.length, 1, "one sample used up");
  assert.equal(S.pageLens(st, m, ch.id, c.id).ok, true); assert.equal(m.samples.length, 0);
  assert.ok(S.pageLensed(m, a) && S.pageLensed(m, b) && S.pageLensed(m, c));
});
test("the lens: with no sample the row is held and nothing is spent; another chapter still has its free one", () => {
  const { st, m, chs } = lensWorld(), ch = chs[0]; S.pageLens(st, m, ch.id, ch.traits[0].id);
  assert.equal(S.lensHeld(m, ch, ch.traits[1]), true);
  assert.deepEqual(S.pageLens(st, m, ch.id, ch.traits[1].id), { ok: false, held: true });
  assert.equal(S.pageLensed(m, ch.traits[1]), false, "nothing was lensed");
  if (chs[1]) assert.equal(S.pageLens(st, m, chs[1].id, chs[1].traits[0].id).ok, true, "that chapter's first is free");
  sampleOf(m, 1); assert.equal(S.lensHeld(m, ch, ch.traits[1]), false, "a sample frees the row; it does not spoil");
});
test("the lens: an old save keeps what it showed, its free one in that chapter counts as spent", () => {
  const { st, m, ch } = lensWorld(); S.pageOf(m).carried[ch.traits[1].id] = true;
  const back = reload(st), m2 = back.mibis[0];
  assert.equal(S.pageLensed(m2, ch.traits[1]), true, "shown still");
  assert.equal(S.lensIsFree(m2, ch, ch.traits[0]), false); assert.equal(S.pageLens(back, m2, ch.id, ch.traits[0].id).held, true);
});
test("the lens: her page's words: the held row says why, a paid lens says it uses the sample, a sample answers on its row", () => {
  const { m, ch } = lensWorld(); sampleOf(m, 1);
  assert.equal(C.lensWord(m, ch, ch.traits[0], "Lens"), "Lens", "free in a chapter not yet lensed");
  S.pageOf(m).carried[ch.traits[0].id] = true;
  assert.equal(C.lensWord(m, ch, ch.traits[0], "Lens"), "Lens · uses a tuft");
  assert.equal(C.SPEC.strings.lensHeld, "Needs a sample: be with her at home");
  const page = C.pageSample(m);
  assert.equal(C.footNote(page, { id: page.chapter }, "x"), page.note); assert.match(page.note, /can answer one question/);
  assert.equal(C.footNote(page, { id: "other" }, "x"), "x");
});
// Follow-up: each doing has its own free lens; the count, the word and the spend use the one list of care samples.
const asKind = (st, sp) => { const m = st.mibis[0]; m.sp = sp; m.species = sp; m.samples = []; return m; };
test("the lens: free lenses with no samples: a body chapter's first, and each doing's own (Untuva 9, Tuikis 13, Azkon 10, Loika 6)", () => {
  for (const [sp, want] of [["S02", 9], ["S03", 13], ["S07", 10], ["S01", 6]]) {
    const st = world(), m = asKind(st, sp), fr = frameOf(sp), pg = S.pageOf(m); pg.looked.push(...fr.chapters.map((c) => c.id));
    for (const c of fr.chapters) for (const t of c.traits) if (t.nature === "doing") pg.sights[t.id] = S.PAGE_SIGHTS;
    let free = 0; for (const c of fr.chapters) for (const t of c.traits) if (S.pageLens(st, m, c.id, t.id).ok) free++;
    assert.equal(free, want, sp);
  }
});
test("the lens: two doings of one chapter are both free; a second coat trait asks for a sample", () => {
  const st = world(), m = asKind(st, "S03"), fr = frameOf("S03"), pg = S.pageOf(m);
  const dc = fr.chapters.find((c) => S.isDoingChapter(c) && c.traits.length >= 2), bc = fr.chapters.find((c) => !S.isDoingChapter(c) && c.traits.length >= 2);
  pg.looked.push(bc.id); for (const t of dc.traits) pg.sights[t.id] = S.PAGE_SIGHTS;
  const lens = (c, i) => S.pageLens(st, m, c.id, c.traits[i].id);
  assert.equal(lens(dc, 0).spent, false); assert.equal(lens(dc, 1).spent, false);
  assert.equal(lens(bc, 0).spent, false); assert.equal(lens(bc, 1).held, true);
});
test("the lens: a sample of a kind not in care.json is not counted, worded or spent", () => {
  const { st, m, ch } = lensWorld(), [a, b] = ch.traits; S.pageLens(st, m, ch.id, a.id);
  m.samples = [{ kind: "ZZ99", feat: "pool", turn: 0 }];
  assert.equal(S.lensSamples(m), 0); assert.equal(S.lensHeld(m, ch, b), true); assert.equal(C.lensWord(m, ch, b, "Lens"), "Lens");
  m.samples.push({ kind: "S01", feat: "pool", turn: 1 }, { kind: "S01", feat: "pool", turn: 2 });
  assert.equal(S.lensSamples(m), 2); assert.equal(S.pageLens(st, m, ch.id, b.id).spent, true);
  assert.deepEqual(m.samples.map((one) => one.kind + one.turn), ["ZZ990", "S012"], "the unknown one stays; the first care one went");
});

test("a hold let go while her board is open ends the hold: back on her page nothing is held, nothing finishes", async () => {
  const { hold, tick } = await import("../src/intents/care.mjs"), { openBoard } = await import("../src/intents/pods.mjs");
  const st = world(), m = st.mibis[0], on = C.offer(st, m, { room: REEDS, feat: "pool", now: LATER }), n = (m.samples ?? []).length;
  let now = LATER;
  const pods = { page: m.id, at: "rail", focus: { set() {} } }, hab = { care: { moment: on, heldSince: null } };
  const h = { st, now: () => now, save() {}, ui: { screen: "pods", pods, hab } };
  hold(h, true); openBoard(h);   // ✓ held, the blue key: her board opens
  assert.equal(h.ui.hab.care.heldSince, null);
  h.ui.pods.at = "rail"; now += C.SPEC.holdMs + 1000; tick(h);   // back on her page well past holdMs
  assert.ok(!on.done, "not done"); assert.equal((m.samples ?? []).length, n, "no sample");
});
