// Move your realm, bringing a realm in (move.mjs readFile and prove, bringin.mjs, key-check.mjs): a bad file or a wrong key changes nothing,
// today's realm is kept FIRST (a copy for the same realm, asleep for another), the Companion's id is this page's, the key is kept as
// its public half only, and a file this device took out needs no typed key.
//   node --test station/station/tests/move-in.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { makeMove, RECOVERY_KEY } from "../src/move.mjs";
import { bringIn, saveOf } from "../src/bringin.mjs";
import { makeSnapshots } from "../src/snapshots.mjs";
import { listSleeping } from "../src/sleeping.mjs";
import { listCopies } from "../src/copies.mjs";
import { intent } from "../src/intents/settings.mjs";
import { diagnose, typedGrid } from "../src/key-check.mjs";
import { generateKeyPair, sign } from "../../play/src/realm/keys.mjs";
import { formatRecovery } from "../../play/src/realm/recovery.mjs";
import { utf8 } from "../../play/src/realm/b64.mjs";
import { MAX_BYTES } from "../../play/src/realm/sleepfile.mjs";

const NOW = Date.UTC(2026, 11, 19, 9, 30);
const stOf = (wid) => ({ schema: 3, wid, mibis: [{ name: "Pip" }], tray: [], waiting: [], turn: 4, carrySeq: 1, dockN: 1, d: 1, e: 2, s: 3 });
const saveOf2 = (wid, extra = {}) => ({ v: 10, wid, began: NOW - 864e5, turn: 5, companionId: "cAAAAAAAAAAAA", save: "game-of-" + wid, retN: 2, carrySeen: 1, dockSeen: 1, probeSeen: 0, regions: [{ id: "g", gen: 1, map: { pods: [1] } }], st: stOf(wid), ...extra });

function fakeDb() {
  const rows = new Map(), db = { rows };
  db.put = async (rec) => { rows.set(rec.id, structuredClone(rec)); };
  db.all = async () => [...rows.values()].map((rec) => structuredClone(rec));
  db.list = async (key) => [...rows.values()].filter((rec) => rec.key === key).map((rec) => structuredClone(rec));
  db.del = async (ids) => { for (const id of ids) rows.delete(id); };
  db.clearKey = async () => {}; db.clearWorld = async () => {};
  return db;
}
// One device: its store, its Companion (a key pair), its snapshots, its Move.
async function device(name, wid, { docked = true } = {}) {
  const id = "c" + name.repeat(12), map = new Map([["save", JSON.stringify(saveOf2(wid, { companionId: id }))]]), pair = await generateKeyPair();
  const dev = { id, map, pair, seeds: [], asks: [], saved: [], comp: { v: "game-of-" + wid } };
  const store = { getItem: (key) => map.get(key) ?? null, setItem: (key, text) => { map.set(key, text); } };
  dev.store = store; dev.db = fakeDb(); dev.snap = makeSnapshots({ db: dev.db, store, now: () => NOW, saveVs: [10] });
  dev.companion = { get: () => dev.comp.v, set: (text) => { dev.comp.v = text; } };
  dev.move = makeMove({
    store, saveKey: () => "save", companion: () => ({ id, name: "Companion" }), pubOf: () => pair.pub, now: () => NOW, docked: () => docked, flush: () => {},
    seed: () => { const seed = globalThis.crypto.getRandomValues(new Uint8Array(32)); dev.seeds.push(seed); return seed; },
    download: (file, bytes) => { dev.saved.push({ file, bytes }); return true; },
    ask: async (op, fields) => { dev.asks.push({ op, ...fields }); return { ok: true, sig: await sign(pair.privateKey, op === "proof" ? fields.challenge : fields.signed) }; },
    pick: (give) => { dev.give = give; return true; },
  });
  dev.host = () => ({ snap: dev.snap, store, now: () => NOW, companion: dev.companion });
  // the file picker hands these bytes to the checks; resolves with the answer
  dev.read = (bytes) => new Promise((resolve) => { dev.move.pick(resolve); dev.give(bytes); });
  return dev;
}
const makeKey = async (dev) => { await dev.move.makeKey(); dev.move.confirmKey(); return formatRecovery(dev.seeds[0]); };
const dumpOf = (dev) => JSON.stringify([...dev.map.entries()]);
// Device A takes its realm out: the key as written down, and the file's bytes.
async function takenOut(wid = "wRealmA") {
  const a = await device("a", wid), text = await makeKey(a);
  assert.equal((await a.move.takeOut()).ok, true);
  return { a, text, bytes: a.saved[0].bytes };
}
const inOf = (dev) => ({ text: JSON.stringify(saveOf(dev.move.incoming.body, dev.id)), companion: dev.move.incoming.body.companion.save, same: dev.move.incoming.body.companion.wid === JSON.parse(dev.map.get("save")).wid });

