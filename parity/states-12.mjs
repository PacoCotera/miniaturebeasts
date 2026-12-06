// Lists the replays of a family that differ on the game's state: the label, the first press, the state fields that differ and how many presses each, and the seed. For sorting the differences by cause.
// usage: node parity/states-12.mjs <family prefix>
import { readdirSync, readFileSync } from 'node:fs';

const DIR = new URL('../.scratch/parity12/', import.meta.url).pathname;
const WORDS = ['check label', 'bottom line', 'message'];
for (const f of readdirSync(DIR).filter((x) => x.startsWith(process.argv[2]) && x.endsWith('.line')).sort()) {
  const text = readFileSync(DIR + f, 'utf8').trim();
  if (!text) continue;
  const d = JSON.parse(text);
  if (d.error || d.state_wrong_presses === 0) continue;
  const rec = JSON.parse(readFileSync(DIR + f.replace('.line', '.json'), 'utf8'));
  const bad = Object.entries(d.fields).filter(([k, v]) => !WORDS.includes(k) && v.ok !== v.n).map(([k, v]) => `${k} ${v.n - v.ok} (from ${v.presses[0]})`).join(', ');
  console.log(`${f.replace('.line', '')} seed ${rec.seed}: first at ${d.first_state_press}, needed ${d.places_needed} held ${d.places_held}: ${bad}`);
}
