// Records a step 6 replay on the reference: a fed day and its night. The explorer picks fruit, feeds a named wild Loika from his hand, lets the day run to dusk and night (her pod closes where she stands),
// takes her up into the case or leaves her on the ground, and goes on through the turn to first light. Every press goes through the page's own act().
// The place keeps its bushes and the Loikas named in LOIKAS (the realm's Loika list stays whole so names are the realm's; the others are put out of the place, in a cave, and out of the turn's roaming).
// After each press it records the pawn and the clock, the message, what the check button says, who is named and fed, the pods lying in the place and in the case (and whose they are), and every Loika's tile and state.
// usage: node parity/record-ref-6.mjs <seed> <cell> <loikas: id,id> <program> <out.json> [spent at the start]
//   program: parts joined with +: keys:<comma list> | pick | feed:<id> | wait:<spent> | takeup:<id> | dawn:<presses> | shuttle:<n> | end[:<e>:<d>:<s>] (step 7: ends the expedition by the page's menu, supplies put in the hold first; the BAY environment variable seals that many crates beforehand)
import { writeFileSync } from 'node:fs';
import { makePage } from './ref-plain.mjs';
import { record_end, inject_hold } from './ref-end.mjs';

const [seed_arg, cell_arg, loikas_arg, program, out, spent_arg] = process.argv.slice(2);
const seed = Number(seed_arg);
const cell = Number(cell_arg);
const keep = loikas_arg.split(',').filter(Boolean).map(Number);
const spent0 = Number(spent_arg || 0);

const p = makePage({ console: 'silent' });
p.run(`newWorld(${seed});`);
for (let k = 1; k <= Number(process.env.BAY || 0); k++) p.run(`S.bay.push({ id: 'pre${k}', n: ${k}, turn: 0, at: 0, e: ${k}, d: 0, s: 1, pods: [], met: [], explored: 0, of: 0, lines: [], world: { v: 1, turn: 0, ev: [] } }); S.expN = ${k + 1};`);
p.run(`startExpedition('weather', ${cell}); S.exp.storm = null; S.exp.hadStorm = false;`);
p.run(`{ const lay = layout(String(${cell})); lay.feats.splice(0, lay.feats.length, ...lay.feats.filter((f) => f.kind === 'b')); S.pods.length = 0;
  for (const w of S.cr) if (w.c !== ${cell} || !${JSON.stringify(keep)}.includes(w.id)) w.cv = 1; indexCreatures(); }`);
p.run(`S.day.spent = ${spent0}; enterPatch(); S.exp.fog = null; S.exp.storm = null;`);
if (process.env.STIR === 'off') p.run('stirStep = function () {};');
for (const fn of (process.env.NOOP || '').split(',').filter(Boolean)) p.run(`${fn} = function () {};`);

const look = () => JSON.parse(p.run(`JSON.stringify((() => {
  const P = S.exp.patch, ex = S.exp, lay = curLay(), L = lineFor();
  return { key: P.key, x: P.x, y: P.y, dir: P.dir, why: STEP_WHY, msg: FX.msg || '', label: String(Array.isArray(L.ok) ? L.ok[0] : L.ok || ''), carry: ex.carry || '', spent: S.day.spent, part: partOfDay(S.day.spent), days: ex.nights || 0, turn: S.turn,
    named: Object.keys(S.named || {}).sort((a, b) => a - b), fed: Object.keys((S.day.hab || {})).filter((k) => k.startsWith('fed:')).map((k) => k.slice(4)).sort((a, b) => a - b),
    pods: S.pods.filter((q) => q.k === P.key).map((q) => ({ id: q.id, x: q.x, y: q.y, how: q.how, g: q.g, loika: q.loika == null ? -1 : Number(q.loika), bx: q.bx == null ? -1 : q.bx, by: q.by == null ? -1 : q.by, h: q.h ? 1 : 0 })),
    cargo: ex.cargo.pods.map((q) => ({ how: q.how || 'ground', g: q.g, loika: q.loika == null ? -1 : Number(q.loika), bx: q.bx == null ? -1 : q.bx, by: q.by == null ? -1 : q.by })),
    swap: S.ui.swap ? 1 : 0, w: lay.w, h: lay.h, hold: ex.hold,
    slept: S.cr.filter((w) => w.slept).map((w) => w.id), cr: curLive().cr.map((c) => ({ id: c.id, x: c.x, y: c.y, st: c.st, ease: c.ease | 0, hide: c.hide | 0, gone: c.gone ? 1 : 0, hb: c.hb ? 1 : 0, face: c.face, eat: c.eat | 0,
      go: c.ind && c.ind.go ? { part: c.ind.go.part, t: c.ind.go.t ? [c.ind.go.t.x, c.ind.go.t.y] : null } : null })) };
})())`));

