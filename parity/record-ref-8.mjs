// Records a step 8 replay on the reference: the game starts from an old save of his (the bytes put where the page loads a save from, read-only), then the keys go through the page's own act().
// The keys are a random walk with now and then a Call, and a step off a place's edge only toward a place the rewrite holds (the set's cells); the day runs as it runs. After each press it records what
// the page holds that the rewrite models: the screen, the place, the tile, the reason, the light, the nights, the veil's rows, the explored flag, the bushes, what he carries, the cells the map shows
// and the cells he has been in, and each wild Loika (where she stands and what she is doing, so a check can tell a routine step from one that hearing or a habit took).
// The replay holds positions and counts of a game of his, so it is written under .scratch/ (git-ignored) and never committed; the save is read, never written.
// usage: node parity/record-ref-8.mjs <old save file> <presses> <rng seed> <out.json>      (env SET_SEED: the save's seed, to know which cells the rewrite holds; default: read from the save)
import { readFileSync, writeFileSync } from 'node:fs';
import { page_from_save } from './ref-from-save.mjs';
import { set_files } from './set-files.mjs';

const [file, count_arg, rng_arg, out] = process.argv.slice(2);
const count = Number(count_arg);
const DIRV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

const p = page_from_save(file);
const seed = p.run('S.seed');
const cells = new Set(set_files(seed).places.map((q) => q.cell));
if (p.run('S.phase') !== 'patch') throw new Error('the save is not on foot in a place: this recorder starts there');

// Weather is plan step 12 and a save's storm is dropped on purpose: the reference's is switched off, as the earlier replays did (a flash of lightning reveals a far cell of the map).
p.run('S.exp.storm = null; S.exp.hadStorm = true; S.exp.tripStorm = null;');

const look = () => JSON.parse(p.run(`JSON.stringify((() => {
  const ex = S.exp, P = ex.patch, lay = layout(P.key);
  const bushes = lay.feats.filter((f) => f.kind === 'b');
  return { phase: S.phase, pos: ex.pos, place: P.key, x: P.x, y: P.y, dir: P.dir, why: STEP_WHY, w: lay.w, h: lay.h, spent: S.day.spent, days: ex.nights || 0, actions: ex.actions, turn: S.turn,
    rows: (S.seen.tile[P.key] || []).slice(), walked: !!S.seen.walked[lay.cell], carry: ex.carry || '', cargo: [ex.cargo.e | 0, ex.cargo.d | 0, ex.cargo.s | 0], bare: bushes.map((f) => !!fs(P.key, f.id).bare),
    revCells: S.seen.rev.map((v, i) => v ? i : -1).filter((i) => i >= 0), been: S.seen.been.map((v, i) => v ? i : -1).filter((i) => i >= 0), crossings: ex.stats.crossings || 0, calls: ex.stats.calls || 0,
    cr: curLive().cr.map((c) => ({ id: c.id, sp: c.sp, x: c.x, y: c.y, st: c.st, ease: c.ease | 0, hide: c.hide | 0, gone: c.gone ? 1 : 0, hb: c.hb ? 1 : 0, visit: c.visit ? 1 : 0, visitor: c.visitor ? 1 : 0, held: c.held | 0, face: c.face,
      go: c.ind && c.ind.go ? { part: c.ind.go.part, t: c.ind.go.t ? [c.ind.go.t.x, c.ind.go.t.y] : null } : null, hs: c.ind ? ['water', 'grass', 'third', 'bed'].map((k) => c.ind.hs[k] ? [c.ind.hs[k].x, c.ind.hs[k].y] : null) : null })) };
})())`));

// the key to press next: a random walk that keeps its way a while, now and then a Call; a step that would leave the place only when the place across is one the rewrite holds
let rng = Number(rng_arg) >>> 0;
const next = () => { rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0; return rng / 4294967296; };
let way = 'up';
// A set piece the rewrite does not hold yet (a cup, a stone, a strike mark: step 4's later parts and step 11's), or a wild creature of another kind than the Loika, stands in the way in the reference and
// not in the rewrite; the walk does not press onto its tile.
let avoided = 0;
function piece_at(x, y) {
  const found = p.run(`layout(S.exp.patch.key).feats.some((f) => f.x === ${x} && f.y === ${y} && f.kind !== 'b' && f.kind !== 's') || curLive().cr.some((c) => c.sp !== 0 && c.x === ${x} && c.y === ${y})`);
  if (found) avoided += 1;
  return found;
}
function next_key(s) {
  if (next() < 0.04) return 'call';
  const dirs = Object.keys(DIRV).filter((d) => {
    const x = s.x + DIRV[d][0], y = s.y + DIRV[d][1];
    if (x >= 0 && y >= 0 && x < s.w && y < s.h) return !piece_at(x, y);
    return cells.has(JSON.parse(p.run(`stepCell(S.exp.pos, ${JSON.stringify(d)})`)));
  });
  way = next() < 0.3 || !dirs.includes(way) ? dirs[Math.floor(next() * dirs.length)] : way;
  return way;
}

const start = look();
const steps = [];
let before = start;
for (let i = 0; i < count; i++) {
  const key = next_key(before);
  p.run("STEP_WHY = '';");
  p.key(key);
  const s = look();
  steps.push({ key, ...s });
  before = s;
  if (s.phase !== 'patch') break;
}
const doc = { about: 'a step 8 replay recorded on the reference game (commit f901589fb) started from an old save, through its own act()', seed, start, presses: steps.length, steps };
writeFileSync(out, JSON.stringify(doc));
const last = steps[steps.length - 1];
console.log(JSON.stringify({ out, presses: steps.length, final_place_changed: last.place !== start.place, spent: last.spent, days: last.days, crossings: last.crossings, calls: last.calls, steps_avoided_onto_a_set_piece: avoided }));
