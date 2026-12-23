// The Companion's public key at the dock (companions.mjs): the Station keeps the first one it sees for a Companion (trust on first use); a different one for a known id is
// refused and logged, the stored key stays, and docking itself goes on. Through the Station's own game module too, as the dock message reaches it.
//   node --test prototypes/station/tests/companion-pub.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import * as C from "../src/companions.mjs";
import * as Takeover from "../src/takeover.mjs";
import * as S from "../src/state.mjs";
import { readdirSync, readFileSync } from "node:fs";
import { setFrames } from "../src/genome.mjs";
import { withSeals } from "./fixtures/sealed.mjs";
import { makeSnapshots } from "../src/snapshots.mjs";
import { listSleeping, wake } from "../src/sleeping.mjs";

const frames = new URL("../../species/frames/language/", import.meta.url), kinds = readdirSync(frames).filter((name) => name.startsWith("species-"));
setFrames(withSeals(kinds.map((name) => JSON.parse(readFileSync(new URL(name, frames), "utf8")))));
const memStore = (init = {}) => { const m = new Map(Object.entries(init)); return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); } }; };
const PUB1 = "A".repeat(43), PUB2 = "B".repeat(43);
const who = (id, pub) => ({ id, name: "Companion A", pub });
const A = "caaaaaaaaaaaa", B = "cbbbbbbbbbbbb";

test("trust on first use: the first key seen is kept; the same key again changes nothing", () => {
  const st = memStore();
  assert.equal(C.trustedPub(st, A), null, "nothing is trusted before a dock");
  assert.equal(C.companionDocked(st, who(A, PUB1)).pub, "new");
  assert.equal(C.knownCompanion(st, A).pub, PUB1); assert.equal(C.trustedPub(st, A), PUB1);
  const before = st.getItem(C.MAP_KEY);
  assert.equal(C.companionDocked(st, who(A, PUB1)).pub, "same");
  assert.equal(st.getItem(C.MAP_KEY), before, "the same key again writes the same map");
});

test("a different key for a known id is refused and logged; the stored key stays; the dock itself goes on", () => {
  const st = memStore(); let now = 1000;
  C.companionDocked(st, who(A, PUB1), { now: () => now });
  C.companionDocked(st, who(B, PUB2), { now: () => now });   // another Companion docked last
  const warn = console.warn; const said = []; console.warn = (m) => said.push(m);
  let r; try { r = C.companionDocked(st, who(A, PUB2), { now: () => ++now }); } finally { console.warn = warn; }
  assert.equal(r.pub, "mismatch"); assert.equal(r.switched, true, "the Companion still docks and its world shows");
  assert.equal(C.activeId(st), A);
  const k = C.knownCompanion(st, A);
  assert.equal(k.pub, PUB1, "the first key stays"); assert.equal(k.pubMismatch, true);
  assert.equal(C.trustedPub(st, A), null, "a sleep stays dimmed: nothing is trusted while the last dock offered another key");
  assert.deepEqual(C.stationMap(st).pubLog, [{ id: A, pub: PUB2, at: 1001 }], "logged in the map");
  assert.equal(said.length, 1, "and said once");
  assert.equal(C.companionDocked(st, who(A, PUB1)).pub, "same"); assert.equal(C.trustedPub(st, A), PUB1, "the first key docks again: trusted again");
  assert.equal(C.knownCompanion(st, A).pubMismatch, undefined);
});

