// The stills of rewrite-read-prints-1: the Log with its prints rows ("Prints in the grass. <name> was here <when>.") and her page with
// "Where she keeps", from a real save of the bug
// reports (the 36th of .scratch/bugsaves.txt: 7 Loikas named, 10 prints rows) whose part entries have the haunt kind written (`node
// .scratch/mk-save.mjs 36 <file>`: the save was made
// before the reference wrote it). Set PRINTS_SAVE to that file. The place menu's Log row is the fifth down on the rewrite (lib.mjs
// MENU_ROW). The Log opens on the newest day, which is
// empty in this save: ▲ turns to the page before.
import { menu_to } from './lib.mjs';

const SAVE = process.env.PRINTS_SAVE;
if (!SAVE) throw new Error('prints-1: set PRINTS_SAVE to the save file (see this file\'s head)');
const EARLIER = Number(process.env.PRINTS_UP || 1);
const UP = Array(EARLIER).fill('up');

export default [
  { id: 'prints-log', save: SAVE, keys: [...menu_to('log'), 'confirm', ...UP, 'shot:log-page'] },
  { id: 'prints-her', save: SAVE, keys: [...menu_to('log'), 'confirm', ...UP, 'confirm', 'rw:right', 'shot:her-page'] },
];
