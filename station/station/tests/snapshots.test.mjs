// The snapshots of the shared save (src/snapshots.mjs): the daily and weekly rule, a write that fails at any point,
// a wrong hash, a reset, an unreadable or newer save, a sleep.
//   node --test station/station/tests/snapshots.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { restoreStationMap, stationMap, saveKeyOf, MAP_KEY } from "../src/companions.mjs";
import { G, takeRestoredLine } from "../src/game.mjs";
import { makeSnapshots, dayOf, weekOf, DAYS, WEEKS } from "../src/snapshots.mjs";

const KEY = "mbrw-save-v8", DAY = 86400000, T0 = new Date(2026, 9, 1, 10, 0, 0).getTime();
const save = (num, wid = "wA", ver = 10) => JSON.stringify({ v: ver, wid, n: num, st: { wid } });
const sha = async (text) => Buffer.from(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))).toString("hex");
// The fake db: a Map, and a countdown that makes the Nth write (put or delete) throw, leaving the map as it was.
function fakeDb() {
  const rows = new Map(), db = { rows, failAt: Infinity, writes: 0 };
  const write = () => { if (++db.writes >= db.failAt) throw new Error("write failed"); };
  db.put = async (rec) => { write(); rows.set(rec.id, structuredClone(rec)); };
  db.all = async () => [...rows.values()].map((rec) => structuredClone(rec));
  db.list = async (key) => [...rows.values()].filter((rec) => rec.key === key).map((rec) => structuredClone(rec));
  db.del = async (ids) => { write(); for (const id of ids) rows.delete(id); };
  db.clearKey = async (key, keepSleeping) => { write(); for (const [id, rec] of rows) if (rec.key === key && !(keepSleeping && rec.kind === "s")) rows.delete(id); };
  db.clearWhere = async (match) => { write(); for (const [id, rec] of rows) if (match(rec.key)) rows.delete(id); };
  db.clearWorld = async (key, wid) => { write(); for (const [id, rec] of rows) if (rec.key === key && rec.wid === wid) rows.delete(id); };
  return db;
}
function rig(db = fakeDb(), extra = {}) {
  const store = new Map(), clock = { t: T0 };
  const ls = { getItem: (key) => store.get(key) ?? null, setItem: (key, text) => { store.set(key, String(text)); } };
  const snap = makeSnapshots({ db, store: ls, now: () => clock.t, saveVs: [10], ...extra });
  // a save as game.mjs makes it: read the bytes before, write, then note
  const write = async (text) => { const before = ls.getItem(KEY); ls.setItem(KEY, text); await snap.noteWrite(KEY, before); };
  return { db, store, ls, clock, snap, write };
}
const slots = (db, kind) => [...db.rows.values()].filter((rec) => rec.kind === kind).map((rec) => rec.slot).sort();

test("one daily copy a day, of the bytes before the day's first write; 7 days and 4 weeks over 40 days", async () => {
  const rg = rig(); let last = null;
  for (let day = 0; day < 40; day++) {
    rg.clock.t = T0 + day * DAY;
    for (let nth = 0; nth < 3; nth++) {
      rg.clock.t += nth * 3600000;
      const text = save(day * 10 + nth), before = last;
      await rg.write(text); last = text;
      const kept = rg.db.rows.get(KEY + "|d|" + dayOf(rg.clock.t));
      if (nth === 0 && before) assert.equal(kept.bytes, before, "day " + day + ": yesterday's last state");
    }
  }
  assert.equal(slots(rg.db, "d").length, DAYS); assert.equal(slots(rg.db, "w").length, WEEKS);
  assert.equal(slots(rg.db, "d").at(-1), dayOf(T0 + 39 * DAY)); assert.equal(slots(rg.db, "d")[0], dayOf(T0 + 33 * DAY));
  assert.equal(slots(rg.db, "w").at(-1), weekOf(T0 + 39 * DAY));
  for (const rec of rg.db.rows.values()) {
    assert.equal(rec.wid, "wA"); assert.equal(rec.ver, 10); assert.ok(rec.at > 0 && rec.sha.length === 64);
  }
});

