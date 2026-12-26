// The Rupar's spade (her help at his heel): at the foot of an earth bank facing the rock, or on its lip facing down, with a dig site within
// her reach (partner_reach) the check button offers to dig a way up or down. One press: she goes to the site, digs three times (three
// waits, each one action of hers, with the stops of a hold) and the third opens the way (rules/dig.mjs open_way, the one a wild Rupar's
// habit opens); she waits there and is at his heel again at his next step (partner_dig_back). A stop before the third digs nothing and
// she is at his heel, so he may press again. Told to stay, or any other kind, she does not help. Writes through state/ and open_way.
import { DIR_UP, DIR_DOWN } from '../data/walk.mjs';
import { CHECK_NONE, CHECK_DIG_UP, CHECK_DIG_DOWN, EV_DIG_HELP, EV_DIG_FROM, MSG_DIG_LINE } from '../data/codes.mjs';
import { DUG_WAY, DUG_DONE, DUG_MAX } from '../data/dug.mjs';
import { PARTNER_HEEL, PARTNER_AWAY } from '../data/partner.mjs';
import { game_emit, game_press_start, game_here } from '../state/game.mjs';
import { game_note_say_day, game_note_top } from '../state/note-say.mjs';
import { game_partner_put, game_partner_stay } from '../state/partner.mjs';
import { partner_heel, partner_reach, partner_rupar, partner_away } from '../state/partner-lights.mjs';
import { dug_at } from '../state/dug.mjs';
import { sites_banks_of, bank_foot } from './sites-rupar.mjs';
import { open_way } from './dig.mjs';
import { keep_help } from './keep.mjs';

const DIGS = 3;

// Tiles between column x and the nearer of the cut's two columns.
function columns_away(x, left) {
  return x < left ? left - x : Math.max(0, x - left - 1);
}

// Is site k of `sites` one he can ask for from where he stands: he is on its foot row facing up or on its lip row facing down, within her
// reach of the cut, and the way is neither dug nor done today.
function site_asked(game, sites, k, reach) {
  const [left, lip] = [sites.left[k], sites.lip[k]];
  const up = game.y === bank_foot(lip) && game.facing === DIR_UP;
  const down = game.y === lip && game.facing === DIR_DOWN;
  if ((!up && !down) || columns_away(game.x, left) > reach) return 0;
  return dug_at(game.dug, DUG_WAY, game.cell, left, lip) < 0 && dug_at(game.dug, DUG_DONE, game.cell, left, lip) < 0 ? 1 : 0;
}

// The place's bank site k that a Rupar at his heel can dig where he stands and faces, or -1 (told to stay, another kind, a full list).
function site_of(game, lv) {
  if (partner_rupar(game) === 0 || partner_heel(game) === 0 || game.dug.count >= DUG_MAX) return -1;
  const sites = sites_banks_of(lv);
  for (let k = 0; k < sites.count; k++) if (site_asked(game, sites, k, partner_reach(game)) === 1) return k;
  return -1;
}

// What the check button is for her spade: CHECK_DIG_UP or CHECK_DIG_DOWN, else CHECK_NONE.
export function partner_dig_check(game, lv) {
  if (site_of(game, lv) < 0) return CHECK_NONE;
  return game.facing === DIR_DOWN ? CHECK_DIG_DOWN : CHECK_DIG_UP;
}

// The row she digs from: the foot row of the cut for a way up, its lip row for one down (the left column; the right if he stands there).
function dig_tile_y(game, lip) {
  return game.facing === DIR_DOWN ? lip : bank_foot(lip);
}

// The press on "dig a way up / down": the third dig opens the way. The one note it makes (only when the way opens) says the last line (a
// dig each, and the opening as a fourth); the page shows the line of the dig that is on show (render/dig.mjs dig_help_line).
export function partner_dig_press(game, lv, places) {
  game_press_start(game);
  const k = site_of(game, lv);
  if (k < 0) return;
  const sites = sites_banks_of(lv);
  const [left, lip, way] = [sites.left[k], sites.lip[k], game.facing === DIR_DOWN ? 1 : 0];
  const y = dig_tile_y(game, lip);
  const here = game_here(game);
  const [from_x, from_y] = [here.pt_x, here.pt_y];
  game_partner_put(game, game.x === left && game.y === y ? left + 1 : left, y);
  game_partner_stay(game, PARTNER_AWAY);
  const made = keep_help(game, lv, places, DIGS);
  const opened = made === DIGS ? 1 : 0;
  if (opened === 1) {
    lv.bank_x = left;   // the page shows the ramp grow here (render/dig.mjs)
    lv.bank_y = lip;
    open_way(game, lv, left, lip);
    game_emit(game, EV_DIG_FROM, from_x, from_y);
    game_emit(game, EV_DIG_HELP, left, lip);
  } else {
    game_partner_stay(game, PARTNER_HEEL);   // nothing dug: she is at his heel, he may press again
  }
  if (opened === 0) return;   // a stop dug nothing: no dig line
  // louder than a notice sign (a first-time sign waits for its own turn), and than the press's other plain lines
  game_note_say_day(game, MSG_DIG_LINE, way, DIGS);
  game_note_top(game, MSG_DIG_LINE);
}

// He takes a step: the Rupar who dug waits no more, she is at his heel again (and steps into the tile he leaves).
export function partner_dig_back(game) {
  if (partner_away(game) === 1 && partner_rupar(game) === 1) game_partner_stay(game, PARTNER_HEEL);
}
