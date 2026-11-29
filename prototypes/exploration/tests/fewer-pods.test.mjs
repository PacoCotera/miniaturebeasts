// Fewer shed pods: a plain creature of a known species is ready 1 in 10, one of a species not yet known
// always, a fed or settled one sheds 1 in 2 at its moment, at most one shed an expedition (a returned line's pod apart). The page script runs in a sandbox with the browser stubbed (first-pods.test.mjs's harness).
//   node --test prototypes/exploration/tests/fewer-pods.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { makePage } from "./page-harness.mjs";


const page = (store = {}) => makePage({ store }).run;
const plain = x => JSON.parse(JSON.stringify(x));

// The creatures each open place loads on expedition n, as (species, ready): the expedition's live places are dropped between loads, so each load rolls afresh.
const LOADS = `(n) => { S.exp.n = n; S.exp.live = {}; const out = [];
  for (const c of [...new Set(S.cr.filter(w => !w.cv).map(w => w.c))]) for (const k of ensureLive(String(c)).cr) out.push([k.sp, k.ready]);
  return out; }`;

test("1. plain chance: over 2,000 seeded loads of known species, each species is ready 0.1 ± 0.02", () => {
  const n = [0, 0, 0], ready = [0, 0, 0];
  for (let s = 1; n.some(k => k < 2000) && s < 400; s++) {
    const run = page(); run(`newWorld(${s}); S.known = [0, 1, 2]; startExpedition('weather', G.spawns[0]); S.exp.storm = null; S.exp.hadStorm = false;`);
    const loads = run("(" + LOADS + ")");
    for (let e = 3; e <= 6; e++) for (const [sp, r] of plain(loads(e))) { if (sp < 0 || sp > 2) continue; n[sp]++; if (r) ready[sp]++; }
  }
  for (const sp of [0, 1, 2]) {
    assert.ok(n[sp] >= 2000, `species ${sp}: ${n[sp]} loads`);
    const share = ready[sp] / n[sp]; assert.ok(Math.abs(share - 0.1) <= 0.02, `species ${sp}: ready ${share.toFixed(3)} of ${n[sp]}`);
  }
  console.log(`# loads ${n.join(" / ")}, ready ${ready.map((r, i) => (r / n[i]).toFixed(3)).join(" / ")}`);
});

test("2. never seen: a creature of a species not in S.known is always ready, a known one mostly not", () => {
  let unknown = 0, known = 0, knownReady = 0;
  for (const s of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const run = page(); run(`newWorld(${s}); S.known = [0]; startExpedition('weather', G.spawns[0]); S.exp.storm = null; S.exp.hadStorm = false;`);
    const loads = run("(" + LOADS + ")");
    for (let e = 3; e <= 5; e++) for (const [sp, r] of plain(loads(e))) {
      if (sp === 1 || sp === 2) { unknown++; assert.equal(r, true, `seed ${s}: a never-seen ${sp} is ready`); }
      else if (sp === 0) { known++; if (r) knownReady++; }
    }
  }
  assert.ok(unknown > 100 && known > 50, `${unknown} never seen, ${known} known`);
  assert.ok(knownReady / known < 0.25, "the known species keeps the plain chance");
});

// Inside the first place: the creatures as the page loads them, an X for creatureTick, a creature put at its moment ('full' sheds as a meal).
function inPlace(s, setup = "") {
  const run = page(); run(`newWorld(${s}); S.known = [0, 1, 2]; ${setup} startExpedition('weather', G.spawns[0]); S.exp.storm = null; S.exp.hadStorm = false; enterPatch(); S.exp.n = 5;`);
  run(`globalThis.__X = () => ({ lay: curLay(), live: curLive(), key: S.exp.patch.key, P: S.exp.patch, raining: false, fog: false, strike: null, ring: null, pulse: false, reach: 7, moved: false, noise: 'act', carry: null, ptName: null, away: () => false, pt: null, ptAb: null, ptSp: -1, ptElder: false });
    globalThis.__moment = (c) => { const before = S.exp.stats.sheds; c.st = 'full'; creatureTick(c, __X()); return S.exp.stats.sheds > before; };`);
  return run;
}