test("a day it was not played adds no copy; a second save the same day adds none", async () => {
  const rg = rig(); await rg.write(save(1)); await rg.write(save(2)); await rg.write(save(3));
  assert.equal(rg.db.rows.size, 2, "the first write had nothing before it; the second made the day's and the week's copy; the third none");
  rg.clock.t += 5 * DAY; await rg.write(save(4)); assert.equal(slots(rg.db, "d").length, 2);
});

test("a write that fails at any point loses neither the save nor an older copy; the next save tries again", async () => {
  for (let at = 1; at <= 6; at++) {
    const rg = rig(); await rg.write(save(0));
    for (let day = 1; day <= 9; day++) { rg.clock.t = T0 + day * DAY; await rg.write(save(day)); }
    const before = new Set(rg.db.rows.keys()), text = save(100);
    rg.clock.t = T0 + 10 * DAY; rg.db.failAt = rg.db.writes + at;
    await rg.write(text);
    assert.equal(rg.ls.getItem(KEY), text, "the save is written whatever the snapshots do");
    for (const id of before) if (!rg.db.rows.has(id)) assert.ok(at >= 3, "only a prune after a good put removes a copy (at " + at + ")");
    assert.ok(slots(rg.db, "d").length >= DAYS, "at least 7 daily copies stand (at " + at + ")");
    rg.db.failAt = Infinity; await rg.write(save(101)); rg.clock.t += 3600000; await rg.write(save(102));
    assert.equal(slots(rg.db, "d").length, DAYS); assert.equal(slots(rg.db, "w").length <= WEEKS, true);
    assert.ok(slots(rg.db, "d").includes(dayOf(T0 + 10 * DAY)), "the failed day's copy is made at the next save (at " + at + ")");
  }
});

test("the save key gone: the newest copy comes back, byte for byte; a wrong hash is skipped", async () => {
  const rg = rig(); await rg.write(save(1));
  for (let day = 1; day <= 3; day++) { rg.clock.t = T0 + day * DAY; await rg.write(save(day + 1)); }
  rg.store.delete(KEY);
  const newest = rg.db.rows.get(KEY + "|d|" + dayOf(T0 + 3 * DAY)); assert.equal(newest.bytes, save(3));
  newest.bytes = save(3) + " ";   // damaged in the db: the hash no longer matches
  const back = await rg.snap.restoreIfAbsent(KEY);
  assert.equal(rg.ls.getItem(KEY), save(2), "the next whole copy");
  assert.equal(back.day, dayOf(T0 + 2 * DAY));
});

test("a save that is present is never replaced: unreadable bytes, a newer page's save, an ordinary one", async () => {
  for (const bytes of ["{not json", save(5, "wB", 11), save(5)]) {
    const rg = rig(); await rg.write(save(1)); rg.clock.t += DAY; await rg.write(save(2));
    rg.store.set(KEY, bytes);
    assert.equal(await rg.snap.restoreIfAbsent(KEY), null); assert.equal(rg.ls.getItem(KEY), bytes);
  }
});

test("a copy newer than the page is left alone; an older one is taken; a copy of another key is not", async () => {
  const rg = rig();
  const put = async (id, key, at, text, ver) => {
    rg.db.rows.set(id, { id, key, kind: "d", slot: id, at, wid: "wA", ver, bytes: text, sha: await sha(text) });
  };
  await put("x", KEY, 5, save(1, "wA", 11), 11); await put("o", "other-key", 9, save(9), 10); await put("a", KEY, 3, save(3), 10);
  assert.ok(await rg.snap.restoreIfAbsent(KEY)); assert.equal(rg.ls.getItem(KEY), save(3));
});

test("the deliberate reset clears that key's copies and nothing comes back", async () => {
  const rg = rig(); await rg.write(save(1)); rg.clock.t += DAY; await rg.write(save(2));
  await rg.snap.clearKey(KEY); assert.equal(rg.db.rows.size, 0); rg.store.delete(KEY);
  assert.equal(await rg.snap.restoreIfAbsent(KEY), null); assert.equal(rg.ls.getItem(KEY), null);
});

