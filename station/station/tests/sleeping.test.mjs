// Sleeping realms (src/sleeping.mjs): the realm in play goes to sleep FIRST (written, read back, hash checked), THEN the chosen
// one goes in and is read
// back, THEN it leaves the list; a failed step leaves the realm as it was; a realm that fails its hash is listed damaged and never
// wakes; the
// 7/4/2/3 limits never drop a sleeping realm.
//   node --test station/station/tests/sleeping.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { makeSnapshots, hashOf, DAYS, WEEKS, KEPT, SLEEP_KIND } from "../src/snapshots.mjs";
import { listSleeping, putToSleep, wake } from "../src/sleeping.mjs";
import { listCopies } from "../src/copies.mjs";

const KEY = "mbrw-save-v8", DAY = 86400000, T0 = new Date(2026, 9, 1, 10, 0, 0).getTime();
const part = (wid, at, turn) => ({ wid, at, turn, mibis: [{ id: 1 }], tray: [], waiting: [] });
const save = (turn, at, wid, began) => JSON.stringify({
  v: 10, wid, began, save: "companion-of-" + wid, regions: [{}], st: part(wid, at, turn),
});
function fakeDb() {
  const rows = new Map(), db = { rows, breakPut: false };
  db.put = async (rec) => { if (db.breakPut) throw new Error("put"); rows.set(rec.id, structuredClone(rec)); };
  db.all = async () => [...rows.values()].map((rec) => structuredClone(rec));
  db.list = async (key) => [...rows.values()].filter((rec) => rec.key === key).map((rec) => structuredClone(rec));
  db.del = async (ids) => { for (const id of ids) rows.delete(id); };
  db.clearKey = async () => {}; db.clearWorld = async () => {};
  return db;
}
function rig() {
  const store = new Map(), clock = { t: T0 }, db = fakeDb(), log = [], comp = { v: "companion-of-wA" };
  const ls = {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, text) => { log.push("set " + key); store.set(key, String(text)); },
  };
  const snap = makeSnapshots({ db, store: ls, now: () => clock.t, saveVs: [10] });
  const companion = { get: () => comp.v, set: (text) => { log.push("companion"); comp.v = text; } };
  const host = () => ({ snap, store: ls, now: () => clock.t, saveVs: [10], companion });
  return { store, ls, clock, db, snap, host, log, comp };
}
const A = (rg) => { rg.ls.setItem(KEY, save(5, T0, "wA", T0 - 9 * DAY)); rg.log.length = 0; };

test("a realm put to sleep is listed with its facts, newest first, and is the whole save's bytes", async () => {
  const rg = rig(); A(rg);
  const one = await putToSleep(rg.host(), KEY); rg.clock.t += DAY;
  rg.ls.setItem(KEY, save(8, rg.clock.t, "wB", T0)); const two = await putToSleep(rg.host(), KEY);
  assert.ok(one.ok && two.ok);
  const list = await listSleeping(rg.host(), KEY);
  assert.deepEqual(list.map((one) => one.rec.id), [two.id, one.id]);
  assert.equal(list[0].facts.turn, 9); assert.equal(list[1].began, T0 - 9 * DAY); assert.equal(list[0].damaged, null);
  assert.equal(list[1].rec.bytes, save(5, T0, "wA", T0 - 9 * DAY)); assert.equal(list[1].rec.sha, await hashOf(list[1].rec.bytes));
  assert.equal(list[1].rec.kind, SLEEP_KIND);
});

test("wake: the realm in play goes to sleep first, then the chosen one goes in, then it leaves the list", async () => {
  const rg = rig(); rg.ls.setItem(KEY, save(5, T0, "wB", T0)); await putToSleep(rg.host(), KEY);
  A(rg); const asleep = (await listSleeping(rg.host(), KEY))[0];
  const order = [], put = rg.db.put, del = rg.db.del;
  rg.db.put = async (rec) => { order.push("sleep-written"); return put(rec); };
  rg.db.del = async (ids) => { order.push("left-list"); return del(ids); };
  const setItem = rg.ls.setItem; rg.ls.setItem = (key, text) => { order.push("in-play"); setItem(key, text); };
  const done = await wake(rg.host(), KEY, asleep);
  assert.equal(done.ok, true); assert.deepEqual(order, ["sleep-written", "in-play", "left-list"]);
  assert.equal(rg.ls.getItem(KEY), save(5, T0, "wB", T0)); assert.equal(rg.comp.v, "companion-of-wB");
  const list = await listSleeping(rg.host(), KEY);
  // the realm that was in play is the one asleep now
  assert.equal(list.length, 1); assert.equal(list[0].rec.bytes, save(5, T0, "wA", T0 - 9 * DAY));
});

