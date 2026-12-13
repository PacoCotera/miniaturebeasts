// The Caddy's mirror (src/mirror.mjs): two docks' copies, a failed write, the restore order against snapshots,
// a wrong hash, a reset, a sleep.
//   node --test station/station/tests/mirror.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { makeSnapshots, hashOf } from "../src/snapshots.mjs";
import { makeMirror, KEEP } from "../src/mirror.mjs";

const KEY = "mbrw-save-v8", DAY = 86400000, T0 = new Date(2026, 9, 1, 10, 0, 0).getTime();
const save = (num, at, wid = "wA") => JSON.stringify({ v: 10, wid, n: num, st: { wid, at } });
function fakeDb() {
  const rows = new Map(), db = { rows, failAt: Infinity, writes: 0 };
  const write = () => { if (++db.writes >= db.failAt) throw new Error("write failed"); };
  db.put = async (rec) => { write(); rows.set(rec.id, structuredClone(rec)); };
  db.all = async () => [...rows.values()].map((rec) => structuredClone(rec));
  db.list = async (key) => [...rows.values()].filter((rec) => rec.key === key).map((rec) => structuredClone(rec));
  db.del = async (ids) => { write(); for (const id of ids) rows.delete(id); };
  db.clearKey = async (key) => { write(); for (const [id, rec] of rows) if (rec.key === key) rows.delete(id); };
  db.clearWorld = async (key, wid) => { write(); for (const [id, rec] of rows) if (rec.key === key && rec.wid === wid) rows.delete(id); };
  return db;
}
function rig() {
  const store = new Map(), clock = { t: T0 }, sdb = fakeDb(), mdb = fakeDb();
  const ls = { getItem: (key) => store.get(key) ?? null, setItem: (key, text) => { store.set(key, String(text)); } };
  const mirror = makeMirror({ db: mdb }), snap = makeSnapshots({ db: sdb, mirror, store: ls, now: () => clock.t, saveVs: [10] });
  const play = async (num) => {
    const before = ls.getItem(KEY), text = save(num, clock.t);
    ls.setItem(KEY, text); await snap.noteWrite(KEY, before); return text;
  };
  const dock = async (num) => { const text = await play(num); await mirror.put(KEY, ls.getItem(KEY), clock.t); return text; };
  return { store, ls, clock, sdb, mdb, mirror, snap, play, dock };
}

test("dock, dock, dock keeps two: the newest and the one before", async () => {
  const rg = rig(), texts = [];
  for (let n = 0; n < 3; n++) { rg.clock.t = T0 + n * 3600000; texts.push(await rg.dock(n)); }
  assert.equal(rg.mdb.rows.size, KEEP);
  const got = await rg.mirror.whole(KEY);
  assert.deepEqual(got.map((rec) => rec.bytes), [texts[2], texts[1]]);
  for (const rec of got) { assert.equal(rec.wid, "wA"); assert.equal(rec.ver, 10); assert.ok(rec.at > 0 && rec.sha.length === 64); }
});

test("a failed write keeps the older copies; a copy that does not read back is dropped", async () => {
  const rg = rig(); await rg.dock(0); rg.clock.t += 3600000; const second = await rg.dock(1);
  for (let at = 1; at <= 2; at++) {   // a put and a trim: two writes
    rg.mdb.failAt = rg.mdb.writes + at; rg.clock.t += 3600000;
    assert.equal(await rg.mirror.put(KEY, save(9, rg.clock.t), rg.clock.t), false);
    const have = await rg.mirror.whole(KEY);
    assert.ok(have.length >= 1 && have.some((rec) => rec.bytes === second), "the dock before still stands (at " + at + ")");
  }
  rg.mdb.failAt = Infinity; rg.clock.t += 3600000;
  assert.equal(await rg.mirror.put(KEY, save(10, rg.clock.t), rg.clock.t), true);
  // a put whose stored record comes back altered is not trusted and the older copies stay
  const liar = fakeDb(), m2 = makeMirror({ db: liar }); await m2.put(KEY, save(1, T0), T0);
  const put = liar.put; liar.put = async (rec) => put({ ...rec, bytes: rec.bytes + " " });
  assert.equal(await m2.put(KEY, save(2, T0 + 1), T0 + 1), false);
  assert.equal((await m2.whole(KEY)).length, 1);
});

test("the save key gone: the mirror's copy comes back when the realm was saved in it later than in the newest snapshot", async () => {
  const rg = rig();
  await rg.play(0); rg.clock.t += DAY; await rg.play(1); rg.clock.t += DAY;   // snapshots hold the state of day 0 and day 1
  const docked = await rg.dock(2);   // the mirror holds day 2
  rg.store.delete(KEY);
  const back = await rg.snap.restoreIfAbsent(KEY);
  assert.equal(back.from, "mirror"); assert.equal(rg.ls.getItem(KEY), docked);
});

