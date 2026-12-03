// The stills of rewrite-habit-note-2: keeping still on a creature. From a real save of the loop playthroughs (the 41st and the 27th of .scratch/loopsaves.txt: a named Loika
// beside him, a plain sight from near not yet noted today in the 41st): the check button's label before, the press (the note, then the hold: the note's line on the box), and a second press
// (the repeat is the hold alone: "Kept still · ten light gone"). Both sides take the same presses from the same save.
// usage: node parity/pair.mjs parity/stills/habit-note-2.mjs <out folder>
import { readFileSync } from 'node:fs';

const SAVES = readFileSync(new URL('../../.scratch/loopsaves.txt', import.meta.url), 'utf8').split('\n');
const KEEP = ['shot:label', 'confirm', 'shot:note', 'confirm', 'shot:hold'];

export default [
  { id: 'note-loop-41', save: SAVES[40], keys: KEEP },
  { id: 'note-loop-27', save: SAVES[26], keys: KEEP },
];