test("a dock with no key, or a malformed one, records nothing and refuses nothing; another Companion has its own key", () => {
  const st = memStore();
  assert.equal(C.companionDocked(st, who(A, undefined)).pub, "none"); assert.equal(C.knownCompanion(st, A).pub, undefined);
  for (const bad of [null, "", "short", "A".repeat(44), "A".repeat(42) + "+", 7, {}]) assert.equal(C.companionDocked(st, who(A, bad)).pub, "none", String(bad));
  assert.equal(C.knownCompanion(st, A).pub, undefined, "nothing malformed is kept");
  C.companionDocked(st, who(A, PUB1)); C.companionDocked(st, who(A, undefined));
  assert.equal(C.knownCompanion(st, A).pub, PUB1, "a dock without a key leaves the kept one");
  assert.equal(C.knownCompanion(st, A).pubMismatch, undefined);
  assert.equal(C.companionDocked(st, who(B, PUB1)).pub, "new", "the same key under another id is that Companion's first sight");
  assert.equal(C.companionDocked(st, { id: "nope", pub: PUB1 }).pub, "none", "a malformed id is ignored");
});

test("the Station's game module passes the key through the dock: first seen, then refused", async () => {
  const st = memStore(); globalThis.localStorage = st;
  const game = await import("../src/game.mjs");
  game.load();
  const b = C.companionOf(st, "B", { rand: Math.random });
  st.setItem(C.saveKeyOf(b.id), JSON.stringify({ v: 8, seed: 99, wid: "wB99", turn: 2, bay: [], mibis: [], cr: [], carried: [] }));
  assert.equal(game.switchCompanion({ id: b.id, name: b.name, pub: PUB1 }), true);
  assert.equal(C.trustedPub(st, b.id), PUB1);
  const warn = console.warn; console.warn = () => {};
  try { game.switchCompanion({ id: b.id, name: b.name, pub: PUB2 }); } finally { console.warn = warn; }
  assert.equal(C.knownCompanion(st, b.id).pub, PUB1); assert.equal(C.trustedPub(st, b.id), null);
});

test("a Companion the household is not for: new, emptied, set aside; the hold moves the household and sets the old one aside", () => {
  const st = memStore(), doc = (id) => JSON.stringify({ wid: "w1", companionId: id, save: "text-" + id, st: { wid: "w1" } });
  C.companionDocked(st, who(A, PUB1), { now: () => 1000 }); st.setItem(C.saveKeyOf(A), doc(A));
  const kept = { kept: true, wid: "w1" };
  assert.equal(C.meetCompanion(st, { ...who(A, PUB1), wid: "w1" }, kept), null, "the one the household is for");
  assert.equal(C.meetCompanion(st, { ...who(A, PUB1), wid: "w2" }, kept), "new", "the same id with another world: emptied");
  assert.equal(C.meetCompanion(st, who(B, PUB2), kept), "new", "one never met");
  assert.equal(C.meetCompanion(st, who(B, PUB2), { kept: false, wid: null }), null, "no household yet: the first one takes it");
  const moved = C.replaceCompanion(st, { ...who(B, PUB2) }, { now: () => 2000, carried: [7, 8] });
  assert.deepEqual([moved.ok, moved.from, moved.to, C.activeId(st)], [true, A, B, B]);
  assert.equal(st.getItem(C.saveKeyOf(A)), null, "the household's document left the old key");
  assert.equal(JSON.parse(st.getItem(C.saveKeyOf(B))).companionId, B);
  assert.deepEqual(C.asideOf(st, A), { at: 2000, carried: [7, 8], wid: "w1", began: 0 }); assert.equal(C.asideOf(st, B), null);
  assert.equal(C.meetCompanion(st, who(A, PUB1), kept), "old", "the one set aside docks: asked");
  assert.equal(C.meetCompanion(st, { ...who(A, PUB1), wid: "w9" }, kept), "new", "set aside, emptied and played in another world");
  assert.equal(C.meetCompanion(st, { ...who(A, PUB1), wid: "w1" }, { kept: true, wid: "w5" }), "old", "it has the realm it was set aside with");
  C.replaceCompanion(st, who(A, PUB1), { now: () => 3000 });
  assert.deepEqual([C.activeId(st), C.asideOf(st, A), C.asideOf(st, B)?.at], [A, null, 3000], "the two swap");
  assert.equal(C.replaceCompanion(memStore(), who(B, PUB2)).ok, false, "no household document: nothing moves");
});

