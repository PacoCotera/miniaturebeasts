// The seeded world (src/logic/world.mjs): generator 1 against its golden vectors (tests/world-vectors.json, captured from the page
// before the world moved out of it), the module's purity, the generator recorded in the save (`gen`, absent means 1) through
// the page itself, and the Station's save reader keeping `gen` untouched. Generator 2 (terrain levels and stairs): its
// golden vectors, its integer purity, its invariants over seeds 0–999 (places on 0–99) and canStepIn on hand-built worlds.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { loadPage, fakeCanvas, paletteLook, PAGE, MODULE, SCRIPT, STONE_ART } from "./page-harness.mjs";
import { blank } from "../../face/tools/blank.mjs";
import { detail } from "../../core/base/noise.mjs";
import { NOISE_VECTORS } from "./noise-vectors.mjs";
import * as W from "../src/logic/world.mjs";
import { PLAYTEST_SEEDS, PLAYTEST_REALM_REV, PLAYTEST_BIOME_V } from "../src/data/playtest-seeds.mjs";
import { REALM_REV } from "../src/gen7/region.mjs";
import { WORDS } from "../src/data/words.mjs";
import * as R from "../src/logic/regions.mjs";
import * as A from "../src/render/atlas.mjs";
import * as V from "../src/render/view.mjs";
import * as SHAPE from "../src/render/edge.mjs";
import { VIEW_CASES, viewArgs, viewOut, ATLAS_CASES, atlasCaseOut, syntheticPieces, SYNTH_TONE, NO_MACRO, PROOF_GRID, proofStates, fnv as fnvStr } from "../tools/world-vectors.mjs";

const VECTORS = JSON.parse(readFileSync(new URL("./world-vectors.json", import.meta.url), "utf8"));
const MODULE_SRC = readFileSync(new URL("../src/logic/world.mjs", import.meta.url), "utf8");
const VIEW_SRC = readFileSync(new URL("../src/render/view.mjs", import.meta.url), "utf8");
const ATLAS_SRC = readFileSync(new URL("../src/render/atlas.mjs", import.meta.url), "utf8");
const FIXTURE = () => JSON.parse(readFileSync(new URL("../../station/tests/fixtures/save-v8-care-before.json", import.meta.url), "utf8"));

// The page in a sandbox, as in freeze.test.mjs: the module script with its import bound to the real module's exports.
// `search` is the page's query string; the page's elements record their listeners (els[id].on.click). opts.canvas: canvases are
// fakeCanvas, so a drawing can be read back (p.run("scr").px()). opts.script: a variant of the page script.
function page(store = {}, search, opts = {}) {
  const any = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => "" : k === Symbol.iterator ? function* () {} : k === "then" ? undefined : any,
    apply: () => any, construct: () => any, set: () => true });
  const els = {}, elStub = () => { const on = {}; return new Proxy(function () {}, { get: (t, k) => k === "addEventListener" ? (e, f) => { on[e] = f; } : k === "on" ? on : any[k], apply: () => any, set: () => true }); };
  let run = null, pal = null; const P = () => pal || (pal = { hex: new Map(run("HEX").map((h, i) => [h, i])), rgb: run("RGB"), of: new Map(run("RGB").map((c, i) => [c[0] << 16 | c[1] << 8 | c[2], i])) });
  const { look, rgbTable } = paletteLook(P, opts.paint);   // opts.paint: the painted props' colours stay on the fake canvas
  const document = new Proxy(any, { get: (t, k) => k === "getElementById" ? id => els[id] || (els[id] = elStub()) : k === "createElement" && opts.canvas ? tag => tag === "canvas" ? fakeCanvas(look) : any : any[k] });
  const clock = { t: 1000, timers: [] };
  const ctx = { console, URLSearchParams, Date, fetch: () => new Promise(() => {}), document, location: search ? { search, reload() {} } : any, navigator: any,
    matchMedia: () => ({ matches: true, addEventListener() {}, removeEventListener() {} }), requestAnimationFrame: () => 0, addEventListener: () => {}, innerWidth: 450, innerHeight: 600,
    performance: { now: () => clock.t }, setTimeout: (f, ms) => { clock.timers.push({ f, at: clock.t + (ms || 0) }); return clock.timers.length; }, clearTimeout: () => {},
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } } };
  run = loadPage(ctx, opts.script || SCRIPT);
  try { run("RT.caddy = { podHome: true }"); } catch (e) { /* a variant script without the page's state */ }   // the first pod is home: the first walk's held signs, teaching line and goal band are tested in first-pods.test.mjs
  return { run, store, els, ctx, clock, KEY: run("SAVE_KEY"), rgbTable };
}
const withoutMemo = w => { const o = { ...w }; delete o.beacons; delete o.depots; return o; };



test("golden: the core's whole-number noise gives the vectors on file (seed, tile, q)", () => {
  for (const [seed, x, y, q] of NOISE_VECTORS) assert.equal(detail(x, y, seed), q, `seed ${seed} tile ${x},${y}`);
});


test("purity, by source: no page state, DOM, storage, clock, randomness, drawing or import", () => {
  const code = blank(MODULE_SRC);
  for (const re of [/\bS\./, /document/, /window/, /localStorage/, /Math\.random/, /Date/, /performance/, /getContext/]) assert.doesNotMatch(code, re);
  const imports = MODULE_SRC.split("\n").filter((l) => /^\s*import\b/.test(l));
  assert.deepEqual(imports, ['import { mulberry32 } from "../../../core/base/random.mjs";'], "the one import is the core's random module");
});





test("a save from a generator the page does not play (a newer one, or 1 to 4) is read-only: load() says 'newer', boot writes nothing, input does nothing", () => {
  const realm = (o) => JSON.stringify(R.migrate8({ ...o, v: 8 }, { now: 1793664000000 }));   // the fixture as a v10 realm (a flat v8 save is reset: reset.test.mjs)
  const raw = realm(Object.assign(FIXTURE(), { gen: 8 })), writes = [];
  const old = { "mb-exploration-v1": "{}", "mb-exploration-v6": "{}" };   // the saves before v7 stay too: read-only boot removes nothing
  const store = new Proxy({ "mb-save-v8": raw, ...old }, { set: (o, k, v) => { writes.push(k); o[k] = v; return true; }, deleteProperty: (o, k) => { writes.push(k); delete o[k]; return true; } });
  const p = page(store);
  assert.equal(p.store[p.KEY], raw, "the stored JSON is byte-identical after boot");
  assert.deepEqual(writes, [], "boot wrote and removed nothing");
  for (const k of Object.keys(old)) assert.equal(p.store[k], "{}", `${k} left alone`);
  assert.equal(p.run("RT.readOnly"), true);
  assert.equal(p.run("S"), null, "nothing was read into the page");
  assert.equal(p.run("load()"), "newer");
  p.run("var saves = 0; const save0 = save; save = function () { saves++; return save0.apply(this, arguments); };");
  for (const k of ["up", "down", "left", "right", "back", "call"]) { p.run(`FX.lockUntil = 0; act(${JSON.stringify(k)}); press(${JSON.stringify(k)}); release(${JSON.stringify(k)})`); }
  // Confirm is the device's way out (two presses start a new world and keep this save): freeze.test.mjs
  p.run("render(1); frame(1000)");
  assert.equal(p.run("saves"), 0, "nothing called save()");
  assert.equal(p.run("S"), null, "input started no world");
  p.run("save0()");
  assert.equal(p.store[p.KEY], raw, "save() returns at once while read-only");
  assert.deepEqual(writes, [], "nothing was written");
  assert.doesNotThrow(() => p.run("playNoteState()"), "the note's details are a no-op while read-only");
  assert.deepEqual(writes, [], "the note's details wrote nothing");
  for (const gen of [8, 0, "1", 1, 2, 3, 4]) { const o = JSON.parse(realm(Object.assign(FIXTURE(), { gen: 8 }))); o.regions[0].gen = gen; const q = page({ "mb-save-v8": JSON.stringify(o) }); assert.equal(q.run("load()"), "newer", `gen ${JSON.stringify(gen)} is not in GENS`); }
});

test("the Station's save reader adopts the save and keeps the region's generator as it is (5)", async () => {
  const store = {};
  globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
  const game = await import("../../station/src/game.mjs"), state = await import("../../station/src/state.mjs");
  const noSt = o => { const c = { ...o }; delete c.st; return c; };
  for (const gen of [5]) {
    const fx = JSON.parse(JSON.stringify(R.migrate8({ ...FIXTURE(), gen }, { now: 1793664000000 })));   // a v10 realm (a flat v8 save is reset: reset.test.mjs)
    store[game.saveKey()] = JSON.stringify(fx);   // the active Companion's save
    game.load();
    assert.equal(game.G.sv.wid, fx.wid, `gen ${gen}: adopted`);
    assert.ok(state.hasWorld(game.G.sv), `gen ${gen}: a world`);
    assert.equal(game.G.st.wid, fx.wid, `gen ${gen}: no fresh Station`);
    game.save();
    assert.deepEqual(noSt(JSON.parse(store[game.saveKey()])), noSt(fx), `gen ${gen}: the Companion's part as written`);
  }
});

// ---- generator 2 ----
const { L, T, T_BLOCK, MW, MH, PW, PH, EDGE, TERR } = W;
const NC = MW * MH, onMap = (x, y) => x >= 0 && y >= 0 && x < MW && y < MH;
const SIDE4 = [["up", 0, -1], ["down", 0, 1], ["left", -1, 0], ["right", 1, 0]];





// ---- src/render/view.mjs: the place camera and coordinates ----
test("view: src/render/view.mjs gives every literal case in world-vectors.json, and the file holds every case", () => {
  assert.deepEqual(VECTORS.view.map(c => c.name), VIEW_CASES.map(c => c.name), "the case list");
  for (const c of VECTORS.view) assert.deepEqual(viewOut({ ...V, ...SHAPE }, c), c.out, c.name);
  const at = n => VECTORS.view.find(c => c.name === n).out;
  assert.deepEqual(at("camAt at 32 (today's value)"), { x: 239, y: 492 }, "today's camera on main at 32 px");
  assert.deepEqual(at("visTiles at spawn"), { tx0: 9, ty0: 20, tx1: 19, ty1: 31 }, "11 × 12 tiles");
});
// ---- src/render/atlas.mjs: the per-tile layers of a 48 px place, on the synthetic catalogue in world-vectors.json ----
const SYN = () => A.catalogue(VECTORS.atlas.catalogue, VECTORS.atlas.levelTone);
test("atlas: the synthetic catalogue and the literal cases in world-vectors.json", () => {
  assert.deepEqual(VECTORS.atlas.catalogue, syntheticPieces(), "the stored catalogue"); assert.deepEqual(VECTORS.atlas.levelTone, SYNTH_TONE);
  assert.deepEqual(VECTORS.atlas.cases.map(c => c.name), ATLAS_CASES.map(c => c.name));
  const cat = SYN(); for (const c of VECTORS.atlas.cases) assert.deepEqual(atlasCaseOut(A, cat, c), c.out, c.name);
  assert.equal(cat.decal.grass.length, 3, "the grass decals are catalogued, not left in other"); assert.ok(!cat.other.some(q => q.kind === "decal"));
  const at = n => VECTORS.atlas.cases.find(c => c.name === n).out;
  assert.deepEqual(["nw", "ne", "se", "sw"].map(q => at("lipState 65 " + q)), ["outer", "edgeh", "fill", "edgev"]);
  assert.deepEqual(["nw", "ne", "se", "sw"].map(q => at("lipState 20 " + q + " zero")), ["fill", "edgev0", "outer0", "edgeh"]);
  assert.deepEqual(["nw", "ne", "se", "sw"].map(q => at("shoreState 20 " + q)), ["fill", "edgev", "outer", "edgeh"]);
  assert.deepEqual(at("decodeExact one off-palette pixel").bad, 1); assert.deepEqual(at("decodeExact alpha 128").bad, 1); assert.deepEqual(at("decodeExact all exact"), { px: [0, 1, 1, -1], bad: 0 });
});
test("atlas: pure and integer only, by source; its only import is the world module; no export shadows a page identifier", () => {
  const code = blank(ATLAS_SRC);
  for (const re of [/\bS\./, /document/, /window/, /localStorage/, /Math\.random/, /Date/, /performance/, /getContext/, /Math\.round/, /Math\.hypot/, /Math\.sqrt/]) assert.doesNotMatch(code, re, String(re));
  assert.doesNotMatch(code, /(^|[^\w.])\d*\.\d+/, "a float literal");
  assert.deepEqual([...code.matchAll(/^import .* from '([^']+)';$/gm)].map(m => m[1]), ["../logic/world.mjs"]);
  const SCRIPT_DECL = new Set([...SCRIPT.matchAll(/^(?:const|let|function) ([A-Za-z_$][\w$]*)/gm)].map(m => m[1]));
  for (const k of Object.keys(A)) assert.ok(!SCRIPT_DECL.has(k), k + " is also a page identifier");
});
test("view: pure and integer only, by source; its only import is the world module; no export shadows a page identifier", () => {
  const code = blank(VIEW_SRC);
  for (const re of [/\bS\./, /document/, /window/, /localStorage/, /Math\.random/, /Date/, /performance/, /getContext/, /Math\.round/, /Math\.hypot/, /Math\.sqrt/]) assert.doesNotMatch(code, re, String(re));
  assert.doesNotMatch(code, /(^|[^\w.])\d*\.\d+/, "a float literal");
  assert.deepEqual([...code.matchAll(/^import .* from '([^']+)';$/gm)].map(m => m[1]), ["../logic/world.mjs"]);
  assert.equal((code.match(/\bimport\b/g) || []).length, 1, "one import");
  const SCRIPT_DECL = new Set([...SCRIPT.matchAll(/^(?:const|let|function) ([A-Za-z_$][\w$]*)/gm)].map(m => m[1]));
  for (const k of Object.keys(V)) assert.ok(!SCRIPT_DECL.has(k), k + " is also a page identifier");
});
test("the storm's dark band: at a fractional gap, 32 px keeps main's columns and 48 px takes STORM_K[48]", () => {
  assert.match(MODULE, /darkW = \(ts === 48 \? stormCols48\(Math\.round\(\(3 - gap\) \* 20\)\) : Math\.ceil\(\(3 - gap\) \* STORM_K\[ts\]\)\) \* ts;/, "drawPatch's band");
  const p = page(), K = p.run("STORM_K"), gaps = Array.from({ length: 12 }, (_, i) => i / 4), cols = ts => gaps.map(g => Math.ceil((3 - g) * K[ts]));
  assert.equal(K[32], 2.4); assert.equal(K[48], 1.4, "the ratio 7/5");
  assert.deepEqual(cols(32), gaps.map(g => Math.ceil((3 - g) * 2.4)), "main's formula at 32");
  assert.deepEqual(cols(32), [8, 7, 6, 6, 5, 5, 4, 3, 3, 2, 2, 1]);
  assert.deepEqual(cols(48), [5, 4, 4, 4, 3, 3, 3, 2, 2, 2, 1, 1]);
  assert.deepEqual(gaps.map(g => V.stormCols48(Math.round((3 - g) * 20))), cols(48), "the integer form ceil(7n/100) agrees with the float ratio at every quarter step");
  assert.deepEqual(gaps.slice().reverse().map(g => V.stormCols48(Math.round((3 - g) * 20))), [1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5], "from gap 2.75 down to 0");
  assert.deepEqual(Array.from({ length: 41 }, (_, i) => V.stormCols48(i)).map((c, n) => c === Math.ceil(n * 7 / 100)), Array(41).fill(true));
  for (const g of [0.2, 0.45, 1.65, 2.95]) assert.ok(Number.isInteger(Math.ceil((3 - g) * K[48])) && Math.ceil((3 - g) * K[32]) > 0, "a whole number of columns at gap " + g);
});

// The validation checks of generator 2, written again here.
function levelChecks(G) {
  const lv = G.level, bad = [];
  for (let c = 0; c < NC; c++) { const x = c % MW, y = (c / MW) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!onMap(x + dx, y + dy)) continue; const n = (y + dy) * MW + x + dx;
      if (Math.abs(lv[c] - lv[n]) > 1) bad.push(`step ${c}-${n}`); if (G.land[c] === L.WATER && lv[n]) bad.push(`ring ${n}`); }
    if (x < MW - 1 && y < MH - 1) { const a = lv[c], b = lv[c + 1], cc = lv[c + MW], d = lv[c + MW + 1]; if (a === d && b === cc && a !== b) bad.push(`saddle ${c}`); } }
  for (let Y = 0; Y <= MH; Y++) for (let X = 0; X <= MW; X++) { const r = new Set();
    for (const [x, y] of [[X - 1, Y - 1], [X, Y - 1], [X - 1, Y], [X, Y]]) if (onMap(x, y)) r.add(G.land[y * MW + x] === L.WATER ? 0 : 1 + lv[y * MW + x]);
    if (r.size > 2) bad.push(`corner ${X},${Y}`); }
  return bad;
}
function zonesOf(G) {
  const id = new Array(NC).fill(-1); let n = 0;
  for (let s = 0; s < NC; s++) { if (id[s] >= 0 || !W.passableIn(G, s) || G.island[s]) continue; const st = [s]; id[s] = n;
    while (st.length) { const c = st.pop(); for (const [, dx, dy] of SIDE4) { const x = c % MW + dx, y = ((c / MW) | 0) + dy; if (!onMap(x, y)) continue; const d = y * MW + x;
      if (id[d] < 0 && W.passableIn(G, d) && !G.island[d] && G.level[d] === G.level[c]) { id[d] = n; st.push(d); } } }
    n++; }
  return n;
}


