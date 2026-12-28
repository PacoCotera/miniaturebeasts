// Makes the reference copy the land's reference carries the port's own rule for the slots beside the Meadows (src/land/biome.mjs
// open_two): after all 25 slots are drawn, the first Marsh of the four beside the Meadows (north, east, south, west) is the Hills (the
// biome "downs") and the first Woods is the Tallwood. slotBiome answers the same for those four slots from kind version 2.
//   node tools/land/ref-open-two.mjs <reference tree>        idempotent; ref-make.sh runs it
import { readFileSync, writeFileSync } from 'node:fs';

export const MARK = 'open two (the port)';

const GRID_END = '  if (slotCache.size > 64) slotCache.clear();\n  slotCache.set(seed, grid); return grid;';
const RING_LINE = '  if (ringOf(ax, ay) === 1) return ring1(seed, ax, ay);\n  if (version < 2)';
const SWAP = '  // ' + MARK + ': the first Marsh beside the centre is the Hills, the first Woods the Tallwood\n'
  + '  const into = { marsh: "downs", woods: "tallwood" };\n'
  + '  for (const [x, y] of NEIGHBOURS) {\n'
  + '    const b = grid.get(x + "," + y);\n'
  + '    if (into[b]) { grid.set(x + "," + y, into[b]); delete into[b]; }\n'
  + '  }\n';

export function patch(text) {
  if (text.includes(MARK)) return text;
  if (!text.includes(GRID_END) || !text.includes(RING_LINE)) throw new Error('ref-open-two: regions.mjs is not the pinned one');
  return text.replace(GRID_END, SWAP + GRID_END)
    .replace(RING_LINE, '  if (ringOf(ax, ay) === 1 && version < 2) return ring1(seed, ax, ay);\n  if (version < 2)');
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const file = (process.argv[2] || '').replace(/\/$/, '') + '/prototypes/exploration/src/logic/regions.mjs';
  writeFileSync(file, patch(readFileSync(file, 'utf8')));
}
