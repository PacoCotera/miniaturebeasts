// The stills of rewrite-screens-paws-1: her page with its "Where she keeps" rows (the paw at each row's right end) and her "Last seen" pair:
// for a Loika seen today (when-line, then the place) and for one seen on an earlier day (the when-line only). The save is the one of
// rewrite-read-prints-1 (see parity/stills/prints-1.mjs: the 36th bug-report save with the haunt kind written, `.scratch/mk-save.mjs 36 <file>`); set PAWS_SAVE to it.
// In that save turn 7 is today; the Loikas 21 to 27 were seen at turn 6, except 24 (Heron) at turn 2: an earlier day.
import { menu_to, GO_IN } from './lib.mjs';

const SAVE = process.env.PAWS_SAVE;
if (!SAVE) throw new Error('paws-1: set PAWS_SAVE to the save file (see this file\'s head)');
const OPEN = [...menu_to('log'), 'confirm', 'up', 'confirm'];

export default [
  { id: 'paws-first', save: SAVE, keys: [...OPEN, 'rw:right', 'shot:her-page'] },
  { id: 'paws-next', save: SAVE, keys: [...OPEN, 'rw:right', 'right', 'shot:her-page-next'] },
  { id: 'paws-today', save: { seed: 1, keys: [...GO_IN, 'call'] }, keys: ['back', 'confirm', 'shot:her-page-after-call'] },
];
