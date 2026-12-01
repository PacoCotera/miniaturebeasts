// Prints a baked place's walk grid as text: '.' open reachable, 'r' open with a rim step, '#' blocked tile, 'x' not reachable, 'S' a slab, 'B' a bush, 'k' another set piece. To pick a start tile for a replay.
// usage: node parity/show-grid.mjs <baked place json>
import { readFileSync } from 'node:fs';

const place = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const walk = JSON.parse(readFileSync(new URL('../baked/walk.json', import.meta.url).pathname, 'utf8'));
const g = place.grid;
for (let y = 0; y < g.h; y++) {
  let row = '';
  for (let x = 0; x < g.w; x++) {
    const i = y * g.w + x;
    const f = g.feats.find((q) => q.x === x && q.y === y);
    row += f ? (f.kind === 's' ? 'S' : f.kind === 'b' ? 'B' : 'k') : walk.T_BLOCK[g.tiles[i]] ? '#' : g.reach[i] ? (g.rimSteps[i] ? 'r' : '.') : 'x';
  }
  console.log(String(y).padStart(2) + ' ' + row);
}
