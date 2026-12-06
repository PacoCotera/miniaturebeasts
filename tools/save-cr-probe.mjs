// For the creatures of old saves: per field, how many are whole numbers, fractions, or something else, the range, and for the
// fractions the most decimals any holds. Numbers only.
// usage: node tools/save-cr-probe.mjs <file...>
import { readFileSync } from 'node:fs';

const decimals = (value) => { const text = String(value), i = text.indexOf('.'); return i < 0 ? 0 : text.length - i - 1; };
for (const file of process.argv.slice(2)) {
  const cr = JSON.parse(readFileSync(file, 'utf8')).regions[0].map.cr;
  const out = {};
  for (const creature of cr) for (const k of Object.keys(creature)) {
    const value = creature[k], stat = out[k] || (out[k] = { int: 0, frac: 0, other: 0, min: Infinity, max: -Infinity, dec: 0 });
    if (typeof value !== 'number') stat.other++;
    else { if (Number.isInteger(value)) stat.int++; else { stat.frac++; stat.dec = Math.max(stat.dec,
      decimals(value)); } stat.min = Math.min(stat.min, value); stat.max = Math.max(stat.max, value); }
  }
  console.log(file.split('/').slice(-2).join('/'), JSON.stringify(out.b));
}