test("3. bond: a fed or settled creature sheds at its moment about half the time; one never fed nor settled about 1 in 10", () => {
  let bondN = 0, bondShed = 0, plainN = 0, plainShed = 0;
  for (let s = 1; s <= 12; s++) {
    const run = inPlace(s);
    // every creature of every open place, as known species, on several expeditions: its moment with and without a bond (the cap reset each time)
    const r = plain(run(`(() => { const out = []; for (let n = 5; n <= 8; n++) { S.exp.n = n; S.exp.live = {}; S.exp.momented = {};
      for (const c of [...new Set(S.cr.filter(w => !w.cv).map(w => w.c))]) for (const k of ensureLive(String(c)).cr) { if (k.sp < 0 || k.sp > 2) continue;
        const w = crById.get(k.id), was = w.s;
        S.exp.stats.sheds = 0; const plainOk = shedAllowed({ ...k, st: 'full' }, { live: ensureLive(String(c)) });
        S.exp.momented[k.id + ':' + (k.sp === 1 ? 'settle' : 'eat')] = 1;
        S.exp.stats.sheds = 0; const bondOk = shedAllowed({ ...k, st: 'full' }, { live: ensureLive(String(c)) });
        w.s = was; out.push([plainOk, bondOk]); } } return out; })()`));
    for (const [p, b] of r) { plainN++; bondN++; if (p) plainShed++; if (b) bondShed++; }
  }
  const pb = bondShed / bondN, pp = plainShed / plainN;
  console.log(`# bond ${pb.toFixed(3)} of ${bondN}, plain ${pp.toFixed(3)} of ${plainN}`);
  assert.ok(bondN > 10000);
  // a bond sheds when ready (0.1) or on its 1 in 2 roll: about 0.55
  assert.ok(pb >= 0.47 && pb <= 0.63, `bond ${pb}`);
  assert.ok(pp >= 0.07 && pp <= 0.13, `plain ${pp}`);
  // end to end: a fed creature at its moment sheds, and the line says what it left
  let shown = 0;
  for (let s = 1; s <= 40 && !shown; s++) {
    const run = inPlace(s);
    const got = run(`(() => { for (const c of curLive().cr) { if (c.sp < 0 || c.sp > 2) continue; c.ready = false; S.exp.momented[c.id + ':eat'] = 1;
      if (__moment(c)) return { msg: FX.notes.map(x => x.text).join(' | ') }; } return null; })()`);
    if (got) { shown++; assert.match(got.msg, /left a tuft/); }
  }
  assert.equal(shown, 1, "a fed creature shed in play");
});

test("4. the cap: after one moment's shed a second ready creature sheds nothing; the returned line's pod still arrives", () => {
  let checked = 0;
  for (let s = 1; s <= 40 && checked < 5; s++) {
    // a mibi's line pod is due: the Station's record (its part of the save) says so
    const run = inPlace(s, `S.st = { wid: S.wid, sheds: [{ id: 77, name: 'Dot', sp: 0, species: 'S01', g: 'meadow', due: 0, genome: null, state: 'due' }] };`);
    const r = plain(run(`(() => { const cr = curLive().cr.filter(c => c.sp >= 0 && c.sp <= 2); if (cr.length < 2) return null;
      for (const c of cr) c.ready = true;
      const first = __moment(cr[0]), second = __moment(cr[1]);
      return { first, second, sheds: S.exp.stats.sheds, line: S.pods.filter(p => p.shed === 77).length, moment: S.log.filter(l => /shed a pod \\(/.test(l)).length }; })()`));
    if (!r) continue;
    checked++;
    assert.deepEqual(r, { first: true, second: false, sheds: 1, line: 1, moment: 1 }, `seed ${s}`);
  }
  assert.equal(checked, 5);
});

// Pinned on station-gate before the herd floor: the world vectors of generators 1 and 2 (and the view and atlas cases), without the roster
// column and generator 3 that came after; world.test.mjs runs them, this says the old ones did not change.
const VECTORS_OLD_SHA = "8d879ffaa01534be5c70fc2f0ac1ebfa71923bfe51d2714565ed4882f7132abf";
test("6. the world is unchanged: the vectors of generators 1 and 2 are as they were", () => {
  const v = JSON.parse(readFileSync(new URL("./world-vectors.json", import.meta.url), "utf8"));
  const old = Object.fromEntries(["1", "2"].map(g => [g, { ...v.gens[g], seeds: v.gens[g].seeds.map(({ roster, ...rest }) => rest) }]));
  assert.equal(createHash("sha256").update(JSON.stringify({ ...v, gens: old })).digest("hex"), VECTORS_OLD_SHA);
});
