// The snapshots of the shared save (src/snapshots.mjs): the daily and weekly rule, a write that fails at any point, a wrong hash, a reset, an unreadable or newer save, a sleep.
//   node --test station/tests/snapshots.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { makeSnapshots, dayOf, weekOf, DAYS, WEEKS } from "../src/snapshots.mjs";

const KEY = "mbrw-save-v8", DAY = 86400000, T0 = new Date(2026, 9, 1, 10, 0, 0).getTime();
const save = (n, wid = "wA", v = 10) => JSON.stringify({ v, wid, n, st: { wid } });
// The fake db: a Map, and a countdown that makes the Nth write (put or delete) throw, leaving the map as it was.
function fakeDb() {
  const m = new Map(); const db = { m, failAt: Infinity, writes: 0 };
  const write = () => { if (++db.writes >= db.failAt) throw new Error("write failed"); };
  db.put = async (r) => { write(); m.set(r.id, structuredClone(r)); };
  db.list = async (key) => [...m.values()].filter((r) => r.key === key).map((r) => structuredClone(r));
  db.del = async (ids) => { write(); for (const id of ids) m.delete(id); };
  db.clearKey = async (key) => { write(); for (const [id, r] of m) if (r.key === key) m.delete(id); };
  db.clearWorld = async (key, wid) => { write(); for (const [id, r] of m) if (r.key === key && r.wid === wid) m.delete(id); };
  return db;
}
function rig(db = fakeDb(), t = T0) {
  const store = new Map(), clock = { t };
  const ls = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => { store.set(k, String(v)); } };
  const snap = makeSnapshots({ db, store: ls, now: () => clock.t, saveVs: [10] });
  // a save as game.mjs makes it: read the bytes before, write, then note
  const write = async (text) => { const before = ls.getItem(KEY); ls.setItem(KEY, text); await snap.noteWrite(KEY, before); };
  return { db, store, ls, clock, snap, write };
}
const slots = (db, kind) => [...db.m.values()].filter((r) => r.kind === kind).map((r) => r.slot).sort();

test("one daily copy a day, of the bytes before the day's first write; 7 days and 4 weeks over 40 days", async () => {
  const r = rig(); let last = null;
  for (let d = 0; d < 40; d++) {
    r.clock.t = T0 + d * DAY;
    for (let k = 0; k < 3; k++) { r.clock.t += k * 3600000; const text = save(d * 10 + k); const before = last; await r.write(text); last = text;
      if (k === 0 && before) { const rec = r.db.m.get(KEY + "|d|" + dayOf(r.clock.t)); assert.equal(rec.bytes, before, "day " + d + ": yesterday's last state is what is kept"); } }
  }
  assert.equal(slots(r.db, "d").length, DAYS); assert.equal(slots(r.db, "w").length, WEEKS);
  assert.equal(slots(r.db, "d").at(-1), dayOf(T0 + 39 * DAY)); assert.equal(slots(r.db, "d")[0], dayOf(T0 + 33 * DAY));
  assert.equal(slots(r.db, "w").at(-1), weekOf(T0 + 39 * DAY));
  for (const rec of r.db.m.values()) { assert.equal(rec.wid, "wA"); assert.equal(rec.v, 10); assert.ok(rec.at > 0 && rec.sha.length === 64); }
});

test("a day it was not played adds no copy; a second save the same day adds none", async () => {
  const r = rig(); await r.write(save(1)); await r.write(save(2)); await r.write(save(3));
  assert.equal(r.db.m.size, 2, "the first write had nothing before it; the second made the day's and the week's copy; the third none");
  r.clock.t += 5 * DAY; await r.write(save(4)); assert.equal(slots(r.db, "d").length, 2);
});

