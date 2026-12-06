// Her tell's length in whole numbers against the reference's tellOf (rewrite-her-sleep-tell-1): for every Loika of every old save of the three lists (.scratch/bugsaves.txt, loopsaves.txt, owner-saves.txt),
// the reference's `2 + (wary >= .5) + (drive < 1)` on her saved doings and habit_tell on the same doings in whole percent (the rewrite's own: round(x * 100)) must be equal.
// usage: node parity/check-tell-of.mjs      prints one line: how many saves, how many Loikas, how many differ
import { readFileSync, existsSync } from 'node:fs';
import { habit_tell } from '../src/rules/habit.mjs';

const root = new URL('../.scratch/', import.meta.url).pathname;
const tellOf = (d) => 2 + (d && d.wary >= 0.5 ? 1 : 0) + (d && d.drive < 1 ? 1 : 0);   // the reference's, copied from its src/logic/habits.mjs :35
let saves = 0;
let loikas = 0;
const bad = [];
for (const list of ['bugsaves.txt', 'loopsaves.txt', 'owner-saves.txt']) {
  for (const file of readFileSync(root + list, 'utf8').split('\n').filter(Boolean)) {
    if (!existsSync(file)) continue;
    saves += 1;
    const s = JSON.parse(readFileSync(file, 'utf8'));
    for (const pl of Object.values((s.exp && s.exp.live) || {})) {
      if (!pl || !Array.isArray(pl.cr)) continue;
      for (const c of pl.cr) {
        const d = c.ind && c.ind.doings;
        if (c.sp !== 0 || !d) continue;
        loikas += 1;
        const want = tellOf(d);
        const got = habit_tell(Math.round(d.wary * 100), Math.round(d.drive * 100));
        if (want !== got) bad.push([file.split('/').pop(), c.id, d.wary, d.drive, want, got]);
      }
    }
  }
}
console.log(JSON.stringify({ saves, loikas, differ: bad.length, first: bad.slice(0, 4) }));
process.exitCode = bad.length === 0 ? 0 : 1;