test("the same land begun at another time is another realm: an emptied Companion is asked about on it too", () => {
  const st = memStore(); C.companionDocked(st, who(A, PUB1));
  const household = { kept: true, wid: "w1", began: 500 };
  assert.equal(C.meetCompanion(st, { ...who(A, PUB1), wid: "w1", began: 900 }, household), "new");
  assert.equal(C.meetCompanion(st, { ...who(A, PUB1), wid: "w1", began: 500 }, household), null);
  assert.equal(C.meetCompanion(st, { ...who(A, PUB1), wid: "w1" }, household), null, "not said: no difference");
});

test("a household made before any dock never leaves its key while the map cannot say where it went", () => {
  const st = memStore(), first = C.activeId(st), doc = JSON.stringify({ v: 10, wid: null, st: { wid: null, rooms: 2 } });
  st.setItem(C.saveKeyOf(first), doc);
  const setItem = st.setItem; st.setItem = (key, text) => { if (key === C.MAP_KEY) throw new Error("full"); setItem(key, text); };
  assert.equal(C.companionDocked(st, who(A, PUB1)).switched, false);
  assert.deepEqual([C.activeId(st), st.getItem(C.saveKeyOf(first)), st.getItem(C.saveKeyOf(A))], [first, doc, null], "as it was");
  st.setItem = setItem;
  assert.equal(C.companionDocked(st, who(A, PUB1)).switched, true); assert.equal(JSON.parse(st.getItem(C.saveKeyOf(A))).st.rooms, 2);
});

// ---- the hold (takeover.mjs give), on a store, a snapshot db and a mirror whose every write can be refused ----
const D = "cdddddddddddd", REALM = 1e12;   // when the household's realm began
const textOf = (wid, began) => JSON.stringify({ format: 1, land: wid, began });
function holdRig() {
  const gate = { count: 0, failAt: Infinity }, write = () => { if (++gate.count === gate.failAt) throw new Error("refused"); };
  const st = memStore(), page = { text: textOf("w1", REALM) };
  const db = (rows) => ({
    rows, list: async (key) => [...rows.values()].filter((rec) => rec.key === key).map((rec) => structuredClone(rec)),
    all: async () => [...rows.values()], put: async (rec) => { write(); rows.set(rec.id, structuredClone(rec)); },
    del: async (ids) => { write(); for (const id of ids) rows.delete(id); },
    moveKey: async (from, to, comp) => {
      write();
      for (const [id, rec] of [...rows]) if (rec.key === from) { rows.delete(id); rows.set(to + id.slice(from.length), { ...rec, key: to, comp, id: to + id.slice(from.length) }); }
    },
  });
  const snaps = db(new Map()), mirror = db(new Map());
  const store = { getItem: st.getItem, setItem: (key, text) => { write(); st.setItem(key, text); }, removeItem: (key) => { write(); st.removeItem(key); } };
  const moved = [], whoAt = (key) => { const one = C.knownCompanion(st, C.idOfKey(key)); return one && { id: one.id, name: one.name }; };
  const Snap = makeSnapshots({ db: snaps, mirror, store, now: () => 1, saveVs: S.SAVE_VS, who: whoAt }), moveKey = Snap.moveKey;
  Snap.moveKey = (from, to) => { moved.push([from, to]); return moveKey(from, to); };
  // the page's write of the Companion's own save: a refused one is answered all the same (src/main-page.mjs station_wake)
  const companionSave = { get: () => page.text, set: async (text) => { try { write(); page.text = text; } catch { /* answered */ } } };
  C.companionDocked(st, who(A, PUB1));
  const part = S.freshSt("w1", 0); S.seedAdults(part, "S01", 1657, 2, S.DEFAULT_SETTINGS);
  const [one, two] = part.mibis.map((mibi) => mibi.id); part.face = { ...part.face, carriedSeen: [one] };
  st.setItem(C.saveKeyOf(A), JSON.stringify({ v: 10, wid: "w1", companionId: A, carried: [one], save: textOf("w1", REALM), st: part }));
  // the page as it starts: the active Companion's document, with what a swap still owes moved first (game.mjs restoreSnapshot)
  const start = async () => {
    await Takeover.moveCopies(store, Snap);
    const key = C.activeSaveKey(st), sv = JSON.parse(st.getItem(key));
    const game = { sv, st: sv.st, saveFailed: false, resetting: false };
    const save = () => { try { store.setItem(key, JSON.stringify({ ...sv, st: game.st })); game.saveFailed = false; } catch { game.saveFailed = true; } };
    const none = () => {}, UI = { takeover: null, settings: { mode: "rows" } };
    const freshSave = (extra) => ({ v: 10, ...extra, st: S.freshSt(extra.wid, 0) });
    return { game, UI, Snap, store, key, save, freshSave, holds: (home) => !!home && home.wid != null && S.kept(home), companionSave,
      goScreen: none, changed: none, startAgain: none, refreshSleeping: none, cancelWake: none };
  };
  const asleep = async () => (await listSleeping({ snap: Snap, saveVs: S.SAVE_VS }, C.activeSaveKey(st))).filter((entry) => !entry.damaged);
  return { st, store, gate, snaps, mirror, page, moved, Snap, companionSave, start, asleep, one, two };
}
// another Companion docks and is asked about; its own realm: its land and when it began
const docks = async (rig, id, wid, began, played = true) => {
  rig.page.text = textOf(wid, began);
  const deps = await rig.start(), asked = Takeover.meet(deps, { id, name: "Companion", pub: null, wid, began, played });
  return { deps, asked };
};
const lands = async (rig) => (await rig.asleep()).map((entry) => entry.rec.wid).sort();

