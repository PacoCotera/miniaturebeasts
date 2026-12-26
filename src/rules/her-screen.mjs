// The Loika the screen names (the reference's screenLoika, in a place): the named one he faces if she is in sight, else the Loika he
// follows when she was fed today and is in sight, else the nearest named one he sees within ten tiles (the first of the list on a tie),
// else none (-1). The field menu's first row, "<name> · her page", and the bottom line's "<name> · a wild Loika" are hers.
// Reads the game; writes nothing.
import { PHASE_PLACE } from '../data/expedition.mjs';
import { DIR_DX, DIR_DY } from '../data/walk.mjs';
import { SP_FLAGS, SPF_ROUTINE, SPF_ROUND, SPF_SUNS } from '../data/species.mjs';
import { ROW_TRUNDLE, ROW_LUMBER, habit_row } from '../data/habit.mjs';
import { night_is_named } from '../state/night.mjs';
import { sight_reaches } from './sight.mjs';
import { seen_is_seen } from './seen.mjs';
import { her_playing } from './check-her.mjs';

// How far the nearest named one may stand, in tiles by the larger difference (the reference's indInSight): farther than the walk view's
// window shows, so she is named while he cannot yet see her tile drawn.
const NEAR_REACH = 10;

// Is creature i of the place one the screen may name: a Loika with a routine, named, not hiding.
function nameable(game, here, i) {
  return (SP_FLAGS[here.cr_sp[i]] & SPF_ROUTINE) !== 0 && night_is_named(game.night, here.cr_id[i]) === 1 && here.cr_hide[i] === 0;
}

// Is creature i of the place one the page may name: named, not hiding, of a kind that keeps a routine or a round, or the Rupar.
function paged(game, here, i) {
  const keeps = (SP_FLAGS[here.cr_sp[i]] & (SPF_ROUTINE | SPF_ROUND | SPF_SUNS)) !== 0;
  return keeps && night_is_named(game.night, here.cr_id[i]) === 1 && here.cr_hide[i] === 0;
}

// Is creature i of the place one the label may name: named, of a kind that keeps no routine, not hiding.
function tagged(game, here, i) {
  return (SP_FLAGS[here.cr_sp[i]] & SPF_ROUTINE) === 0 && game.night.named[here.cr_id[i]] === 1 && here.cr_hide[i] === 0;
}

// The named one on the tile he faces, when that tile is in sight, else -1. `pick` says which kind of named one counts.
function faced_her(game, here, fx, fy, pick = nameable) {
  if (sight_reaches(game, fx, fy) !== 1) return -1;
  for (let i = 0; i < here.cr_n; i++) {
    if (here.cr_x[i] === fx && here.cr_y[i] === fy && pick(game, here, i)) return here.cr_id[i];
  }
  return -1;
}

// The nearest named one within NEAR_REACH whose tile he has seen (the reference's seenFromPlayer: a tile still under the veil is not).
function nearest_her(game, here, lv, pick = nameable) {
  let best = -1;
  let best_d = NEAR_REACH + 1;
  for (let i = 0; i < here.cr_n; i++) {
    if (!pick(game, here, i)) continue;
    if (sight_reaches(game, here.cr_x[i], here.cr_y[i]) !== 1) continue;
    if (lv && !seen_is_seen(game, lv, here.cr_x[i], here.cr_y[i])) continue;
    const dx = Math.abs(here.cr_x[i] - game.x);
    const dy = Math.abs(here.cr_y[i] - game.y);
    const distance = dx > dy ? dx : dy;
    if (distance < best_d) { best_d = distance; best = here.cr_id[i]; }
  }
  return best;
}

// The Loika he follows when she was fed today and is in his sight (the line is hers), else -1.
function followed_fed(game, here, lv) {
  const id = game.her.follow;
  if (id < 0 || game.night.fed[id] === 0) return -1;
  for (let i = 0; i < here.cr_n; i++) {
    if (here.cr_id[i] !== id) continue;
    if (!nameable(game, here, i) || sight_reaches(game, here.cr_x[i], here.cr_y[i]) !== 1) return -1;
    return lv && !seen_is_seen(game, lv, here.cr_x[i], here.cr_y[i]) ? -1 : id;
  }
  return -1;
}

// `pick` says which kinds count: the Loika alone (the bottom line, her ease and hearing) or every kind with a page (the field menu).
export function her_screen(game, lv = null, pick = nameable) {
  if (game.phase !== PHASE_PLACE || game.slot < 0) return -1;
  const here = game.place[game.slot];
  const faced = faced_her(game, here, game.x + DIR_DX[game.facing], game.y + DIR_DY[game.facing], pick);
  if (faced >= 0) return faced;
  const followed = followed_fed(game, here, lv);
  return followed >= 0 ? followed : nearest_her(game, here, lv, pick);
}

// The one the field menu's first row names: a named one with a page, a Loika or an Untuva.
export function her_page_screen(game, lv = null) {
  return her_screen(game, lv, paged);
}

// Either kind of named one counts for the label.
const nameable_or_tagged = (world, here_i, cr) => nameable(world, here_i, cr) || tagged(world, here_i, cr);

// The id of creature i of the place when she is a named one, else -1 (also for i -1).
function named_id(game, here, i) {
  return i >= 0 && nameable_or_tagged(game, here, i) ? here.cr_id[i] : -1;
}

// The one the label stands over: the named one the brackets stand on (`corners`, her place in the list, -1 for none), else a named one of
// a kind that keeps no routine on the tile he faces, else one who plays a habit or sleeps in view (check-her.mjs her_playing), else the
// Loika the screen names (`her`, 0 or more), else the nearest such named one in sight, else -1.
export function tag_screen(game, lv, her, corners = -1) {
  if (game.phase !== PHASE_PLACE || game.slot < 0) return her;
  const here = game.place[game.slot];
  const cornered = named_id(game, here, corners);
  if (cornered >= 0) return cornered;
  const faced = faced_her(game, here, game.x + DIR_DX[game.facing], game.y + DIR_DY[game.facing], tagged);
  if (faced >= 0) return faced;
  const playing = lv && corners < 0 ? named_id(game, here, her_playing(game, lv)) : -1;
  if (playing >= 0) return playing;
  return her >= 0 ? her : nearest_her(game, here, lv, tagged);
}

// Does the label's creature `id` play a habit or sleep in view (check-her.mjs her_playing) and stay where she is? Her label is then placed
// like the faced one's, wherever a side is free. Not one who walks while her habit plays (the Untuva's trundle, the Azkon's lumbering):
// her name slides with her.
export function tag_is_playing(game, lv, id) {
  if (id < 0 || game.phase !== PHASE_PLACE || game.slot < 0) return 0;
  const i = her_playing(game, lv), here = game.place[game.slot];
  const row = i >= 0 ? habit_row(here.cr_sp[i], here.cr_hab[i]) : -1;
  return i >= 0 && here.cr_id[i] === id && row !== ROW_TRUNDLE && row !== ROW_LUMBER ? 1 : 0;
}

// Is the label's creature `id` the one he faces (named, not hiding, on the tile in front of him and in sight)?
export function tag_is_faced(game, id) {
  if (id < 0 || game.phase !== PHASE_PLACE || game.slot < 0) return 0;
  const here = game.place[game.slot];
  const fx = game.x + DIR_DX[game.facing];
  const fy = game.y + DIR_DY[game.facing];
  const at = faced_her(game, here, fx, fy, nameable_or_tagged);
  return at === id ? 1 : 0;
}