const start = look();
if (Number(start.key) !== cell) throw new Error('the page stands in place ' + start.key + ', not ' + cell);

const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const RIM_BIT = { up: 0, down: 1, left: 2, right: 3 };
const page_layout = () => JSON.parse(p.run(`JSON.stringify((() => { const l = curLay(); return { w: l.w, h: l.h, tiles: Array.from(l.tiles), reach: Array.from(l.reach), rim: Array.from(l.rimSteps), blocks: Array.from(T_BLOCK),
  feats: l.feats.map((f) => ({ id: f.id, kind: f.kind, x: f.x, y: f.y })), bare: l.feats.filter((f) => f.kind === 'b').map((f) => !!fs(S.exp.patch.key, f.id).bare) }; })())`));
const lay0 = page_layout();

// A route over the ground the explorer walks, as key names, round what stands in the way now (the Loikas, the pods, the bushes).
function route(from, goals, others) {
  const { w, h, tiles, reach, rim, blocks, feats } = lay0;
  const key = (x, y) => y * w + x;
  const taken = new Set([...feats.map((f) => key(f.x, f.y)), ...others.map((o) => key(o.x, o.y))]);
  const walkable = (x, y) => x >= 0 && y >= 0 && x < w && y < h && reach[key(x, y)] && !blocks[tiles[key(x, y)]] && !taken.has(key(x, y));
  const want = new Set(goals.map((g) => key(g.x, g.y)));
  const prev = new Map([[key(from.x, from.y), null]]);
  const q = [from];
  let hit = want.has(key(from.x, from.y)) ? from : null;
  while (q.length && !hit) {
    const c = q.shift();
    for (const name of Object.keys(DIRS)) {
      const x = c.x + DIRS[name][0], y = c.y + DIRS[name][1];
      if (!walkable(x, y) || prev.has(key(x, y)) || (rim[key(c.x, c.y)] >> RIM_BIT[name]) & 1) continue;
      prev.set(key(x, y), { c, name });
      if (want.has(key(x, y))) { hit = { x, y }; break; }
      q.push({ x, y });
    }
  }
  if (!hit) return null;
  const keys = [];
  for (let s = prev.get(key(hit.x, hit.y)); s; s = prev.get(key(s.c.x, s.c.y))) keys.unshift(s.name);
  return keys;
}

const steps = [];
let before = start;
const press = (k) => {
  p.key(k);
  const s = look();
  if (s.key !== before.key) throw new Error('the press ' + k + ' left the place');
  steps.push({ key: k, x: s.x, y: s.y, dir: s.dir, why: s.why, msg: s.msg, label: s.label, carry: s.carry, spent: s.spent, part: s.part, days: s.days, turn: s.turn, named: s.named, fed: s.fed, pods: s.pods, cargo: s.cargo, swap: s.swap, slept: s.slept, cr: s.cr });
  before = s;
  if (steps.length > 3000) throw new Error('too many presses');
  return s;
};

const others_of = (s, except) => [...s.cr.filter((c) => c.id !== except && !c.hide).map((c) => ({ x: c.x, y: c.y })), ...s.pods.map((q) => ({ x: q.x, y: q.y }))];
const facing_of = (s, t) => { const dx = t.x - s.x, dy = t.y - s.y; return Math.abs(dx) + Math.abs(dy) === 1 ? (dx === 1 ? 'right' : dx === -1 ? 'left' : dy === 1 ? 'down' : 'up') : null; };

// Goes to a neighbour tile of a target and faces it; `target(s)` gives the tile now (she moves). Returns when facing it.
function approach(target, except) {
  for (let guard = 0; guard < 200; guard++) {
    const s = before, t = target(s);
    if (!t) throw new Error('the target is gone');
    const face = facing_of(s, t);
    if (face) { if (s.dir !== face) press(face); return; }
    const goals = Object.values(DIRS).map(([dx, dy]) => ({ x: t.x - dx, y: t.y - dy }));
    const r = route({ x: s.x, y: s.y }, goals, others_of(s, except));
    if (!r || !r.length) { press(Object.keys(DIRS)[guard % 4]); continue; }
    press(r[0]);
  }
  throw new Error('could not reach the target');
}