test("the snapshot wins when the mirror's copy is older; a wrong hash in the mirror is skipped", async () => {
  const rg = rig(); await rg.dock(0);
  rg.clock.t += DAY; await rg.play(1); rg.clock.t += DAY; await rg.play(2);   // the snapshot taken at day 2 holds day 1's bytes
  rg.store.delete(KEY);
  const back = await rg.snap.restoreIfAbsent(KEY);
  assert.equal(back.from, "snapshot"); assert.equal(JSON.parse(rg.ls.getItem(KEY)).n, 1);
  // only the mirror holds anything, with a wrong hash: nothing comes back
  const lone = rig(); await lone.mirror.put(KEY, save(5, T0), T0);
  for (const rec of lone.mdb.rows.values()) rec.bytes = rec.bytes + " ";
  assert.equal(await lone.snap.restoreIfAbsent(KEY), null); assert.equal(lone.ls.getItem(KEY), null);
});

test("never over a present save, an unreadable one, or a copy of a newer version", async () => {
  const rg = rig(); await rg.dock(0);
  assert.equal(await rg.snap.restoreIfAbsent(KEY), null);   // present
  rg.ls.setItem(KEY, "{broken"); assert.equal(await rg.snap.restoreIfAbsent(KEY), null); assert.equal(rg.ls.getItem(KEY), "{broken");
  const newer = rig(); await newer.mirror.put(KEY, JSON.stringify({ v: 11, wid: "wA", st: { at: T0 } }), T0);
  assert.equal(await newer.snap.restoreIfAbsent(KEY), null);
});

test("a deliberate reset clears the mirror; a sleep drops the old world's copies and the new world starts its own", async () => {
  const rg = rig(); await rg.dock(0);
  assert.equal(await rg.snap.clearKey(KEY), true);
  assert.equal(rg.mdb.rows.size, 0); rg.store.delete(KEY); assert.equal(await rg.snap.restoreIfAbsent(KEY), null);
  const sl = rig(); await sl.dock(0);
  assert.equal(await sl.snap.dropWorld(KEY, "wA"), true); assert.equal(sl.mdb.rows.size, 0);
  sl.ls.setItem(KEY, save(1, T0, "wB")); await sl.mirror.put(KEY, sl.ls.getItem(KEY), T0 + 1);
  assert.deepEqual((await sl.mirror.whole(KEY)).map((rec) => rec.wid), ["wB"]);
});

test("the whole storage gone: the mirror's key comes back under its own key", async () => {
  const rg = rig(); const docked = await rg.dock(0); rg.store.clear();
  const back = await rg.snap.restoreFromEmpty();
  assert.equal(back.from, "mirror"); assert.equal(back.key, KEY); assert.equal(rg.ls.getItem(KEY), docked);
});

test("no IndexedDB: the mirror keeps nothing and throws nothing", async () => {
  const none = makeMirror({ db: null });
  assert.equal(await none.put(KEY, save(1, T0), T0), false);
  assert.equal(await none.newest(KEY), null); assert.deepEqual(await none.keys(), []);
});

test("one dock taken while the clock ran a year ahead does not outlast later docks", async () => {
  const rg = rig(); rg.clock.t = T0 + 365 * DAY; await rg.dock(99);
  rg.clock.t = T0; for (let n = 1; n <= 5; n++) { rg.clock.t = T0 + n * 3600000; await rg.dock(n); }
  assert.equal(rg.mdb.rows.size, KEEP);
  rg.store.delete(KEY);
  const back = await rg.snap.restoreIfAbsent(KEY);
  assert.equal(back.from, "mirror"); assert.equal(JSON.parse(rg.ls.getItem(KEY)).n, 5);
  // a copy still in the mirror dated after now is never preferred at the restore
  const late = rig(); await late.mirror.put(KEY, save(6, T0 - 1), T0 - 1);
  const ahead = save(7, T0 + 365 * DAY);
  late.mdb.rows.set("f", { id: "f", key: KEY, kind: "m", at: T0 + 365 * DAY, bytes: ahead, sha: await hashOf(ahead), wid: "wA", ver: 10 });
  late.store.delete(KEY); await late.snap.restoreIfAbsent(KEY); assert.equal(JSON.parse(late.ls.getItem(KEY)).n, 6);
});

test("a mirror that never answers does not use up the snapshots' time", async () => {
  const never = () => new Promise(() => {}), hung = { list: never, all: never, put: never, del: never, clearKey: never, clearWorld: never };
  const sdb = fakeDb(), store = new Map(), clock = { t: T0 };
  const ls = { getItem: (key) => store.get(key) ?? null, setItem: (key, text) => { store.set(key, String(text)); } };
  const snap = makeSnapshots({ db: sdb, mirror: makeMirror({ db: hung }), store: ls, now: () => clock.t, saveVs: [10], waitMs: 40 });
  ls.setItem(KEY, save(1, T0)); await snap.noteWrite(KEY, save(1, T0)); store.delete(KEY);
  const back = await snap.restoreIfAbsent(KEY);
  assert.equal(back.from, "snapshot"); assert.equal(JSON.parse(ls.getItem(KEY)).n, 1);
});

test("one erase tries each store: a failed snapshot clear still clears the mirror, and the answer is false", async () => {
  const rg = rig(); await rg.dock(0);
  rg.sdb.clearKey = async () => { throw new Error("snapshot clear failed"); };
  assert.equal(await rg.snap.clearKey(KEY), false);
  assert.equal(rg.mdb.rows.size, 0);
});
