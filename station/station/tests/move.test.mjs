// Move your realm, taking the realm out (move.mjs): the key's seed is never stored, the Companion's signature verifies and the typed key wakes the file, no network call.
import { test } from "node:test";
import assert from "node:assert/strict";
import { makeMove, RECOVERY_KEY, fileName } from "../src/move.mjs";
import { LEDGER_KEY } from "../src/sleep.mjs";
import { generateKeyPair, sign } from "../../play/src/realm/keys.mjs";
import { verifySleepFile, wakeCheck, fileHash } from "../../play/src/realm/sleepfile.mjs";
import { readFileSync } from "node:fs";
import { settingsBuild } from "../src/views/settings-props.mjs";
import { intent, held } from "../src/intents/settings.mjs";
import * as S from "../src/state.mjs";
import { formatRecovery } from "../../play/src/realm/recovery.mjs";
import { hexEncode, b64uEncode } from "../../play/src/realm/b64.mjs";

const SAVE = { v: 10, wid: "w1abc", began: Date.UTC(2026, 11, 1), turn: 5, regions: [{ id: "g1", gen: 1, map: { pods: [1, 2] } }], st: { schema: 3, mibis: [{ name: "Pip" }], d: 1, e: 2, s: 3 } };
const NOW = Date.UTC(2026, 11, 19, 9, 30);

async function rig({ docked = true, sign: signs = true } = {}) {
  const map = new Map([["save", JSON.stringify(SAVE)]]), pair = await generateKeyPair(), seeds = [], asks = [], saved = [];
  const store = { getItem: (key) => map.get(key) ?? null, setItem: (key, text) => { map.set(key, text); } };
  const host = {
    store, saveKey: () => "save", companion: () => ({ id: "c1", name: "Companion" }), pubOf: () => pair.pub, now: () => NOW, docked: () => docked, flush: () => {},
    seed: () => { const seed = globalThis.crypto.getRandomValues(new Uint8Array(32)); seeds.push(seed); return seed; },
    download: (name, bytes) => { saved.push({ name, bytes }); return true; },
    ask: async (op, fields) => { asks.push({ op, ...fields }); return signs ? { ok: true, sig: await sign(pair.privateKey, fields.signed) } : { ok: false, why: "lifted" }; },
  };
  return { move: makeMove(host), map, pair, seeds, asks, saved };
}
// every way the seed could be written down: the bytes as hex, as base64url, and the key's own letters
async function seedShows(seed, text) {
  const words = (await formatRecovery(seed)).slice(5).replaceAll("-", "");
  return text.includes(hexEncode(seed)) || text.includes(b64uEncode(seed)) || text.includes(words);
}
const dump = (map) => JSON.stringify([...map.entries()]);

test("the key is made and shown once: the seed is never written, before the hold, after a Back, or after it; only { kid, pub } is kept at the hold", async () => {
  const { move, map, seeds } = await rig();
  const key = await move.makeKey();
  assert.equal(key.lines.length, 7); assert.match(key.lines[0], /^MBRK [0-9A-Z]{4}-[0-9A-Z]{4}$/);
  assert.equal(map.has(RECOVERY_KEY), false, "nothing is kept before the hold");
  assert.equal(await seedShows(seeds[0], dump(map)), false, "the seed is nowhere in the store while the key waits (a Back leaves it so)");
  assert.deepEqual(Object.keys(move.state), ["key", "pending", "saved", "incoming"]); assert.ok(move.state.pending && !move.state.key);
  assert.equal(move.confirmKey(), true);
  assert.deepEqual(Object.keys(JSON.parse(map.get(RECOVERY_KEY))).sort(), ["kid", "pub"]);
  assert.equal(await seedShows(seeds[0], dump(map)), false, "and not after the hold");
  assert.equal(move.state.pending, null); assert.equal(move.state.key.kid.length, 4);
});

test("taking the realm out: the file verifies against the Companion's key, the typed key wakes it and a wrong one does not, the ledger knows it, no network is called", async () => {
  const { move, map, pair, seeds, asks, saved } = await rig();
  globalThis.fetch = () => { throw new Error("a network call"); };
  assert.deepEqual(await move.takeOut(), { ok: false, why: "no key" }, "no key kept, no file");
  await move.makeKey(); move.confirmKey();
  const done = await move.takeOut();
  assert.equal(done.ok, true); assert.equal(done.name, fileName(NOW)); assert.equal(done.name, "miniature-beasts-realm-2026-12-19.mbr");
  assert.equal(asks.length, 1); assert.equal(asks[0].op, "file");
  const bytes = saved[0].bytes;
  assert.equal((await verifySleepFile(bytes, { pub: pair.pub })).ok, true);
  assert.equal((await verifySleepFile(bytes, { pub: (await generateKeyPair()).pub })).ok, false, "another Companion's key does not verify it");
  assert.deepEqual(await wakeCheck(bytes, { recoveryText: await formatRecovery(seeds[0]) }), { ok: true, why: "" });
  assert.equal((await wakeCheck(bytes, { recoveryText: await formatRecovery(seeds[0].map((byte) => byte ^ 1)) })).ok, false);
  assert.deepEqual(JSON.parse(map.get(LEDGER_KEY)).map(({ sha, state, wid }) => ({ sha, state, wid })), [{ sha: await fileHash(bytes), state: "committed", wid: "w1abc" }]);
  assert.equal(map.get("save"), JSON.stringify(SAVE), "the realm in play is untouched");
  assert.equal(move.state.saved, done.name);
  assert.equal(await seedShows(seeds[0], dump(map)), false);
});