test("a file over 8 MB, not a realm file, damaged or from the old world is refused with its reason, and nothing is written", async () => {
  const { bytes } = await takenOut(), b = await device("b", "wRealmB"), before = JSON.stringify([...b.map.entries()]);
  assert.deepEqual(await b.read(new Uint8Array(MAX_BYTES + 1)), { ok: false, why: "not a file" });
  assert.deepEqual(await b.read(utf8("hello, this is a picture of a cat\n")), { ok: false, why: "not a file" });
  const torn = bytes.slice(); torn[torn.length - 40] ^= 1;
  assert.deepEqual(await b.read(torn), { ok: false, why: "damaged" });
  assert.equal(b.move.incoming, null); assert.equal(JSON.stringify([...b.map.entries()]), before, "the store is as it was");
  assert.equal((await b.db.all()).length, 0, "no copy, no sleeping realm");
  assert.deepEqual(await b.read(bytes), { ok: true });   // control: the good file is read
});

test("a realm of an earlier save version is refused as the old world", async () => {
  const { prepareSleep, assembleSleepFile } = await import("../../play/src/realm/sleepfile.mjs"), { canonical } = await import("../../core/base/written.mjs");
  const pair = await generateKeyPair(), prep = await prepareSleep({ save: saveOf2("wOld"), caddy: {}, companion: { id: "cx", name: "C", pub: pair.pub }, slept: NOW });
  prep.header.save.v = 9; prep.headerLine = canonical(prep.header); prep.signed = "MBR1\n" + prep.headerLine;   // an honest file of the earlier version, signed
  const file = await assembleSleepFile(prep, await sign(pair.privateKey, prep.signed)), b = await device("b", "wB"), before = dumpOf(b);
  assert.deepEqual(await b.read(file.bytes), { ok: false, why: "old" }); assert.equal(dumpOf(b), before);
});

test("another device's file needs the typed key: lower case, spaces and no dashes are taken; one wrong letter marks its group; a U, a short key and two wrong ones are refused; nothing changes", async () => {
  const { text, bytes } = await takenOut(), b = await device("b", "wRealmB");
  assert.deepEqual(await b.read(bytes), { ok: true });
  assert.equal(b.move.incoming.known, false, "B's ledger has never heard of the file");
  const before = dumpOf(b), asked = b.asks.length, groups = text.slice(5).split("-");
  const typed = text.slice(5).toLowerCase().replaceAll("-", " ");
  const oneWrong = groups.map((g, at) => (at === 3 ? (g[0] === "A" ? "B" : "A") + g.slice(1) : g)).join("");
  assert.deepEqual(await b.move.prove(oneWrong), { ok: false, why: "one", group: 3 });
  const chars = groups.join("");
  assert.deepEqual(await b.move.prove(chars.slice(0, 20) + "U" + chars.slice(21)), { ok: false, why: "chars", group: 5 });
  assert.deepEqual(await b.move.prove(groups.slice(0, 12).join("")), { ok: false, why: "short", groups: 2 });
  assert.deepEqual(await b.move.prove(groups.join("") + "ABCDE"), { ok: false, why: "long", groups: 2 });
  const two = groups.map((g, at) => (at === 2 || at === 9 ? (g[0] === "A" ? "B" : "A") + g.slice(1) : g)).join("");
  assert.deepEqual(await b.move.prove(two), { ok: false, why: "other" });
  assert.equal(dumpOf(b), before, "no refusal writes anything"); assert.equal(b.asks.length, asked, "and none asks the Companion");
  assert.deepEqual(await b.move.prove(typed), { ok: true });
  assert.deepEqual(await b.move.prove("MBRK " + text.slice(5)), { ok: true });
});