// A place's expected band kind at depth 0 (and 1 for a south face) on a side, away from the corners; null if the side is open.
function bandOf(G, cell, dir) {
  const [dx, dy] = DIRS4[dir], x = cell % MW + dx, y = ((cell / MW) | 0) + dy;
  if (!onMap(x, y)) return null;
  const l = G.level[cell], n = G.level[y * MW + x];
  if (n === l) return null;
  return { hi: n > l, k: G.edge[W.edgeIndex(cell, dir)] };
}
const DIRS4 = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const tileAt = (dir, k, d) => ({ x: dir === "left" ? d : dir === "right" ? PW - 1 - d : k, y: dir === "up" ? d : dir === "down" ? PH - 1 - d : k });



// ---- generator 2 in play (page harness) ----
// A new (generator 2) world on a vector seed, calm, with an expedition set out at `cell` (map in view).
function g2At(seed, cell) {
  const p = page();
  p.run(`newWorld(${seed}); startExpedition('weather', ${cell}); S.exp.storm = null; S.exp.hadStorm = false; S.exp.fog = null; S.exp.range = 4; FX.lockUntil = 0;`);
  assert.equal(p.run("S.gen"), 2, "generator 2 play");
  return p;
}
// Every edge of a generator 2 world: a (the cell the step starts from), dir, kind, facing (the way the drop faces) and up (into the higher cell).
function edgesOf(G) {
  const out = [];
  for (let a = 0; a < NC; a++) for (const [dir, dx, dy] of SIDE4) { const x = a % MW + dx, y = ((a / MW) | 0) + dy; if (!onMap(x, y)) continue;
    const b = y * MW + x, kind = G.edge[W.edgeIndex(a, dir)]; if (kind === EDGE.OPEN) continue;
    const hiCell = G.level[a] > G.level[b] ? a : b, loCell = hiCell === a ? b : a, d = hiCell - loCell;
    out.push({ a, b, dir, kind, up: hiCell === b, facing: d === -MW ? "S" : d === MW ? "N" : d === -1 ? "E" : "W", i: W.edgeIndex(a, dir) }); }
  return out;
}
// The entry tile of §6.3's table, from the stair position alone.
function entryFor(seed, e) {
  const s = W.stairPos(seed, e.i, e.dir === "up" || e.dir === "down" ? PW : PH);
  return { S: e.up ? { x: s, y: PH - 1 } : { x: s, y: 2 }, N: e.up ? { x: s, y: 1 } : { x: s, y: PH - 1 },
    E: e.up ? { x: PW - 1, y: s } : { x: 2, y: s }, W: e.up ? { x: 0, y: s } : { x: PW - 3, y: s } }[e.facing];
}
// The first ramp of each kind of crossing on the vector seeds, with both cells playable.











// ---- M3 final pass: the lip through TINT, generator 2's map burrow hole, the generator 1 hint ----
const fnSrc = name => { const i = PAGE.indexOf("\nfunction " + name + "("); assert.ok(i >= 0, name); return PAGE.slice(i, PAGE.indexOf("\nfunction ", i + 1)); };
const fnv = a => { let h = 2166136261; for (const v of a) { h ^= v & 0xffff; h = Math.imul(h, 16777619) >>> 0; } return h; };

test("M3: the lip on lime ground stays lime in the place lip at 32 (no cream pixel); the map's edge marks are the art desk's pieces, laid by walk-art.test.mjs", () => {
  const p = page(); p.run("newWorld(1)");
  const lime = p.run("C.lime"), cream = p.run("C.cream"), ink = p.run("C.ink");
  // the place lip (32 px, all four edges and every corner) on all-lime ground: lime bands, ink edges, no cream
  p.run("const __g0 = groundInto; groundInto = (pb, base, h) => { __g0(pb, base, h); pb.rect(0, 0, 32, 32, C.lime); };");
  for (const m of [0x55, 0xaa, 0xff, 0x01, 0x04]) { const pb = p.run(`buildTile(T.FACE, T.GRASS, TERR.LIP, ${m}, 0, {})`);
    assert.ok(!pb.p.includes(cream), `place lip mask ${m}: no cream`); assert.ok([...pb.p].every(v => v === lime || v === ink), `place lip mask ${m}: lime and ink only`); }
});




// ---- 48 px places: the compose step on a synthetic set (each piece a known fill), a synthetic palette with a grass ramp ----
// Indices: 51–54 a grass ramp (mat grass; dark one step down, light one up), 55 rock, 56 water (after the page's core 51). The lawn, lips and tall grass are
// grass 53; a face or cap is grass 53 over the top half of each cell row and rock below; a water quarter is grass 53 on its west half (the margin)
// and water east; a macro is transparent above its diagonal, grass 53 then water below; every other piece one core colour.
const G2_ = 53, ROCK_ = 55, WATER_ = 56;
function synthPalette(p, over) {
  const names = p.run("PALETTE.map(q => q[0])"), hex = p.run("HEX.slice(0, 51)"), t = p.run("({ dark: DARK.slice(0, 51), light: LIGHT.slice(0, 51), dark2: DARK2.slice(0, 51), fog: FOGLUT.slice(0, 51), fade: FADE.slice(0, 51) })");
  const entries = names.slice(0, 51).map((name, i) => Object.assign({ i, name, hex: hex[i], dark: t.dark[i], light: t.light[i], dark2: t.dark2[i], fog: t.fog[i], fade: t.fade[i] }, over && over[i]));
  const add = (hx, mat, dark, light) => entries.push({ i: entries.length, name: mat + "-" + entries.length, hex: hx, mat, dark, light, dark2: 0, fog: 0, fade: 0 });
  add("#203a20", "grass", 51, 52); add("#2c5a2c", "grass", 51, 53); add("#3a7a3a", "grass", 52, 54); add("#4c9c4c", "grass", 53, 54); add("#6a6a70", "rock", 55, 55); add("#1d5a88", "water", 56, 56);
  for (const e of entries) if (e.i >= 51) e.dark2 = entries[e.dark].dark;
  return { biome: "meadow", entries };
}
function synthFill(q) {
  const px = new Array(q.w * q.h);
  for (let y = 0; y < q.h; y++) for (let x = 0; x < q.w; x++) { let c;
    if (q.kind === "ground" && q.set !== "lawn") c = q.set === "deep" ? WATER_ : 6;
    else if (q.kind === "decal" && q.set === "grass") c = x < q.w / 2 ? G2_ : ROCK_;   // a mixed piece: grass on its west half, rock on its east
    else if (q.kind === "ground" || q.kind === "lip" || q.kind === "decal") c = G2_;
    else if (q.kind === "face" || q.kind === "cap") c = y % 48 < 24 ? G2_ : ROCK_;
    else if (q.kind === "shore") c = x < 12 ? (q.set === "water-sand" ? 6 : G2_) : q.set === "sand" ? 6 : WATER_;
    else if (q.kind === "shadow") c = (x + y) % 2 ? -1 : 51;
    else if (q.kind === "shore-macro") c = x + y < 72 ? -1 : x + y < 96 ? (q.set === "sand-margin" ? 6 : G2_) : WATER_;
    else if (q.kind === "material") c = ROCK_;
    else c = 4 + (W.hash(q.name) % 40);
    px[y * q.w + x] = c; }
  return px;
}
function page48(seed = 7, levelTone = ["dark", "none", "light"], over, paint = false) {
  const p = page({}, undefined, { canvas: true, paint }); p.run("newWorld(" + seed + ")");
  const RGB = p.run("RGB.slice(0, 51)"), core = p.run("({ names: PALETTE.slice(0, 51).map(q => q[0]), dark: DARK.slice(0, 51), light: LIGHT.slice(0, 51), dark2: DARK2.slice(0, 51), fog: FOGLUT.slice(0, 51), fade: FADE.slice(0, 51) })");
  const table = A.paletteTable(RGB, core, synthPalette(p, over)); assert.equal(table.errors, undefined, String(table.errors));
  p.ctx.__syn = { list: VECTORS.atlas.catalogue.map(q => Object.assign({}, q, { px: synthFill(q) })), table, levelTone };
  p.run("atlasInstall(__syn.list, __syn.table, __syn.levelTone)"); assert.equal(p.run("ART48.ready"), true);
  p.level = (key, L) => p.run(`(() => { const lay = layout('${key}'); G.level[lay.cell] = ${L}; lay.l48 = null; for (const k of [...ART.keys()]) if (k.startsWith('g48|')) ART.delete(k); })()`);
  p.tile = (key, i, fr = 0) => p.run(`Array.from(tile48(layout('${key}'), ${i}, ${fr}).p)`);
  p.layers = (key, fr = 0) => p.run(`JSON.parse(JSON.stringify(layers48(layout('${key}'), ${fr})))`);
  return p;
}
const T_ = W.T, TERR_ = W.TERR, PW_ = W.PW;
const findTile = (p, key, pred) => { const lay = p.run(`(() => { const l = layout('${key}'); return { tiles: Array.from(l.tiles), terr: l.terr ? Array.from(l.terr) : null, tmask: l.tmask ? Array.from(l.tmask) : null }; })()`), L = p.layers(key);
  for (let i = 0; i < PW_ * W.PH; i++) if (pred(i, lay, L.tiles[i])) return i; return -1; };
const plainLawn = (i, lay, t) => lay.tiles[i] === T_.GRASS && (!lay.terr || !lay.terr[i]) && t.layers.length === 1;

test("cast shadow: the rule gives the art director's proof states on the proof's grid", () => {
  const { grid, states } = VECTORS.atlas.shadowGrid; assert.deepEqual(grid, PROOF_GRID); assert.deepEqual(states, proofStates(PROOF_GRID));
  const at = (x, y) => (y >= 0 && y < grid.length && x >= 0 && x < grid[0].length ? grid[y][x] : null), raised = (x, y) => at(x, y) === "1" || at(x, y) === "F", foot = (x, y) => at(x, y) === "F";
  let n = 0; for (let y = 0; y < grid.length; y++) for (let x = 0; x < grid[0].length; x++) { if (grid[y][x] !== ".") continue; n++;
    const st = A.castState(raised, foot, x, y); assert.equal(st === null ? "-" : st === "es" ? "B" : st, states[y][x], x + "," + y); }
  assert.ok(n > 100);
});

