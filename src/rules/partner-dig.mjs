// The Rupar's spade (her help at his heel): at the foot of an earth bank facing the rock, or on its lip facing down, with a dig site within
// her reach (partner_reach) the check button offers to dig a way up or down. One press: she goes to the site, digs three times (three
// waits, each one action of hers, with the stops of a hold) and the third opens the way (rules/dig.mjs open_way, the one a wild Rupar's
// habit opens); she waits there and is at his heel again at his next step (partner_dig_back). A stop before the third digs nothing and
// she is at his heel, so he may press again. Told to stay, or any other kind, she does not help. Writes only through state/ and rules/dig.mjs.
import { PHASE_PLACE } from '../data/expedition.mjs';
import { DIR_UP, DIR_DOWN } from '../data/walk.mjs';
import { CHECK_NONE, CHECK_DIG_UP, CHECK_DIG_DOWN, EV_DIG_HELP, MSG_DIG_LINE } from '../data/codes.mjs';
import { DUG_WAY, DUG_DONE, DUG_MAX } from '../data/dug.mjs';
import { FACE_ROWS, BANK_SITES_MAX } from '../data/round.mjs';
import { SIGN_PRI_NOTICE } from '../data/signs.mjs';
import { PARTNER_HEEL, PARTNER_AWAY } from '../data/partner.mjs';
import { SP_RUPAR } from '../data/species.mjs';
import { game_here, game_emit, game_press_start } from '../state/game.mjs';
import { game_note_say, game_note_top } from '../state/note-say.mjs';
import { game_partner_put, game_partner_stay } from '../state/partner.mjs';
import { partner_heel, partner_reach } from '../state/partner-lights.mjs';
import { dug_at } from '../state/dug.mjs';
import { sites_bank } from './sites-rupar.mjs';
import { open_way } from './dig.mjs';
import { keep_help } from './keep.mjs';

const DIGS = 3;
const SITES = { count: 0, left: new Uint8Array(BANK_SITES_MAX), lip: new Uint8Array(BANK_SITES_MAX) };

// The site she digs now: its left column and lip row, and 1 for a way down (from the lip), 0 for one up (from the foot).
const site = { left: 0, lip: 0, down: 0 };

// Tiles between column x and the nearer of the cut's two columns.
function columns_away(x, left) {
  return x < left ? left - x : Math.max(0, x - left - 1);
}

// Is site k of the place one he can ask for from where he stands: he is on its foot row facing up or on its lip row facing down, within her
// reach of the cut, and the way is neither dug nor done today.
function site_asked(game, k, reach) {
  const left = SITES.left[k];
  const lip = SITES.lip[k];
  const foot = lip + FACE_ROWS + 1;
  const up = game.y === foot && game.facing === DIR_UP;
  const down = game.y === lip && game.facing === DIR_DOWN;
  if ((!up && !down) || columns_away(game.x, left) > reach) return 0;
  if (dug_at(game.dug, DUG_WAY, game.cell, left, lip) >= 0 || dug_at(game.dug, DUG_DONE, game.cell, left, lip) >= 0) return 0;
  site.left = left;
  site.lip = lip;
  site.down = down ? 1 : 0;
  return 1;
}

// What the check button is for her spade: CHECK_DIG_UP or CHECK_DIG_DOWN when a Rupar at his heel can dig where he stands and faces, else
// CHECK_NONE. Leaves the site in `site` for the press.
export function partner_dig_check(game, lv) {
  if (partner_heel(game) === 0 || game.dock.mibi_sp[game.partner] !== SP_RUPAR || game.dug.count >= DUG_MAX) return CHECK_NONE;
  sites_bank(lv, SITES);
  for (let k = 0; k < SITES.count; k++) {
    if (site_asked(game, k, partner_reach(game)) === 1) return site.down === 1 ? CHECK_DIG_DOWN : CHECK_DIG_UP;
  }
  return CHECK_NONE;
}

// The tile she digs from: the foot row of the cut for a way up, its lip row for one down; the left column (the right one if he stands there).
function dig_tile(game, out) {
  out.y = site.down === 1 ? site.lip : site.lip + FACE_ROWS + 1;
  out.x = game.x === site.left && game.y === out.y ? site.left + 1 : site.left;
}

const tile = { x: 0, y: 0 };

// The press on "dig a way up / down": the lines of the digs she made are said, and the third opens the way.
export function partner_dig_press(game, lv, places) {
  game_press_start(game);
  if (partner_dig_check(game, lv) === CHECK_NONE) return;
  dig_tile(game, tile);
  game_partner_put(game, tile.x, tile.y);
  game_partner_stay(game, PARTNER_AWAY);
  const made = keep_help(game, lv, places, DIGS);
  const opened = made === DIGS ? 1 : 0;
  if (opened === 1) {
    lv.bank_x = site.left;   // the page shows the ramp grow here (render/dig.mjs)
    lv.bank_y = site.lip;
    open_way(game, lv, site.left, site.lip);
    game_emit(game, EV_DIG_HELP, site.left, site.lip);
  } else {
    game_partner_stay(game, PARTNER_HEEL);   // nothing dug: she is at his heel, he may press again
  }
  for (let line = 0; line < made + opened; line++) game_note_say(game, MSG_DIG_LINE, site.down, line, SIGN_PRI_NOTICE);
  game_note_top(game, MSG_DIG_LINE);   // over a sign that came with the press
}

// He takes a step: the Rupar who dug waits no more, she is at his heel again (and steps into the tile he leaves).
export function partner_dig_back(game) {
  if (game.partner < 0 || game.phase !== PHASE_PLACE || game.dock.mibi_sp[game.partner] !== SP_RUPAR) return;
  if (game_here(game).pt_stay === PARTNER_AWAY) game_partner_stay(game, PARTNER_HEEL);
}
