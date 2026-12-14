// station-first-session-4: a player has ONE household. What he did in the Station before the first Companion docked is kept when it docks, and the first pod is given once.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setFrames } from "../src/genome.mjs";
import { withSeals } from "./fixtures/sealed.mjs";

const here = path.dirname(fileURLToPath(import.meta.url)), fdir = path.resolve(here, "../../species/frames/language");
setFrames(withSeals(readdirSync(fdir).filter((f) => f.startsWith("species-")).map((f) => JSON.parse(readFileSync(path.join(fdir, f), "utf8")))));
let store;
const freshStorage = () => { const m = store = new Map(); globalThis.localStorage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); } }; };   // a new object: the game's cached key follows the storage
const S = await import("../src/state.mjs");
const game = await import("../src/game.mjs");
const C = await import("../src/companions.mjs");
const REAL = "c0realcompan1";
const putPod = (st) => S.openCrates(st, null, S.DEFAULT_SETTINGS, 1000, [{ id: "first", n: 0, turn: st.turn, at: 1000, e: 0, d: 0, s: 0, pods: [{ id: "p0", species: "S01", sp: 0, g: "meadow", how: "calm", gs: 1, k: null }] }]);   // a new game has no pod: put one on the shelf

// What the Companion page does at its first dock: it writes a world id into the save under its own key, leaving the Station's part as it found it.
const companionStartsWorld = (id, wid) => { const k = C.saveKeyOf(id), sv = JSON.parse(store.get(k)); sv.wid = wid; store.set(k, JSON.stringify(sv)); };

test("a fresh game, a pod grown, then the first dock: the same household, no second first pod", () => {
  freshStorage(); game.load(); putPod(game.G.st); game.save();
  const { st } = game.G, first = st.tray[0];
  assert.equal(st.tray.length, 1);
  assert.ok(S.growPod(st, first, S.DEFAULT_SETTINGS, 1000).ok !== false); game.save();
  const before = JSON.stringify(st.caps);
  assert.equal(game.switchCompanion({ id: REAL, name: "Mine" }), true);
  companionStartsWorld(REAL, "wreal1"); game.load();
  assert.equal(game.G.st.wid, "wreal1");
  assert.equal(game.G.st.tray.length, 0, "no new first pod");
  assert.equal(JSON.stringify(game.G.st.caps), before, "the pod he grew is still growing");
  assert.deepEqual(C.stationMap(globalThis.localStorage).known.map((k) => k.id), [REAL], "one Companion, one household");
});

test("the Companion already holds its own save (a world, no Station part): the household becomes its Station part", () => {
  freshStorage(); game.load(); putPod(game.G.st); game.save();
  const { st } = game.G; assert.ok(S.growPod(st, st.tray[0], S.DEFAULT_SETTINGS, 1000).ok !== false); game.save();
  const before = JSON.stringify(st.caps);
  globalThis.localStorage.setItem(C.saveKeyOf(REAL), JSON.stringify({ v: 10, wid: "wreal2", regions: [] }));
  assert.equal(game.switchCompanion({ id: REAL, name: "Mine" }), true);
  assert.equal(game.G.st.wid, "wreal2"); assert.equal(game.G.st.tray.length, 0, "no new first pod"); assert.equal(JSON.stringify(game.G.st.caps), before);
  assert.deepEqual(game.G.sv.regions, [], "the Companion's own part is kept");
});

test("an old save under a known Companion is not touched by another one docking", () => {
  freshStorage(); game.load(); game.save();
  const sv = JSON.parse(store.get(game.saveKey())); sv.wid = "wold"; sv.st.wid = "wold"; store.set(game.saveKey(), JSON.stringify(sv));
  const oldKey = game.saveKey(), raw = store.get(oldKey);
  game.switchCompanion({ id: REAL, name: "Mine" });
  assert.equal(store.get(oldKey), raw, "the old household stays under its own key");
  assert.equal(C.stationMap(globalThis.localStorage).known.length, 2);
});
