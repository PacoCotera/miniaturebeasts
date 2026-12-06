// Prints what the reference recorded at one press of a full-loop replay: the key, the reason, the message, the label, the place's name and the tile's neighbours' kind as the layout says; for sorting a difference by cause.
// The tile numbers are the place's own (the layout), not a save's value. usage: node parity/at-12.mjs <label> <press> [<press> ...]
import { readFileSync } from 'node:fs';

const [label, ...presses] = process.argv.slice(2);
const doc = JSON.parse(readFileSync(new URL('../.scratch/parity12/' + label + '.json', import.meta.url).pathname, 'utf8'));
for (const p of presses.map(Number)) {
  const s = doc.steps[p - 1], b = p > 1 ? doc.steps[p - 2] : doc.start;
  console.log(`press ${p}: key ${s.key}, reference reason ${s.why}, moved ${s.x !== b.x || s.y !== b.y}, message "${s.msg}", label "${s.ok}", bottom "${s.mid}", in cell ${s.place}`);
}
