// The stills of rewrite-domain-rules-5: the rest at camp. From real saves of the loop playthroughs (the 20th and the 7th of .scratch/loopsaves.txt: at camp by day, a named Loika
// in sight): the check button's label ("Keep still · until <part>"), then the press and the rest to the next part of day, which both pages run in timers (the keys wait, the day bar glides),
// then the box's line when it has ended. Both sides take the same presses from the same save. The menu's Wait row is not drawn yet (ui-2's): no pair of it.
// usage: node parity/pair.mjs parity/stills/rules-5.mjs <out folder>
import { readFileSync } from 'node:fs';

const SAVES = readFileSync(new URL('../../.scratch/loopsaves.txt', import.meta.url), 'utf8').split('\n');
const REST = ['shot:label', 'confirm', 'wait:6000', 'shot:rest'];

export default [
  { id: 'rest-loop-20', save: SAVES[19], keys: ['up', ...REST] },
  { id: 'rest-loop-07', save: SAVES[6], keys: ['up', 'call', 'up', 'up', 'up', 'right', 'right', 'left', ...REST] },
];
