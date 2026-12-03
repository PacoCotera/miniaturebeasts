// Records a step 4 replay on the reference: a fresh game on a seed, the explorer in one place with the veil on, the place's slabs and bushes kept (its other finds taken out), the keys pressed
// through the page's own act(). After each press it records what the page holds: the tile and reason, the seen rows, the fruit, the check label and middle, the message, and step 4's own:
// the hold (Energy, Data, Essence, the pods in the case), each slab (moved, where, what is left under it) and the pods lying in the place.
// usage: node parity/record-ref-4.mjs <seed> <cell> <parts joined with +: comma separated keys | slab:<id>:<pushes> | goto:<x>:<y> (walk there, Call) | random:<n>:<rng>> <out.json> [x=,y=,e=,d=,s= at the start]
import { writeFileSync } from 'node:fs';
import { makePage } from './ref-plain.mjs';

const [seed_arg, cell_arg, keys_arg, out, start_arg] = process.argv.slice(2);
const seed = Number(seed_arg);
const cell = Number(cell_arg);
const cargo0 = { e: 0, d: 0, s: 0 };
for (const part of (start_arg || '').split(',').filter(Boolean)) { const [k, v] = part.split('='); cargo0[k] = Number(v); }

const p = makePage({ console: 'silent' });
p.run(`newWorld(${seed}); startExpedition('weather', ${cell}); S.exp.storm = null; S.exp.hadStorm = false; enterPatch(); S.exp.fog = null; S.exp.storm = null;`);
const FIXTURE = `{ const lay = curLay(); lay.feats.splice(0, lay.feats.length, ...lay.feats.filter((f) => f.kind === 'b' || f.kind === 's')); S.pods.length = 0; S.cr.length = 0; curLive().cr.length = 0; indexCreatures(); if (RT.view && endView) endView(); RT.view = null; }`;
p.run(`S.day.spent = DAY.parts[0][1] + 1; ${FIXTURE} S.exp.cargo.e = ${cargo0.e}; S.exp.cargo.d = ${cargo0.d}; S.exp.cargo.s = ${cargo0.s};`);
// x=, y= in the start list: the explorer starts on that tile with the veil lifted round it (a place whose entry tile is cut off from its slab by a rim line: how a walk gets in is step 3's)
if (cargo0.x !== undefined) p.run(`{ const P = S.exp.patch; P.x = ${cargo0.x}; P.y = ${cargo0.y}; delete S.seen.tile[P.key]; delete S.seen.walked[curLay().cell]; walkSeen(); }`);

const look = () => JSON.parse(p.run(`JSON.stringify((() => {
  const P = S.exp.patch, lay = curLay(), L = lineFor(), ex = S.exp;
  const first = (c) => String(Array.isArray(c) ? c[0] : c || '').replace(/\\x01/g, '');
  const rows = (S.seen.tile[P.key] || []).slice();
  const bush = lay.feats.find((f) => f.kind === 'b');
  return { key: P.key, x: P.x, y: P.y, dir: P.dir, why: STEP_WHY, rows, walked: !!S.seen.walked[lay.cell], carry: ex.carry || '', bare: bush ? !!fs(P.key, bush.id).bare : null,
    ok: L.ok, mid: first(L.ctx), back: L.back, msg: FX.msg || '', calls: ex.stats.calls || 0, spent: S.day.spent,
    hold: { e: ex.cargo.e, d: ex.cargo.d, s: ex.cargo.s, pods: ex.cargo.pods.map((q) => ({ g: q.g, how: q.how, sp: q.sp })) },
    slabs: lay.feats.filter((f) => f.kind === 's').map((f) => { const st = fs(P.key, f.id); return { id: f.id, under: f.under, moved: st.moved ? 1 : 0, x: st.moved ? st.x : f.x, y: st.moved ? st.y : f.y, left: st.left == null ? -1 : st.left }; }),
    pods: S.pods.filter((q) => q.k === P.key).map((q) => ({ x: q.x, y: q.y, g: q.g, how: q.how, sp: q.sp, h: +!!q.h, out: +!!q.out })),
    others: curLive().cr.length + S.cr.length };
})())`));

const start = look();
if (Number(start.key) !== cell) throw new Error('the page stands in place ' + start.key + ', not ' + cell);

// The page's layout as the planner needs it: the tiles, who can reach which, the rim steps, the slabs and bushes where they lie now, and a route finder over walkable tiles (key names, rim lines respected).
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const RIM_BIT = { up: 0, down: 1, left: 2, right: 3 };   // the page's rim steps, one bit a direction
function page_layout() {
  const lay = JSON.parse(p.run(`JSON.stringify((() => { const l = curLay(); return { w: l.w, h: l.h, tiles: Array.from(l.tiles), reach: Array.from(l.reach), rim: Array.from(l.rimSteps), feats: l.feats.filter((f) => f.kind === 's' || f.kind === 'b').map((f) => ({ id: f.id, kind: f.kind, x: f.x, y: f.y })), blocks: Array.from(T_BLOCK) }; })())`));
  const walkable = (x, y) => x >= 0 && y >= 0 && x < lay.w && y < lay.h && lay.reach[y * lay.w + x] && !lay.blocks[lay.tiles[y * lay.w + x]] && !lay.feats.some((f) => f.x === x && f.y === y);
  const route = (from, to) => {   // breadth-first, as key names; null when there is no way
    const key = (x, y) => y * lay.w + x, prev = new Map([[key(from.x, from.y), null]]), q = [from];
    while (q.length) { const c = q.shift(); if (c.x === to.x && c.y === to.y) break;
      for (const name of Object.keys(DIRS)) { const x = c.x + DIRS[name][0], y = c.y + DIRS[name][1]; if (!walkable(x, y) || prev.has(key(x, y)) || (lay.rim[key(c.x, c.y)] >> RIM_BIT[name]) & 1) continue; prev.set(key(x, y), { c, name }); q.push({ x, y }); } }
    if (prev.get(key(to.x, to.y)) === undefined) return null;
    const keys = [];
    for (let s = prev.get(key(to.x, to.y)); s; s = prev.get(key(s.c.x, s.c.y))) keys.unshift(s.name);
    return keys;
  };
  return { lay, walkable, route };
}