test("the release's reset spares the sleeping realms; the deliberate reset takes them", async () => {
  const rg = rig(); await rg.write(save(1)); rg.clock.t += DAY; await rg.write(save(2));
  const asleep = await rg.snap.sleepRealm(KEY, save(7), rg.clock.t);
  assert.ok(asleep);
  await rg.snap.clearKey(KEY, true);
  assert.deepEqual([...rg.db.rows.values()].map((rec) => rec.kind), ["s"], "only the sleeping realm is left");
  await rg.snap.clearKey(KEY); assert.equal(rg.db.rows.size, 0);
});

test("a committed sleep drops the old world's copies; the new world starts its own set the same day", async () => {
  const rg = rig(); await rg.write(save(1)); rg.clock.t += DAY; await rg.write(save(2));
  await rg.snap.dropWorld(KEY, "wA"); assert.equal(rg.db.rows.size, 0);
  rg.ls.setItem(KEY, save(0, "wB")); await rg.write(save(1, "wB")); await rg.write(save(2, "wB"));   // the sleep wrote the new world fresh
  assert.ok([...rg.db.rows.values()].every((rec) => rec.wid === "wB") && rg.db.rows.size > 0);
});

test("no IndexedDB: nothing is kept, nothing throws, nothing is shown", async () => {
  const rg = rig(null); await rg.write(save(1)); await rg.write(save(2)); rg.store.delete(KEY);
  assert.equal(await rg.snap.restoreIfAbsent(KEY), null); await rg.snap.clearKey(KEY);
});

// ---- round 2 ----
const CID = "cabcdefghijkl", OLD = saveKeyOf(CID), PUB = "A".repeat(43);

test("a db that never answers: the restore gives up at the time and the game opens; nothing is tried again that visit", async () => {
  const never = () => new Promise(() => {});
  const hung = { list: never, all: never, put: never, del: never, clearKey: never, clearWorld: never };
  const rg = rig(hung, { waitMs: 30 }); const start = Date.now();
  assert.equal(await rg.snap.restoreIfAbsent(KEY), null); assert.ok(Date.now() - start < 1000);
  assert.equal(await rg.snap.restoreFromEmpty(), null); assert.equal(rg.ls.getItem(KEY), null);
  assert.equal(await rg.snap.clearKey(KEY), false, "a reset does not wait on it either");
});

test("late answer after the time is not written into the key", async () => {
  const rg = rig(fakeDb(), { waitMs: 20 }); await rg.write(save(1)); rg.clock.t += DAY; await rg.write(save(2)); rg.store.delete(KEY);
  const slow = rg.db.list; rg.db.list = async (key) => { await new Promise((ok) => setTimeout(ok, 80)); return slow(key); };
  assert.equal(await rg.snap.restoreIfAbsent(KEY), null); await new Promise((ok) => setTimeout(ok, 200));
  assert.equal(rg.ls.getItem(KEY), null);
});

test("the whole storage is gone: the newest copy comes back under its own key and the Station's map points at it", async () => {
  const rg = rig(fakeDb(), { who: (key) => ({ id: CID, name: "Companion A", pub: PUB, at: 5, slot: "A" }) });
  const old = OLD;
  const write = async (text) => { const before = rg.ls.getItem(old); rg.ls.setItem(old, text); await rg.snap.noteWrite(old, before); };
  await write(save(1)); rg.clock.t += DAY; await write(save(2)); rg.clock.t += DAY; await write(save(3));
  rg.store.clear();   // localStorage.clear()
  assert.equal(stationMap(rg.ls, { rand: () => 0.5 }).known.length, 1, "the map would be made new, with another id");
  rg.store.clear();
  const back = await rg.snap.restoreFromEmpty();
  assert.equal(back.key, old); assert.equal(rg.ls.getItem(old), save(2)); assert.equal(back.comp.id, CID);
  assert.ok(restoreStationMap(rg.ls, back.key, back.comp));
  const map = stationMap(rg.ls, { rand: () => 0.1 });
  assert.equal(map.active, CID); assert.deepEqual(map.known, [{ id: CID, name: "Companion A", at: 5, pub: PUB }]);
  assert.equal(JSON.parse(rg.ls.getItem("mbrw-companion-A")).id, CID, "the Companion's own record carries the id again");
});