test("the web page's save has no regions: it is taken out as one region, and the file verifies", async () => {
  const { move, map, pair, saved } = await rig(), { regions, ...page } = SAVE;
  map.set("save", JSON.stringify(page)); await move.makeKey(); move.confirmKey();
  assert.equal((await move.takeOut()).ok, true);
  const verified = await verifySleepFile(saved[0].bytes, { pub: pair.pub });
  assert.equal(verified.ok, true); assert.equal(verified.header.summary.regions, 1); assert.deepEqual(verified.header.save.gens, []);
});

test("refused unless docked, and when the Companion will not sign; nothing is saved then", async () => {
  const away = await rig({ docked: false });
  await away.move.makeKey(); away.move.confirmKey();
  assert.deepEqual(await away.move.takeOut(), { ok: false, why: "not docked" }); assert.equal(away.asks.length, 0);
  const lifted = await rig({ sign: false });
  await lifted.move.makeKey(); lifted.move.confirmKey();
  assert.deepEqual(await lifted.move.takeOut(), { ok: false, why: "not docked" }); assert.equal(lifted.saved.length, 0);
  assert.equal(lifted.map.has(LEDGER_KEY), false);
});

// Settings: the row, the three lines, the key's grid, and the steps (Back before the hold keeps the key; the hold keeps it and takes the realm out)
const spec = JSON.parse(readFileSync(new URL("../../ui/specs/station/settings.json", import.meta.url)));
const st = S.freshSt("w1abc", 5, 1000); S.normalize(st);
const build = (ui, move) => settingsBuild({ st, sv: SAVE, settings: { ...S.DEFAULT_SETTINGS }, docked: true, companion: null, sleeping: 0, ui, copies: [], move, now: NOW }, spec);

test("Settings: the Move your realm row, its three lines, the key's fixed grid in typing order and the hold word", async () => {
  const rows = build({ f: "move" }, {});
  assert.deepEqual(rows.props.focus.targets.map((one) => one.id), ["realm", "copies", "move", "companion", "sleeping", "rest"]);
  assert.equal(rows.line.ok, "Choose"); assert.equal(rows.props.regions.move.sub, "To another device, as a file");
  assert.match(rows.props.regions.detail.blocks[1].text, /^Your recovery key: none yet/);
  const list = build({ mode: "move", f: "copy1" }, {});
  assert.deepEqual(list.props.regions.list.rows.map((one) => [one.title, !!one.dim]), [["Take it out as a file", false], ["Bring one in from a file", false], ["Your recovery key", false], ["Save my portraits", false]]);
  assert.equal(list.line.ok, "Choose", "the middle line opens the browser's file picker");
  const { move } = await rig(); await move.makeKey();
  const key = build({ mode: "key" }, move.state);
  assert.equal(key.line.ok, "I have it"); assert.equal(key.hold, true); assert.equal(key.props.wide, true);
  const grid = key.props.regions.detail.blocks.filter((one) => one.kind === "keyrow").map((one) => one.text.split("\t"));
  assert.equal(grid.length, 4); assert.equal(grid[0][0], "MBRK"); assert.ok(grid.slice(1).every((cells) => cells[0] === ""), "MBRK on the first row only");
  assert.deepEqual(grid.map((cells) => cells.length), [3, 3, 3, 2], "two pairs a row, the eighth cell empty");
  assert.equal(grid.flatMap((cells) => cells.slice(1)).join("-").replaceAll("-", ""), move.state.pending.lines.join("").replaceAll("MBRK ", "").replaceAll("-", ""));
  assert.equal(build({ mode: "move", f: "copy2" }, move.state).line.ok, "See it", "a key that waits is shown again from its line");
});

test("Settings steps: the first take-out shows the key; Back keeps it; the hold keeps its public half and saves the file", async () => {
  const { move, map, saved } = await rig(), said = [];
  const host = { ui: { settings: { mode: "move", f: "copy0", row0: 0, win: 0 }, screen: "settings" }, st, move, specs: { settings: spec }, say: (text) => said.push(text), settings: { ...S.DEFAULT_SETTINGS }, copies: { list: [] } };
  st.dock = { docked: true, at: 1 };
  const ui = host.ui.settings, until = async (test) => { for (let tick = 0; tick < 200 && !test(); tick++) await new Promise((done) => setTimeout(done, 5)); };
  intent(host, "copy0", "confirm"); await until(() => ui.mode === "key");
  assert.equal(ui.mode, "key", "no key yet: the key comes first"); assert.equal(saved.length, 0);
  intent(host, "bring", "back"); assert.equal(ui.mode, "move");
  assert.equal(map.has(RECOVERY_KEY), false); assert.ok(move.state.pending, "Back before the hold keeps the key waiting");
  const lines = move.state.pending.lines; intent(host, "copy2", "confirm"); await until(() => ui.mode === "key");
  assert.deepEqual(move.state.pending.lines, lines, "the same key again");
  intent(host, "bring", "confirm"); assert.equal(ui.mode, "key", "a short ✓ never leaves the key"); assert.equal(map.has(RECOVERY_KEY), false);
  st.dock = { docked: false, at: 1 }; intent(host, "bring", "confirm"); assert.equal(said.length, 1, "away, it says why not"); said.length = 0; st.dock = { docked: true, at: 1 };
  intent(host, "bring", "back"); intent(host, "copy0", "confirm"); await until(() => ui.mode === "key");
  assert.equal(await held(host), true); await until(() => saved.length === 1);
  assert.equal(ui.mode, "move"); assert.equal(saved.length, 1); assert.ok(map.has(RECOVERY_KEY) && !move.state.pending);
  assert.deepEqual(said, ["Saved as miniature-beasts-realm-2026-12-19.mbr"]);
  intent(host, "copy0", "confirm"); await until(() => saved.length === 2);
  assert.equal(saved.length, 2, "the second time no key is shown"); assert.equal(ui.mode, "move");
});