// ---- water beside sand, and the wood place's shadow ----
const flatLay = (base, edits) => { const tiles = new Array(W.PW * W.PH).fill(base); for (const [x, y, t] of edits) tiles[y * W.PW + x] = t; return { key: "hand", cell: 0, tiles, base }; };
const POND = [[5, 5], [6, 5], [5, 6], [6, 6]].map(([x, y]) => [x, y, T_.WATER]);
test("water beside sand: the sand-margin quarters on a water tile with a sand orthogonal neighbour, the sand-margin macro when a side tile is sand, not the corner", () => {
  const cat = SYN(), ids = (lay, x, y, fr = 0) => A.placeLayers(lay, 7, cat, fr, null).tiles[y * W.PW + x].layers.map(l => l.id);
  // the catalogue keeps the margins apart: set water and the lawn macros, set water-sand and the sand-margin macros, never mixed
  for (const q of ["nw", "ne", "se", "sw"]) { for (const st of ["fill", "edgeh", "edgev", "outer", "inner"]) { assert.ok(cat.water[q][st].length === 2 && cat.water[q][st].every(p => p.set === "water"), q + st); assert.ok(cat.waterSand[q][st].length === 2 && cat.waterSand[q][st].every(p => p.set === "water-sand"), q + st + " sand"); }
    for (const r of [42, 60]) { assert.ok(cat.waterMacro[q][r].length === 2 && cat.waterMacro[q][r].every(p => p.set == null), q + r); assert.ok(cat.waterMacroSand[q][r].length === 2 && cat.waterMacroSand[q][r].every(p => p.set === "sand-margin"), q + r + " sand"); } }
  // a single water tile, sand to its east: all four quarters from the water-sand set; with no sand it keeps the lawn-margin set; STEP and DEEP follow
  for (const wt of [T_.WATER, T_.STEP, T_.DEEP]) {
    const sandy = ids(flatLay(T_.GRASS, [[5, 5, wt], [6, 5, T_.SAND]]), 5, 5).filter(id => /^t\/water/.test(id)), plain = ids(flatLay(T_.GRASS, [[5, 5, wt]]), 5, 5).filter(id => /^t\/(water|deep)/.test(id));
    assert.ok(sandy.length === 4 && sandy.every(id => /^t\/watersand\//.test(id)), "tile " + wt + " beside sand: " + sandy);
    assert.ok(plain.length >= 1 && plain.every(id => !/watersand/.test(id)), "tile " + wt + " beside lawn"); }
  assert.ok(ids(flatLay(T_.GRASS, [[5, 5, T_.WATER], [6, 6, T_.SAND]]), 5, 5).every(id => !/watersand/.test(id)), "a diagonal sand neighbour does not count");
  assert.ok(ids(flatLay(T_.SAND, [[5, 5, T_.WATER]]), 5, 5).every(id => /^t\/watersand\//.test(id) || /^t\/(lawn|sand)/.test(id)), "a sand base");
  assert.ok(ids(flatLay(T_.GRASS, [[5, 5, T_.WATER], [6, 5, T_.REEDS]]), 5, 5).every(id => !/watersand/.test(id)), "reeds on a lawn base are not sand ground");
  const noWS = A.catalogue(VECTORS.atlas.catalogue.filter(q => q.set !== "water-sand"), VECTORS.atlas.levelTone);
  assert.ok(A.placeLayers(flatLay(T_.GRASS, [[5, 5, T_.WATER], [6, 5, T_.SAND]]), 7, noWS, 0, null).tiles[5 * W.PW + 5].layers.filter(l => /^t\/water/.test(l.id)).every(l => /^t\/water\//.test(l.id)), "a missing water-sand piece falls back to water");
  // macros: sand on a side tile of the block, or only on the corner tile
  const macroId = lay => A.placeLayers(lay, 7, cat, 0, null).tiles[5 * W.PW + 5].layers.map(l => l.id).find(id => /^t\/macro/.test(id));
  assert.match(macroId(flatLay(T_.GRASS, POND)), /^t\/macro\/nw-/);
  assert.match(macroId(flatLay(T_.GRASS, POND.concat([[5, 4, T_.SAND]]))), /^t\/macrosand\/nw-/, "sand on a side tile");
  assert.match(macroId(flatLay(T_.GRASS, POND.concat([[4, 5, T_.SAND]]))), /^t\/macrosand\/nw-/, "sand on the other side");
  assert.match(macroId(flatLay(T_.GRASS, POND.concat([[4, 4, T_.SAND]]))), /^t\/macro\/nw-/, "sand on the corner tile only");
  const noMS = A.catalogue(VECTORS.atlas.catalogue.filter(q => q.set !== "sand-margin"), VECTORS.atlas.levelTone);
  assert.match(A.placeLayers(flatLay(T_.GRASS, POND.concat([[5, 4, T_.SAND]])), 7, noMS, 0, null).tiles[5 * W.PW + 5].layers.map(l => l.id).find(id => /^t\/macro/.test(id)), /^t\/macro\/nw-/, "a missing sand-margin macro falls back to the lawn-margin one");
});
test("the wood place's T.DARK lawn receives the cast shadow, darkened after it", () => {
  const cat = SYN(), lay = flatLay(T_.DARK, [[3, 5, T_.CLIFF]]), r = A.placeLayers(lay, 7, cat, 0, null), t = r.tiles[5 * W.PW + 4];
  assert.ok(t.layers.some(l => /^t\/shadow\/e$/.test(l.id)) && t.dark === 1, "e shadow on a dark lawn tile, dark applied at compose");
});

// ---- 48 px places on the page: anchor, camera, palette, edges, overrides ----
function place48(seed, cell, x, y, setup = "", over, paint = false) {
  const p = page48(seed, undefined, over, paint);
  p.run(`startExpedition('weather', ${cell}); S.exp.storm = null; S.exp.hadStorm = false; S.exp.fog = null; S.exp.storm = null; FX.lockUntil = 0; S.exp.pos = ${cell}; enterPatch(); S.exp.patch.x = ${x}; S.exp.patch.y = ${y};
    S.seen.tile[S.exp.patch.key] = new Array(PH).fill(0x0fffffff); ${setup}`);
  return p;
}
const frame48 = (p, n = 3) => { for (let i = 0; i < n; i++) { p.clock && (p.clock.t += 16); p.run(`scr.px().fill(-1); render(${2000 + i * 16})`); } return Int16Array.from(p.run("scr").px()); };
test("48 px: the camera centres on the pawn and follows it; the pawn stays centred", () => {
  const p = place48(7, 176, 14, 14); frame48(p);   // seed 7, cell 176: any playable place
  assert.equal(p.run("RT.ts"), 48);
  const sp = p.run("RT.plScr"); assert.deepEqual([sp.x, sp.y], [225, 298], "the pawn's tile centre mid-view");
  const mid = p.run("camAt(viewOf(48, 0, VIEW_Y, SCR_W, VIEW_H), RT.pl.rx, RT.pl.ry)"); assert.deepEqual(mid, { x: 14 * 48 + 24 - 225, y: 14 * 48 + 24 - 266 });
  p.run("S.exp.patch.x = 16"); frame48(p, 12);   // two steps right (the tween has run its 110 ms)
  p.clock.t += 400; frame48(p);
  const c2 = p.run("camAt(viewOf(48, 0, VIEW_Y, SCR_W, VIEW_H), RT.pl.rx, RT.pl.ry)"); assert.deepEqual(c2, { x: 16 * 48 + 24 - 225, y: mid.y }, "the camera followed");
  const sp2 = p.run("RT.plScr"); assert.deepEqual([sp2.x, sp2.y], [225, 298], "the pawn stays centred");
});
test("48 px: every pixel of a place frame is an index below N, the HUD and the bottom line stay on the core 51, and no tile canvas is 32 wide", () => {
  const p = place48(7, 176, 14, 14), N = p.run("RGB.length"); assert.ok(N > 51, "the palette holds the core 51 and the painted pieces' colours: " + N);
  const px = frame48(p), W_ = p.run("SCR_W"), H_ = p.run("SCR_H"), vy = p.run("VIEW_Y"), vh = p.run("VIEW_H");
  assert.equal(p.run("RT.ts"), 48); let high = 0;
  for (let y = 0; y < H_; y++) for (let x = 0; x < W_; x++) { const v = px[y * W_ + x]; assert.ok(v >= 0 && v < N, "index " + v + " at " + x + "," + y); if (v >= 51) { high++; assert.ok(y >= vy && y < vy + vh, "a biome index outside the view at " + x + "," + y); } }
  assert.ok(high > 1000, "the place draws biome colours");
  assert.equal(p.run("tile48(layout(S.exp.patch.key), 0, 0).w"), 48);
});
test("48 px anchor: a creature's 32 px sprite sits bottom-aligned and centred in its cell (cell + (8, 16))", () => {
  const p = place48(7, 176, 14, 14), key = p.run("S.exp.patch.key"), lay = p.run("layout(S.exp.patch.key)");
  p.run("ensureLive(S.exp.patch.key)");
  // a creature of species 0 placed in view, idle, on a plain tile
  const tx = 16, ty = 14; p.run(`(() => { const live = S.exp.live[S.exp.patch.key]; live.cr.length = 0; live.cr.push({ id: 901, sp: 0, x: ${tx}, y: ${ty}, st: 'idle', t: 0, wet: 0, calm: 0, curl: 0, hide: 0, b: 0.5, face: 1, ready: false }); live.pt = null; })()`);
  frame48(p, 4); const a = frame48(p, 1);
  p.run("S.exp.live[S.exp.patch.key].cr[0].hide = 1"); const b = frame48(p, 1);
  const W_ = p.run("SCR_W"), cam = p.run("camAt(viewOf(48, 0, VIEW_Y, SCR_W, VIEW_H), RT.pl.rx, RT.pl.ry)"), ox = tx * 48 - cam.x, oy = 32 + ty * 48 - cam.y;
  let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) { const x = i % W_, y = (i / W_) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  assert.ok(x1 >= 0, "the creature draws");
  // species 0 idle: the opaque box inside its 32 px sprite (the signed token's own), so (8, 16) on from the cell's corner
  const art = p.run("creatureArt(0, 'idle', 0)"); assert.deepEqual([art.w, art.h], [32, 32]);
  let c0 = 99, c1 = -1, r0 = 99, r1 = -1; for (let i = 0; i < art.p.length; i++) if (art.p[i] >= 0) { const x = i % art.w, y = (i / art.w) | 0; c0 = Math.min(c0, x); c1 = Math.max(c1, x); r0 = Math.min(r0, y); r1 = Math.max(r1, y); }
  assert.deepEqual([x0 - ox, x1 - ox, y0 - oy, y1 - oy], [8 + c0, 8 + c1, 16 + r0, 16 + r1], "the changed pixels' box in cell coordinates");
});

// ---- golden frames: FNV of the 450×600 screen ----
// The 32 px frames were captured from main's page with this harness (the cave, a place with no atlas, the reach view): the same
// hashes here prove the 48 px work left 32 px byte-identical. The 48 px frames are on the synthetic set (so they do not move with the art).
// The painted walk props (640a62182: crowns, bushes, pods, depot, beacon; off the core palette) are shown on these pages (paint): the place32, gen1 and corner frames re-hashed with the signed crown and bush in place of the code-drawn ones, looked at 1x; the cave, the reach view and the stair frame hold none and are unchanged.
// Walk art wired (mibi-art ce97d1c19): the reach view (the cave frame is one too, phase map) wears the desk's terrain tiles, marks and edge pieces: re-hashed, looked at 1x against the desk's sheet-walk-art-map.png.
const MAIN_FRAMES = { cave: 2993344199, place32: 4021733473, map: 1945158127 };   // walk W1: re-hashed for the part of day in the bottom line (the frames with dayCtx off hash as before: 741948591, 3449755353, 2879211119)   // exploration-tests-fix-2: re-hashed on main's Call past the place edge and the micromap's player cell (the merge ref of PR 379). Before: cave 434616328, place32 2066793867, map 2815330957.   // exploration-tests-fix-1: re-hashed on the land of PR 364 (new land base, banks, landmarks). Before: cave 1214643150, place32 440167316, map 420499785.   // art-swap-fix-art-2: re-hashed for the words of cw-fix-screens-2 (the cave and the map lines, the care strings) and the signed explorer and stones; the places' veil and boulder rule do not reach a 32 px frame. Before:   // fix-screens: cave and map re-hashed for the new words (the teaching line "Go to the glint", the map ✓ "Go in"); the place is unchanged. Was cave 774528619, map 1552973710.
//   // map re-hashed when the painted wood kept its ground in the dark (WOOD_DARK: the ground under the trees no longer steps down to the ink the unseen land is drawn in); place32 re-hashed when the signed biome decor landed on the grounds (072bc124d: the set's palette and the decor rules); (cave, place32 and map re-hashed in first-ten B3/B2: the ✓ word is "Face the …" / "Keep still" for "Wait", and the removed "← opens the menu · Leave is first" hint no longer leads the map's middle)   // map re-hashed on the generator 7 branch (G4d): the reach view's dots fill by walking, not by a heart found   // C15 (and the lead 11-08: never been is the dark table, no dots): the cave frame is the reach view too (phase map) and the map the reach view: both re-captured when the fog dots came in (the pending outline went); place32 is main 92b58bf8 (unchanged), captured; map (the reach view) re-captured in L2c: the earth banks and scree edges now have their own marks, captured from its own page with this harness
const GOLDEN48 = { faceStair: 1210323685, gen1: 3991414949, corner: 1880541008 };   // walk W1: re-hashed for the part of day in the bottom line (dayCtx off: 3292858029, 2902288757, 1853448056)
// (older notes:)   // exploration-tests-fix-2: re-hashed on main's changes (the merge ref of PR 379). Before: faceStair 3553862699, gen1 1645035563, corner 1372880310.   // art-swap-fix-art-2: re-hashed for the cw-fix-screens-2 words, the signed explorer, stones and contact shadow. Before: faceStair 1027480584, gen1 3853171050, corner 4214454553.   // re-hashed in first-ten B3 (the ✓ word "Wait" is now "Face the …" / "Keep still");   // all three re-hashed 2026-11-07 when the core grew to 51 (the synthetic set moved from 48–53 to 51–56): the same pictures (checked: their RGB hashes equal those of the tree before the sage), new indices;   // faceStair re-captured in 21c on the twenty signed tokens (the place holds a wild creature; gen1 and corner hold none, so they are unchanged); re-captured on the merge: the top bar, the bottom line, the signed creature art and no brackets when facing nothing are main's   // exploration-tests-fix-1: gen1 and corner re-hashed on the land of PR 364. Before: gen1 2604115976, corner 1491832536.
test("golden frames: 32 px stays byte-identical to main (the cave, a place with no atlas, the reach view)", () => {
  const frame = (p, setup) => { p.run(setup); for (let i = 0; i < 3; i++) { p.clock.t += 16; p.run(`scr.px().fill(-1); RT.key = null; render(${p.clock.t})`); } return fnv(p.run("scr").px()); };
  const p = page({}, undefined, { canvas: true, paint: true });
  const got = {}; got.cave = frame(p, "newWorld(7); startExpedition('weather', G.gate); S.exp.storm = null; S.exp.hadStorm = false; S.exp.fog = null; S.exp.storm = null; S.exp.pos = G.gate; enterCave();"); assert.equal(p.run("RT.ts"), 32);
  got.place32 = frame(p, "newWorld(7); startExpedition('weather', 176); S.exp.storm = null; S.exp.hadStorm = false; S.exp.fog = null; S.exp.storm = null; S.exp.pos = 176; enterPatch(); S.exp.patch.x = 14; S.exp.patch.y = 14;"); assert.equal(p.run("RT.ts"), 32);
  got.map = frame(p, "S.exp.patch = null; S.phase = 'map';"); assert.deepEqual(got, MAIN_FRAMES, "the cave, a place with no atlas, the reach view");
});

test("the warned-tile card in a 48 px place shows the cell's sprite box (columns 8–39, rows 16–47): the 48 px tile, the stone at the card's origin, the place's tables left as found", () => {
  const p = place48(7, 176, 14, 14); frame48(p); assert.equal(p.run("RT.ts"), 48);
  p.ctx.__stoneArt = STONE_ART; p.run("loadStoneArt()");   // the quartz family, decoded, as a browser loads it
  const key = p.run("S.exp.patch.key");
  const st = p.run(`(() => { const lay = layout(${JSON.stringify(key)}), P = S.exp.patch; let f = lay.feats.find(q => q.kind === 'k'); if (!f) { f = { kind: 'k', id: 'zz', x: P.x + 1, y: P.y, ch: 0 }; lay.feats.push(f); } return { x: f.x, y: f.y }; })()`);
  p.run("isSeen = () => true; globalThis.__t48 = 0; globalThis.__tp = 0; globalThis.__b = []; { const t0 = tile48; tile48 = function () { __t48++; return t0.apply(this, arguments); }; const t1 = tilePB; tilePB = function () { __tp++; return t1.apply(this, arguments); };"
    + " const s0 = stoneArt; stoneArt = function () { globalThis.__stone = s0.apply(this, arguments); return __stone; }; const d0 = g.drawImage; g.drawImage = function (c, x, y) { __b.push([x, y]); return d0.apply(this, arguments); }; } RT.remap = REMAP;");
  p.run(`PIC.warn(100, 200, { key: ${JSON.stringify(key)}, x: ${st.x}, y: ${st.y} })`);
  assert.equal(p.run("__t48 + ',' + __tp"), "1,0", "the 48 px tile, not the 32 px one");
  assert.equal(p.run("JSON.stringify(__b.slice(0, 2))"), "[[92,184],[100,200]]", "the tile is drawn 8 left and 16 up of the slot, the stone at the slot's origin: the sprite box is the slot");
  const art = p.run("__stone"); assert.deepEqual([art.w, art.h, art.dx, art.dy], [32, 32, 0, 0], "the card's stone is the small quartz stone doubled, 32 x 32 at the slot's origin");
  const m = STONE_ART["stone-small-plain@16"]; let low = -1; for (let i = 0; i < 16 * 16; i++) if (m.data[i * 4 + 3]) low = Math.max(low, 2 * ((i / 16) | 0) + 1);
  assert.ok(low >= 0 && low + 16 <= 47, "the stone's lowest row (sprite row " + low + ", cell row " + (low + 16) + ", card y + " + (8 + low) + ") is inside the sprite box, not cut off");
  assert.equal(p.run("RT.remap === REMAP"), true, "the tables are left as they were");
  assert.equal(p.run("placeLightFn(S.exp.patch, layout(S.exp.patch.key)).ts"), 48);
});

// ---- the edges at 48: coverage fades, the storm step, the place's own tables ----
const BAYER_ = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
// The eighth rule from its definition, independent of src/render/view.mjs: brute force over a 12 px grid with the exact disc (a far eighth within 8 cells keeps a cell out of the core,
// a core cell within 8 opens it), cut-only, and the quarter look for a near tile the opening empties. `far(x, y)` is the tile far bit (off the place: not far).
const NB8_ = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
function refGrid(far, w = 28, h = 32, noFallback = false) {
  const tf = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) tf[y * w + x] = far(x, y) ? 1 : 0;
  const EW = 4 * w, EH = 4 * h, E0 = (x, y) => tf[(y >> 2) * w + (x >> 2)], within = (x, y, f) => { for (let dy = -8; dy <= 8; dy++) for (let dx = -8; dx <= 8; dx++) { if (dx * dx + dy * dy > 64) continue; const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < EW && Y < EH && f(X, Y)) return true; } return false; };
  const core = new Uint8Array(EW * EH), out = new Uint8Array(EW * EH);
  for (let y = 0; y < EH; y++) for (let x = 0; x < EW; x++) core[y * EW + x] = !E0(x, y) && !within(x, y, (X, Y) => E0(X, Y) === 1) ? 1 : 0;
  for (let y = 0; y < EH; y++) for (let x = 0; x < EW; x++) out[y * EW + x] = E0(x, y) || !within(x, y, (X, Y) => core[Y * EW + X] === 1) ? 1 : 0;
  const emptied = [];
  for (let ty = 0; ty < h; ty++) for (let tx = 0; tx < w; tx++) { if (tf[ty * w + tx]) continue; let all = true; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) if (!out[(4 * ty + j) * EW + 4 * tx + i]) all = false;
    if (!all) continue; emptied.push([tx, ty]); if (noFallback) continue;
    const f = (x, y) => x >= 0 && y >= 0 && x < w && y < h && tf[y * w + x] === 1, guard = f(tx, ty - 1) && f(tx + 1, ty) && f(tx, ty + 1) && f(tx - 1, ty);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) out[(4 * ty + j) * EW + 4 * tx + i] = !guard && f(tx + (i >> 1 ? 1 : -1), ty) && f(tx, ty + (j >> 1 ? 1 : -1)) ? 1 : 0; }
  out.emptied = emptied; return out; }
// Whether each pixel of tile (tx, ty) takes the far side, by the 5 × 5 samples (±6 px, 3 px apart) over the eighth grid G of refGrid.
function wantFar(G, tx, ty) {
  const e = (ex, ey) => ex >= 0 && ey >= 0 && ex < 112 && ey < 128 ? G[ey * 112 + ex] : 0, out = new Uint8Array(2304);
  for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) { let c = 0;
    for (const oy of [-6, -3, 0, 3, 6]) for (const ox of [-6, -3, 0, 3, 6]) c += e(4 * tx + Math.floor((x + ox) / 12), 4 * ty + Math.floor((y + oy) / 12));
    out[y * 48 + x] = 32 * c > (2 * BAYER_[(y & 3) * 4 + (x & 3)] + 1) * 25 ? 1 : 0; }
  return out; }
const noPuffs = p => p.run("puffArt = () => new PB(1, 1)");   // the fog's drifting texture is drawn over the fogged area
test("48 px edges: an eighth's dither (all 512 masks) equals its definition; a straight boundary, a rounded corner, whole near and far eighths", () => {
  const want = m => { const far = (dx, dy) => dx === 0 && dy === 0 ? (m >> 8) & 1 : (m >> NB8_.findIndex(([a, b]) => a === dx && b === dy)) & 1, f = new Uint8Array(144);
    for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) { let c = 0; for (const oy of [-6, -3, 0, 3, 6]) for (const ox of [-6, -3, 0, 3, 6]) c += far(Math.floor((x + ox) / 12), Math.floor((y + oy) / 12));
      f[y * 12 + x] = 32 * c > (2 * BAYER_[(y & 3) * 4 + (x & 3)] + 1) * 25 ? 1 : 0; } return f; };
  assert.deepEqual(V.BAYER4, BAYER_);
  for (let m = 0; m < 512; m++) assert.deepEqual(Array.from(SHAPE.coverE(m)), Array.from(want(m)), "mask " + m);
  assert.equal(SHAPE.coverE(7), SHAPE.coverE(7), "the table is built once");
  assert.ok(SHAPE.coverE(0).every(v => v === 0) && SHAPE.coverE(511).every(v => v === 1));
  const w = SHAPE.coverE(0xe0);   // the west column of eighths far, the eighth itself near: from 6 px in, every pixel is near
  for (let y = 0; y < 12; y++) for (let x = 6; x < 12; x++) assert.equal(w[y * 12 + x], 0, "inside the near eighth at " + x + "," + y);
  assert.ok(w.some(v => v === 1) && w.some((v, i) => (i % 12) < 6 && v === 0), "the dither lies across the boundary, one eighth wide");
  const c = SHAPE.coverE(0x002);   // only the NE eighth far: a rounded patch gathering at the corner
  let corner = 0; for (let y = 0; y < 3; y++) for (let x = 9; x < 12; x++) corner += c[y * 12 + x]; assert.ok(corner > 0 && corner < 9, "far pixels gather at the corner: " + corner); assert.equal(c[11 * 12], 0);
});
test("48 px edges: the eighth grid equals its definition on random shapes and the sight discs; it is cut-only; a thin region falls back to the quarter look; a disc loses at most 8 of a tile's 16 eighths", () => {
  let seed = 12345; const rnd = () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296;
  const shapes = [], blob = (n, k) => { const cx = Array.from({ length: k }, () => [rnd() * 28, rnd() * 32, 1.5 + rnd() * 4]); return (x, y) => !cx.some(([a, b, r]) => (x - a) ** 2 + (y - b) ** 2 <= r * r); };
  for (let n = 0; n < 6; n++) shapes.push(blob(n, 2 + n));
  shapes.push((x, y) => Math.hypot(x - 14, y - 16) > 4.5, (x, y) => Math.hypot(x - 14, y - 16) > 6.5, (x, y) => Math.hypot(x - 1, y - 1) > 6.5, (x, y) => x < 12 || x > 12, (x, y) => x < 12 || x > 16, (x, y) => !(x === 12 && y === 10));
  for (const far of shapes) {
    const tf = new Uint8Array(896); for (let y = 0; y < 32; y++) for (let x = 0; x < 28; x++) tf[y * 28 + x] = far(x, y) ? 1 : 0;
    const got = SHAPE.eighthGrid(tf, 28, 32), want = refGrid(far);
    assert.deepEqual(Array.from(got), Array.from(want));
    for (let ty = 0; ty < 32; ty++) for (let tx = 0; tx < 28; tx++) if (tf[ty * 28 + tx]) for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) assert.equal(got[(4 * ty + j) * 112 + 4 * tx + i], 1, "a hidden tile's eighths are all far"); }
  const count = (far, tx, ty, grid) => { let n = 0; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) n += grid[(4 * ty + j) * 112 + 4 * tx + i]; return n; };
  for (const [sight, cx, cy] of [[4, 14, 16], [6, 14, 16], [4, 1, 1], [6, 1, 1]]) { const far = (x, y) => 4 * ((x - cx) ** 2 + (y - cy) ** 2) > (2 * sight + 1) ** 2, g = refGrid(far); let centre = 0;
    for (let ty = 0; ty < 32; ty++) for (let tx = 0; tx < 28; tx++) if (!far(tx, ty)) { assert.ok(count(far, tx, ty, g) <= 8, "sight " + sight + ": tile " + tx + "," + ty + " loses at most 8 eighths"); if (g[(4 * ty + 1) * 112 + 4 * tx + 1] || g[(4 * ty + 2) * 112 + 4 * tx + 2]) centre++; }
    assert.equal(g.emptied.length, 0, "no tile of the disc is emptied"); }
  const col = n => (x, y) => !(x >= 12 && x < 12 + n), one = refGrid(col(1), 28, 32, true), five = refGrid(col(5), 28, 32, true);
  assert.ok(one.emptied.length === 32 && five.emptied.length === 0, "a corridor 1 wide is emptied by the opening, 5 wide keeps every tile: " + one.emptied.length + ", " + five.emptied.length);
  const fb = SHAPE.eighthGrid(Uint8Array.from({ length: 896 }, (_, k) => col(1)(k % 28, (k / 28) | 0) ? 1 : 0), 28, 32);   // the fallback: a 1-wide corridor takes quarterFar's look (here: all near)
  for (let ty = 0; ty < 32; ty++) for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) assert.equal(fb[(4 * ty + j) * 112 + 48 + i], 0, "a corridor tile draws near by its quarters");
});
test("48 px edges: a quarter of a tile is far where its tile is far, or where both sides meeting at its corner are far unless the tile is boxed in (a lone tile stays whole)", () => {
  for (let m8 = 0; m8 < 256; m8++) for (const own of [0, 1]) { const q = SHAPE.quarterFar(own, m8), bit = b => (m8 >> b) & 1, boxed = bit(0) && bit(2) && bit(4) && bit(6);
    const want = own ? 15 : boxed ? 0 : (bit(0) & bit(6)) | ((bit(0) & bit(2)) << 1) | ((bit(4) & bit(6)) << 2) | ((bit(4) & bit(2)) << 3);
    assert.equal(q, want, "own " + own + " m8 " + m8); }
});
test("48 px edges: a veiled column beside the lifted view draws each pixel on the far side exactly where the eighth rule says; a lone unveiled tile falls back to its quarters and draws whole", () => {
  const p = place48(7, 176, 14, 14, "layout(S.exp.patch.key).vbl = new Uint8Array(PW * PH).fill(1); S.seen.tile[S.exp.patch.key] = new Array(PH).fill(0); callLift(S.exp.patch.key, 14, 14, 4); layout(S.exp.patch.key).feats.length = 0; S.pods = []; S.exp.live[S.exp.patch.key].cr.length = 0; S.exp.live[S.exp.patch.key].pt = null;");
  const px = frame48(p), key = p.run("S.exp.patch.key"), cam = p.run("camAt(viewOf(48, 0, VIEW_Y, SCR_W, VIEW_H), RT.pl.rx, RT.pl.ry)"), W_ = p.run("SCR_W"), vy = p.run("VIEW_Y");
  const uv = (x, y) => p.run(`isSeen('${key}', ${x}, ${y})`), far = (x, y) => x >= 0 && y >= 0 && x < 28 && y < 32 && !uv(x, y), G = refGrid(far);
  let checked = 0, edge = 0;
  for (let ty = 10; ty <= 16; ty++) for (let tx = 10; tx <= 18; tx++) {   // whole tiles in view, above the message box
    const f = wantFar(G, tx, ty), mixed = f.some(v => v) && f.some(v => !v);
    if (Math.max(Math.abs(tx - 14), Math.abs(ty - 14)) <= 1) continue;   // the pawn and what it faces
    if (p.run(`(() => { const l = layout('${key}'); for (let dy = -1; dy <= 3; dy++) for (let dx = -2; dx <= 2; dx++) { const t = l.tiles[(${ty} + dy) * PW + ${tx} + dx]; if (t === T.REEDS || t === T.TRUNK) return true; } return false; })()`)) continue;   // a reed or a canopy draws over it
    if (p.run(`layout('${key}').tiles[${ty * 28 + tx}] === T.WATER`)) continue;
    const pb = p.run(`tile48(layout('${key}'), ${ty * 28 + tx}, 0)`), sx = tx * 48 - cam.x, sy = vy + ty * 48 - cam.y;
    if (mixed) edge++;
    let ok = true; for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) { const c = pb.p[y * 48 + x]; if (c < 0) continue;
      const farC = BAYER_[(y & 3) * 4 + (x & 3)] < 4 ? p.run("C.night") : p.run(`DARK[${c}]`), got = px[(sy + y) * W_ + sx + x];
      if (got !== (f[y * 48 + x] ? farC : c)) ok = false; }
    assert.ok(ok, "tile " + tx + "," + ty); checked++; }
  assert.ok(edge >= 4 && checked >= edge, "edge tiles checked: " + edge + " of " + checked);
  // a lone unveiled tile among veiled ones stays whole (the guard)
  const lone = place48(7, 176, 14, 14, "layout(S.exp.patch.key).vbl = new Uint8Array(PW * PH).fill(1); S.seen.tile[S.exp.patch.key] = new Array(PH).fill(0); S.seen.tile[S.exp.patch.key][12] = 1 << 16; layout(S.exp.patch.key).feats.length = 0; S.pods = []; S.exp.live[S.exp.patch.key].cr.length = 0; S.exp.live[S.exp.patch.key].pt = null;");
  const lpx = frame48(lone), lkey = lone.run("S.exp.patch.key"), lcam = lone.run("camAt(viewOf(48, 0, VIEW_Y, SCR_W, VIEW_H), RT.pl.rx, RT.pl.ry)");
  assert.equal(lone.run(`isSeen('${lkey}', 16, 12)`), true); assert.equal(lone.run(`isSeen('${lkey}', 15, 12) || isSeen('${lkey}', 17, 12) || isSeen('${lkey}', 16, 11) || isSeen('${lkey}', 16, 13)`), false);
  const lpb = lone.run(`tile48(layout('${lkey}'), ${12 * 28 + 16}, 0)`), lx = 16 * 48 - lcam.x, ly = vy + 12 * 48 - lcam.y; let whole = 0, n = 0;
  let centre = 0; for (let i = 0; i < 2304; i++) { const c = lpb.p[i]; if (c < 0) continue; n++; const same = lpx[(ly + ((i / 48) | 0)) * W_ + lx + (i % 48)] === c; if (same) whole++; const x = i % 48, y = (i / 48) | 0; if (x >= 12 && x < 36 && y >= 12 && y < 36 && !same) centre++; }
  assert.equal(centre, 0, "the lone unveiled tile keeps its centre clear (the fallback to the quarter look); only the 6 px of dither at its sides are veiled"); assert.ok(whole > n * 0.6, "and most of it: " + whole + " of " + n);
});
test("48 px fog: every pixel of every fog-edge tile in view equals the eighth rule over the sight disc; a tile out of sight has no clear pixel more than 6 px in", () => {
  const p = place48(7, 176, 14, 14, "S.exp.fog = { x: 176 % MW + .5, y: Math.floor(176 / MW) + .5, r: 2.4, dx: 0, dy: 0, at: 0 }; layout(S.exp.patch.key).feats.length = 0; S.pods = []; S.exp.live[S.exp.patch.key].tf.length = 0; S.exp.live[S.exp.patch.key].fr.length = 0; S.exp.live[S.exp.patch.key].cr.length = 0; S.exp.live[S.exp.patch.key].pt = null;");
  noPuffs(p); frame48(p, 2); p.clock.t += 600; const px = frame48(p, 3), key = p.run("S.exp.patch.key"), cam = p.run("camAt(viewOf(48, 0, VIEW_Y, SCR_W, VIEW_H), RT.pl.rx, RT.pl.ry)"), W_ = p.run("SCR_W"), vy = p.run("VIEW_Y");
  assert.equal(p.run("RT.ts"), 48); assert.equal(p.run("sightR(layout(S.exp.patch.key))"), 4);
  const fog = p.run("PLACE_FOG"), inS = (x, y) => Math.hypot(x - 14, y - 14) <= 4.5, far = (x, y) => x >= 0 && y >= 0 && x < 28 && y < 32 && !inS(x, y), G = refGrid(far);
  let edge = 0, pixels = 0;
  for (let ty = 0; ty < 32; ty++) for (let tx = 0; tx < 28; tx++) { const sx = tx * 48 - cam.x, sy = vy + ty * 48 - cam.y; if (sx < 0 || sx + 48 > W_ || sy < vy || sy + 48 > 480) continue;   // above the message box
   
    if (Math.max(Math.abs(tx - 14), Math.abs(ty - 14)) <= 1) continue;   // the pawn and what it faces
    const f = wantFar(G, tx, ty); if (f.some(v => v) && f.some(v => !v)) edge++;
    if (p.run(`(() => { const l = layout('${key}'); for (let dy = -1; dy <= 3; dy++) for (let dx = -2; dx <= 2; dx++) { const t = l.tiles[(${ty} + dy) * PW + ${tx} + dx]; if (t === T.REEDS || t === T.TRUNK) return true; } return false; })()`)) continue;
    const pb = p.run(`tile48(layout('${key}'), ${ty * 28 + tx}, 0)`);
    for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) { const c = pb.p[y * 48 + x]; if (c < 0) continue;
      assert.equal(px[(sy + y) * W_ + sx + x], f[y * 48 + x] ? fog[c] : c, "tile " + tx + "," + ty + " pixel " + x + "," + y); pixels++; }
    // clear ground never lies more than 6 px into a tile the rule hides (the dither's reach)
    if (!inS(tx, ty)) for (let y = 6; y < 42; y++) for (let x = 6; x < 42; x++) assert.equal(f[y * 48 + x], 1, "a hidden tile's centre is fogged: " + tx + "," + ty); }
  assert.ok(edge > 12 && pixels > 20000, "fog-edge tiles " + edge + ", pixels " + pixels);
});
test("48 px storm: the 6 px of the lit tile beside the band step by the Bayer rule, the pixel beyond them is lit, band tiles are dark", () => {
  const p = place48(7, 176, 14, 14, "S.exp.storm = { x: (176 % MW) - 3 - 1.25, dir: 1, w: 3, v: .25, t: 0 }; layout(S.exp.patch.key).feats.length = 0; S.pods = []; S.exp.live[S.exp.patch.key].cr.length = 0; S.exp.live[S.exp.patch.key].pt = null;");
  const px = frame48(p), key = p.run("S.exp.patch.key"), cam = p.run("camAt(viewOf(48, 0, VIEW_Y, SCR_W, VIEW_H), RT.pl.rx, RT.pl.ry)"), W_ = p.run("SCR_W"), vy = p.run("VIEW_Y");
  const darkW = Math.ceil((3 - 1.25) * 1.5) * 48; assert.equal(darkW, 144);
  const storm = p.run("PLACE_STORM"), dark = p.run("DARK"); let tx = 0; while (tx * 48 + 24 - cam.x < darkW) tx++;   // the first lit tile
  assert.ok(tx * 48 - cam.x > 0 && tx * 48 - cam.x < 200, "the lit tile beside the band is on screen");
  let rows = 0, okRows = 0;
  for (let ty = 11; ty <= 16; ty++) { const pb = p.run(`tile48(layout('${key}'), ${ty * 28 + tx}, 0)`), sx = tx * 48 - cam.x, sy = vy + ty * 48 - cam.y; rows++; let ok = true;
    for (let y = 0; y < 48 && ok; y++) for (let x = 0; x < 48; x++) { const c = pb.p[y * 48 + x]; if (c < 0) continue; const step = x < 6 && BAYER_[(y & 3) * 4 + (x & 3)] * 7 < (6 - x) * 16;
      if (px[(sy + y) * W_ + sx + x] !== (step ? storm[c] : c)) { ok = false; break; } }
    if (ok) okRows++; }
  assert.equal(okRows, rows, okRows + " of " + rows + " rows match");
  const bt = p.run(`tile48(layout('${key}'), ${14 * 28 + tx - 1}, 0)`), bx = (tx - 1) * 48 - cam.x, by = vy + 14 * 48 - cam.y; let dk = 0, n = 0;
  for (let i = 0; i < 2304; i++) { const c = bt.p[i]; if (c < 0) continue; n++; if (px[(by + ((i / 48) | 0)) * W_ + bx + (i % 48)] === storm[c]) dk++; }
  assert.ok(dk > n * 0.97, "a band tile is fully dark: " + dk + " of " + n);
});
test("48 px storm on grass: a grass colour takes dark2 in the band, under the overcast and in the 6 px step; another colour keeps dark", () => {
  const setup = "layout(S.exp.patch.key).feats.length = 0; S.pods = []; S.exp.live[S.exp.patch.key].cr.length = 0; S.exp.live[S.exp.patch.key].pt = null;";
  const band = place48(7, 176, 14, 14, "S.exp.storm = { x: (176 % MW) - 3 - 1.25, dir: 1, w: 3, v: .25, t: 0 }; " + setup), over = place48(7, 176, 14, 14, "S.exp.storm = { x: (176 % MW) - 1, dir: 1, w: 3, v: .25, t: 0 }; " + setup);
  const ps = band.run("PLACE_STORM"), dk = band.run("DARK"), dk2 = band.run("DARK2");
  for (const c of [51, 52, 53, 54]) assert.equal(ps[c], dk2[c], "grass " + c + " takes dark2"); for (const c of [53, 54]) assert.notEqual(ps[c], dk[c], "and that differs from dark for " + c);   // the meadow's entries start at 51 (the core is 51 with the sage three)
  for (const c of [6, 8, 55, 56]) assert.equal(ps[c], dk[c], "colour " + c + " keeps dark");
  const check = (p, tx, ty, want, what) => { const px = frame48(p), key = p.run("S.exp.patch.key"), cam = p.run("camAt(viewOf(48, 0, VIEW_Y, SCR_W, VIEW_H), RT.pl.rx, RT.pl.ry)"), W_ = p.run("SCR_W"), vy = p.run("VIEW_Y");
    const pb = p.run(`tile48(layout('${key}'), ${ty * 28 + tx}, 0)`), sx = tx * 48 - cam.x, sy = vy + ty * 48 - cam.y; let grass = 0, n = 0;
    for (let i = 0; i < 2304; i++) { const c = pb.p[i]; if (c < 0) continue; const got = px[(sy + ((i / 48) | 0)) * W_ + sx + (i % 48)], w = want(c, i % 48, (i / 48) | 0); if (w === undefined) continue; n++; if (c >= 53 && c <= 54) grass++; assert.equal(got, w, what + " pixel " + i); }
    assert.ok(grass > 100 && n > 1000, what + ": grass pixels " + grass + " of " + n); };
  check(band, 12, 12, c => ps[c], "a band tile (the pawn's column minus two)");
  check(over, 14, 12, c => ps[c], "under the overcast");
  check(band, 13, 12, (c, x, y) => SHAPE.stormStep(x, x, y) ? ps[c] : c, "the lit tile beside the band (its 6 px step takes the storm table)");
  assert.equal(band.run("PLACE_STORM[53] === DARK2[53] && REMAP_PLACE[1] === PLACE_STORM && REMAP[1] === DARK"), true, "the band, the step and the overcast share one table; 32 px reads the core dark");
});
test("48 px fog edge: in the storm's band the clear side takes the band's dark (PLACE_STORM), as 32 px does, and outside the band it is lit", () => {
  const p = place48(7, 176, 14, 14, "S.exp.fog = { x: 176 % MW + .5, y: Math.floor(176 / MW) + .5, r: 2.4, dx: 0, dy: 0, at: 0 }; S.exp.storm = { x: (176 % MW) - 3 - 1.25, dir: 1, w: 3, v: .25, t: 0 }; layout(S.exp.patch.key).feats.length = 0; S.pods = []; S.exp.live[S.exp.patch.key].cr.length = 0; S.exp.live[S.exp.patch.key].pt = null;");
  frame48(p, 2); p.clock.t += 600; const px = frame48(p, 3), key = p.run("S.exp.patch.key"), cam = p.run("camAt(viewOf(48, 0, VIEW_Y, SCR_W, VIEW_H), RT.pl.rx, RT.pl.ry)"), W_ = p.run("SCR_W"), vy = p.run("VIEW_Y");
  assert.equal(p.run("RT.ts"), 48); assert.equal(p.run("sightR(layout(S.exp.patch.key))"), 4);
  const storm = p.run("PLACE_STORM"), darkW = Math.ceil((3 - 1.25) * 1.5) * 48; assert.equal(darkW, 144);
  const inS = (x, y) => Math.hypot(x - 14, y - 14) <= 4.5, far = (x, y) => x >= 0 && y >= 0 && x < 28 && y < 32 && !inS(x, y), G = refGrid(far), seen = { band: 0, lit: 0 };
  for (let ty = 11; ty <= 17; ty++) for (let tx = 8; tx <= 20; tx++) {
    if (!inS(tx, ty)) continue; const f = wantFar(G, tx, ty); if (!f.some(v => v)) continue;
    const pb = p.run(`tile48(layout('${key}'), ${ty * 28 + tx}, 0)`), sx = tx * 48 - cam.x, sy = vy + ty * 48 - cam.y, band = tx * 48 + 24 - cam.x < darkW;
    if (sx < 0 || sx + 48 > W_) continue;
    const lay = p.run(`(() => { const l = layout('${key}'); for (let dy = -1; dy <= 3; dy++) for (let dx = -2; dx <= 2; dx++) { const t = l.tiles[(${ty} + dy) * PW + ${tx} + dx]; if (t === T.REEDS || t === T.TRUNK) return false; } return true; })()`);
    if (!lay) continue;
    for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) { const c = pb.p[y * 48 + x]; if (c < 0 || f[y * 48 + x]) continue;   // the clear side
      assert.equal(px[(sy + y) * W_ + sx + x], band ? storm[c] : c, "tile " + tx + "," + ty + " pixel " + x + "," + y); }
    seen[band ? "band" : "lit"]++; }
  assert.ok(seen.band >= 2 && seen.lit >= 2, "fog-edge tiles checked: " + JSON.stringify(seen));
  assert.ok(p.run("EDGE_TILE.size") > 0); p.run("atlasInstall(__syn.list, __syn.table, __syn.levelTone)"); assert.equal(p.run("EDGE_TILE.size"), 0, "a reinstall clears the edge canvases");
  assert.ok(Object.isFrozen(A.PLACE_RULES), "the runtime default rules cannot be changed");
});

