// Records a step 5 replay on the reference: a place with only its wild Loikas and its bushes (no pods, no other kind, the cell's other set pieces taken out, as 1c and 2 took them), the day running.
// The fixture is set before the place is entered, so the Loikas are made and placed with the place as the reference's page would have it: the haunts, the sites and the first positions are the reference's own.
// The keys go through the page's own act(). After each press it records the pawn, the clock and, for each Loika, where she stands and what she is doing (state, ease, gone, habit), so a check can tell a routine step from one
// that hearing, a habit or a bolt took (those are later steps').
// usage: node parity/record-ref-5.mjs <seed> <cell> <keys: comma separated | loop:<n> | walk:<n>:<rng>> <out.json> [spent at the start]
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const REF_TREE = process.env.REF_TREE || join(HERE, '..', '.scratch', 'refx');
const { makePage } = await import(pathToFileURL(join(REF_TREE, 'prototypes/exploration/tests/page-harness.mjs')).href);

const [seed_arg, cell_arg, keys_arg, out, spent_arg] = process.argv.slice(2);
const seed = Number(seed_arg);
const cell = Number(cell_arg);
const spent0 = Number(spent_arg || 0);
const DIRV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

const p = makePage({ console: 'silent' });
p.run(`newWorld(${seed}); startExpedition('weather', ${cell}); S.exp.storm = null; S.exp.hadStorm = false;`);
p.run(`{ const lay = layout(String(${cell})); lay.feats.splice(0, lay.feats.length, ...lay.feats.filter((f) => f.kind === 'b')); S.pods.length = 0; S.cr.splice(0, S.cr.length, ...S.cr.filter((w) => w.c === ${cell} && w.sp === 0)); indexCreatures(); }`);
p.run(`S.day.spent = ${spent0}; enterPatch(); S.exp.fog = null; S.exp.storm = null;`);
// STIR=off switches off the reference's idle stir (a Loika in sight moves a tile off her haunt and back by chance: stirStep, tied to her hearing, the wild ones alive of step 10), so the routine's own steps stand alone.
if (process.env.STIR === 'off') p.run('stirStep = function () {};');
for (const fn of (process.env.NOOP || '').split(',').filter(Boolean)) p.run(`${fn} = function () {};`);   // a probe's switch: any other page function made a no-op, to see which one moves a Loika

const look = () => JSON.parse(p.run(`JSON.stringify((() => {
  const P = S.exp.patch, lay = curLay();
  return { key: P.key, x: P.x, y: P.y, dir: P.dir, why: STEP_WHY, msg: FX.msg || '', w: lay.w, h: lay.h, spent: S.day.spent, part: partOfDay(S.day.spent), days: S.exp.nights || 0, turn: S.turn, actions: S.exp.actions,
    cr: curLive().cr.map((c) => ({ id: c.id, x: c.x, y: c.y, st: c.st, ease: c.ease | 0, hide: c.hide | 0, gone: c.gone ? 1 : 0, hb: c.hb ? 1 : 0, visit: c.visit ? 1 : 0, visitor: c.visitor ? 1 : 0, held: c.held | 0, face: c.face,
      go: c.ind && c.ind.go ? { part: c.ind.go.part, t: c.ind.go.t ? [c.ind.go.t.x, c.ind.go.t.y] : null } : null, hs: c.ind ? ['water', 'grass', 'third', 'bed'].map((k) => c.ind.hs[k] ? [c.ind.hs[k].x, c.ind.hs[k].y] : null) : null })) };
})())`));

const start = look();
if (Number(start.key) !== cell) throw new Error('the page stands in place ' + start.key + ', not ' + cell);

// The keys: a list, a square walked round and round, or a random walk that never presses off the place's edge or a Call (a Call startles the Loikas: her hearing is a later step's).
function next_key(spec, i, s, rng) {
  if (spec.startsWith('loop:')) return 'up,up,up,right,right,right,down,down,down,left,left,left'.split(',')[i % 12];
  if (spec.startsWith('walk:')) {
    const dirs = Object.keys(DIRV).filter((d) => { const x = s.x + DIRV[d][0], y = s.y + DIRV[d][1]; return x >= 1 && y >= 1 && x < s.w - 1 && y < s.h - 1; });
    rng.dir = rng.next() < 0.3 || !dirs.includes(rng.dir) ? dirs[Math.floor(rng.next() * dirs.length)] : rng.dir;
    return rng.dir;
  }
  return spec.split(',')[i];
}
const count = keys_arg.startsWith('loop:') ? Number(keys_arg.slice(5)) : keys_arg.startsWith('walk:') ? Number(keys_arg.split(':')[1]) : keys_arg.split(',').length;
let seed_rng = keys_arg.startsWith('walk:') ? Number(keys_arg.split(':')[2]) >>> 0 : 0;
const rng = { dir: 'up', next: () => { seed_rng = (Math.imul(seed_rng, 1664525) + 1013904223) >>> 0; return seed_rng / 4294967296; } };

const steps = [];
const keys = [];
let before = start;
for (let i = 0; i < count; i++) {
  const key = next_key(keys_arg, i, before, rng);
  p.key(key);
  const s = look();
  if (s.key !== before.key) throw new Error('the press ' + key + ' left the place at press ' + (i + 1));
  keys.push(key);
  steps.push({ key, x: s.x, y: s.y, dir: s.dir, why: s.why, msg: s.msg, spent: s.spent, part: s.part, days: s.days, turn: s.turn, actions: s.actions, cr: s.cr });
  before = s;
}
const doc = { about: 'a step 5 replay recorded on the reference game (commit f901589fb) through its own act(): the cell\'s wild Loikas and its bushes, the day running', seed, cell, keys, start: { x: start.x, y: start.y, dir: start.dir, spent: start.spent, actions: start.actions, turn: start.turn, cr: start.cr }, presses: keys.length, steps };
writeFileSync(out, JSON.stringify(doc));
const last = steps[steps.length - 1];
console.log(JSON.stringify({ out, presses: keys.length, final: [last.x, last.y], spent: last.spent, days: last.days }));
