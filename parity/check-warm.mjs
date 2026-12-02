// The warm stones of a set-out, the reference's chooseWarm and ensureCharge (index.html f901589 :1407, :1692) beside rules/stones-warm.mjs, for every start of the seeds, world turns 0 to 5. The reference is
// the pin's own play page (parity/ref-play-lib.mjs): each set-out is made on it with the world turn set, and its warm list (S.exp.warm, in its order) and the stone the sun warmed (the ws of S.cells) are read.
// The rewrite makes the same set-out on the baked record of the seed's stones (tools/bake-stones.mjs) with the range the page's expedition has, holding no place at all: every stone read is a far one.
//   REF_PLAY=<dir of the laid-out pin> node parity/check-warm.mjs [seed ...]      no seeds: the 48 of the set
// Prints one line a seed and a last line "warm: <equal> of <runs> set-outs the same (list in order, and the sun's stone)"; every difference is listed with its seed, start, turn and both answers. Exit 1 on any.
import { SET_SEEDS } from '../src/data/sets.mjs';
import { set_build } from '../src/store/set.mjs';
import { game_new, game_set_out } from '../src/state/game.mjs';
import { named_fill_start } from '../src/state/named.mjs';
import { warm_choose, warm_ensure, warm_top_cell, warm_top_id, warm_sun_cell, warm_sun_id } from '../src/rules/stones-warm.mjs';
import { set_files_at } from './set-files-at.mjs';
import { ref_open, ref_until } from './ref-play-lib.mjs';

const TURNS = [0, 1, 2, 3, 4, 5];

// On the reference's page: a set-out from `cell` at world turn `t`, nothing drawn or warmed before, the last expedition entered nothing. Returns what the page chose.
async function ref_set_out(ref, cell, t) {
  return ref.mb(async (a, w) => {
    const m = w.__mb, S = m.S;
    S.exp = null; S.pods.length = 0; S.phase = 'place'; S.ui.type = 'weather'; S.ui.cur = a.cell; S.turn = a.t; S.lastEntered = []; S.lastTrail = null;
    for (const k of Object.keys(S.cells)) for (const id of Object.keys(S.cells[k])) { delete S.cells[k][id].ws; delete S.cells[k][id].wt; }
    m.startExpedition('weather', a.cell);
    for (let i = 0; i < 1200 && !S.exp; i++) await new Promise((r) => w.setTimeout(r, 50));
    if (!S.exp) return { err: 'no expedition' };
    const sun = [];
    for (const k of Object.keys(S.cells)) for (const id of Object.keys(S.cells[k])) if (S.cells[k][id].ws === a.t) sun.push(k + ':' + id);
    return { warm: S.exp.warm.slice(), pre: S.exp.stats.preCharged, range: S.exp.range, reach: S.exp.reach.length, sun };
  }, { cell, t });
}

// The same on the rewrite: the stones of the seed's record, no place held, the expedition's range and the reach the realm names for the start.
function mine_set_out(w, cell, t, range) {
  const g = game_new();
  game_set_out(g, cell, range);
  named_fill_start(g, w.realm);
  g.trip.turn = t;
  const n = warm_choose(g, w);
  const sun = warm_ensure(g, w);
  const warm = [];
  for (let i = 0; i < n; i++) warm.push(warm_top_cell(i) + ':k' + warm_top_id(i));
  return { warm, sun: sun === 1 ? [warm_sun_cell() + ':k' + warm_sun_id()] : [] };
}

const seeds = process.argv.length > 2 ? process.argv.slice(2).map(Number) : SET_SEEDS;
let runs = 0;
let equal = 0;
const diffs = [];
for (const seed of seeds) {
  const files = set_files_at(seed, undefined, new Set());
  const built = set_build(files);
  const w = built.world;
  const ref = await ref_open(seed);
  await ref_until(ref, (pw) => pw.__mb.S && pw.__mb.S.phase === 'setup' && !!pw.__mb.G, 90000);
  let same = 0;
  let total = 0;
  for (let i = 0; i < w.realm.start_n; i++) {
    const cell = w.realm.start_cell[i];
    for (const t of TURNS) {
      const r = await ref_set_out(ref, cell, t);
      total += 1;
      if (r.err) { diffs.push({ seed, cell, t, err: r.err }); continue; }
      const m = mine_set_out(w, cell, t, r.range);
      const ok = JSON.stringify(m.warm) === JSON.stringify(r.warm) && JSON.stringify(m.sun) === JSON.stringify(r.sun);
      if (ok) same += 1;
      else diffs.push({ seed, cell, t, ref: r.warm.join(',') + ' sun ' + r.sun.join(','), mine: m.warm.join(',') + ' sun ' + m.sun.join(',') });
    }
  }
  runs += total;
  equal += same;
  console.log('seed ' + seed + ': ' + same + ' of ' + total + ' the same');
  await ref.close();
}
for (const d of diffs.slice(0, 12)) console.log('DIFF ' + JSON.stringify(d));
console.log('warm: ' + equal + ' of ' + runs + ' set-outs the same (list in order, and the sun\'s stone)' + (diffs.length > 12 ? '; ' + diffs.length + ' differ, 12 shown' : ''));
process.exit(equal === runs ? 0 : 1);