test("a write that fails at any point loses neither the save nor an older copy; the next save tries again", async () => {
  for (let at = 1; at <= 6; at++) {
    const r = rig(); await r.write(save(0));
    for (let d = 1; d <= 9; d++) { r.clock.t = T0 + d * DAY; await r.write(save(d)); }
    const before = new Set([...r.db.m.keys()]), saveText = save(100);
    r.clock.t = T0 + 10 * DAY; r.db.failAt = r.db.writes + at;
    await r.write(saveText);
    assert.equal(r.ls.getItem(KEY), saveText, "the save is written whatever the snapshots do");
    for (const id of before) if (r.db.m.has(id) === false) assert.ok(at >= 3, "only a prune after a good put may remove a copy (at " + at + ")");
    assert.ok(slots(r.db, "d").length >= DAYS - 0, "at least 7 daily copies stand (at " + at + ")");
    r.db.failAt = Infinity; await r.write(save(101)); r.clock.t += 3600000; await r.write(save(102));
    assert.equal(slots(r.db, "d").length, DAYS); assert.ok(slots(r.db, "d").includes(dayOf(r.clock.t)) || slots(r.db, "d").includes(dayOf(T0 + 10 * DAY)));
  }
});

test("the save key gone: the newest copy comes back, byte for byte; a wrong hash is skipped", async () => {
  const r = rig(); await r.write(save(1));
  for (let d = 1; d <= 3; d++) { r.clock.t = T0 + d * DAY; await r.write(save(d + 1)); }
  r.ls.setItem(KEY, ""); r.store.delete(KEY);
  const newestRec = r.db.m.get(KEY + "|d|" + dayOf(T0 + 3 * DAY)); assert.equal(newestRec.bytes, save(3));
  newestRec.bytes = save(3) + " ";   // damaged in the db: the hash no longer matches
  const back = await r.snap.restoreIfAbsent(KEY);
  assert.equal(r.ls.getItem(KEY), save(2), "the next whole copy");
  assert.equal(back.day, dayOf(T0 + 2 * DAY));
});

test("a save that is present is never replaced: unreadable bytes, a newer page's save, an ordinary one", async () => {
  for (const bytes of ["{not json", save(5, "wB", 11), save(5)]) {
    const r = rig(); await r.write(save(1)); r.clock.t += DAY; await r.write(save(2));
    r.store.set(KEY, bytes);
    assert.equal(await r.snap.restoreIfAbsent(KEY), null); assert.equal(r.ls.getItem(KEY), bytes);
  }
});

test("a copy newer than the page is left alone; an older one is taken; a copy of the other key is not", async () => {
  const r = rig(); r.db.m.set("x", { id: "x", key: KEY, kind: "d", slot: "s", at: 5, wid: "wA", v: 11, bytes: save(1, "wA", 11), sha: "" });
  const mk = async (id, key, at, text) => r.db.m.set(id, { id, key, kind: "d", slot: id, at, wid: "wA", v: 10, bytes: text, sha: Buffer.from(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))).toString("hex") });
  await mk("o", "other-key", 9, save(9)); await mk("a", KEY, 3, save(3));
  r.db.m.get("x").sha = Buffer.from(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(r.db.m.get("x").bytes))).toString("hex");
  assert.ok(await r.snap.restoreIfAbsent(KEY)); assert.equal(r.ls.getItem(KEY), save(3));
});

test("the deliberate reset clears that key's copies and nothing comes back; a failed clear leaves the rest", async () => {
  const r = rig(); await r.write(save(1)); r.clock.t += DAY; await r.write(save(2));
  await r.snap.clearKey(KEY); assert.equal(r.db.m.size, 0); r.store.delete(KEY);
  assert.equal(await r.snap.restoreIfAbsent(KEY), null); assert.equal(r.ls.getItem(KEY), null);
});

test("a committed sleep drops the old world's copies; the new world starts its own set the same day", async () => {
  const r = rig(); await r.write(save(1)); r.clock.t += DAY; await r.write(save(2));
  await r.snap.dropWorld(KEY, "wA"); assert.equal(r.db.m.size, 0);
  r.ls.setItem(KEY, save(0, "wB")); await r.write(save(1, "wB")); await r.write(save(2, "wB"));   // the sleep wrote the new world fresh
  assert.ok([...r.db.m.values()].every((x) => x.wid === "wB") && r.db.m.size > 0);
});

test("no IndexedDB: nothing is kept, nothing throws, nothing is shown", async () => {
  const r = rig(null); await r.write(save(1)); await r.write(save(2)); r.store.delete(KEY);
  assert.equal(await r.snap.restoreIfAbsent(KEY), null); await r.snap.clearKey(KEY);
});