test("48 px: a ford stone takes the place's fog and the storm's dark exactly as the water under it does (no exception for a prop)", () => {
  const FORD = [1, 2, 3].map(n => ({ name: "meadow/prop/ford-" + n, kind: "prop", type: "ford", w: 20, h: 14, offset: [14, 34], px: Int16Array.from({ length: 280 }, (_, i) => (i % 20 === 0 || i % 20 === 19 || i < 20 ? 10 : 9)) }));
  const mk = (px, py, setup) => { const p = place48g1(1, 28, px, py); p.ctx.__syn.list.push(...FORD.map(q => ({ ...q }))); p.run("atlasInstall(__syn.list, __syn.table, __syn.levelTone)");
    p.run(`${setup} layout(S.exp.patch.key).feats.length = 0; S.pods = []; S.exp.live[S.exp.patch.key].cr.length = 0; S.exp.live[S.exp.patch.key].pt = null;`); return p; };
  const lay0 = place48g1(1, 28, 14, 14).run("(() => Array.from(layout(S.exp.patch.key).tiles))()"), steps = lay0.map((t, i) => t === T_.STEP ? i : -1).filter(i => i >= 0); assert.ok(steps.length, "the ford place has stepping stones");
  const stx = 12, sty = 16; assert.ok(steps.includes(sty * 28 + stx));
  // the pixels a stone tile shows: every opaque pixel, the stone's and the water's, through one table
  const check = (p, px, tx, ty, table, f) => { const key = p.run("S.exp.patch.key"), cam = p.run("camAt(viewOf(48, 0, VIEW_Y, SCR_W, VIEW_H), RT.pl.rx, RT.pl.ry)"), W_ = p.run("SCR_W"), vy = p.run("VIEW_Y");
    const pb = p.run(`tile48(layout('${key}'), ${ty * 28 + tx}, 0)`), sx = tx * 48 - cam.x, sy = vy + ty * 48 - cam.y; assert.ok(sx >= 0 && sx + 48 <= W_ && sy >= vy && sy + 48 <= vy + 532, "the stone's tile is on screen");
    let stone = 0, water = 0, off = 0, fogged = 0;
    for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) { const c = pb.p[y * 48 + x]; if (c < 0) continue; const isStone = x >= 14 && x < 34 && y >= 34 && y < 48 && (c === 9 || c === 10);
      if (isStone) { stone++; if (f && f[y * 48 + x]) fogged++; assert.notEqual(table[c], c, "the stone's colour changes under this table"); } else water++;
      if (px[(sy + y) * W_ + sx + x] !== (f && !f[y * 48 + x] ? c : table[c])) off++; }
    assert.ok(stone > 200 && water > 1000 && (!f || fogged > 50), "pixels checked: " + [stone, water, fogged]); assert.equal(off, 0, "the stone and the water under it are drawn through the same table"); };
  // fog: the pawn 5 tiles below the stone (the tile still whole on screen), beyond sight 4
  { const p = mk(stx, sty + 5, "S.exp.fog = { x: 28 % MW + .5, y: Math.floor(28 / MW) + .5, r: 2.4, dx: 0, dy: 0, at: 0 };"); noPuffs(p);
    assert.equal(p.run("sightR(layout(S.exp.patch.key))"), 4); frame48(p, 2); p.clock.t += 600; const px = frame48(p, 3);
    const inS = (x, y) => Math.hypot(x - stx, y - (sty + 5)) <= 4.5, far = (x, y) => x >= 0 && y >= 0 && x < 28 && y < 32 && !inS(x, y), f = wantFar(refGrid(far), stx, sty);
    check(p, px, stx, sty, p.run("PLACE_FOG"), f); }
  // storm: the stone's tile inside the band, dark
  { const p = mk(Math.min(27, stx + 3), sty, "S.exp.storm = { x: (28 % MW) - 3 - 1.25, dir: 1, w: 3, v: .25, t: 0 };"); const px = frame48(p), cam = p.run("camAt(viewOf(48, 0, VIEW_Y, SCR_W, VIEW_H), RT.pl.rx, RT.pl.ry)");
    assert.ok(stx * 48 + 24 - cam.x < 144, "the stone's tile is inside the band"); check(p, px, stx, sty, p.run("PLACE_STORM"), null); }
});

