// Records a step 7 replay on the reference: a fresh game on a seed, set out from one start cell, the keys pressed through the page's own act() (the check button on the maps, walks, Calls, the edge steps that cross
// into the next place, a slab's push and a pod's take), then the end of the expedition by the page's own menu: back opens it, the End expedition row, ✓ in the Case (the tally and the seal's preview), ✓ again (the
// crate sealed into the Bay, or why not). After the walk it records what End will do and what the tally counts, how the tally counts up in time, and after the end the report, the Bay, the hold and the number.
// The fixture is step 4's: the places keep only their bushes and slabs, no creatures, no pods lying about, the day put back to the start of the morning before each press.
// The keys: up, down, left, right, call, confirm; edge:<dir> walks to the nearest tile that crosses toward <dir> and presses it; slab:<id> walks to the tile behind the slab, Calls, faces it and pushes it one tile.
// Options (after the out file), comma separated:
//   e=,d=,s=   what is put in the hold just before the end   samples=N   N tufts in the satchel   bay=N   N crates already sealed (numbered 1 to N)
// usage: node parity/record-ref-7.mjs <seed> <start cell> <keys: comma separated> <chain: comma separated cells the rewrite has> <out.json> [options]
import { writeFileSync } from 'node:fs';
import { makePage } from './ref-plain.mjs';
import { record_end, inject_hold } from './ref-end.mjs';

const [seed_arg, start_arg, keys_arg, chain_arg, out, opt_arg] = process.argv.slice(2);
const seed = Number(seed_arg);
const start = Number(start_arg);
const chain = chain_arg.split(',').map(Number);
const opts = {};
for (const part of (opt_arg || '').split(',').filter(Boolean)) { const [k, v] = part.split('='); opts[k] = v === undefined ? 1 : Number(v); }
const DIRS = ['up', 'down', 'left', 'right'];

const p = makePage({ console: 'silent' });
p.run(`{ const fresh = freshLayout; freshLayout = (k) => { const l = fresh(k); l.feats = l.feats.filter((f) => f.kind === 'b' || f.kind === 's'); return l; }; }`);
p.run(`newWorld(${seed}); S.pods.length = 0; S.cr.length = 0; indexCreatures();`);
p.run(`S.phase = 'place'; S.ui.type = 'weather'; S.ui.cur = ${start}; S.day.spent = DAY.parts[0][1] + 1;`);
for (let k = 1; k <= (opts.bay || 0); k++) p.run(`S.bay.push({ id: 'pre${k}', n: ${k}, turn: 0, at: 0, e: ${k}, d: 0, s: 1, pods: [], met: [], explored: 0, of: 0, lines: [], world: { v: 1, turn: 0, ev: [] } }); S.expN = ${(opts.bay || 0) + 1};`);
p.run(`startExpedition('weather', ${start}); S.exp.storm = null; S.exp.hadStorm = false; S.exp.fog = null; S.pods.length = 0; S.cr.length = 0; indexCreatures();`);
const J = (src) => JSON.parse(p.run(`JSON.stringify(${src})`));

// In the page: the nearest tile (by steps, as the page walks: tiles that walk, no feature in the way, no rim line) where goal(x, y, lay) holds, as key names; null when there is none.
const PAGE_ROUTE = `const route = (goal) => {
  const P = S.exp.patch, lay = layout(P.key), dirs = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const taken = new Set(lay.feats.map((f) => f.y * lay.w + f.x));
  const walkable = (x, y) => x >= 0 && y >= 0 && x < lay.w && y < lay.h && !T_BLOCK[lay.tiles[y * lay.w + x]] && !taken.has(y * lay.w + x);
  const at = (x, y) => y * lay.w + x, seen = new Map([[at(P.x, P.y), null]]), queue = [[P.x, P.y]];
  while (queue.length) { const [x, y] = queue.shift();
    if (goal(x, y, lay)) { const path = []; let c = at(x, y); while (seen.get(c)) { path.push(seen.get(c)[1]); c = seen.get(c)[0]; } return path.reverse(); }
    for (const n of Object.keys(dirs)) { const [dx, dy] = dirs[n], X = x + dx, Y = y + dy; if (!walkable(X, Y) || seen.has(at(X, Y)) || rimRefuses(lay, x, y, X, Y)) continue; seen.set(at(X, Y), [at(x, y), n]); queue.push([X, Y]); } }
  return null; };`;
