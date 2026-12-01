// Records a step 2 replay on the reference: step 1c's fixture (one place, the veil on, only its bush kept, no creatures or pods) with the day running: nothing pins the light.
// The keys go through the page's own act(). After each press it records what 1c recorded and the day's numbers: the light spent, the part of day, the light level the clock gives the place, the days passed.
// usage: node parity/record-ref-2.mjs <seed> <cell> <keys: comma separated | random:<n>:<rng>> <out.json> [spent at the start]
import { writeFileSync } from 'node:fs';
import { makePage, REF_TREE } from './ref-plain.mjs';

const [seed_arg, cell_arg, keys_arg, out, spent_arg] = process.argv.slice(2);
const seed = Number(seed_arg);
const cell = Number(cell_arg);
const spent0 = Number(spent_arg || 0);

function make_keys(spec) {
  if (spec.startsWith('loop:')) {   // a square walked round and round with a Call at two corners: it stays in the middle of the place, so no press reaches the edge
    const round = 'up,up,up,call,right,right,right,down,down,down,call,left,left,left'.split(',');
    const keys = [];
    for (let i = 0; i < Number(spec.slice(5)); i++) keys.push(round[i % round.length]);
    return keys;
  }
  if (!spec.startsWith('random:')) return spec.split(',');
  const [, n, rng0] = spec.split(':');
  let rng = Number(rng0) >>> 0;
  const next = () => { rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0; return rng / 4294967296; };
  const dirs = ['up', 'down', 'left', 'right'];
  const keys = []; let d = 0;
  for (let i = 0; i < Number(n); i++) {
    const r = next();
    if (r < 0.06) keys.push('call');
    else { if (next() < 0.3) d = Math.floor(next() * 4); keys.push(dirs[d]); }
  }
  return keys;
}
const keys = make_keys(keys_arg);

const p = makePage({ console: 'silent' });
p.run(`newWorld(${seed}); startExpedition('weather', ${cell}); S.exp.storm = null; S.exp.hadStorm = false; enterPatch(); S.exp.fog = null; S.exp.storm = null;`);
const FIXTURE = `{ const lay = curLay(); lay.feats.splice(0, lay.feats.length, ...lay.feats.filter((f) => f.kind === 'b')); S.pods.length = 0; S.cr.length = 0; curLive().cr.length = 0; indexCreatures(); if (RT.view && endView) endView(); RT.view = null; }`;
p.run(`S.day.spent = ${spent0}; ${FIXTURE}`);

const look = () => JSON.parse(p.run(`JSON.stringify((() => {
  const P = S.exp.patch, lay = curLay(), L = lineFor();
  const first = (c) => String(Array.isArray(c) ? c[0] : c || '').replace(/\\x01/g, '');
  const rows = (S.seen.tile[P.key] || []).slice();
  const bush = lay.feats.find((f) => f.kind === 'b');
  return { key: P.key, x: P.x, y: P.y, dir: P.dir, why: STEP_WHY, rows, walked: !!S.seen.walked[lay.cell], carry: S.exp.carry || '', bare: bush ? !!fs(P.key, bush.id).bare : null,
    ok: L.ok, mid: first(L.ctx), back: L.back, msg: FX.msg || '', calls: S.exp.stats.calls || 0, spent: S.day.spent, part: partOfDay(S.day.spent), level: clockLevel(lay), days: S.exp.nights || 0, others: curLive().cr.length + S.cr.length + S.pods.length };
})())`));

const start = look();
if (Number(start.key) !== cell) throw new Error('the page stands in place ' + start.key + ', not ' + cell);
const steps = [];
let before = start;
for (const key of keys) {
  const snap = p.run('JSON.stringify({ seen: S.seen, day: S.day, cells: S.cells, turn: S.turn, nights: S.exp.nights || 0, lastEntered: S.lastEntered || null })');
  p.key(key);
  let s = look();
  if (s.key !== before.key) {   // an open edge crossed into the next place: crossing is step 3's. Back to the tile pressed from with the record as it was (seen, the day, the bushes, the turn), and the press recorded as an edge refusal
    p.run(`{ const o = JSON.parse(${JSON.stringify(snap)}); S.seen = o.seen; S.day = o.day; S.cells = o.cells; S.turn = o.turn; S.exp.nights = o.nights; S.lastEntered = o.lastEntered; S.exp.pos = ${before.key}; enterPatch(); S.exp.patch.x = ${before.x}; S.exp.patch.y = ${before.y}; S.exp.patch.dir = ${JSON.stringify(before.dir)}; S.exp.fog = null; S.exp.storm = null; ${FIXTURE} S.seen = JSON.parse(${JSON.stringify(snap)}).seen; }`);   // a fresh copy: entering the place lifts into the record it finds
    s = { ...look(), why: 'edge' };
  }
  steps.push({ key, x: s.x, y: s.y, dir: s.dir, why: s.why, rows: s.rows, walked: s.walked, carry: s.carry, bare: s.bare, ok: s.ok, mid: s.mid, back: s.back, msg: s.msg, calls: s.calls, spent: s.spent, part: s.part, level: s.level, days: s.days, others: s.others });
  before = s;
}
const doc = { about: 'a step 2 replay recorded on the reference game (commit f901589fb) through its own act(), the day running', seed, cell, start: { x: start.x, y: start.y, dir: start.dir, rows: start.rows, ok: start.ok, mid: start.mid, msg: start.msg, spent: start.spent }, presses: keys.length, steps };
writeFileSync(out, JSON.stringify(doc));
const last = steps[steps.length - 1];
console.log(JSON.stringify({ out, presses: keys.length, start: [start.x, start.y], final: [last.x, last.y], spent: last.spent, days: last.days }));
void REF_TREE;
