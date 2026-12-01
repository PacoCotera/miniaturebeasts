// Records a replay on the reference: the same seed, a list of key presses, and what the reference's page did at every press (tile and reason).
// The presses go through the page's own act(), as a button does. A press that crosses the place's edge is step 3's: the replay records it as an edge refusal
// and puts the reference back on the tile it pressed from, in the same place, so the walk goes on there.
// usage: node parity/record-ref.mjs <seed> <cell> <presses> <out.json> [rng-seed]
import { readFileSync, writeFileSync } from 'node:fs';
import { plain_page, where, DIR_NAME, CLEAR } from './ref-plain.mjs';

const seed = Number(process.argv[2] || 1);
const cell = Number(process.argv[3] || 29);
const count = Number(process.argv[4] || 240);
const out = process.argv[5] || `parity/replays/walk-s${seed}-c${cell}.json`;
let rng = Number(process.argv[6] || 20261201) >>> 0;
const next = () => { rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0; return rng / 4294967296; };

// The keys: a walk that keeps its heading most of the time, so it reaches the place's edges, its rocks and its water.
function make_keys(n) {
  const keys = []; let d = 1;
  for (let i = 0; i < n; i++) { if (next() < 0.3) d = Math.floor(next() * 4); keys.push(DIR_NAME[d]); }
  return keys;
}

const page = plain_page(seed, cell);
const start = where(page);
if (Number(start.key) !== cell) throw new Error('the page stands in place ' + start.key + ', not ' + cell);
// KEYS_FROM=<replay.json>:<n>:<tail> takes the first n keys of an earlier replay and then the tail (comma separated): a short walk to a chosen spot, for the stills.
let keys;
if (process.env.KEYS_FROM) {
  const [path, n, tail] = process.env.KEYS_FROM.split(':');
  keys = JSON.parse(readFileSync(path, 'utf8')).steps.slice(0, Number(n)).map((s) => s.key).concat(tail.split(','));
} else keys = make_keys(count);
const steps = [];
for (const key of keys) {
  const before = where(page);
  page.key(key);
  let after = where(page);
  if (after.phase !== 'patch') throw new Error('the page left the walk at press ' + steps.length + ': phase ' + after.phase);
  if (after.key !== before.key) {   // crossed the edge: back to the tile pressed from
    page.run(`S.exp.pos = ${before.key}; enterPatch(); S.exp.patch.x = ${before.x}; S.exp.patch.y = ${before.y}; ${CLEAR}`);
    steps.push({ key, x: before.x, y: before.y, why: 'edge', crossed: true });
    continue;
  }
  steps.push({ key, x: after.x, y: after.y, why: after.why });
}
const tally = {}; for (const s of steps) tally[s.why] = (tally[s.why] || 0) + 1;
const doc = { about: 'a replay recorded on the reference game (commit f901589fb) through its own act()', seed, cell: Number(start.key), start: { x: start.x, y: start.y, dir: DIR_NAME.indexOf(start.dir) }, presses: keys.length, tally, steps };
writeFileSync(out, JSON.stringify(doc));
console.log(JSON.stringify({ out, seed, cell: start.key, presses: keys.length, tally, final: [steps[steps.length - 1].x, steps[steps.length - 1].y] }));
