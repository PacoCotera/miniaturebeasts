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

// station-fix-bring-in-1: the first dock on a device finds the Station with no save of its own; the screen he is on (Bring in a realm) stays.
test("the first dock on a device leaves the screen the player is on", () => {
  m.clear(); game.load(); game.goScreen("settings");
  game.storageChanged();
  assert.equal(game.UI.screen, "settings", "a Station with no world yet is not a new world: nothing to leave");
  m.clear(); game.load(); game.goScreen("settings");
  assert.equal(game.switchCompanion({ id: "cnewcompanion", name: "Companion A", pub: "A".repeat(43) }), true, "the first Companion to dock is a switch");
  assert.equal(game.UI.screen, "settings", "and it leaves the screen he is on");
});

// household-kept-1: a Companion with another world never empties the Station. The household stays through the Companion's new world,
// in storage and on the next load; the Station's own reset still begins again.
test("a document of another world over a household: the Station keeps its household, on a storage event, a save and a load", () => {
  m.clear(); game.load();
  game.G.st.wid = "wold"; game.G.sv.wid = "wold"; game.G.st.mibis.push({ id: "1", name: "Tita" }, { id: "2", name: "Kenya" });
  game.save();
  const sv = JSON.parse(m.get(game.saveKey())); sv.wid = "wnew"; sv.seed = 9; delete sv.st;   // what a Companion's new world leaves behind
  m.set(game.saveKey(), JSON.stringify(sv));
  game.storageChanged();
  assert.equal(game.G.st.mibis.length, 2, "the household is still shown");
  assert.equal(JSON.parse(m.get(game.saveKey())).st.mibis.length, 2, "and still stored");
  game.save();
  assert.equal(JSON.parse(m.get(game.saveKey())).st.mibis.length, 2, "a save of the Station does not start a fresh one");
  const gone = JSON.parse(m.get(game.saveKey())); gone.wid = "wthird";
  m.set(game.saveKey(), JSON.stringify(gone));
  game.load();
  assert.equal(game.G.st.mibis.length, 2, "a load over another world keeps the household too");
});

// household-kept-2 (review block 2): a document of another world with a Station part of its own is a real realm, even with no mibi yet;
// a household shown in another tab is never written over it.
test("a woken realm with pods and no mibi yet is not written over by a household shown in another tab", () => {
  m.clear(); game.load();
  game.G.st.wid = "wold"; game.G.sv.wid = "wold"; game.G.st.mibis.push({ id: "1", name: "Tita" });
  game.save();
  const woken = JSON.parse(m.get(game.saveKey())); woken.wid = "wwoke"; woken.seed = 5;
  woken.st = { ...woken.st, wid: "wwoke", mibis: [] };
  m.set(game.saveKey(), JSON.stringify(woken));
  game.save();
  assert.equal(JSON.parse(m.get(game.saveKey())).st.wid, "wwoke", "the woken realm's own part stays stored");
});

// household-kept-2: a household is not only mibis. A realm's Station with pods and no mibi is kept;
// a brand-new one takes the Companion's world.
test("pods only are kept over another world; a brand-new Station takes the first Companion", () => {
  m.clear(); game.load();
  game.G.st.wid = "wpods"; game.G.sv.wid = "wpods"; game.G.st.tray.push({ id: "p1" });
  game.save();
  const sv = JSON.parse(m.get(game.saveKey())); sv.wid = "wnew"; delete sv.st;
  m.set(game.saveKey(), JSON.stringify(sv));
  game.storageChanged();
  assert.equal(game.G.st.tray.length, 1, "the pod stays shown");
  assert.equal(game.G.st.wid, "wpods");
  m.clear(); game.load();
  const brand = JSON.parse(JSON.stringify(game.G.sv)); brand.wid = "wfirst2"; delete brand.st;
  m.set(game.saveKey(), JSON.stringify(brand));
  game.storageChanged();
  assert.equal(game.G.st.wid, "wfirst2", "a brand-new Station takes the first Companion's world");
});

test("the Station's own reset still begins again", async () => {
  await game.resetSave();
  game.load();
  assert.equal(game.G.st.mibis.length, 0, "after a reset there are no mibis");
});
