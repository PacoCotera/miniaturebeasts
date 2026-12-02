// Records a replay of the check button's idle acts on the reference (rewrite-acts-1): step 3's recorder (a fresh game on a seed, set out from one start cell, the keys pressed through the page's own act(), the
// places of a chain) with the check button pressed anywhere, so "Keep still", "Face the pod", "Turn <way>" and "Way back" are pressed as well as shown. The fixture is step 3's (no creatures, only the bushes of
// each place's finds, the day put back to the start of the morning before each press) and the warm stones of the reach are taken out too: the rewrite holds no stone to be warm. A pod is laid on a tile by the
// key pod:<dx>:<dy> (a tile of the place he stands in, that many tiles from him), recorded on the next step as `inject`, for the rewrite to lay the same pod. After each press it records what the page holds,
// as step 3 does, and the way he faces (`dir`), the label (`ok`), the light the press cost and the message.
// The keys: up, down, left, right, call, confirm; pick walks to the nearest bush that bears and picks it; night lets the night pass at the next press; edge:<dir> walks to the nearest tile that crosses toward <dir> and presses <dir>; pod:<dx>:<dy>; random:<n>:<rng> is n presses of walks, Calls, check buttons and now and then an edge walk.
// usage: node parity/record-ref-acts.mjs <seed> <start cell> <keys: comma separated> <chain: comma separated cells the rewrite has> <out.json>
import { writeFileSync } from 'node:fs';
import { makePage } from './ref-plain.mjs';

const [seed_arg, start_arg, keys_arg, chain_arg, out] = process.argv.slice(2);
const seed = Number(seed_arg);
const start = Number(start_arg);
const chain = chain_arg.split(',').map(Number);
const DIRS = ['up', 'down', 'left', 'right'];

const p = makePage({ console: 'silent' });
// the fixture: every place the page makes keeps only its bushes
p.run(`{ const fresh = freshLayout; freshLayout = (k) => { const l = fresh(k); l.feats = l.feats.filter((f) => f.kind === 'b'); return l; }; }`);
p.run(`newWorld(${seed}); S.pods.length = 0; S.cr.length = 0; indexCreatures();`);
p.run(`S.phase = 'place'; S.ui.type = 'weather'; S.ui.cur = ${start}; S.day.spent = DAY.parts[0][1] + 1;`);
p.run(`startExpedition('weather', ${start}); S.exp.storm = null; S.exp.hadStorm = false; S.exp.fog = null; S.exp.warm = []; S.pods.length = 0; S.cr.length = 0; indexCreatures();`);

const look = () => JSON.parse(p.run(`JSON.stringify((() => {
  const ex = S.exp, P = ex.patch, L = P ? lineFor() : null;
  const first = (c) => String(Array.isArray(c) ? c[0] : c || '').replace(/\\x01/g, '');
  const lay = P ? layout(P.key) : null;
  const bushes = lay ? lay.feats.filter((f) => f.kind === 'b') : [];
  return { phase: S.phase, pos: ex.pos, place: P ? P.key : null, x: P ? P.x : -1, y: P ? P.y : -1, dir: P ? P.dir : ex.face, why: STEP_WHY, face: ex.face || '',
    rows: P ? (S.seen.tile[P.key] || []).slice() : [], walked: lay ? !!S.seen.walked[lay.cell] : false, carry: ex.carry || '', bare: bushes.map((f) => !!fs(P.key, f.id).bare),
    ok: L ? L.ok : '', mid: L ? first(L.ctx) : '', msg: FX.msg || '', spent: S.day.spent, rev: S.seen.rev.reduce((n, v, i) => n + (v ? 1 : 0), 0), revCells: S.seen.rev.map((v, i) => v ? i : -1).filter((i) => i >= 0),
    been: S.seen.been.map((v, i) => v ? i : -1).filter((i) => i >= 0), crossings: ex.stats.crossings || 0, calls: ex.stats.calls || 0, nights: ex.nights || 0,
    pods: P ? S.pods.filter((q) => q.k === P.key).map((q) => [q.x, q.y]) : [], held: ex.cargo.pods.length };
})())`));

