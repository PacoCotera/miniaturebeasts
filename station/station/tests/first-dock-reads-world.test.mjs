// first-dock-dropped-1: the Companion writes its world into the shared save and then says `mb-dock`. The Station reads that save first
// (main.mjs calls storageChanged before it docks): until it does, it has no world and refuses the dock.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setFrames } from "../src/genome.mjs";
import { withSeals } from "./fixtures/sealed.mjs";

const here = path.dirname(fileURLToPath(import.meta.url)), fdir = path.resolve(here, "../../species/frames/language");
setFrames(withSeals(readdirSync(fdir).filter((f) => f.startsWith("species-")).map((f) => JSON.parse(readFileSync(path.join(fdir, f), "utf8")))));
const m = new Map();
globalThis.localStorage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); } };
const game = await import("../src/game.mjs");

test("a Station that has not read the Companion's new world cannot dock; reading it first can", () => {
  game.load(); game.save();
  assert.equal(game.hasWorld(), false, "a fresh Station has no world");
  const sv = JSON.parse(m.get(game.saveKey())); sv.wid = "wfirst1"; sv.seed = 7;   // the Companion's first write at its dock
  m.set(game.saveKey(), JSON.stringify(sv));
  assert.equal(game.hasWorld(), false, "the word arrived before the storage event: still no world");
  game.storageChanged();
  assert.equal(game.hasWorld(), true, "after the read the Station has the world and can dock");
});