test("keep first, then the file's body in: the same realm is kept as a copy, another realm goes to sleep; the Companion's id is this page's; the numbers are lifted", async () => {
  const { bytes, text } = await takenOut("wRealmA");
  const other = await device("b", "wRealmB");   // another realm: today's goes to sleep
  await other.read(bytes); assert.equal((await other.move.prove(text)).ok, true);
  const todayB = other.map.get("save"), order = [], put = other.db.put, set = other.store.setItem;
  other.db.put = async (rec) => { order.push(rec.kind === "s" ? "asleep" : "kept"); return put(rec); };
  other.store.setItem = (key, value) => { order.push("in-play"); set(key, value); };
  assert.deepEqual(await bringIn(other.host(), "save", inOf(other)), { ok: true });
  assert.deepEqual(order, ["asleep", "in-play"], "today's realm is safe before the file's goes in");
  const now = JSON.parse(other.map.get("save"));
  assert.equal(now.wid, "wRealmA"); assert.equal(now.companionId, other.id, "this Companion's id, not A's"); assert.equal(other.comp.v, "game-of-wRealmA");
  const asleep = await listSleeping({ snap: other.snap, saveVs: [10] }, "save");
  assert.equal(asleep.length, 1); assert.equal(asleep[0].rec.bytes, todayB, "B's own realm is asleep, whole");

  const same = await device("c", "wRealmA");   // the same realm (older): a kept copy, with the numbers lifted
  same.map.set("save", JSON.stringify(saveOf2("wRealmA", { companionId: same.id, carrySeen: 9, dockSeen: 8, retN: 7, st: { ...stOf("wRealmA"), carrySeq: 1, dockN: 1 } })));
  await same.read(bytes); await same.move.prove(text);
  const seen = JSON.parse(same.map.get("save")), todayC = same.map.get("save"), order2 = [];
  const put2 = same.db.put; same.db.put = async (rec) => { order2.push(rec.kind); return put2(rec); };
  const set2 = same.store.setItem; same.store.setItem = (key, value) => { order2.push("in-play"); set2(key, value); };
  const incoming = { ...inOf(same), text: JSON.stringify(saveOf(same.move.incoming.body, same.id, seen)) };
  assert.equal(incoming.same, true);
  assert.deepEqual(await bringIn(same.host(), "save", incoming), { ok: true });
  assert.deepEqual(order2, ["b", "in-play"], "a kept copy first");
  const lifted = JSON.parse(same.map.get("save"));
  assert.equal(lifted.st.carrySeq, 9); assert.equal(lifted.st.dockN, 8); assert.equal(lifted.retN, 7);
  assert.equal((await listSleeping({ snap: same.snap, saveVs: [10] }, "save")).length, 0);
  assert.equal((await listCopies({ snap: same.snap, saveVs: [10] }, "save", "wRealmA")).find((one) => one.rec.bytes === todayC)?.kind, "kept");
});

test("a step that fails leaves the realm as it was and the realm put to sleep for it is gone again", async () => {
  const { bytes, text } = await takenOut(), b = await device("b", "wRealmB");
  await b.read(bytes); await b.move.prove(text);
  const before = dumpOf(b), compBefore = b.comp.v;
  b.companion.set = () => { throw new Error("the page did not answer"); };
  assert.deepEqual(await bringIn(b.host(), "save", inOf(b)), { ok: false, why: "not written" });
  assert.equal(dumpOf(b), before); assert.equal(b.comp.v, compBefore);
  assert.equal((await listSleeping({ snap: b.snap, saveVs: [10] }, "save")).length, 0);
});

