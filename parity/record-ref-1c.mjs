// Records a step 1c replay on the reference: a fresh game on a seed, the explorer in one place with the veil on and its one bush kept (the other finds taken out),
// the keys pressed through the page's own act() (walk, call, confirm). After each press it records what the page holds: the tile and reason, the seen rows, the fruit,
// the explored flag, the bottom line's check label and middle, and the message box.
// usage: node parity/record-ref-1c.mjs <seed> <cell> <keys: comma separated | random:<n>:<rng>> <out.json>
import { writeFileSync } from 'node:fs';
import { makePage, REF_TREE } from './ref-plain.mjs';

const [seed_arg, cell_arg, keys_arg, out] = process.argv.slice(2);
const seed = Number(seed_arg);
const cell = Number(cell_arg);

function make_keys(spec) {
  if (!spec.startsWith('random:')) return spec.split(',');
  const [, n, rng0] = spec.split(':');
  let rng = Number(rng0) >>> 0;
  const next = () => { rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0; return rng / 4294967296; };
  const dirs = ['up', 'down', 'left', 'right'];
  const keys = []; let d = 0;
  for (let i = 0; i < Number(n); i++) {
    const r = next();
    // walks and Calls only: the check button on a tile with nothing to take is the reference's Wait or Turn, which are later steps' (the scripted replay presses it at the bush)
    if (r < 0.06) keys.push('call');
    else { if (next() < 0.3) d = Math.floor(next() * 4); keys.push(dirs[d]); }
  }
  return keys;
}
const keys = make_keys(keys_arg);

const p = makePage({ console: 'silent' });
p.run(`newWorld(${seed}); startExpedition('weather', ${cell}); S.exp.storm = null; S.exp.hadStorm = false; enterPatch(); S.exp.fog = null; S.exp.storm = null;`);
// the fixture: no creatures, no pods, the day pinned at the start of the morning, and only the bush of the place's finds
const FIXTURE = `{ const lay = curLay(); lay.feats.splice(0, lay.feats.length, ...lay.feats.filter((f) => f.kind === 'b')); S.pods.length = 0; S.cr.length = 0; curLive().cr.length = 0; indexCreatures(); if (RT.view && endView) endView(); RT.view = null; }`;
p.run(`S.day.spent = DAY.parts[0][1] + 1; ${FIXTURE}`);

const look = () => JSON.parse(p.run(`JSON.stringify((() => {
  const P = S.exp.patch, lay = curLay(), L = lineFor();
  const first = (c) => String(Array.isArray(c) ? c[0] : c || '').replace(/\\x01/g, '');
  const rows = (S.seen.tile[P.key] || []).slice();
  const bush = lay.feats.find((f) => f.kind === 'b');
  return { key: P.key, x: P.x, y: P.y, dir: P.dir, why: STEP_WHY, rows, walked: !!S.seen.walked[lay.cell], carry: S.exp.carry || '', bare: bush ? !!fs(P.key, bush.id).bare : null,
    ok: L.ok, mid: first(L.ctx), back: L.back, msg: FX.msg || '', calls: S.exp.stats.calls || 0, spent: S.day.spent, others: curLive().cr.length + S.cr.length + S.pods.length };
})())`));

const start = look();
if (Number(start.key) !== cell) throw new Error('the page stands in place ' + start.key + ', not ' + cell);
const steps = [];
let before = start;
for (const key of keys) {
  p.run('S.day.spent = DAY.parts[0][1] + 1;');   // the day is step 2's: each press starts in the clear morning, so a Call reaches its full round
  const snap = p.run('JSON.stringify(S.seen)');
  p.key(key);
  let s = look();
  if (s.key !== before.key) {   // an open edge crossed into the next place: crossing is step 3's (it lifts the land across the border too). Back to the tile pressed from with the seen record as it was, the fixture again, and the press recorded as an edge refusal
    p.run(`S.seen = JSON.parse(${JSON.stringify(snap)}); S.exp.pos = ${before.key}; enterPatch(); S.exp.patch.x = ${before.x}; S.exp.patch.y = ${before.y}; S.exp.patch.dir = ${JSON.stringify(before.dir)}; S.exp.fog = null; S.exp.storm = null; ${FIXTURE} S.seen = JSON.parse(${JSON.stringify(snap)});`);
    s = { ...look(), why: 'edge' };
  }
  steps.push({ key, x: s.x, y: s.y, dir: s.dir, why: s.why, rows: s.rows, walked: s.walked, carry: s.carry, bare: s.bare, ok: s.ok, mid: s.mid, back: s.back, msg: s.msg, calls: s.calls, others: s.others });
  before = s;
}
const doc = { about: 'a step 1c replay recorded on the reference game (commit f901589fb) through its own act()', seed, cell, start: { x: start.x, y: start.y, dir: start.dir, rows: start.rows, ok: start.ok, mid: start.mid, msg: start.msg }, presses: keys.length, steps };
writeFileSync(out, JSON.stringify(doc));
console.log(JSON.stringify({ out, presses: keys.length, start: [start.x, start.y], final: [steps[steps.length - 1].x, steps[steps.length - 1].y] }));
void REF_TREE;
