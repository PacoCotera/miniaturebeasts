// For the creatures of old saves: per field, how many are whole numbers, fractions, or something else, the range, and for the fractions the most decimals any holds. Numbers only.
// usage: node tools/save-cr-probe.mjs <file...>
import { readFileSync } from 'node:fs';

const decimals = (v) => { const s = String(v), i = s.indexOf('.'); return i < 0 ? 0 : s.length - i - 1; };
for (const f of process.argv.slice(2)) {
  const cr = JSON.parse(readFileSync(f, 'utf8')).regions[0].map.cr;
  const out = {};
  for (const c of cr) for (const k of Object.keys(c)) {
    const v = c[k], o = out[k] || (out[k] = { int: 0, frac: 0, other: 0, min: Infinity, max: -Infinity, dec: 0 });
    if (typeof v !== 'number') o.other++;
    else { if (Number.isInteger(v)) o.int++; else { o.frac++; o.dec = Math.max(o.dec, decimals(v)); } o.min = Math.min(o.min, v); o.max = Math.max(o.max, v); }
  }
  console.log(f.split('/').slice(-2).join('/'), JSON.stringify(out.b));
}