const edge_route = (dir) => J(`(() => { ${PAGE_ROUTE} const [ex, ey] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[${JSON.stringify(dir)}];
  return route((x, y, lay) => x + ex < 0 || y + ey < 0 || x + ex >= lay.w || y + ey >= lay.h); })()`);

// A slab's push, planned on the page's layout: the keys that walk to the tile behind it, the Call that lifts the veil there, the way it faces and the check button, for the push the free line allows.
const slab_keys = (id) => J(`(() => { ${PAGE_ROUTE}
  const P = S.exp.patch, lay = layout(P.key), slab = lay.feats.find((f) => f.id === ${JSON.stringify(id)}), dirs = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const taken = new Set(lay.feats.map((f) => f.y * lay.w + f.x));
  const free = (x, y) => x >= 1 && y >= 1 && x < lay.w - 1 && y < lay.h - 1 && !T_BLOCK[lay.tiles[y * lay.w + x]] && !taken.has(y * lay.w + x);
  let best = null;
  for (const name of Object.keys(dirs)) { const [dx, dy] = dirs[name], sx = slab.x - dx, sy = slab.y - dy;
    if (!free(slab.x + dx, slab.y + dy) || !free(sx, sy)) continue;
    const r = route((x, y) => x === sx && y === sy); if (r && (!best || r.length < best.r.length)) best = { name, r }; }
  return best && [...best.r, 'call', best.name, 'confirm']; })()`);

const where = () => J(`({ phase: S.phase, pos: S.exp ? S.exp.pos : -1, place: S.exp && S.exp.patch ? S.exp.patch.key : null })`);
const steps = [];
const press = (key) => {
  p.run('S.day.spent = DAY.parts[0][1] + 1;');
  p.key(key);
  const w = where();
  steps.push({ key, phase: w.phase, pos: w.pos });
};

for (const token of keys_arg.split(',').filter(Boolean)) {
  if (token.startsWith('edge:')) {
    const path = edge_route(token.slice(5));
    if (!path) throw new Error('no way to the edge ' + token);
    for (const k of path) press(k);
    press(token.slice(5));
  } else if (token.startsWith('slab:')) {
    const keys = slab_keys(token.slice(5));
    if (!keys) throw new Error('no way to push ' + token);
    for (const k of keys) press(k);
  } else press(token);
}

// what is put in the hold just before the end, then the end by the page's own menu
const inject = { e: opts.e || 0, d: opts.d || 0, s: opts.s || 0, samples: opts.samples || 0 };
inject_hold(p, start, inject);
const end = record_end(p);
// again=1: a second expedition from the same start, in the same morning, ended at once: its crate says it was the day's second end (trip 1)
let end2 = null;
if (opts.again) {
  p.run(`S.day.spent = DAY.parts[0][1] + 1; startExpedition('weather', ${start}); S.exp.storm = null; S.exp.hadStorm = false; S.exp.fog = null; S.pods.length = 0; S.cr.length = 0; indexCreatures(); enterPatch(); S.day.spent = DAY.parts[0][1] + 1;`);
  inject_hold(p, start, { e: 1, d: 0, s: 0, samples: 0 });
  end2 = record_end(p);
  end2.inject = { e: 1, d: 0, s: 0 };
}
const doc = { ...(end2 ? { end2 } : {}), about: 'a step 7 replay recorded on the reference game (commit f901589fb) through its own act()', seed, start, chain, options: opts, inject, keys: steps.map((s) => s.key), steps, end };
writeFileSync(out, JSON.stringify(doc));
console.log(JSON.stringify({ out, presses: steps.length, can: end.can, branch: end.branch, tally: end.tally, after: end.after_phase, bay: end.bay && end.bay.length, report: end.report && { n: end.report.n, places: end.report.places, days: end.report.days } }));
