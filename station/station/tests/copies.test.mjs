// Copies of your realm (src/copies.mjs): the list, the order of a bring-back (today's realm kept first and read back, then the copy in),
// a copy that fails its
// hash never comes back, and the limits that never drop the copy kept before a bring-back.
//   node --test station/station/tests/copies.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { makeSnapshots, hashOf, DAYS, WEEKS, KEPT } from "../src/snapshots.mjs";
import { makeMirror } from "../src/mirror.mjs";
import { listCopies, bringBack, factsOf } from "../src/copies.mjs";

const KEY = "mbrw-save-v8", DAY = 86400000, T0 = new Date(2026, 9, 1, 10, 0, 0).getTime();
const mibisOf = (count) => Array.from({ length: count }, (_, i) => ({ id: i, released: i === 9 }));
const save = (turn, at, wid = "wA", mibis = 2) => JSON.stringify({
  v: 10, wid, regions: [{}, {}], st: { wid, at, turn, mibis: mibisOf(mibis), tray: [1], waiting: [2, 3] },
});
function fakeDb() {
  const rows = new Map(), db = { rows };
  db.put = async (rec) => { rows.set(rec.id, structuredClone(rec)); };
  db.all = async () => [...rows.values()].map((rec) => structuredClone(rec));
  db.list = async (key) => [...rows.values()].filter((rec) => rec.key === key).map((rec) => structuredClone(rec));
  db.del = async (ids) => { for (const id of ids) rows.delete(id); };
  db.clearKey = async () => {}; db.clearWorld = async () => {};
  return db;
}
function rig() {
  const store = new Map(), clock = { t: T0 }, sdb = fakeDb(), mdb = fakeDb(), log = [];
  const ls = {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, text) => { log.push("set " + key); store.set(key, String(text)); },
  };
  const mirror = makeMirror({ db: mdb }), snap = makeSnapshots({ db: sdb, mirror, store: ls, now: () => clock.t, saveVs: [10] });
  const play = async (turn) => { const before = ls.getItem(KEY); ls.setItem(KEY, save(turn, clock.t)); await snap.noteWrite(KEY, before); };
  const dock = async (turn) => { await play(turn); await mirror.put(KEY, ls.getItem(KEY), clock.t); };
  const host = () => ({ snap, mirror, saveVs: [10], store: ls, now: () => clock.t });
  return { store, ls, clock, sdb, mdb, snap, mirror, play, dock, host, log };
}
const days = async (rg, n) => { for (let d = 0; d < n; d++) { rg.clock.t = T0 + d * DAY; await rg.dock(d * 10); } };

test("the list: the docks, then the days, then the weeks, each read without loading it as the realm", async () => {
  const rg = rig(); await days(rg, 12);
  const list = await listCopies(rg.host(), KEY, "wA"), kinds = list.map((e) => e.kind);
  assert.equal(kinds.filter((k) => k === "dock").length, 2, "the last 2 docks");
  assert.equal(kinds.filter((k) => k === "day").length, DAYS, "7 days");
  assert.ok(kinds.filter((k) => k === "week").length <= WEEKS && kinds.includes("week"));
  const first = (k) => kinds.indexOf(k), last = (k) => kinds.lastIndexOf(k);
  assert.ok(last("dock") < first("day") && last("day") < first("week"), "in the groups' order");
  const docks = list.filter((e) => e.kind === "dock"); assert.ok(docks[0].at > docks[1].at, "newest first");
  assert.deepEqual(docks[0].facts, factsOf(docks[0].rec.bytes));
  assert.deepEqual(factsOf(save(5, T0)), { turn: 6, regions: 2, mibis: 2, pods: 3 });
  assert.equal(factsOf(save(5, T0, "wA", 10)).mibis, 9, "a released mibi is not counted");
  assert.equal((await listCopies(rg.host(), KEY, "wOther")).length, 0, "only this realm's copies");
});

test("bring back: today's realm is kept first and read back, then the copy goes in; bringing that back undoes it", async () => {
  const rg = rig(); await days(rg, 4);
  const before = rg.ls.getItem(KEY), list = await listCopies(rg.host(), KEY, "wA"), day = list.find((e) => e.kind === "day");
  rg.log.length = 0;
  const keep = rg.snap.keepRealm; let kept = null;
  rg.snap.keepRealm = async (...args) => {
    rg.log.push("keep"); kept = await keep(...args); rg.log.push(kept ? "kept whole" : "not kept"); return kept;
  };
  const res = await bringBack(rg.host(), KEY, day);
  assert.equal(res.ok, true);
  assert.deepEqual(rg.log, ["keep", "kept whole", "set " + KEY], "the copy of today is kept and read back before the copy is put in");
  assert.equal(rg.ls.getItem(KEY), day.rec.bytes, "the realm is the copy");
  const after = await listCopies(rg.host(), KEY, "wA"), top = after[0];
  assert.equal(top.kind, "kept", "today's realm is the newest copy in the list"); assert.equal(top.rec.bytes, before);
  assert.equal((await bringBack(rg.host(), KEY, top)).ok, true);
  assert.equal(rg.ls.getItem(KEY), before, "the realm is as before the first step, byte for byte");
});

