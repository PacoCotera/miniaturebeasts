// The weather's look against the reference's own functions (exploration/src/render/edge.mjs and view.mjs, and the page's hash): the band's soft edge, the fog's soft edge, the rain's and the puffs' hash.
// usage: REF_TREE=<tree> node parity/check-weather-look.mjs
import { pathToFileURL } from 'node:url';
import { REF_TREE, makePage } from './ref-plain.mjs';
import { storm_wobble, band_hit, fog_hit } from '../src/render/weather.mjs';
import { hash2 } from '../src/render/weather.mjs';

const R = REF_TREE + '/prototypes/exploration/src/render/';
const edge = await import(pathToFileURL(R + 'edge.mjs').href);
let bad = 0;
let n = 0;
function same(what, a, b) {
  n += 1;
  if (a !== b && bad++ < 10) console.log('DIFFERS', what, a, b);
}

// the band: every seed shape, widths, rows and columns
for (const seed of [7919 * 196 ^ 394, 12345, -99, 3]) {
  for (const dark_w of [48, 96, 144, 192, 336]) {
    for (let py = 0; py < 600; py += 7) {
      for (let px = 0; px < 450; px += 5) {
        const ds = px;
        same('band', band_hit(ds, storm_wobble(py, seed), dark_w, py, px) ? 1 : 0, edge.stormBandHit(ds, py, px, dark_w, seed) ? 1 : 0);
      }
    }
  }
}
// the fog: a bank over the place, his tile at several spots
for (const [cx, cy, r, seed] of [[24 + 48 * 8, 24 + 48 * 9, 216, Math.imul(196, 2654435761)], [24 + 48 * 3, 24 + 48 * 4, 168, 55]]) {
  const wl = { fog_cx: cx, fog_cy: cy, fog_r: r, fog_seed: seed };
  for (let py = 0; py < 800; py += 3) for (let px = 0; px < 800; px += 3) same('fog', fog_hit(wl, px, py) ? 1 : 0, edge.fogBandHit(px, py, { cx, cy, r, seed }) ? 1 : 0);
}
// the page's hash of two whole numbers, for the rain and the puffs
const q = makePage({ console: 'silent' });
q.run('newWorld(1);');
for (const a of [7, 9]) for (let i = 0; i < 110; i++) same('hash', hash2(a, i), q.run(`hash(${a}, ${i})`) >>> 0);
console.log(JSON.stringify({ compared: n, differ: bad }));
process.exit(bad === 0 ? 0 : 1);
