// #104 part 2: the places worker tells each real stage of a place as it finishes (op 'stage', 1 to BAKE_STAGES - 1), before the baked reply, so the wait's pips move while the first place is made.
// The Companion's own baker (place-store packageMake) with the real worker module in a node worker thread (places-worker-shim.mjs).
//   node --test prototypes/exploration/tests/places-worker-stages.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { Worker as NodeWorker } from "node:worker_threads";
import { PLACES } from "./page-harness.mjs";
import { genWorld7, realm7 } from "../src/gen7/world7.mjs";
import { BAKE_STAGES } from "../src/logic/waitpips.mjs";
import { memKv } from "../src/store/package-store.mjs";

const SHIM = new URL("./places-worker-shim.mjs", import.meta.url), threads = [], seen = [];
class FakeWorker {
  constructor() {
    this.w = new NodeWorker(SHIM); threads.push(this.w);
    this.w.on("message", (data) => { if (data && (data.op === "stage" || data.op === "baked")) seen.push([data.op, data.cell, data.n]); if (this.onmessage) this.onmessage({ data }); });
    this.w.on("error", (e) => { if (this.onerror) this.onerror({ message: e.message }); });
  }
  postMessage(m, transfer) { this.w.postMessage(m, transfer); }
  terminate() { return this.w.terminate(); }
}
globalThis.Worker = FakeWorker;
Object.defineProperty(globalThis, "navigator", { value: { locks: { request: (name, a, b) => (b || a)() } }, configurable: true });   // node has no Web Locks: one page here, so the lock is a plain call
const store = await import("../src/store/place-store.mjs");

test("a place made in the worker reports its stages, in order, before it is made", async (t) => {
  t.after(() => { for (const w of threads) w.terminate(); store.packageClose(); });
  const seed = 44, slot = [2, 2], v = 1;
  realm7(seed); const cell = genWorld7(seed, slot).spawns[0];   // the first cell of the baker's order: the world's first start
  assert.equal(await store.packageUse(seed, slot, v, memKv(), 0), "part");
  assert.equal(store.stageOf(seed, slot, v, cell), 0);
  await store.packageMake({ seed, slot, v, exp: null, tier: 1 }, { ctx: PLACES.ctx }, { limit: 1 });
  await store.bakedWhen(seed, slot, v, cell);
  const mine = seen.filter((x) => x[1] === cell), ns = mine.filter((x) => x[0] === "stage").map((x) => x[2]);
  assert.equal(mine[mine.length - 1][0], "baked", "the baked reply is last");
  assert.deepEqual(ns, Array.from({ length: BAKE_STAGES - 1 }, (_, i) => i + 1), "every stage but the last told once, in order, before the place is made");
  assert.equal(store.stageOf(seed, slot, v, cell), BAKE_STAGES, "made counts as every stage");
});
