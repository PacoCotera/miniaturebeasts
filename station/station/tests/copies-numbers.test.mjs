// Bringing an older copy back keeps the Station's ask numbers above what the Companion has taken in (a mibi to come along, a Probe mend,
// a dock, a returned pod), and a step that could not keep today's realm lets saving work again.
//   node --test station/station/tests/copies-numbers.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setFrames } from "../src/genome.mjs";
import { withSeals } from "./fixtures/sealed.mjs";

const here = path.dirname(fileURLToPath(import.meta.url)), fdir = path.resolve(here, "../../species/frames/language");
setFrames(withSeals(readdirSync(fdir).filter((f) => f.startsWith("species-")).map((f) => JSON.parse(readFileSync(path.join(fdir, f), "utf8")))));
const mem = new Map();
globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: (k) => { mem.delete(k); } };
const S = await import("../src/state.mjs");
const game = await import("../src/game.mjs");
const { hashOf } = await import("../src/snapshots.mjs");

test("an older copy brought back: the new asks are numbered above what the Companion has seen", async () => {
  game.load(); game.save();
  const key = game.saveKey(), older = JSON.parse(mem.get(key));
  older.wid = "wnum"; older.st.wid = "wnum"; older.st.carrySeq = 1; older.st.dockN = 1; older.st.probe = { shield: 1, smax: 3, tier: 1, seq: 1 }; older.retN = 1;
  const bytes = JSON.stringify(older);
  // the realm as it stands has been docked by a Companion that took in 5 of each
  const now = JSON.parse(mem.get(key)); now.wid = "wnum"; now.st.wid = "wnum"; now.carrySeen = 5; now.probeSeen = 6; now.dockSeen = 7; now.retN = 8;
  mem.set(key, JSON.stringify(now));
  game.Snap.keepRealm = async () => "kept";
  const res = await game.bringCopyBack({ rec: { bytes, sha: await hashOf(bytes), at: 1 } });
  assert.equal(res.ok, true);
  const { st, sv } = game.G;
  assert.ok(st.carrySeq >= 5 && st.probe.seq >= 6 && st.dockN >= 7 && sv.retN >= 8, JSON.stringify([st.carrySeq, st.probe.seq, st.dockN, sv.retN]));
  assert.ok(st.carrySeq + 1 > 5, "the next ask to take a mibi along is numbered above what the Companion answered");
  st.probe.shield = 0; st.e = 99; S.payMend(st);
  assert.ok(st.probe.seq > 6, "a paid mend is numbered above what the Companion has seen");
});

test("today's realm could not be kept: the answer is not kept, saving works again", async () => {
  game.Snap.keepRealm = async () => null;
  const key = game.saveKey(), bytes = mem.get(key);
  const res = await game.bringCopyBack({ rec: { bytes, sha: await hashOf(bytes), at: 1 } });
  assert.deepEqual(res, { ok: false, why: "not kept" });
  assert.equal(game.G.resetting, false);
  const before = mem.get(key); game.G.st.log.push({ x: 1 }); game.save();
  assert.notEqual(mem.get(key), before, "a save is written again");
});