// the route from where he stands to the tile that crosses toward dir (the nearest by steps), as the page walks it: tiles that walk, no bush in the way, no rim line
const route = (dir) => JSON.parse(p.run(`JSON.stringify((() => {
  const P = S.exp.patch, lay = layout(P.key), dirs = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }, names = Object.keys(dirs);
  const bush = new Set(lay.feats.filter((f) => f.kind === 'b').map((f) => f.y * lay.w + f.x));
  const walkable = (x, y) => x >= 0 && y >= 0 && x < lay.w && y < lay.h && !T_BLOCK[lay.tiles[y * lay.w + x]] && !bush.has(y * lay.w + x);
  const at = (x, y) => y * lay.w + x, seen = new Map([[at(P.x, P.y), null]]), queue = [[P.x, P.y]];
  const [ex, ey] = dirs[${JSON.stringify(dir)}];
  while (queue.length) { const [x, y] = queue.shift(); const nx = x + ex, ny = y + ey;
    if (nx < 0 || ny < 0 || nx >= lay.w || ny >= lay.h) { const path = []; let c = at(x, y); while (seen.get(c)) { path.push(seen.get(c)[1]); c = seen.get(c)[0]; } return path.reverse(); }
    for (const n of names) { const [dx, dy] = dirs[n], X = x + dx, Y = y + dy; if (!walkable(X, Y) || seen.has(at(X, Y)) || rimRefuses(lay, x, y, X, Y)) continue; seen.set(at(X, Y), [at(x, y), n]); queue.push([X, Y]); } }
  return null; })())`));

function make_keys(spec) {
  if (spec.includes(',')) return spec.split(',').flatMap((t) => make_keys(t));
  if (!spec.startsWith('random:')) return spec.split(',');
  const [, n, rng0] = spec.split(':');
  let rng = Number(rng0) >>> 0;
  const next = () => { rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0; return rng / 4294967296; };
  const keys = []; let d = 0;
  while (keys.length < Number(n)) {
    const r = next();
    if (r < 0.04) keys.push('call');
    else if (r < 0.08) keys.push('edge:' + DIRS[Math.floor(next() * 4)]);
    else if (r < 0.2) keys.push('confirm');
    else if (r < 0.23) keys.push('pod:' + (Math.floor(next() * 9) - 4) + ':' + (Math.floor(next() * 9) - 4));
    else { if (next() < 0.3) d = Math.floor(next() * 4); keys.push(DIRS[d]); }
  }
  return keys;
}

const steps = [];
let before = look();
const start_look = before;
let skipped = 0;
// a press the rewrite cannot follow: toward a cell beyond the places it holds, from the map or from a place's edge
// A press toward a cell past the Probe's reach is kept: both games refuse it with the range line before they ask whether the land is held (review 1, item 16).
const past_reach = (key) => JSON.parse(p.run(`JSON.stringify((() => { const c = stepCell(S.exp.pos, ${JSON.stringify(key)}); return c >= 0 && !inRange(c); })())`));
const leaves = (key) => {
  if (!DIRS.includes(key)) return false;
  if (before.phase === 'map') return !chain.includes(JSON.parse(p.run(`stepCell(S.exp.pos, ${JSON.stringify(key)})`))) && !past_reach(key);
  if (before.phase !== 'patch') return false;
  const out = JSON.parse(p.run(`JSON.stringify((() => { const P = S.exp.patch, lay = layout(P.key), d = DIRS[${JSON.stringify(key)}]; const x = P.x + d[0], y = P.y + d[1]; return x < 0 || y < 0 || x >= lay.w || y >= lay.h; })())`));
  return out && !chain.includes(JSON.parse(p.run(`stepCell(S.exp.pos, ${JSON.stringify(key)})`))) && !past_reach(key);
};
// The key 'night' puts the day one light short of its end before the next press, which then spends that light and lets the night pass (the day's turn); the step records the spent it began from as `pre`.
let pre_next = null;
// A pod laid on a tile of the place (dx, dy) from him, as a slab's pod lies: a tile that walks, is reachable and has nothing on it. Returns the tile and the pod's ground, or null.
let inject_next = [];
const lay_pod = (dx, dy) => {
  const at = JSON.parse(p.run(`JSON.stringify((() => {
    const P = S.exp.patch; if (!P) return null;
    const lay = layout(P.key), x = P.x + (${dx}), y = P.y + (${dy});
    if (x < 0 || y < 0 || x >= lay.w || y >= lay.h || (${dx} === 0 && ${dy} === 0) || !lay.reach[y * lay.w + x] || T_BLOCK[lay.tiles[y * lay.w + x]] || occupant(P.key, x, y)) return null;
    S.pods.push({ id: 'z' + (S.nextId++), k: P.key, x, y, sp: 0, h: 0, g: groundName(lay.land, lay.cave), how: 'slab' });
    return { cell: Number(P.key), x, y, g: groundName(lay.land, lay.cave) };
  })())`));
  if (at) inject_next.push(at);
};
const press = (key) => {
  if (leaves(key)) { skipped++; return; }
  const pre = pre_next;
  pre_next = null;
  const inject = inject_next;
  inject_next = [];
  p.run(`S.day.spent = ${pre === null ? 'DAY.parts[0][1] + 1' : pre};`);
  const spent0 = p.run('S.day.spent');
  p.run(`STEP_WHY = '';`);
  p.key(key);
  const s = look();
  steps.push({ key, ...s, cost: s.spent - Number(spent0), ...(pre === null ? {} : { pre }), ...(inject.length ? { inject } : {}), before: { phase: before.phase, pos: before.pos, x: before.x, y: before.y } });
  before = s;
};

