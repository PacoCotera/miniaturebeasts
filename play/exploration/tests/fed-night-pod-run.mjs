// loop-fix-nopod-1 (OWNER 2026-11-29 14:2x "test the game, and make sure it's playable. complete the loop."; rule 807, design 0e793f):
// a Loika fed today closes into her pod at nightfall wherever she stands, however far the hero is; only he wakes her (running, a Call in her hearing).
// loop-playthrough-6 break 1 (522x935, fresh): Plover took the fruit, the hero crept about 5 to 9 tiles from her through dusk; his creeping steps were "heard" twice, she bolted (ease 3,
// "went to her next haunt") and at nightfall closeSleepers skipped her (ease >= 1): no pod, dawn "feed her". A fed Loika is not woken by his creeping steps.
//   node --test "prototypes/exploration/tests/fed-night-pod-*.test.mjs"
import { test } from "node:test";
import assert from "node:assert/strict";
import { makePage } from "./page-harness.mjs";

const DIRS = ["left", "up", "right", "down"];
// one world: the first place's first Loika (a kind that eats) is named and fed; the hero stands `far` tiles from her (a free, reachable tile) and creeps about from dusk to nightfall
function play(seed, far) {
  const p = makePage({ store: {}, console: "collect", els: true, canvas: true, raf: "count" });
  // the set-out is made cheap: only the first place is made (the storm, the reveal of its neighbours, the reach and the warm stone are place-making for places this check never walks)
  p.run(`newWorld(${seed}); stormAt = () => null; revealAround = () => {}; chooseWarm = () => {}; setOutReach = (t, c) => ({ pm: partnerMibi(), range: 2, reach: [c] }); startExpedition('weather', G.spawns[0]); S.exp.storm = null; S.exp.hadStorm = false; HUD.ok = true; enterPatch(String(S.exp.pos)); S.phase = 'patch'; S.known = [0]; S.named = {}; S.metIds = []; S.book = []; S.pages = {};`);
  const ready = p.run(`(() => { const lay = curLay(), P = S.exp.patch, live = curLive(), c = live.cr.find(q => q.ind && spOf(q.sp).eats && !q.hide);
    if (!c) return null;
    for (const q of live.cr) if (q !== c) q.hide = 1;
    S.named[c.id] = 'Test'; habDay()['fed:' + c.id] = 1; c.st = 'idle'; c.ease = 0; c.quiet = 0; c.crowd = 0; c.hb = 0; c.gone = null;
    let best = null;   // a free reachable tile at the wanted distance from her (the nearest to it)
    for (let y = 0; y < lay.h; y++) for (let x = 0; x < lay.w; x++) { if (!lay.reach[y * lay.w + x] || T_BLOCK[lay.tiles[y * lay.w + x]] || (x === c.x && y === c.y)) continue; const d = Math.max(Math.abs(x - c.x), Math.abs(y - c.y)); if (!best || Math.abs(d - ${far}) < best.e) best = { x, y, e: Math.abs(d - ${far}) }; }
    if (!best) return null; P.x = best.x; P.y = best.y; S.day.spent = DAY.light - 60; return { id: c.id }; })()`);
  if (!ready) return null;
  let part = p.run("dayPart()"), idle = 0, i = 0;
  while (part !== "night" && i < 400) {
    const before = p.run("S.day.spent"); p.run(`patchStep(${JSON.stringify(DIRS[i++ % 4])}, 'creep')`);
    if (p.run("S.day.spent") === before && ++idle > 3) { p.run("waitTick('patch')"); idle = 0; }
    part = p.run("dayPart()");
  }
  const out = { id: ready.id, part, pod: p.run(`S.pods.some(q => q.how === 'night' && q.loika === '${ready.id}')`), woken: p.run(`(() => { const c = curLive().cr.find(q => q.id === ${ready.id}); return c ? { ease: c.ease | 0, gone: !!c.gone } : null; })()`), errors: p.errors.length };
  return out;
}

// worlds from..to; the hero stands 3, 6 or 9 tiles from her by seed. Returns { played, bad }.
export function checkWorlds(from, to) {
  let played = 0; const bad = [];
  for (let seed = from; seed <= to; seed++) {
    const r = play(seed, [3, 6, 9][seed % 3]); if (!r) continue; played++;
    if (r.errors || r.part !== "night" || !r.pod) bad.push(`seed ${seed}: ${JSON.stringify(r)}`);
  }
  return { played, bad };
}
// the five test files (fed-night-pod-1..5.test.mjs, 40 worlds each, run side by side) call this
export function worldsTest(from, to, minPlayed) {
  test(`every Loika fed today has her pod at nightfall, however far the hero is (worlds ${from}..${to})`, () => {
    const { played, bad } = checkWorlds(from, to);
    console.log(`# fed-night-pod ${from}..${to}: ${played} worlds had a Loika to feed in the first place; ${bad.length} without her pod`);
    assert.ok(played >= minPlayed, `the check covers its worlds (${played} of ${to - from + 1} had a Loika; at least ${minPlayed})`);
    assert.deepEqual(bad, [], "fed Loika without a pod at nightfall:\n" + bad.join("\n"));
  });
}