// Light passes by the explorer shuttling between two tiles (creeping, so nothing is heard); a press that is refused costs nothing, so another way is tried.
function shuttle_until(done) {
  const order = ['left', 'right', 'up', 'down'];
  let i = 0;
  for (let guard = 0; guard < 1500 && !done(before); guard++) {
    const at = before.spent;
    const k = order[i % 4];
    const s = press(k);
    if (s.spent === at && s.days === before.days) i += 1;
    else i += (i % 2 === 0 ? 1 : 3);   // a left goes with a right: back where it was
  }
}

let end_rec = null;
let end2_rec = null;
const parts = program.split('+');
for (const part of parts) {
  if (part.startsWith('keys:')) for (const k of part.slice(5).split(',')) press(k);
  else if (part === 'pick') {
    const bushes = JSON.parse(p.run(`JSON.stringify(curLay().feats.filter((f) => f.kind === 'b').map((f) => ({ x: f.x, y: f.y, bare: !!fs(S.exp.patch.key, f.id).bare })))`)).filter((b) => !b.bare);
    if (!bushes.length) throw new Error('no bush with fruit left');
    bushes.sort((a, b) => Math.max(Math.abs(a.x - before.x), Math.abs(a.y - before.y)) - Math.max(Math.abs(b.x - before.x), Math.abs(b.y - before.y)));
    approach(() => bushes[0], -1);
    press('confirm');
  } else if (part.startsWith('feed:')) {
    const id = Number(part.slice(5));
    for (let tries = 0; tries < 60; tries++) {
      approach((s) => s.cr.find((c) => c.id === id), id);
      if (before.label.startsWith('Offer fruit')) { press('confirm'); break; }
      press(['left', 'right'][tries % 2]);   // she is not to be offered to now (a habit, her ears up): light passes
    }
  } else if (part.startsWith('wait:')) {
    const at = Number(part.slice(5));
    shuttle_until((s) => s.spent >= at);
  } else if (part.startsWith('takeup:')) {
    const id = Number(part.slice(7));
    approach((s) => s.pods.find((q) => q.loika === id), -1);
    press('confirm');   // opens the confirm, nothing spent
    press('confirm');   // takes her up
  } else if (part.startsWith('dawn:')) {
    const n = Number(part.slice(5));
    shuttle_until((s) => s.days >= 1);
    const base = steps.length;
    shuttle_until(() => steps.length >= base + n);
  } else if (part.startsWith('shuttle:')) {
    const n = Number(part.slice(8)), base = steps.length;
    shuttle_until(() => steps.length >= base + n);
  } else if (part === 'end' || part.startsWith('end:')) {
    const [, e = 0, d = 0, s = 0] = part.split(':');
    inject_hold(p, cell, { e: Number(e), d: Number(d), s: Number(s), samples: 0 });
    end_rec = record_end(p);
    end_rec.inject = { e: Number(e), d: Number(d), s: Number(s) };
  } else if (part.startsWith('again:')) {   // a second expedition from the same place, in the same day, ended at once: its crate says it was the day's second end (trip 1)
    const [, e = 0, d = 0, s = 0] = part.split(':');
    p.run(`startExpedition('weather', ${cell}); S.exp.storm = null; S.exp.hadStorm = false; S.pods.length = 0; enterPatch(); S.exp.fog = null; S.exp.storm = null;`);
    inject_hold(p, cell, { e: Number(e), d: Number(d), s: Number(s), samples: 0 });
    end2_rec = record_end(p);
    end2_rec.inject = { e: Number(e), d: Number(d), s: Number(s) };
  } else throw new Error('program part ' + part);
}

const doc = { ...(end_rec ? { end: end_rec } : {}), ...(end2_rec ? { end2: end2_rec } : {}), about: 'a step 6 replay recorded on the reference game (commit f901589fb) through its own act(): a Loika fed from the hand, her pod at night, taking her up or leaving her, first light',
  seed, cell, loikas: keep, program, start: { x: start.x, y: start.y, dir: start.dir, spent: start.spent, named: start.named, fed: start.fed, pods: start.pods, cargo: start.cargo, hold: start.hold, cr: start.cr }, presses: steps.length, steps };
writeFileSync(out, JSON.stringify(doc));
const last = steps[steps.length - 1];
console.log(JSON.stringify({ out, presses: steps.length, final: [last.x, last.y], spent: last.spent, days: last.days, fed: last.fed, named: last.named, pods: last.pods.length, cargo: last.cargo.length }));