test("wake and wake back: the realm is as before, byte for byte", async () => {
  const rg = rig(); rg.ls.setItem(KEY, save(5, T0, "wB", T0)); await putToSleep(rg.host(), KEY);
  A(rg); const was = rg.ls.getItem(KEY), hash = await hashOf(was);
  assert.equal((await wake(rg.host(), KEY, (await listSleeping(rg.host(), KEY))[0])).ok, true); rg.clock.t += 1000;
  assert.equal((await wake(rg.host(), KEY, (await listSleeping(rg.host(), KEY))[0])).ok, true);
  assert.equal(await hashOf(rg.ls.getItem(KEY)), hash); assert.equal(rg.comp.v, "companion-of-wA");
  assert.equal((await listSleeping(rg.host(), KEY)).length, 1);
});

test("a failed sleep write stops before anything changes", async () => {
  const rg = rig(); rg.ls.setItem(KEY, save(5, T0, "wB", T0)); await putToSleep(rg.host(), KEY);
  A(rg); const was = rg.ls.getItem(KEY), asleep = (await listSleeping(rg.host(), KEY))[0];
  rg.db.breakPut = true;
  const done = await wake(rg.host(), KEY, asleep);
  assert.deepEqual(done, { ok: false, why: "not kept" });
  assert.equal(rg.ls.getItem(KEY), was); assert.deepEqual(rg.log, []); assert.equal(rg.comp.v, "companion-of-wA");
});

test("a chosen realm that does not read back leaves the realm as it was and the one it made asleep gone again", async () => {
  const rg = rig(); rg.ls.setItem(KEY, save(5, T0, "wB", T0)); await putToSleep(rg.host(), KEY);
  A(rg); const was = rg.ls.getItem(KEY), asleep = (await listSleeping(rg.host(), KEY))[0];
  const setItem = rg.ls.setItem; rg.ls.setItem = (key, text) => { setItem(key, text === asleep.rec.bytes ? "not the bytes" : text); };
  const done = await wake(rg.host(), KEY, asleep);
  assert.deepEqual(done, { ok: false, why: "not written" });
  assert.equal(rg.ls.getItem(KEY), was); assert.equal(rg.comp.v, "companion-of-wA");
  assert.deepEqual((await listSleeping(rg.host(), KEY)).map((one) => one.id), [asleep.id]);
});

test("a sleeping realm that fails its hash is shown as damaged and never wakes", async () => {
  const rg = rig(); rg.ls.setItem(KEY, save(5, T0, "wB", T0)); const made = await putToSleep(rg.host(), KEY);
  rg.db.rows.get(made.id).bytes = save(6, T0, "wB", T0);   // the bytes changed under the stored hash
  A(rg); const was = rg.ls.getItem(KEY), entry = (await listSleeping(rg.host(), KEY))[0];
  assert.equal(entry.damaged, "hash"); assert.equal(entry.facts, null);
  assert.deepEqual(await wake(rg.host(), KEY, entry), { ok: false, why: "damaged" });
  assert.equal(rg.ls.getItem(KEY), was); assert.deepEqual(rg.log, []); assert.equal(rg.db.rows.size, 1);
  // and one that has no Companion part cannot be woken whole: it says so
  const rg2 = rig(); rg2.ls.setItem(KEY, JSON.stringify({ v: 10, wid: "wC", regions: [{}], st: part("wC", T0, 1) }));
  await putToSleep(rg2.host(), KEY);
  const bare = (await listSleeping(rg2.host(), KEY))[0]; assert.equal(bare.damaged, "unreadable");
  assert.equal((await wake(rg2.host(), KEY, bare)).why, "damaged");
});

test("the limits never drop a sleeping realm, and neither the copies list nor a restore at boot reads one", async () => {
  const rg = rig(); rg.ls.setItem(KEY, save(1, T0, "wB", T0)); const made = await putToSleep(rg.host(), KEY);
  for (let day = 1; day <= DAYS + WEEKS * 8; day++) {   // far more days and weeks than the limits keep
    rg.clock.t = T0 + day * DAY;
    const before = rg.ls.getItem(KEY); rg.ls.setItem(KEY, save(day, rg.clock.t, "wB", T0)); await rg.snap.noteWrite(KEY, before);
  }
  for (let n = 0; n < KEPT + 3; n++) { rg.clock.t += 1000; await rg.snap.keepRealm(KEY, rg.ls.getItem(KEY), rg.clock.t); }
  assert.ok(rg.db.rows.has(made.id)); assert.equal((await listSleeping(rg.host(), KEY)).length, 1);
  assert.ok(!(await listCopies({ snap: rg.snap, saveVs: [10] }, KEY, "wB")).some((one) => one.rec.kind === SLEEP_KIND));
  rg.ls.setItem(KEY, ""); await rg.db.del([...rg.db.rows.values()].filter((rec) => rec.kind !== SLEEP_KIND).map((rec) => rec.id));
  assert.equal(await rg.snap.restoreIfAbsent(KEY), null);   // only a sleeping realm is left: nothing is restored from it
});