// The way to a tile beside a bush that bears, and the way to face it from there (the page turns a pawn that is blocked), as the page walks it.
const pick_route = () => JSON.parse(p.run(`JSON.stringify((() => {
  const P = S.exp.patch, lay = layout(P.key), dirs = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }, names = Object.keys(dirs);
  const bush = new Set(lay.feats.filter((f) => f.kind === 'b').map((f) => f.y * lay.w + f.x));
  const fruit = new Set(lay.feats.filter((f) => f.kind === 'b' && !fs(P.key, f.id).bare).map((f) => f.y * lay.w + f.x));
  const walkable = (x, y) => x >= 0 && y >= 0 && x < lay.w && y < lay.h && !T_BLOCK[lay.tiles[y * lay.w + x]] && !bush.has(y * lay.w + x);
  const at = (x, y) => y * lay.w + x, seen = new Map([[at(P.x, P.y), null]]), queue = [[P.x, P.y]];
  while (queue.length) { const [x, y] = queue.shift();
    for (const n of names) { const [dx, dy] = dirs[n]; if (fruit.has(at(x + dx, y + dy))) { const path = []; let c = at(x, y); while (seen.get(c)) { path.push(seen.get(c)[1]); c = seen.get(c)[0]; } return { path: path.reverse(), face: n }; } }
    for (const n of names) { const [dx, dy] = dirs[n], X = x + dx, Y = y + dy; if (!walkable(X, Y) || seen.has(at(X, Y)) || rimRefuses(lay, x, y, X, Y)) continue; seen.set(at(X, Y), [at(x, y), n]); queue.push([X, Y]); } }
  return null; })())`));
const list = make_keys(keys_arg);
let pressed = 0;
for (const key of list) {
  if (key.startsWith('edge:')) {
    if (before.phase !== 'patch') continue;
    const path = route(key.slice(5));
    if (!path) continue;
    for (const k of path) { press(k); pressed++; if (before.phase !== 'patch') break; }
    if (before.phase === 'patch') { press(key.slice(5)); pressed++; }
  } else if (key === 'pick') {   // walk to the nearest bush that bears, face it, press the check button
    if (before.phase !== 'patch') continue;
    const plan = pick_route();
    if (!plan) continue;
    for (const k of plan.path) { press(k); pressed++; }
    press(plan.face); press('confirm'); pressed += 2;
  } else if (key.startsWith('pod:')) { if (before.phase === 'patch') { const [, dx, dy] = key.split(':'); lay_pod(Number(dx), Number(dy)); }
  } else if (key === 'night') pre_next = 599;
  else { press(key); pressed++; }
}
const doc = { about: 'an acts replay (the check button pressed anywhere) recorded on the reference game (commit f901589fb) through its own act()', seed, start, chain, presses: steps.length, skipped_leaving_the_places: skipped, first: start_look, steps };
writeFileSync(out, JSON.stringify(doc));
console.log(JSON.stringify({ out, presses: steps.length, skipped, final: steps.length ? [steps[steps.length - 1].pos, steps[steps.length - 1].x, steps[steps.length - 1].y] : null }));