test("the hold: the copies move to the new save key, and after A, B, C, A every realm put to sleep is listed and wakes whole", async () => {
  const rig = holdRig(); rig.mirror.rows.set(C.saveKeyOf(A) + "|m|1", { id: C.saveKeyOf(A) + "|m|1", key: C.saveKeyOf(A), comp: { id: A } });
  let docked = await docks(rig, B, "w2", 7); assert.equal(docked.deps.UI.takeover.kind, "new");
  assert.equal((await Takeover.give(docked.deps)).ok, true);
  assert.deepEqual(rig.moved, [[C.saveKeyOf(A), C.saveKeyOf(B)]], "the key given to moveKey is the save key");
  assert.deepEqual([...rig.mirror.rows.values()].map((rec) => [rec.key, rec.comp.id]), [[C.saveKeyOf(B), B]], "and the copy names the new one");
  assert.deepEqual(await lands(rig), ["w2"]); assert.equal(rig.page.text, textOf("w1", REALM));
  const home = JSON.parse(rig.st.getItem(C.saveKeyOf(B))); assert.ok(home.st.lost); assert.deepEqual(home.st.lostWith, [rig.one]);
  docked = await docks(rig, D, "w3", 8); assert.equal((await Takeover.give(docked.deps)).ok, true); assert.deepEqual(await lands(rig), ["w2", "w3"]);
  docked = await docks(rig, A, "w4", 9); assert.equal(docked.deps.UI.takeover.kind, "new", "set aside, then emptied and played");
  assert.equal((await Takeover.give(docked.deps)).ok, true); assert.deepEqual(await lands(rig), ["w2", "w3", "w4"]);
  assert.equal(C.activeId(rig.st), A); assert.deepEqual(C.copiesOwed(rig.st), []);
  const entry = (await rig.asleep()).find((one) => one.rec.wid === "w2"), key = C.activeSaveKey(rig.st);
  assert.equal((await wake({ snap: rig.Snap, store: rig.store, now: () => 2, companion: rig.companionSave }, key, entry)).ok, true);
  const woken = JSON.parse(rig.st.getItem(key));
  assert.deepEqual([woken.wid, woken.companionId, rig.page.text], ["w2", A, textOf("w2", 7)], "the Companion that docks now reads it");
  assert.deepEqual(await lands(rig), ["w1", "w3", "w4"]);
});