// ---- the view's edge cues: tabs, the Call's hold on the edge, the name tag's positions, the send hint in a place ----
// Each runs at ts 32 and at ts 48 through view.mjs (RT.ts), with motion reduced (the harness's matchMedia matches).
// A place on seed 1's spawn cell, no storm, no fog, the pawn mid-place, nothing else in it unless the test puts it there.
// At 48 the page draws the synthetic catalogue (each piece a solid fill, hash(name) % 40 + 4, with a 1 px ink border), so the place latches RT.ts = 48 itself.
const CUE_SYN = syntheticPieces().map(q => ({ ...q, fill: parseInt(fnvStr(q.name), 16) % 40 + 4 }));
function cuePlace(ts, opts = {}) {
  const p = page({}, undefined, { canvas: true, script: opts.script });
  if (ts === 48) p.run(`atlasInstall(${JSON.stringify(CUE_SYN)}.map(q => { const px = new Int16Array(q.w * q.h).fill(q.fill);
    for (let y = 0; y < q.h; y++) for (let x = 0; x < q.w; x++) if (!x || !y || x === q.w - 1 || y === q.h - 1) px[y * q.w + x] = C.ink; return Object.assign(q, { px }); }), null, ${JSON.stringify(SYNTH_TONE)})`);
  p.run(`newWorld(1); startExpedition('weather', G.spawns[0]); S.exp.storm = null; S.exp.fog = null; S.exp.pt = ${opts.partner ? "{ id: 1, name: 'Dot', sp: 0, elder: false }" : "null"};
    enterPatch(); { const P = S.exp.patch; P.x = 14; P.y = 13; P.noise = 'creep'; } RT.pl = null; RT.key = null;
    S.pods = S.pods.filter(q => q.k !== S.exp.patch.key); curLive().cr = []; curLive().fr = []; curLive().strike = null; FX.msg = ''; FX.notes = []; FX.pulse = null; FX.cue = null; FX.rings = []; NOW = 5000; render(5);`);
  assert.equal(p.run("RT.ts"), ts, `the place draws at ${ts}`);
  return p;
}
const crt = (id, x, y, st, more = "") => `curLive().cr.push(Object.assign({ id: ${id}, sp: 0, x: ${x}, y: ${y}, st: '${st}', hide: 0, calm: 0, face: 1 }, { ${more} }));`;
const frameOf = p => { p.run("scr.px().fill(-1); render(5)"); return p.run("scr").px(); };
const js = (p, e) => JSON.parse(p.run(`JSON.stringify(${e})`));   // out of the sandbox's realm
const tabsOf = p => { frameOf(p); return js(p, "edgeTabs()"); };
const at = (f, x, y) => f[y * 450 + x];