// A walk to a tile and a Call there (a Call in the middle of the place, away from the edges, says what is in sight).
function plan_goto(x, y) {
  const { route } = page_layout();
  const keys = route({ x: before.x, y: before.y }, { x, y });
  if (!keys) throw new Error('no way to ' + x + ',' + y);
  return [...keys, 'call'];
}

// The slab's own pushes, planned on the page's layout: walk to the tile behind the slab (the one that pushes it along the free line), face it, push, step after it and push again.
function plan_slab(id, pushes) {
  const { lay, walkable, route } = page_layout();
  const slab = lay.feats.find((f) => f.id === id);
  const dirs = DIRS;
  const free_line = (name) => { const [dx, dy] = dirs[name]; let n = 0; for (let k = 1; k <= pushes; k++) { const x = slab.x + dx * k, y = slab.y + dy * k; if (x < 1 || y < 1 || x >= lay.w - 1 || y >= lay.h - 1 || lay.blocks[lay.tiles[y * lay.w + x]]) break; n = k; } return n; };
  let best = null;
  for (const name of Object.keys(dirs)) {
    const n = free_line(name); if (n < 1) continue;
    const stand = { x: slab.x - dirs[name][0], y: slab.y - dirs[name][1] };
    if (!walkable(stand.x, stand.y)) continue;
    const r = route({ x: before.x, y: before.y }, stand); if (!r) continue;
    if (!best || r.length < best.r.length) best = { name, n, r };
  }
  if (!best) throw new Error('no way to push slab ' + id);
  const keys = [...best.r, 'call', best.name, 'confirm'];   // a Call beside the slab (the first start is at the place's edge, where a Call lifts the land next door: step 3's)
  for (let k = 1; k < Math.min(best.n, pushes); k++) keys.push(best.name, 'confirm');
  keys.push('call');
  return keys;
}

const parts = keys_arg.split('+');
const steps = [];
let before = start;
const press = (key) => {
  p.run('S.day.spent = DAY.parts[0][1] + 1;');   // the day's light is step 2's: each press starts in the clear morning, and the light it spends is recorded as its cost
  before.spent_pinned = JSON.parse(p.run('S.day.spent'));
  const snap = p.run('JSON.stringify(S.seen)');
  p.key(key);
  let s = look();
  if (s.key !== before.key) {   // an open edge crossed into the next place: crossing is step 3's. Back to the tile pressed from, and the press recorded as an edge refusal
    p.run(`S.seen = JSON.parse(${JSON.stringify(snap)}); S.exp.pos = ${before.key}; enterPatch(); S.exp.patch.x = ${before.x}; S.exp.patch.y = ${before.y}; S.exp.patch.dir = ${JSON.stringify(before.dir)}; S.exp.fog = null; S.exp.storm = null; ${FIXTURE} S.seen = JSON.parse(${JSON.stringify(snap)});`);
    s = { ...look(), why: 'edge' };
  }
  steps.push({ cost: s.spent - before.spent_pinned, key, x: s.x, y: s.y, dir: s.dir, why: s.why, rows: s.rows, walked: s.walked, carry: s.carry, bare: s.bare, ok: s.ok, mid: s.mid, back: s.back, msg: s.msg, calls: s.calls, hold: s.hold, slabs: s.slabs, pods: s.pods, others: s.others });
  before = s;
};
for (const part of parts) {
  if (part.startsWith('goto:')) { const [, gx, gy] = part.split(':'); for (const k of plan_goto(Number(gx), Number(gy))) press(k); }
  else if (part.startsWith('slab:')) { const [, id, pushes] = part.split(':'); for (const k of plan_slab(id, Number(pushes))) press(k); }
  else if (part.startsWith('random:')) {
    const [, n, rng0] = part.split(':');
    let rng = Number(rng0) >>> 0;
    const next = () => { rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0; return rng / 4294967296; };
    const dirs = ['up', 'down', 'left', 'right'];
    let d = 0;
    for (let i = 0; i < Number(n); i++) {
      const r = next();
      // the check button only where the page itself says it does something here (a push or a take): elsewhere it is the reference's Wait or Turn, later steps'
      const label = JSON.parse(p.run('JSON.stringify(lineFor().ok)'));
      const acts = ['Push the slab', 'Pick up the Essence', 'Pick up the find', 'Take the pod', 'Pick up the fruit'];
      if (acts.includes(label) && r < 0.5) press('confirm');
      else if (r < 0.54) press('call');
      else { if (next() < 0.3) d = Math.floor(next() * 4); press(dirs[d]); }
    }
  } else for (const k of part.split(',')) press(k);
}
const doc = { about: 'a step 4 replay recorded on the reference game (commit f901589fb) through its own act()', seed, cell, start: { x: start.x, y: start.y, dir: start.dir, rows: start.rows, ok: start.ok, mid: start.mid, msg: start.msg, hold: start.hold, slabs: start.slabs, pods: start.pods }, presses: steps.length, steps };
writeFileSync(out, JSON.stringify(doc));
const last = steps[steps.length - 1];
console.log(JSON.stringify({ out, presses: steps.length, start: [start.x, start.y], final: [last.x, last.y], hold: last.hold, slabs: last.slabs, pods: last.pods }));
