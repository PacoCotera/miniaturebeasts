// Sums a ONE_PLATE set (parity/run-dark-12.sh): how many replays go dark, and for those whether the pods on the ground, the pods carried, the hold, the light and the dark fields (dark, cost, skulls) are equal on every press.
// usage: node parity/sum-dark-12.mjs [<folder>]      default .scratch/parity12d
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2] || '.scratch/parity12d';
const FIELDS = ['pods on the ground', 'pods carried', 'hold', 'light', 'carry', 'screen', 'tile'];
let dark = 0, total = 0;
const bad = {};
const darkLabels = [];
for (const f of readdirSync(dir).filter((n) => n.endsWith('.line')).sort()) {
  const label = f.replace('.line', '');
  const line = JSON.parse(readFileSync(join(dir, f), 'utf8'));
  const rec = JSON.parse(readFileSync(join(dir, label + '.json'), 'utf8'));
  total += 1;
  const steps = rec.steps || rec.presses || [];
  const went = steps.some((s) => s.sk && s.sk.dark === 1);
  if (!went) continue;
  dark += 1;
  darkLabels.push(label);
  for (const k of FIELDS) if (line.fields[k] && line.fields[k].ok !== line.fields[k].n) (bad[k] = bad[k] || []).push(`${label}:${line.fields[k].n - line.fields[k].ok}`);
  for (const k of ['sk dark', 'sk cost', 'sk skulls']) {
    const c = line.weather.compared[k];
    if (c !== undefined && line.weather.first_differing && line.weather.first_differing[k]) (bad[k] = bad[k] || []).push(label);
  }
}
console.log(`${dark} of ${total} replays go dark: ${darkLabels.join(' ')}`);
for (const k of Object.keys(bad)) console.log(`differs on ${k}: ${bad[k].join(' ')}`);
if (Object.keys(bad).length === 0) console.log('every dark replay is equal on all the fields listed');