test("a copy without who: the id is read from the key", () => {
  const ls = { s: new Map(), getItem(k) { return this.s.get(k) ?? null; }, setItem(k, v) { this.s.set(k, v); } };
  assert.ok(restoreStationMap(ls, OLD, null)); assert.equal(stationMap(ls).active, CID);
  assert.equal(MAP_KEY, "mbrw-station-companions");
});

test("a failed clear reports it; the db that clears reports true", async () => {
  const rg = rig(); await rg.write(save(1)); rg.clock.t += DAY; await rg.write(save(2));
  rg.db.failAt = rg.db.writes + 1; assert.equal(await rg.snap.clearKey(KEY), false); assert.ok(rg.db.rows.size > 0);
  rg.db.failAt = Infinity; assert.equal(await rg.snap.clearKey(KEY), true); assert.equal(rg.db.rows.size, 0);
});

test("a copy dated in the future never pushes out today's: pruning goes by each copy's own time", async () => {
  const rg = rig();
  for (let day = 0; day < 5; day++) {   // a clock that ran ahead: copies named for days in the future
    const at = T0 + (100 + day) * DAY, slot = dayOf(at);
    const id = KEY + "|d|" + slot, bytes = save(900 + day);
    rg.db.rows.set(id, { id, key: KEY, kind: "d", slot, at, wid: "wA", ver: 10, bytes, sha: await sha(bytes) });
  }
  await rg.write(save(1));
  for (let day = 1; day <= 8; day++) { rg.clock.t = T0 + day * DAY; await rg.write(save(day + 1)); }
  const days = slots(rg.db, "d");
  assert.equal(days.length, DAYS);
  assert.ok(days.includes(dayOf(T0 + 8 * DAY)), "today's copy stands");
  assert.ok(days.includes(dayOf(T0 + 7 * DAY)));
  assert.equal(days.filter((day) => day > dayOf(T0 + 50 * DAY)).length, 0, "the future ones were the ones that went");
});

test("a reset that erases every key (Reset game, Start fresh): the copies of all those keys go, nothing comes back", async () => {
  const rg = rig(), other = "mbrw-save-v8@cother";
  await rg.write(save(1)); rg.clock.t += DAY; await rg.write(save(2));
  const rec = { kind: "d", slot: "x", wid: "wA", ver: 10 };
  await rg.db.put({ ...rec, id: other + "|d|x", key: other, at: rg.clock.t, bytes: save(9), sha: await sha(save(9)) });
  await rg.db.put({ ...rec, id: "keep|d|x", key: "unrelated", at: 1, bytes: "{}", sha: "" });
  assert.equal(await rg.snap.clearWhere((key) => key.startsWith("mbrw-save-v8")), true);
  assert.deepEqual([...rg.db.rows.keys()], ["keep|d|x"], "only the unrelated key's copy stays");
  rg.store.clear();
  assert.equal(await rg.snap.restoreIfAbsent(KEY), null);
  assert.equal(await rg.snap.restoreFromEmpty(), null); assert.equal(rg.ls.getItem(KEY), null);
});

test("a clear that fails reports false (the page then erases anyway: a db that is down brings nothing back)", async () => {
  const rg = rig(); await rg.write(save(1)); rg.clock.t += DAY; await rg.write(save(2));
  rg.db.failAt = rg.db.writes + 1; assert.equal(await rg.snap.clearWhere(() => true), false);
});

test("the realm-is-back line is handed out once, and only when the first screen is up", () => {
  G.restoredLine = "Your realm is back, as it was on 13 Dec.";
  assert.equal(takeRestoredLine(false), null, "before the first screen: kept");
  assert.equal(takeRestoredLine(true), "Your realm is back, as it was on 13 Dec.");
  assert.equal(takeRestoredLine(true), null, "once");
});