test("the typed key's seed is never stored: this device keeps only { kid, pub }, and keeps its own key when it has one", async () => {
  const { bytes, text } = await takenOut(), b = await device("b", "wRealmB");
  await b.read(bytes); const proof = await b.move.prove(text); assert.equal(proof.ok, true);
  b.move.keepKey();
  assert.deepEqual(Object.keys(JSON.parse(b.map.get(RECOVERY_KEY))).sort(), ["kid", "pub"]);
  assert.equal(dumpOf(b).includes(text.slice(5).replaceAll("-", "")), false, "the typed key is nowhere in the store");
  const c = await device("c", "wRealmC"), own = await makeKey(c), mine = c.map.get(RECOVERY_KEY);
  await c.read(bytes); await c.move.prove(text); c.move.keepKey();
  assert.equal(c.map.get(RECOVERY_KEY), mine, "a device with its own key keeps it"); assert.notEqual(own, text);
});

test("a file this device took out comes back with no typed key: the docked Companion signs a fresh challenge", async () => {
  const { a, bytes } = await takenOut();
  a.map.set("save", JSON.stringify(saveOf2("wLater", { companionId: a.id })));   // A went on to another realm
  assert.deepEqual(await a.read(bytes), { ok: true });
  assert.equal(a.move.incoming.known, true); assert.equal(a.move.state.incoming.known, true);
  const asked = a.asks.length, proof = await a.move.prove("");
  assert.deepEqual(proof, { ok: true }); assert.equal(a.asks.length, asked + 1); assert.equal(a.asks.at(-1).op, "proof");
  assert.match(a.asks.at(-1).challenge, /^mb-wake-proof\n[0-9a-f]{32}\n[0-9a-f]{64}$/);
  const b = await device("b", "wB"); await b.read(bytes);
  assert.equal(b.move.incoming.known, false, "another device does not know it");
});

test("the regrouping: MBRK on the first row, the groups two a row; the one-letter search finds its group", async () => {
  assert.deepEqual(typedGrid("mbrk 0e3k 7q4x m2rd 9t"), ["MBRK\t0E3K-7Q4X\tM2RD-9T"]);
  assert.deepEqual(typedGrid("0e3k7q4xm2rd9twac5hn"), ["MBRK\t0E3K-7Q4X\tM2RD-9TWA", "\tC5HN"]);
  assert.deepEqual(typedGrid(""), ["MBRK"]);
  const seed = new Uint8Array(32).map((_, at) => at * 3 + 1), full = await formatRecovery(seed);
  const { recoveryPub } = await import("../../play/src/realm/recovery.mjs"), pub = await recoveryPub(seed);
  assert.equal((await diagnose(full.toLowerCase(), pub)).ok, true);
  const chars = full.slice(5).replaceAll("-", "");
  for (const at of [0, 17, 55]) {
    const wrong = chars.slice(0, at) + (chars[at] === "Z" ? "Y" : "Z") + chars.slice(at + 1);
    assert.deepEqual(await diagnose(wrong, pub), { ok: false, why: "one", group: Math.floor(at / 4) });
  }
});

test("a second pick while the proof is awaited changes nothing, and Back clears the typed key", () => {
  const picks = [], ui = { mode: "in", f: "bring", typed: "mbrk abcd", busy: true };
  const host = { ui: { settings: ui }, move: { drop: () => {}, pick: (done) => { picks.push(done); return true; } }, specs: { settings: { strings: { move: {} } } }, say: () => {} };
  intent(host, "bring", "back"); assert.equal(ui.typed, "", "Back clears the typed key"); assert.equal(ui.mode, "move");
  intent(host, "copy1", "confirm"); assert.equal(picks.length, 0, "no picker opens while the proof is awaited");
  ui.busy = false; intent(host, "copy1", "confirm"); assert.equal(picks.length, 1);
});