test("the hold with every write refused in turn: after a reload it all stands as before, or it all went through", async () => {
  const whole = holdRig(), first = await docks(whole, B, "w2", 7); whole.gate.count = 0;
  await Takeover.give(first.deps); const writes = whole.gate.count; assert.ok(writes >= 7, "the writes of one hold: " + writes);
  for (let nth = 1; nth <= writes; nth++) {
    const rig = holdRig(), { deps } = await docks(rig, B, "w2", 7), was = JSON.parse(rig.st.getItem(C.saveKeyOf(A)));
    rig.gate.count = 0; rig.gate.failAt = nth;
    const done = await Takeover.give(deps); rig.gate.failAt = Infinity;
    const after = await rig.start(), about = "write " + nth, home = after.game.st;
    assert.deepEqual(home.mibis.map((mibi) => mibi.id), [rig.one, rig.two], about + ": every mibi once");
    if (done.ok) {
      assert.equal(C.activeId(rig.st), B, about); assert.deepEqual(await lands(rig), ["w2"], about); assert.deepEqual(C.copiesOwed(rig.st), [], about);
      continue;
    }
    assert.deepEqual([C.activeId(rig.st), rig.page.text, !!C.asideOf(rig.st, A)], [A, textOf("w2", 7), false], about + ": the Companion is as it was");
    assert.deepEqual([home.lost, home.lostWith, home.face.carriedSeen], [undefined, undefined, was.st.face.carriedSeen], about + ": no loss is said");
    assert.equal(rig.snaps.rows.size, 0, about + ": no sleeping realm is left of it"); assert.equal(rig.st.getItem(C.saveKeyOf(B)), null, about);
    assert.deepEqual(deps.game.st.lost, undefined, about + ": nor in the household in play");
    assert.equal((await Takeover.give(deps)).ok, true, about + ": and the next hold goes through");
  }
});

test("two Companions a Station knew before it asked: the other's household goes to sleep whole, and is not hidden or written over", async () => {
  const rig = holdRig(), part = S.freshSt("w2", 0); S.seedAdults(part, "S03", 5, 1, S.DEFAULT_SETTINGS);
  const map = C.stationMap(rig.st); map.known.push({ id: B, name: "Companion", at: 1 }); rig.st.setItem(C.MAP_KEY, JSON.stringify(map));
  rig.st.setItem(C.saveKeyOf(B), JSON.stringify({ v: 10, wid: "w2", companionId: B, save: textOf("w2", 7), st: part }));
  const { deps, asked } = await docks(rig, B, "w2", 7, false); assert.equal(asked, true); assert.equal(deps.UI.takeover.sleeps, true);
  assert.equal((await Takeover.give(deps)).ok, true);
  const [entry] = await rig.asleep(); assert.deepEqual(JSON.parse(entry.rec.bytes).st.mibis.map((mibi) => mibi.id), part.mibis.map((mibi) => mibi.id));
});

test("a Companion lifted while the Station asks: the question goes, and a hold after it changes nothing", async () => {
  const rig = holdRig(), { deps } = await docks(rig, B, "w2", 7), all = () => [C.saveKeyOf(A), C.saveKeyOf(B), C.MAP_KEY].map(rig.st.getItem), before = all();
  Takeover.withdraw(deps); assert.deepEqual([deps.UI.takeover, deps.UI.settings.mode], [null, "rows"]);
  assert.equal((await Takeover.give(deps)).ok, false); assert.deepEqual(all(), before);
});