for (const ts of [48]) {
  test(`cues at ${ts}: a '?' seeker more than 11 tiles away and off screen gets a tab, drawn as signed (sprout border, the bubble, the pointer)`, () => {
    const p = cuePlace(ts); p.run(crt(1, 27, 13, "seek"));
    const tabs = tabsOf(p), f = p.run("scr").px(), C = p.run("C");
    assert.equal(tabs.length, 1); const t = tabs[0];
    assert.equal(t.kind, "?"); assert.equal(t.side, "E"); assert.ok(t.d > 11);
    assert.equal(t.cx, 433, "on the on-screen box's right edge");
    assert.equal(at(f, t.cx, t.cy - 11), C.sprout, "the border"); assert.equal(at(f, t.cx - 9, t.cy), C.ink, "the ink fill (no flash with motion reduced)");
    assert.equal(at(f, t.cx - 5 + 5, t.cy - 7 + 2), C.pine, "the '?' bubble's mark");
    for (const [x, y] of [[t.cx + 11, t.cy - 2], [t.cx + 12, t.cy - 1], [t.cx + 13, t.cy]]) assert.equal(at(f, x, y), C.sprout, `pointer (${x}, ${y})`);
    assert.notEqual(at(f, t.cx + 14, t.cy), C.sprout, "three rows only");
  });

  test(`cues at ${ts}: no tab for a hidden creature, a creature beyond fog sight, or anything in a cave; '…' and fruit bubbles get none`, () => {
    const p = cuePlace(ts);
    p.run(crt(1, 27, 13, "alert", "hide: 2")); assert.equal(tabsOf(p).length, 0, "hidden");
    p.run(`curLive().cr = []; ${crt(2, 27, 13, "idle", "calm: 4, sp: 1")}`); assert.equal(tabsOf(p).length, 0, "the '…' bubble");
    p.run(`curLive().cr = []; ${crt(3, 27, 13, "alert")}`); assert.equal(tabsOf(p).length, 1, "in sight: a tab");
    p.run("{ const c0 = cxy(S.exp.pos); S.exp.fog = { x: c0.x + .5, y: c0.y + .5, r: 3, dx: 0, dy: 0, at: 0 }; }");
    assert.equal(p.run("sightR(curLay())"), 4, "in a fog bank");
    assert.equal(tabsOf(p).length, 0, "beyond fog sight: none");
    p.run(`curLive().cr = []; ${crt(4, 14, 9, "alert")}`); assert.equal(tabsOf(p).length, 0, "4 tiles away in fog: in sight, but on screen");
    p.run(`S.exp.fog = null; enterCave(); S.phase = 'patch'; curLive().cr = []; ${crt(5, 27, 1, "alert")} RT.key = null;`);
    assert.equal(p.run("curLay().cave"), true); assert.equal(tabsOf(p).length, 0, "a cave: none");
  });

  test(`cues at ${ts}: at most 4 tabs, merged within 24 px along one edge ('!' first), and none over the message box, the HUD or the bottom line`, () => {
    const p = cuePlace(ts);
    p.run(crt(1, 27, 13, "approach") + crt(2, 27, 14, "alert") + crt(3, 0, 13, "seek") + crt(4, 14, 0, "alert") + crt(5, 14, 31, "alert") + crt(6, 0, 0, "seek") + crt(7, 27, 31, "seek") + crt(8, 0, 31, "alert"));
    const tabs = tabsOf(p); assert.equal(tabs.length, 4, "four of seven");
    assert.ok(!tabs.some(t => t.id === "c1"), "the '?' at (27, 13) merged into the '!' beside it");
    assert.deepEqual(tabs.map(t => t.kind), ["!", "!", "!", "!"], "'!' before '?'");
    for (const t of tabs) for (const u of tabs) if (t !== u && t.side === u.side) assert.ok(Math.abs(t.side === "N" || t.side === "S" ? t.cx - u.cx : t.cy - u.cy) > 24);
    // the message box at the foot: a tab straight south moves up clear of it
    p.run(`curLive().cr = []; ${crt(9, 14, 31, "alert")} FX.msg = 'A long message that wraps onto a second line in the box at the foot of the view, so it is tall';`);
    const [t] = tabsOf(p), m = js(p, "msgGeom()");
    assert.ok(m && m.y > 300, "the box at the foot");
    const g = { x: t.cx - 15, y: t.cy - 15, w: 30, h: 30 };
    assert.ok(!(g.x < m.x + m.w && m.x < g.x + g.w && g.y < m.y + m.h && m.y < g.y + g.h), "clear of the box, grown by 4");
    assert.equal(t.side, "S", "the pointer keeps its side");
    for (const u of tabsOf(p).concat(tabs)) { assert.ok(u.cy - 11 >= 38 && u.cy + 10 <= 557, "rows 38–557: off the HUD and the bottom line"); assert.ok(u.cx - 11 >= 6 && u.cx + 10 <= 443); }
  });

  test(`cues at ${ts}: a Call sets FX.cue and nothing in S beyond what Call set before; its find shows a cream tab until it is taken or 3 actions pass`, () => {
    const strip = SCRIPT.replace(/ const cue = \[\];[^\n]*/, "").replace(/ cue\.push\(\{ x: \w+\.x, y: \w+\.y \}\);/g, "").replace(/\n  FX\.cue = \{[^\n]*/, "").replace("found += nextDoorFinds(P, lay, reach, cue)", "found += nextDoorFinds(P, lay, reach, [])");   // the next door's finds are lit as before, their cue entries thrown away
    assert.ok(!/FX\.cue =|cue\.push/.test(strip.slice(strip.indexOf("function callPlace"), strip.indexOf("function waitSnap"))), "the variant has no cue writes");
    const pod = "S.pods.push({ k: S.exp.patch.key, x: 21, y: 13, h: 1, g: 0, sp: 0, id: 'tp' });";   // 7 tiles east: the edge of a Call (7 in a place)
    const a = cuePlace(ts), b = cuePlace(ts, { script: strip });
    for (const p of [a, b]) p.run(pod + " callPlace();");
    const sOf = p => p.run("JSON.stringify(Object.assign({}, S, { wid: 0, began: 0, regions: S.regions.map(r => ({ ...r, opened: 0 })) }))");   // the world id and the realm's start are drawn from the clock
    assert.equal(sOf(a), sOf(b), "S as without the cue");
    const cue = js(a, "FX.cue"), mine = t => t.id === "f21,13";
    assert.deepEqual([cue.key, cue.at, cue.until, cue.r], [a.run("S.exp.patch.key"), 5000, 3, 7]);
    assert.deepEqual(cue.finds[0], { x: 21, y: 13 }, "the pod first, at its glint's tile");
    const gb = js(a, "layout(S.exp.patch.key).feats.find(f => f.kind === 'g') || null"), glints = js(a, "FX.rings.filter(r => r.glint).map(r => ({ x: r.x, y: r.y }))");
    assert.deepEqual(cue.finds, glints.filter(g => !(gb && g.x === gb.x && g.y === gb.y)), "the same tiles it glints (the burrow aside)");
    assert.equal(b.run("FX.cue"), null);
    const tabs = tabsOf(a).filter(mine), f = a.run("scr").px(), C = a.run("C");
    assert.equal(tabs.length, 1); assert.equal(tabs[0].kind, "find");
    assert.equal(at(f, tabs[0].cx, tabs[0].cy - 11), C.cream, "cream border"); assert.notEqual(at(f, tabs[0].cx, tabs[0].cy), a.run("C[TAB.border.find]"), "the spark is drawn over the tab (its painted heart, not the tab colour)");
    a.run("S.exp.actions = 2"); assert.equal(tabsOf(a).filter(mine).length, 1, "two actions on");
    a.run("S.exp.actions = 3"); assert.equal(tabsOf(a).length, 0, "three actions on: gone");
    a.run("S.exp.actions = 1; S.pods.find(q => q.id === 'tp').x = -1"); assert.equal(tabsOf(a).filter(mine).length, 0, "taken: gone");
  });

  test(`cues at ${ts}: in a fog bank a find's tab reaches out to the Call's range with no sight test, while a creature 5 tiles away gets none`, () => {
    if (ts !== 48) return;   // 5 tiles sideways is still on screen at 32
    const p = cuePlace(ts);
    p.run("{ const c0 = cxy(S.exp.pos); S.exp.fog = { x: c0.x + .5, y: c0.y + .5, r: 3, dx: 0, dy: 0, at: 0 }; }");
    assert.equal(p.run("sightR(curLay())"), 4, "in a fog bank");
    p.run(`S.pods.push({ k: S.exp.patch.key, x: 19, y: 13, h: 1, g: 0, sp: 0, id: 'fp' }); ${crt(7, 9, 13, "approach")} callPlace();`);
    assert.equal(p.run("FX.cue.r"), 4, "muffled: the reach is 4 (6 with a glowing partner), the same as the sight in the fog");
    const tabs = tabsOf(p).filter(t => t.id === "f19,13");
    assert.deepEqual(tabsOf(p).filter(t => t.kind !== "find"), [], "no creature tab"); assert.deepEqual(tabs, [], "the pod 5 tiles east lies outside a fog Call of 4: no find tab; the '?' creature 5 tiles west: none");
    assert.equal(p.run("S.pods.find(q => q.id === 'fp').h"), 1, "and it stays hidden");
  });

  test(`cues at ${ts}: after a Call, once CALL_MS has passed, no ice contour on the Call's range and no ice dashes on the view's edge; during the Call the moving ring is drawn (#140)`, () => {
    const p = cuePlace(ts), C = p.run("C");
    for (const r of [6, 11]) {
      p.run(`FX.pulse = { x: 14, y: 13, at: NOW - CALL_MS - 100, r: ${r}, key: S.exp.patch.key, lifted: new Set() };`);
      const after = frameOf(p).slice(); p.run("FX.pulse = null"); const bare = frameOf(p).slice();
      assert.deepEqual(after, bare, `r ${r}: after the Call nothing is drawn for it (no contour, no dashes)`);
      p.run(`FX.pulse = { x: 14, y: 13, at: NOW - CALL_MS / 2, r: ${r}, key: S.exp.patch.key, lifted: new Set() };`);
      p.run("RM.matches = false"); const mid = frameOf(p).slice(); p.run("RM.matches = true"); let ice = 0;
      for (let k = 0; k < mid.length; k++) if (mid[k] !== bare[k] && mid[k] === C.ice) ice++;
      assert.ok(ice > 0, `r ${r}: during the Call the moving ring is still drawn`);
    }
    p.run("FX.pulse = null");
  });

  test(`cues at ${ts}: the name tag takes position 1 below, then right, then left, refusing creatures, the warned cell and the tabs`, () => {
    const p = cuePlace(ts, { partner: true });
    p.run("var SPOT = 'none'; const __dt = drawTag; drawTag = s => { SPOT = s; __dt(s); }; curLive().pt = { x: 14, y: 16, st: 'idle', face: 1 }; RT.pt = null; S.exp.ptTagUntil = 9;");
    const o = js(p, `sprOff(${ts})`), spot = () => { frameOf(p); return js(p, "SPOT"); };
    const cell = () => { const pl = js(p, "RT.plScr"); return { x: pl.x - (ts >> 1), y: pl.y - (ts >> 1) + 3 * ts }; };   // the partner, 3 below the pawn
    const zy1 = Math.max(ts - 1, o.y + 33) + 4, zx1 = ts - 1 + 4, h2 = ts >> 1;
    let s = spot(), c = cell(), w = s.panel.w;
    assert.deepEqual(s.ptr, { x: c.x + h2 - 1, y: c.y + zy1 + 1, w: 2, h: 5 }, "below: the pointer just outside the margin");
    assert.equal(s.panel.y - c.y, zy1 + 6, ts === 48 ? "panel top at cell row 59" : "below the ring's foot"); assert.equal(s.panel.h, 20);
    if (ts === 48) assert.deepEqual([s.ptr.y - c.y, s.ptr.y - c.y + 4], [54, 58]);
    const f = p.run("scr").px(), C = p.run("C");
    assert.equal(at(f, s.ptr.x, s.ptr.y), C.aqua); assert.equal(at(f, s.panel.x + 2, s.panel.y), C.aqua); assert.equal(at(f, s.panel.x + 3, s.panel.y + 10), C.ink);
    // a creature on the cell below: right
    p.run(crt(1, 14, 17, "idle")); s = spot(); c = cell();
    assert.equal(s.panel.x - c.x, zx1 + 6, ts === 48 ? "right: panel's left edge at col 57" : "right"); assert.deepEqual(s.ptr, { x: c.x + zx1 + 1, y: c.y + h2 - 1, w: 5, h: 2 });
    // the warned cell below and a creature to the right: left
    p.run(`curLive().cr = []; curLive().strike = { x: 14, y: 17 }; ${crt(2, 16, 16, "idle")}`); s = spot(); c = cell();
    assert.equal(s.panel.x + w - 1 - c.x, -10, "left: panel's right edge at col −10"); assert.deepEqual(s.ptr, { x: c.x - 9, y: c.y + h2 - 1, w: 5, h: 2 });
    // and creatures left too: above, from the species' highest row
    p.run(crt(3, 12, 16, "idle")); s = spot(); c = cell(); const H = o.y + p.run("tagTop(0)");
    assert.deepEqual([s.ptr.y - c.y, s.panel.y - c.y, s.panel.y + 19 - c.y], [H - 9, H - 29, H - 10], "above");
    // no tag pixel in the 4 px margin around the partner's pixels or on the ring's foot rows, in any of these
    // edge tabs refuse: a tab over position 1 sends the tag right
    p.run("curLive().cr = []; curLive().strike = null; const __et = edgeTabs; edgeTabs = () => { const s = RT.plScr; return [{ kind: '!', cx: s.x, cy: s.y + 3 * " + ts + " + " + (zy1 + 12) + " - " + h2 + ", side: 'S', id: 'x' }]; };");
    s = spot(); c = cell(); assert.equal(s.panel.x - c.x, zx1 + 6, "a tab over position 1: right");
  });

  test(`cues at ${ts}: the name tag never covers its own margin or ring rows, and slides below when 1–4 are refused, or is not drawn`, () => {
    const p = cuePlace(ts, { partner: true });
    p.run("var SPOT = 'none'; const __dt = drawTag; drawTag = s => { SPOT = s; __dt(s); }; curLive().pt = { x: 14, y: 16, st: 'idle', face: 1 }; RT.pt = null; S.exp.ptTagUntil = 9; S.exp.pt.name = 'Bramblewick';");
    const o = js(p, `sprOff(${ts})`), zy1 = Math.max(ts - 1, o.y + 33) + 4, h2 = ts >> 1;
    const cell = () => { const pl = js(p, "RT.plScr"); return { x: pl.x - (ts >> 1), y: pl.y - (ts >> 1) + 3 * ts }; };
    // refuse 1–4 with creatures right, left and above, and the warned cell under position 1's centre only
    p.run(crt(1, 15, 16, "idle") + crt(2, 13, 16, "idle") + crt(3, 14, 15, "idle"));
    frameOf(p); let s = js(p, "SPOT"), c = cell();
    assert.equal(s.panel.y - c.y, zy1 + 6, "below's rows");
    const w = p.run("textW('Bramblewick', 2) + 10"), px = c.x + h2 - (w >> 1), py = c.y + zy1 + 6;   // a tab over position 1's left end
    p.run(`edgeTabs = () => [{ kind: '!', cx: ${px - 10 + 4}, cy: ${py + 10}, side: 'S', id: 'l' }];`);
    frameOf(p); s = js(p, "SPOT"); c = cell();
    assert.ok(s, "slid clear"); { assert.equal(s.panel.y - c.y, zy1 + 6); const d = s.panel.x - (c.x + h2 - (s.panel.w >> 1)); assert.ok(d !== 0 && d % 4 === 0 && Math.abs(d) <= (s.panel.w >> 1) - 6, "slid by ±4k");
      assert.ok(s.ptr.x - s.panel.x >= 4 && s.panel.x + s.panel.w - (s.ptr.x + 2) >= 4, "the pointer 4 px inside the ends"); }
    // a tag in no position: none drawn
    p.run(`edgeTabs = () => [{ kind: '!', cx: RT.plScr.x, cy: RT.plScr.y + 3 * ${ts} + ${zy1 + 16} - ${h2}, side: 'S', id: 'a' }, { kind: '!', cx: RT.plScr.x - 40, cy: RT.plScr.y + 3 * ${ts} + ${zy1 + 16} - ${h2}, side: 'S', id: 'b' }, { kind: '!', cx: RT.plScr.x + 40, cy: RT.plScr.y + 3 * ${ts} + ${zy1 + 16} - ${h2}, side: 'S', id: 'c' }];`);
    frameOf(p); assert.equal(js(p, "SPOT"), null, "nothing clear: no tag");
    // over every placement, no pixel in the margin rows/cols outside the cell, nor on the ring's foot rows
    p.run("curLive().cr = []; curLive().strike = null; edgeTabs = () => [];");
    frameOf(p); s = js(p, "SPOT"); c = cell();
    const zone = { x: c.x - 4, y: c.y - 4, w: ts + 8, h: zy1 + 5 }, meets = r => r.x < zone.x + zone.w && zone.x < r.x + r.w && r.y < zone.y + zone.h && zone.y < r.y + r.h;
    assert.ok(!meets(s.ptr) && !meets(s.panel), "outside the clear zone");
  });

  test(`cues at ${ts}: the name tag refuses a find (a pod, a stone, fruit, the crack) as it refuses a creature, never draws over one, and is not drawn when all five positions are refused`, () => {
    const p = cuePlace(ts, { partner: true }), h2 = ts >> 1;
    p.run("var SPOT = 'none'; const __dt = drawTag; drawTag = s => { SPOT = s; __dt(s); }; curLive().pt = { x: 14, y: 16, st: 'idle', face: 1 }; RT.pt = null; S.exp.ptTagUntil = 9; S.seen.tile[S.exp.patch.key] = new Array(PH).fill(0x0fffffff);");
    const o = js(p, `sprOff(${ts})`), zx1 = Math.max(ts - 1, o.x + 29) + 4, H = o.y + p.run("tagTop(0)");
    const cell = () => { const pl = js(p, "RT.plScr"); return { x: pl.x - h2, y: pl.y - h2 + 3 * ts }; };   // the partner, 3 below the pawn
    const pod = (x, y, out) => `S.pods.push({ k: S.exp.patch.key, x: ${x}, y: ${y}, h: 0, g: 0, sp: 0, id: 'f${x}_${y}', out: ${out ? 1 : 0} });`;
    const stone = (x, y) => `layout(S.exp.patch.key).feats.push({ kind: 'k', id: 'zs${x}', x: ${x}, y: ${y} });`;
    const spot = () => { frameOf(p); return js(p, "SPOT"); };
    const cellPx = (f, c, dx, dy) => { const r = []; for (let y = -2; y < ts + 2; y++) for (let x = -2; x < ts + 2; x++) r.push(f[(c.y + dy * ts + y) * 450 + c.x + dx * ts + x]); return r; };
    const finds = [];   // [dx, dy] of each find relative to the partner's cell
    const sameWithoutTag = (s) => { const c = cell(), f = Int16Array.from(p.run("scr").px()); p.run("S.exp.ptTagUntil = 0;"); frameOf(p); const g = Int16Array.from(p.run("scr").px()); p.run("S.exp.ptTagUntil = 9;");
      for (const [dx, dy] of finds) assert.deepEqual(cellPx(f, c, dx, dy), cellPx(g, c, dx, dy), "find at " + dx + "," + dy + ": its pixels do not change with the tag"); };
    // 1: a pod on the cell below (outlined, as a Call or the partner's nose leaves it): the tag goes right
    p.run(pod(14, 17, true)); finds.push([0, 1]); let s = spot(), c = cell();
    assert.equal(s.panel.x - c.x, zx1 + 6, "a pod below: right, the panel's left edge at col " + (zx1 + 6)); assert.deepEqual(s.ptr, { x: c.x + zx1 + 1, y: c.y + h2 - 1, w: 5, h: 2 }); sameWithoutTag(s);
    // 2: and a creature right, a stone left: above
    p.run(crt(1, 15, 16, "idle") + stone(13, 16)); finds.push([-1, 0]); s = spot(); c = cell();
    if (ts === 48) assert.deepEqual([s.ptr.y - c.y, s.panel.y - c.y], [H - 9, H - 29], "a pod below, a creature right, a stone left: above");
    else assert.equal(s, null, "at 32 the creature's zone also meets the panel above");   // a 40 px name is wider than the 32 px cell
    sameWithoutTag(s);
    // 3: a tab over position 1 and a pod on the cell to the right: left
    p.run("curLive().cr = []; S.pods = []; layout(S.exp.patch.key).feats.length = 0;"); finds.length = 0;
    p.run(`edgeTabs = () => [{ kind: '!', cx: RT.plScr.x, cy: RT.plScr.y + 3 * ${ts} + ${Math.max(ts - 1, o.y + 33) + 4 + 12} - ${h2}, side: 'S', id: 'x' }];` + pod(15, 16, false)); finds.push([1, 0]);
    s = spot(); c = cell(); assert.equal(s.panel.x + s.panel.w - 1 - c.x, -10, "a tab below and a pod right: left"); sameWithoutTag(s);
    // 4: a fruit on the cell above as well as the rest: no tag
    p.run("edgeTabs = () => [];" + pod(14, 17, true) + crt(1, 15, 16, "idle") + stone(13, 16) + "curLive().fr.push({ x: 14, y: 15, put: 1 });"); finds.push([0, 1], [-1, 0], [0, -1]);
    assert.equal(spot(), null, "all five refused: no tag"); sameWithoutTag(null);
    // and it comes back when one clears
    p.run("curLive().fr.length = 0; curLive().cr = [];"); assert.ok(spot(), "a position clears: the tag is back");
    // the zone's size at 48: a find on the diagonal cell leaves a 40 px name below, and refuses a wider one
    if (ts === 48) { p.run("S.pods = []; layout(S.exp.patch.key).feats.length = 0; curLive().cr = [];" + pod(15, 17, false)); s = spot(); c = cell();
      assert.equal(s.panel.y - c.y, Math.max(ts - 1, o.y + 33) + 4 + 6, "a 40 px name: still below"); p.run("S.exp.pt.name = 'Bramblewick';"); s = spot(); c = cell();
      assert.notEqual(s.panel.y - c.y, Math.max(ts - 1, o.y + 33) + 4 + 6, "a wide name: not below over the diagonal find"); }
  });
}


// ---- the Companion's screens that agree, and the shell's keys ----
// How a sprite sits on the drawn frame at (x, y): its opaque pixels counted (n) and those the frame differs on (off); `inside` limits the sprite's area.
function sprite(p, expr, x0, y0, inside = () => true) {
  const pb = p.run(expr), cv = pb.canvas(), sp = cv.px(), f = p.run("scr").px(), SW = p.run("SCR_W"); let n = 0, off = 0;
  for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) { const v = sp[y * cv.width + x]; if (v < 0 || !inside(x, y)) continue; n++; if (f[(y0 + y) * SW + x0 + x] !== v) off++; }
  return { n, off };
}
// A new world with one grown mibi with you; `rec` wraps the named page functions so their calls are recorded.
function world(seed = 1) {
  const p = page({}, undefined, { canvas: true });
  p.run(`newWorld(${seed}); S.mibis.push({ id: 1, name: 'Dot', sp: 0, born: -9, outings: 0, notches: 0, bonded: false, plays: 0, grownTurn: null }); S.carried = [1]; save();`);
  p.run("var __rec = []; function __wrap(n) { const f = globalThis[n]; globalThis[n] = function (...a) { const r = f.apply(this, a); __rec.push({ n, a, r }); return r; }; }");
  p.rec = (...names) => { for (const n of names) p.run(`__wrap(${JSON.stringify(n)})`); };
  p.calls = n => p.run(`__rec.filter(c => c.n === ${JSON.stringify(n)})`);
  p.clear = () => p.run("__rec.length = 0");
  p.key = k => p.run(`FX.lockUntil = 0; act(${JSON.stringify(k)})`);
  return p;
}
// Into the first place of a Weather expedition at the first glint, the pawn facing nothing (✓ is Wait).
function inPlace() {
  const p = world();
  p.key("confirm"); p.key("confirm"); assert.ok(p.run("S.exp"), "the expedition started");
  p.key("confirm"); assert.equal(p.run("S.phase"), "patch", "in a place");
  for (const d of ["down", "up", "left", "right"]) { if (p.run("patchAction() === NOTHING")) break; p.run(`S.exp.patch.face = ${JSON.stringify(d)}; S.exp.face = ${JSON.stringify(d)}`); }
  assert.equal(p.run("patchAction() === NOTHING"), true, "facing nothing: ✓ is Wait");
  return p;
}

