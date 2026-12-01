// Prints a recorded replay press by press in one line each, to read what the reference did: key, tile, reason, check label, message, hold, slabs, pods.
// usage: node parity/show-replay.mjs <replay.json> [first] [count]
import { readFileSync } from 'node:fs';

const [file, first_arg, count_arg] = process.argv.slice(2);
const doc = JSON.parse(readFileSync(file, 'utf8'));
const first = Number(first_arg || 0);
const count = Number(count_arg || 40);
doc.steps.slice(first, first + count).forEach((s, i) => {
  const slabs = (s.slabs || []).map((q) => `${q.id}@${q.x},${q.y}${q.moved ? 'm' : ''}${q.left >= 0 ? ' left' + q.left : ''}`).join(' ');
  const pods = (s.pods || []).map((q) => `${q.g}@${q.x},${q.y}`).join(' ');
  console.log(`${first + i + 1} ${s.key} (${s.x},${s.y}) ${s.why} | ok=${JSON.stringify(s.ok)} | msg=${JSON.stringify(s.msg)} | hold ${s.hold.e}/${s.hold.d}/${s.hold.s} pods ${s.hold.pods.length} | ${slabs} | ${pods}`);
});
