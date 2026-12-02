// Records a step 3 replay on the reference: a fresh game on a seed, set out from one start cell (the map's placing cursor on it, the check button), then the keys pressed through the page's own act():
// the check button on the map (into the place), walks, Calls and the check button inside a place, the arrows on the reach view, and the edge steps that cross into the next place.
// The fixture is step 1c's: no creatures, no pods, only the bushes of each place's finds (every place is made so when the page enters it), and the day is put back to the start of the morning before
// each press so the light a press cost is what it took. After each press it records what the page holds: the screen (map or place), the realm cell, the tile, the reason, the seen rows of the place,
// the light the press cost, the realm cells revealed, and the lines.
// The keys: up, down, left, right, call, confirm; pick walks to the nearest bush that bears and picks it; night lets the night pass at the next press; edge:<dir> walks to the nearest tile that crosses toward <dir> and presses <dir>; random:<n>:<rng> is n presses of walks, Calls and now and then an edge walk.
// usage: node parity/record-ref-3.mjs <seed> <start cell> <keys: comma separated> <chain: comma separated cells the rewrite has> <out.json>
import { record_places } from './record-places-lib.mjs';

record_places({
  about: 'a step 3 replay recorded on the reference game (commit f901589fb) through its own act()',
  argv: process.argv.slice(2),
  draw: (r, next) => (r < 0.04 ? 'call' : r < 0.1 ? 'edge:' + ['up', 'down', 'left', 'right'][Math.floor(next() * 4)] : null),
});