test("the Call sign's line reads 'Call lifts the veil: finds show' and is 260 px at 2×", () => {
  const p = world(), l = "Call lifts the veil: finds show";
  assert.equal(p.run("SIGN_LINE.call"), l); assert.equal(p.run(`textW(${JSON.stringify(l)}, 2)`), 260);
  assert.doesNotMatch(PAGE, /The teal CALL button|CALL_HINT|shownMsg/);
});

test("start-pick header at T10: 'Expedition N' and the note, unclipped up to Expedition 999; Weather's bolt 4 px before the note", () => {
  const p = world();
  p.rec("text", "drawTop");
  for (const [type, revealed, note] of [["weather", false, "storm start"], ["deep", false, "pick a start"], ["deep", true, "any seen cell"]]) {
    for (const n of [1, 12, 999]) {
      p.run(`S.turn = 9; S.expN = ${n}; S.ui.type = '${type}'; S.ui.cur = G.spawns[0]; S.seen.rev.fill(0); ${revealed ? "S.seen.rev[G.spawns[0]] = 1;" : ""} S.phase = 'place'; FX.msg = '';`);
      p.clear(); p.run("render(0)");
      assert.equal(p.run("'T' + wTurn()"), "T10");
      const top = p.calls("drawTop")[0], rx = top.r, title = "Expedition " + n;
      assert.deepEqual([top.a[0], top.a[1]], [title, note], `${type} ${n}: the title drops its type word`);
      const drawn = p.calls("text").find(c => c.a[1] === rx && c.a[2] === 9);
      assert.equal(drawn && drawn.a[0], note, `${type} ${n}: the note unclipped`);
      const noteW = p.run(`textW(${JSON.stringify(note)}, 2)`), titleEnd = 10 + p.run(`textW(${JSON.stringify(title)}, 2)`);
      const bx = rx - noteW - 16, bolt = sprite(p, "ICON.bolt('mist')", bx, 8);
      if (type === "weather") { assert.ok(bolt.n > 40 && bolt.off === 0, `${n}: the mist bolt at (rx − noteW − 16, 8)`); assert.ok(bx > titleEnd + 4, `${n}: the bolt clears the title`); }
      else { assert.ok(bolt.off > 0, "Deep ground has no icon"); assert.ok(rx - noteW > titleEnd + 4, `${n}: the note clears the title`); }
    }
  }
  assert.doesNotMatch(PAGE, /dotted: storm start/);
});

test("bottom line in a place: the place's state leads the middle and is never dropped; the place name goes before the take kinds; after a Call it stays with Wait · Leave", () => {
  const p = inPlace(); p.run("FX.hintNote = null;");   // the first-place control hint would lead the middle; this test is about the usual words
  p.run("exploreHere(); leftItems = () => [{ k: 'charge', x: S.exp.patch.x + 4, y: S.exp.patch.y }, { k: 'warm', x: S.exp.patch.x + 6, y: S.exp.patch.y }];");   // the place is walked; two takeables, a charge the nearer
  const land = p.run("LAND_NAME[curLay().land]"), L = p.run("lineFor()");
  assert.match(L.ok, /^(Face the |Way back|Keep still)/, "facing nothing the ✓ word turns toward the next thing or keeps still, never Wait"); assert.equal(L.back, "Leave");
  const sv = p.run("placeLine(curLay(), S.exp.patch)"), svN = p.run("placeLine(curLay(), S.exp.patch, true)"), short = p.run("placeState(curLay())");
  assert.match(sv, /^explored · a charged stone (east|close by|[a-z-]+) · 1 more to take$/, "the nearest takeable and its way, then how many more: " + sv); assert.equal(svN, "explored · 2 to take"); assert.equal(short, "explored");
  assert.deepEqual(JSON.parse(JSON.stringify(L.ctx)).map(c => c.replace("\x01", "")).map(c => c.replace(/ · (lull|overcast)$/, "")).slice(-4), [land + " · " + sv, land + " · " + svN, svN, short]);   // the last four: the part of day leads the forms before them (walk W1)
  // the state is in every candidate, so it can never be the part that goes
  for (const c of JSON.parse(JSON.stringify(L.ctx)).filter(c => c !== p.run("dayPart()"))) assert.match(c, /explored/);   // (the part of day alone is the one form that names no place: walk W1)
  // before the place is walked: only what is there to take, and "nothing in sight to take" when nothing is
  p.run("S.seen.walked = {}; S.seen.tile[curLay().key] = new Array(curLay().h).fill(0);"); const L0 = p.run("lineFor()");
  for (const c of JSON.parse(JSON.stringify(L0.ctx))) assert.doesNotMatch(c, /explored/, c);
  p.run("exploreHere();");
  // after a Call, drawn: the name and the count stay (the kinds drop first when they do not fit)
  p.key("call"); p.run("S.phase = 'patch'; FX.msg = '';");
  const L2 = p.run("lineFor()"); assert.match(L2.ok, /^(Face the |Way back|Keep still)/);
  p.run("curLay().land = 0"); p.rec("text"); p.clear(); p.run("drawLine(lineFor())");
  const said = p.calls("text").map(c => c.a[0]).join("|");
  assert.match(said, /\|dawn · (meadow · )?\|explored · 2 to take/, "the state stays, and the part of day; the place name goes first when the line is tight (walk W1): " + said);
  // and whatever the land, a candidate with the name is drawn whenever it fits
  for (let k = 0; k < 4; k++) { p.run(`curLay().land = ${k}`); const c = p.run("lineFor().ctx[1]").replace("\x01", ""), fits = p.run(`textWT(${JSON.stringify(c)}, 2)`) <= p.run("lineCtx(lineFor()).avail");   // the room left of the ✓ word (it was 291 beside "Wait")
    p.clear(); p.run("drawLine(lineFor())"); const d = p.calls("text").map(c => c.a[0]).join("");
    assert.equal(d.includes(p.run(`LAND_NAME[${k}]`)), fits, `${p.run(`LAND_NAME[${k}]`)}: the name drawn iff "${c}" fits`); }
});



