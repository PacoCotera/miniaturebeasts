// internal issue 197 (owner 2026-12-04: "a fed Loika never turned into a pod during the night"): a Loika fed by hand AFTER nightfall had no clock crossing left to close her pod.
// She now closes into her pod on the night's next light; one not fed stays on her feet, and one fed by day keeps the nightfall rule (fed-night-pod-*.test.mjs).
//   node --test prototypes/exploration/tests/fed-at-night-pod.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { makePage } from "./page-harness.mjs";

// the first place's first Loika that eats is named, the hero stands beside her at `spent` light; `feed` offers the fruit by hand; then one Wait. Returns whether a pod of hers lay there.
function play(seed, spent, feed) {
  const p = makePage({ store: {}, console: "collect", els: true, canvas: true, raf: "count" });
  p.run(`newWorld(${seed}); stormAt = () => null; revealAround = () => {}; chooseWarm = () => {}; setOutReach = (t, c) => ({ pm: partnerMibi(), range: 2, reach: [c] }); startExpedition('weather', G.spawns[0]); S.exp.storm = null; S.exp.hadStorm = false; HUD.ok = true; enterPatch(String(S.exp.pos)); S.phase = 'patch'; S.known = [0]; S.named = {}; S.metIds = []; S.book = []; S.pages = {};`);
  const id = p.run(`(() => { const lay = curLay(), P = S.exp.patch, live = curLive(), c = live.cr.find(q => q.ind && spOf(q.sp).eats && !q.hide);
    if (!c) return null;
    for (const q of live.cr) if (q !== c) q.hide = 1;
    S.named[c.id] = 'Test'; c.st = 'idle'; c.ease = 0; c.quiet = 0; c.crowd = 0; c.hb = 0; c.gone = null;
    let best = null;
    for (let y = 0; y < lay.h; y++) for (let x = 0; x < lay.w; x++) { if (!lay.reach[y * lay.w + x] || T_BLOCK[lay.tiles[y * lay.w + x]] || (x === c.x && y === c.y)) continue; const d = Math.max(Math.abs(x - c.x), Math.abs(y - c.y)); if (!best || Math.abs(d - 1) < best.e) best = { x, y, e: Math.abs(d - 1) }; }
    if (!best) return null; P.x = best.x; P.y = best.y; S.day.spent = ${spent}; S.exp.carry = 'fruit'; return c.id; })()`);
  if (id == null) return null;
  if (feed) p.run(`(() => { const c = curLive().cr.find(q => q.id === ${id}); offer(c); })()`);
  let pod = false;
  for (let i = 0; i < 5; i++) { p.run(`waitTick("patch")`); pod = pod || p.run(`S.pods.some(q => q.how === "night" && q.loika === "${id}")`); }
  return { pod, errors: p.errors.length };
}

test("fed by hand after nightfall: her pod closes in the night; not fed: no pod", () => {
  let played = 0;
  for (let seed = 1; seed <= 12 && played < 3; seed++) {
    const fed = play(seed, 560, true); if (!fed) continue; played++;
    assert.equal(fed.errors, 0); assert.equal(fed.pod, true, `seed ${seed}: fed at night, no pod`);
    const unfed = play(seed, 560, false);
    assert.equal(unfed.errors, 0); assert.equal(unfed.pod, false, `seed ${seed}: never fed, yet a pod`);
  }
  assert.ok(played >= 2, "the check covers its worlds");
});
