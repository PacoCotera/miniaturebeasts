// The stills of rewrite-habit-note-3: her page's block of habits, the whisker in the Case, and the rest's label at camp.
// The block needs a noted sleeper and no real save has one (every note in the saves is a plain sight, which has no block), so the session is made
// on both sides from habit-note-2's sleeper recording: loop-28's save, the same 25 walking presses to near, then the check button (the note, then the hold),
// then her page. The whisker is a plain sight's from near: loop-41's save, the check button once (the note), then the Case.
// The label at camp is loop-20 (at camp by dawn, a Loika beside him: "Keep still · until morning").
// usage: node parity/pair.mjs parity/stills/habit-note-3.mjs <out folder>
import { readFileSync } from 'node:fs';

const SAVES = readFileSync(new URL('../../.scratch/loopsaves.txt', import.meta.url), 'utf8').split('\n');
const SLEEPER_WALK = ['down', 'down', 'down', ...Array(11).fill(['left', 'down']).flat()];

export default [
  { id: 'block-loop-28', save: SAVES[27], keys: [...SLEEPER_WALK, 'confirm', 'shot:noted', 'back', 'confirm', 'shot:her-page'] },
  { id: 'whisker-loop-41', save: SAVES[40], keys: ['confirm', 'shot:noted', 'back', 'ref:back', ...Array(6).fill('ref:down'), ...Array(5).fill('rw:down'), 'confirm', 'ref:right', 'shot:case'] },
  { id: 'camp-loop-20', save: SAVES[19], keys: ['up', 'shot:label'] },
];