test("a copy that fails its hash is not listed and never comes back; one that will not read back stops the step", async () => {
  const rg = rig(); await days(rg, 3);
  const list = await listCopies(rg.host(), KEY, "wA"), day = list.find((e) => e.kind === "day");
  const row = [...rg.sdb.rows.values()].find((r) => r.id === day.rec.id); row.bytes = row.bytes.replace('"turn":', '"turn": ');
  assert.ok(!(await listCopies(rg.host(), KEY, "wA")).some((e) => e.id === day.id), "not listed");
  const now = rg.ls.getItem(KEY), tampered = { ...day, rec: { ...day.rec, bytes: row.bytes } }; rg.log.length = 0;
  assert.deepEqual(await bringBack(rg.host(), KEY, tampered), { ok: false, why: "not whole" });
  assert.equal(rg.ls.getItem(KEY), now); assert.deepEqual(rg.log, [], "nothing written");
  // today's realm cannot be kept (the copy read back differs): the chosen copy is not put in
  const good = (await listCopies(rg.host(), KEY, "wA")).find((e) => e.kind === "day"), put = rg.sdb.put;
  rg.sdb.put = async (rec) => put({ ...rec, bytes: rec.bytes + " " });
  assert.deepEqual(await bringBack(rg.host(), KEY, good), { ok: false, why: "not kept" });
  assert.equal(rg.ls.getItem(KEY), now); assert.deepEqual(rg.log, [], "the realm is as it was");
});

test("the limits (7 days, 4 weeks, 2 docks) never drop the copy kept before a bring-back; only the newest 3 such copies stay", async () => {
  const rg = rig(); await days(rg, 3);
  const pick = async () => (await listCopies(rg.host(), KEY, "wA")).find((e) => e.kind === "day");
  rg.clock.t += 1000; assert.equal((await bringBack(rg.host(), KEY, await pick())).ok, true);
  const first = (await listCopies(rg.host(), KEY, "wA")).find((e) => e.kind === "kept");
  for (let d = 3; d < 40; d++) { rg.clock.t = T0 + d * DAY; await rg.dock(d * 10); }   // 37 more days: every day, week and dock limit bites
  const list = await listCopies(rg.host(), KEY, "wA");
  assert.ok(list.some((e) => e.kind === "kept" && e.rec.id === first.rec.id), "still there");
  assert.equal(list.filter((e) => e.kind === "day").length, DAYS); assert.equal(list.filter((e) => e.kind === "dock").length, 2);
  for (let k = 0; k < KEPT + 1; k++) {
    rg.clock.t += 1000 * (k + 1);
    assert.equal((await bringBack(rg.host(), KEY, await pick())).ok, true);
  }
  assert.equal((await listCopies(rg.host(), KEY, "wA")).filter((e) => e.kind === "kept").length, KEPT);
});

test("the copy just kept is never the one the cut of the newest 3 deletes, even with three kept copies dated after now", async () => {
  const rg = rig(); await days(rg, 2);
  const ahead = (n) => JSON.stringify({ v: 10, wid: "wA", st: { wid: "wA", at: T0 + (100 + n) * DAY, turn: n } });
  for (let n = 0; n < KEPT; n++) {
    const bytes = ahead(n), tm = T0 + (100 + n) * DAY;
    const id = KEY + "|b|" + String(tm).padStart(15, "0");
    await rg.sdb.put({ id, key: KEY, at: tm, sha: await hashOf(bytes), bytes, wid: "wA", ver: 10, kind: "b", slot: String(tm) });
  }
  const id = await rg.snap.keepRealm(KEY, rg.ls.getItem(KEY), rg.clock.t);
  assert.ok(id, "kept");
  assert.ok((await rg.sdb.list(KEY)).some((rec) => rec.id === id), "today's realm is still there");
});

test("a store that never answers: keepRealm gives null at the time, the step says not kept, nothing is written", async () => {
  const rg = rig(); await days(rg, 2);
  const never = () => new Promise(() => {}), db = { ...fakeDb(), put: never, list: never };
  const stuck = makeSnapshots({ db, store: rg.ls, now: () => rg.clock.t, saveVs: [10], waitMs: 30 });
  const day = (await listCopies(rg.host(), KEY, "wA")).find((e) => e.kind === "day"), now = rg.ls.getItem(KEY); rg.log.length = 0;
  assert.deepEqual(await bringBack({ ...rg.host(), snap: stuck }, KEY, day), { ok: false, why: "not kept" });
  assert.equal(rg.ls.getItem(KEY), now); assert.deepEqual(rg.log, []);
});
