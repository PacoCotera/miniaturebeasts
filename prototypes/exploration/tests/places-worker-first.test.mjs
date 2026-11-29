// Owner, live 2026-11-21: "reading the land takes a long time": the places a set-out waited for stood behind the whole background list in the one places worker.
// A place somebody waits for (place-store bakedWhen) goes ahead of everything the baker has queued, and no cell is made twice. Real worker module, in a node worker thread (places-worker-shim.mjs).
//   node --test prototypes/exploration/tests/places-worker-first.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { Worker as NodeWorker } from "node:worker_threads";
import { PLACES } from "./page-harness.mjs";
import { genWorld7, realm7 } from "../src/gen7/world7.mjs";
import { memKv, bakeOrder } from "../src/store/package-store.mjs";

const SHIM = new URL("./places-worker-shim.mjs", import.meta.url), threads = [], bakedMsgs = [];
class FakeWorker {
  constructor() {
    this.w = new NodeWorker(SHIM); threads.push(this.w);
    this.w.on("message", (data) => { if (data && data.op === "baked") bakedMsgs.push(data.cell); if (this.onmessage) this.onmessage({ data }); });
    this.w.on("error", (e) => { if (this.onerror) this.onerror({ message: e.message }); });
  }
  postMessage(m, transfer) { this.w.postMessage(m, transfer); }
  terminate() { return this.w.terminate(); }
}
globalThis.Worker = FakeWorker;
Object.defineProperty(globalThis, "navigator", { value: { locks: { request: (name, a, b) => (b || a)() } }, configurable: true });   // node has no Web Locks: one page here, so the lock is a plain call
const store = await import("../src/store/place-store.mjs");

test("the places somebody waits for are made ahead of the baker's order, and no cell is made twice", async (t) => {
  t.after(() => { for (const w of threads) w.terminate(); store.packageClose(); });
  const seed = 44, slot = [2, 2], v = 1;
  realm7(seed); const G = genWorld7(seed, slot), order = bakeOrder(G, { start: G.spawns[0], tier: 1 }).cells.slice(0, 30), last = order.slice(-3);
  assert.equal(await store.packageUse(seed, slot, v, memKv(), 0), "part");
  const made = store.packageMake({ seed, slot, v, exp: null, tier: 1 }, { ctx: PLACES.ctx }, { limit: 30 });   // thirty cells in the baker's order, the three waited for last
  await store.bakedWhen(seed, slot, v, order[0]);   // the baker is at work
  await Promise.all(last.map((c) => store.bakedWhen(seed, slot, v, c)));   // somebody waits for the last three
  const before = order.slice(1, -3).filter((c) => store.placeAboard(seed, slot, v, c)).length;
  assert.ok(before <= 8, `the three waited for came ahead of the order (only ${before} of the other 26 were made first)`);
  await made;
  for (const c of order) assert.equal(bakedMsgs.filter((x) => x === c).length, 1, `cell ${c} was made once`);
});
