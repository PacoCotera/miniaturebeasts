// The stills of rewrite-save-pages-1: the Log's entry "Met her. She is <name> now." (screens-1 pair 11) and her page with its "Last seen" line (screens-1 pair 10), each from the save a fresh reference
// game on seed 1 makes by going in (and, for her page, spending light in front of her). The rewrite opens the same bytes through the converter, which now fills the Log's rows, her met row and her last sighting.
// The place menu's rewrite rows count the Map row (rewrite-map-1) that lib.mjs's MENU_ROW does not yet: the Log is the fifth row down on the rewrite's menu.
// The long name (screens-1 pairs 12 to 14) is not here: the game makes its names from a table, none of 31 letters (architect-10 section 2), so no save field can carry one.
import { FIRST_PLACE, GO_IN } from './lib.mjs';

const LOG_ROW = ['back', ...Array(8).fill('ref:down'), ...Array(5).fill('rw:down')];
const HER_ROW = ['back'];

export default [
  { id: 'log', save: FIRST_PLACE, keys: [...LOG_ROW, 'confirm', 'shot:log-page'] },
  { id: 'her-page', save: FIRST_PLACE, keys: [...HER_ROW, 'confirm', 'shot:her-page'] },
  { id: 'her-page-seen', save: { seed: 1, keys: [...GO_IN, 'call'] }, keys: [...HER_ROW, 'confirm', 'shot:her-page'] },
];