// ---- the shell ----
test("shell: no engravings, the brand line kept, the key icons in their inks, Call as built", () => {
  assert.doesNotMatch(PAGE, /class="engrave"|\.engrave\b/, "no engraving element or rule");
  assert.doesNotMatch(PAGE, />CONFIRM</);
  assert.match(PAGE, /<div class="brand">MINIATURE BEASTS<span>COMPANION<\/span><\/div>/, "the brand line on top stays");
  for (const k of ["Up", "Left", "Right", "Down", "Call", "Back", "Confirm"]) assert.match(PAGE, new RegExp(`aria-label="${k}"`), k + ": aria-label kept");
  const KEYS = readFileSync(new URL("../../ui/keys.css", import.meta.url), "utf8");   // the key look is the shared sheet's (the page links it)
  assert.match(PAGE, /<link rel="stylesheet" href="\.\.\/ui\/keys\.css">/, "the page links the shared key sheet");
  assert.match(KEYS, /\.dpad \.key svg\{width:16px; height:16px; fill:var\(--mb-bone\)\}/, "pad ink");
  assert.match(KEYS, /\.dpad \.key\{[^}]*var\(--mb-hairline\),var\(--mb-panel\)\)/, "pad cap base");
  assert.match(PAGE, /<footer class="build-foot" id="buildFoot">[^<]*<\/footer>/); assert.doesNotMatch(PAGE, /obsEl\.hidden = !on; [a-zA-Z]+\.hidden = !on;/, "the build footer is always shown, not tied to the Observer");
  assert.match(KEYS, /\.key\.back\{[^}]*background:var\(--mb-panel\);/, "Back's cap");
  assert.match(KEYS, /\.key\.back \.cap-ico\{background:var\(--mb-bone\); mask: url\(\.\.\/exploration\/shell\/cap-back-10mm\.png\) center \/ 36px 36px no-repeat luminance\}/, "Back's icon and ink");
  assert.match(KEYS, /\.key\.confirm \.cap-ico\{background:var\(--mb-white\); mask: url\(\.\.\/exploration\/shell\/cap-confirm-10mm\.png\) center \/ 36px 36px no-repeat luminance\}/, "Confirm's icon and ink");
  assert.match(KEYS, /\.key\.confirm\{[^}]*var\(--mb-orange\)/, "Confirm's cap as built");
  assert.match(KEYS, /\.key\.call\{[^}]*var\(--mb-teal\)[^}]*\}/, "Call's teal cap as built");
  assert.match(KEYS, /\.key\.call svg\{width:26px; height:26px; stroke:var\(--mb-white\);/, "Call's icon as built");
  // the play page's key family (.fk, ui-keys-1): the cap icons scoped to the keys, the D-pad arms round on their outer corners only, the two-tone focus ring (2 px focus between two 2 px void edges), token colours only
  assert.match(KEYS, /\.fk \.cap\.b\{background:var\(--mb-bone\);/, "the cap icons are scoped to the .fk keys"); assert.doesNotMatch(KEYS, /^\.cap[.{]/m, "no bare .cap rule: it would reach the page's own captions");
  assert.match(KEYS, /\.fk\.arm\.up\{border-radius:var\(--mb-radius-8\) var\(--mb-radius-8\) 0 0;/, "the D-pad's outer corners are round, the inner ones square");
  assert.match(KEYS, /\.fkz:has\(\.fk:focus-visible\)::after\{[^}]*border:2px solid var\(--mb-focus\);[^}]*box-shadow:0 0 0 2px var\(--mb-void\), inset 0 0 0 2px var\(--mb-void\)/, "the focus ring is two-tone");
  assert.doesNotMatch(KEYS.slice(KEYS.indexOf("The play page's key trays")), /#[0-9a-f]{3,6}\b|rgb\(/i, "the play page's key rules use the tokens, no literal colours");
  assert.match(PAGE, /aria-label="Call"><svg viewBox="0 0 26 26">/, "Call keeps its SVG");
});
test("shell: the Back and Confirm icons are the signed masters, byte for byte", () => {
  const man = JSON.parse(readFileSync(new URL("../../../art/device-buttons/caps/manifest.json", import.meta.url), "utf8"));
  for (const id of ["cap-back-10mm", "cap-confirm-10mm"]) {
    const e = man.find(m => m.id === id); assert.equal(e.status, "signed");
    const placed = readFileSync(new URL(`../shell/${id}.png`, import.meta.url)), master = readFileSync(new URL(`../../../art/device-buttons/caps/${id}.png`, import.meta.url));
    assert.equal(createHash("sha256").update(placed).digest("hex"), e.sha256, id + ": the manifest's hash");
    assert.ok(placed.equals(master), id + ": byte-identical to the master");
  }
});

test("the Case from End expedition: the bottom line is ✓ End expedition and ←field; the label place shows what it seals (as Cargo showed it)", () => {
  const p = world(); p.key("confirm"); p.key("confirm"); assert.ok(p.run("S.exp"), "an expedition");
  p.run("S.exp.pos = S.exp.start; S.phase = 'cargo'; S.ui.caseEnd = 1;");
  assert.equal(p.run("canSend()"), true);
  const L = p.run("lineFor()"); assert.equal(L.ok, "End expedition"); assert.equal(L.ctx, ""); assert.equal(L.back, "field");
  p.run("S.bay = [{}, {}, {}]"); assert.ok(p.run("sealPreview()[0]"), "a seal line for the label place");
  assert.doesNotMatch(PAGE, /seals the hold · the world turns|shows what it seals/);
  assert.match(PAGE, /'shows what it does'/);
});

test("the Call sign never joins another message; it is spent only when it is drawn (not while the swap chooser covers the box), shown once, and never again", () => {
  const p = world(), l = "Call lifts the veil: finds show", c = "? · curious · it will come closer", spent = () => p.run("S.found.includes('callintro')");
  p.run(`S.phase = 'patch'; FX.notes = []; fxSign('call'); fxMsg(${JSON.stringify(c)}, 2); settleOnce();`);
  assert.equal(p.run("FX.msg"), l, "the sign alone; the other message waits"); assert.equal(p.run("FX.sign.sign"), "call"); assert.equal(spent(), true, "drawn in the place: spent");
  p.run("S.found = S.found.filter(k => k !== 'callintro' && k !== 'met:call'); FX.notes = []; S.ui.swap = { sel: 0 }; fxSign('call'); settleOnce();");
  assert.equal(spent(), false, "the chooser covers the box: not spent");
  p.run("S.ui.swap = null; settleOnce();"); assert.equal(spent(), true, "spent once drawn");
  p.run("FX.notes = []; fxSign('call');"); assert.equal(p.run("FX.notes.length"), 0, "never queued again");
  // in play: the first place shows it once
  const q = world(); q.key("confirm"); q.key("confirm"); q.key("confirm"); assert.equal(q.run("S.phase"), "patch");
  let shown = 0, was = false;
  for (let i = 0; i < 30; i++) { q.key(["left", "right", "up", "down"][i % 4]); const now = q.run("FX.msg === SIGN_LINE.call"); if (now && !was) shown++; was = was || now; }
  assert.ok(shown <= 1 && q.run("S.found.includes('callintro')") === true, "shown at most once more, and spent");
});

test("walk B2: after the find the band names the nearest takeable and its way, then how many more (1, 2 and 4 takeables); nothing left says so", () => {
  const p = inPlace(); p.run("FX.hintNote = null; exploreHere();");
  const items = n => `leftItems = () => [${[0, 1, 2, 3].slice(0, n).map(k => `{ k: ['dew', 'pod', 'tuft', 'charge'][${k}], x: S.exp.patch.x - 4 - ${k}, y: S.exp.patch.y }`).join(", ")}];`;
  p.run(items(1)); assert.equal(p.run("placeLine(curLay(), S.exp.patch)"), "explored · a full cup west");
  p.run(items(2)); assert.equal(p.run("placeLine(curLay(), S.exp.patch)"), "explored · a full cup west · 1 more to take");
  p.run(items(4)); assert.equal(p.run("placeLine(curLay(), S.exp.patch)"), "explored · a full cup west · 3 more to take");
  assert.equal(p.run("placeLine(curLay(), S.exp.patch, true)"), "explored · 4 to take", "the short form keeps the count");
  p.run("leftItems = () => [];"); assert.equal(p.run("placeLine(curLay(), S.exp.patch)"), "explored · nothing left to take");
});

test("fruit in hand: ✓ presses only on a stone, a rock or a tree; anything else that blocks is dimmed and spends nothing; a free tile puts it down", () => {
  const p = inPlace();
  p.run("S.exp.carry = 'fruit'; S.exp.cargo.s = 0; isSeen = () => true; stoneSeen = () => true; stormCharge = () => 0; stoneWarm = () => false; occupant = () => globalThis.OCC; curLay().press = null; globalThis.OCC = null;");
  const lab = () => p.run("(() => { const a = patchAction(); return { label: a.label, dim: !!a.dim }; })()");
  const act = () => ({ label: lab().label, dim: lab().dim });   // the page runs in another realm: copy the plain object over
  const ess = () => p.run("S.exp.cargo.s"), acts = () => p.run("S.exp.actions");
  assert.equal(p.run("SIGN_LINE.fruit"), "Feed · press on stone or tree");
  assert.deepEqual(act(), { label: "Put down the fruit", dim: false }, "a free tile: put it down");
  // a plain storm stone: press, +2 Essence, one action
  p.run("globalThis.OCC = { type: 'feat', f: { kind: 'k', id: 'kx', x: 3, y: 3 } };");
  assert.deepEqual(act(), { label: "Press fruit on the stone", dim: false });
  const a0 = acts(); p.run("patchAction().run()");
  assert.equal(ess(), 2); assert.equal(acts(), a0 + 1); assert.equal(p.run("S.exp.carry"), null, "the fruit is spent");
  // a charged stone gives its charge first
  p.run("S.exp.carry = 'fruit'; stormCharge = () => 1;");
  assert.equal(act().label, "Take the charge");
  p.run("stormCharge = () => 0;");
  // a trunk: the tree takes the press
  p.run("globalThis.OCC = { type: 'tile', t: T.TRUNK };");
  assert.deepEqual(act(), { label: "Press fruit on the tree", dim: false });
  // a cliff face is stone; rock that is not in the press mask (a bush, a thicket) is dimmed and does nothing
  p.run("globalThis.OCC = { type: 'tile', t: T.FACE };"); assert.equal(act().label, "Press fruit on the stone");
  p.run("globalThis.OCC = { type: 'tile', t: T.ROCK };");
  assert.deepEqual(act(), { label: "Press on a stone or tree", dim: true });
  const e1 = ess(), a1 = acts(); p.run("patchAction().run()");
  assert.equal(ess(), e1); assert.equal(acts(), a1, "no action spent"); assert.equal(p.run("S.exp.carry"), "fruit", "the fruit stays in hand");
  assert.equal(p.run("FX.notes.some(n => n.text === 'Press fruit on a stone or tree · or put it down')"), true, "the bump line");
  // the mask names the rest: a boulder tile is stone, a tree prop's trunk is a tree, T.ROCK itself says nothing
  p.run("(() => { const f = frontOf(S.exp.patch), lay = curLay(); lay.press = new Uint8Array(lay.w * lay.h); lay.press[f.y * lay.w + f.x] = 1; })()");
  assert.equal(act().label, "Press fruit on the stone");
  p.run("(() => { const f = frontOf(S.exp.patch), lay = curLay(); lay.press[f.y * lay.w + f.x] = 2; })()");
  assert.equal(act().label, "Press fruit on the tree");
});

test("finds: fruit and an unlit beacon are not takes; a place with a full cup reads 1 to take, and is done once the cup is taken", () => {
  const p = inPlace(); p.run("FX.hintNote = null; exploreHere(); S.pods = S.pods.filter(q => q.k !== S.exp.patch.key);");
  const at = (k, dx) => `{ k: '${k}', x: S.exp.patch.x - ${dx}, y: S.exp.patch.y }`;
  p.run(`leftItemsAll = () => [${at('fruit', 3)}, ${at('fruit', 4)}, ${at('beacon', 5)}, ${at('dew', 6)}];`);
  assert.equal(p.run("placeLine(curLay(), S.exp.patch)"), "explored · a full cup west", "only the cup counts");
  assert.equal(p.run("leftTotal(curLay().cell)"), 1);
  assert.equal(p.run("doneEmpty()"), false);
  p.run(`leftItemsAll = () => [${at('fruit', 3)}, ${at('beacon', 5)}];`);
  assert.equal(p.run("leftTotal(curLay().cell)"), 0);
  assert.equal(p.run("placeLine(curLay(), S.exp.patch)"), "explored · nothing left to take");
  assert.equal(p.run("doneEmpty()"), true);
});

// lock-playtest-world (owner 2026-11-10 20:18): the playtest seed list, the land version on the save, the three notice slots.
test("a new world takes its seed from the playtest list only, and the list is made on this build's land", () => {
  assert.ok(PLAYTEST_SEEDS.length >= 1);
  assert.equal(PLAYTEST_REALM_REV, REALM_REV, "src/data/playtest-seeds.mjs is made again (tools/playtest-world-check.mjs --list) when REALM_REV changes");
  assert.equal(PLAYTEST_BIOME_V, R.REALM_BIOME_V);
  const p = page({});
  for (let i = 0; i < 6; i++) assert.ok(PLAYTEST_SEEDS.includes(p.run("randomSeed()")), "randomSeed is a seed of the list");
  p.run("newWorld(null)"); assert.ok(PLAYTEST_SEEDS.includes(p.run("S.seed")), "a new realm asked for no seed takes one of the list");
});

test("the save records the land it was made on (REALM_REV, biomeV) with the seed; a save of another land says landChanged and keeps its number", () => {
  const p = page({}); p.run(`newWorld(${PLAYTEST_SEEDS[0]})`);
  const sv = JSON.parse(p.store[p.KEY]);
  assert.deepEqual([sv.seed, sv.realmRev, sv.biomeV], [PLAYTEST_SEEDS[0], REALM_REV, R.REALM_BIOME_V]);
  assert.equal(p.run("!!NOTE.flags.landChanged"), false);
  const again = rev => { const o = { ...sv }; if (rev === undefined) delete o.realmRev; else o.realmRev = rev; const q = page({ ...p.store, [p.KEY]: JSON.stringify(o) }); return { flag: q.run("!!NOTE.flags.landChanged"), rev: q.run("S.realmRev"), ok: q.run("load()") === true }; };
  assert.deepEqual(again(REALM_REV), { flag: false, rev: REALM_REV, ok: true }, "the same land loads quietly");
  assert.deepEqual(again(REALM_REV - 1), { flag: true, rev: REALM_REV - 1, ok: true }, "another land: the line, and the save keeps the number it was made on");
  assert.deepEqual(again(undefined), { flag: false, rev: REALM_REV, ok: true }, "a save from before the freeze holds the land of this one");
});

test("a save that cannot be written shows the saveFailed slot until a save works again", () => {
  const p = page({}); p.run(`newWorld(${PLAYTEST_SEEDS[0]})`);
  assert.equal(p.run("!!NOTE.flags.saveFailed"), false);
  const set = p.ctx.localStorage.setItem; p.ctx.localStorage.setItem = () => { throw new Error("QuotaExceededError"); };
  p.run("save()"); assert.equal(p.run("NOTE.flags.saveFailed"), true, "storage full: the slot holds");
  p.run("save()"); assert.equal(p.run("NOTE.flags.saveFailed"), true, "and keeps holding while saves fail");
  p.ctx.localStorage.setItem = set;
  p.run("save()"); assert.equal(p.run("NOTE.flags.saveFailed"), false, "a save that works takes the line away");
  assert.deepEqual(Object.keys(WORDS.notice).sort(), ["landChanged", "pageBroke", "saveFailed"], "the three slots are named in the words file");
});
