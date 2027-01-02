// Feeding a wild Loika from the hand (the reference's nameSeen and offer). A Loika in sight of the explorer is named at first sight; with
// fruit in the hand and a named Loika in front of him the check button reads "Offer fruit" (rules/check-her.mjs decides that): she takes it
// from his hand, stands eating for two actions, and is fed for the day
// (tonight she sleeps in her pod: rules/night.mjs). Writes only through
// state/. Her ease and hearing are rules/ease.mjs and her habits rules/habit.mjs, not here.
import { EV_FED, MSG_FED, MSG_BRING_FRUIT } from '../data/codes.mjs';
import { EAT_ACTIONS, EARNED_FED } from '../data/night.mjs';
import { SP_FLAGS, SPF_ROUTINE, SPF_ROUND, SPF_SUNS, SPF_NAMED } from '../data/species.mjs';
import { NOTE_PRI_DAY } from '../data/day.mjs';
import {
  game_set_carry, game_emit, game_note_add, game_count_page, game_count_moment, game_here, game_seen_at, game_set_msg, game_kinds_put,
  game_press_start,
} from '../state/game.mjs';
import { night_met_add, night_fed_add, night_eat_set, night_earned_add } from '../state/night.mjs';
import { trip_met_add } from '../state/bay.mjs';
import { once_spend } from '../state/once.mjs';
import { ONCE_TEACH_EATS } from '../data/once.mjs';
import { her_seen_put, her_seen_gone } from '../state/her.mjs';
import { ID_MAX } from '../data/night.mjs';
import { sight_reaches, sight_on_screen } from './sight.mjs';
import { book_met, book_kind, book_has_met } from './book.mjs';
import { her_met } from './her.mjs';
import { names_free } from './loika-names.mjs';
import { habit_asleep } from './habit.mjs';
import { bed_told } from './bed.mjs';
import { creatures_rt_part } from './night.mjs';
import { camera_shown_has } from './camera.mjs';
import { ease_stay_left } from './ease.mjs';
import { HAB_NONE } from '../data/habit.mjs';

// Does Loika `id` stand unhidden on the tile (y * 256 + x) in the place's list?
function stands_on(pl, id, tile) {
  for (let i = 0; i < pl.cr_n; i++) {
    if (pl.cr_id[i] === id && pl.cr_hide[i] === 0 && pl.cr_y[i] * 256 + pl.cr_x[i] === tile) return 1;
  }
  return 0;
}

// A last sighting in this place whose tile is in sight now, with nobody standing on it, is where she is not: the map's mark goes with the
// tile. Her page and the card keep the turn she was last seen; a tile out of sight is still where she was last seen.
function forget_gone(game) {
  const pl = game_here(game);
  for (let id = 0; id < ID_MAX; id++) {
    const tile = game.her.seen_tile[id];
    if (game.her.seen_cell[id] !== game.cell || tile < 0) continue;
    const x = tile & 255, y = tile >> 8;
    if (sight_on_screen(game, x, y) && sight_reaches(game, x, y) && stands_on(pl, id, tile) === 0) her_seen_gone(game.her, id);
  }
}

// Is creature `i` not hiding, in the picture the page shows and on a tile he has seen (not under the veil): drawn in the clear.
function drawn_clear(game, pl, i) {
  return pl.cr_hide[i] === 0 && camera_shown_has(game, pl.cr_x[i], pl.cr_y[i]) === 1 && game_seen_at(game, pl.cr_x[i], pl.cr_y[i]) === 1;
}

// The last sighting is kept for a kind with a routine, and for a kind with a round or the Rupar's sun only once she is named (she has a
// page then, and her page's "Find her" reads it).
function sighting_kept(game, pl, i) {
  const flags = SP_FLAGS[pl.cr_sp[i]];
  if ((flags & SPF_ROUTINE) !== 0) return 1;
  return (flags & (SPF_ROUND | SPF_SUNS)) !== 0 && pl.cr_id[i] < ID_MAX && game.night.named[pl.cr_id[i]] === 1 ? 1 : 0;
}

// The reference's nameSeen: creature `i` is on the screen (not `away`) and in sight.
function in_sight(game, pl, i) {
  return sight_on_screen(game, pl.cr_x[i], pl.cr_y[i]) === 1 && sight_reaches(game, pl.cr_x[i], pl.cr_y[i]) === 1;
}

// Is Loika `id` in the explorer's sight now, in the place he stands in, not hiding, and in the picture the page shows? The goal band says
// where she was last seen only when she is not in sight. A creature on a tile still under the veil is not drawn: not in the picture.
export function feed_sees(game, id) {
  const pl = game_here(game);
  for (let i = 0; i < pl.cr_n; i++) {
    const here = pl.cr_id[i] === id && pl.cr_hide[i] === 0 && in_sight(game, pl, i);
    if (here && camera_shown_has(game, pl.cr_x[i], pl.cr_y[i]) === 1 && game_seen_at(game, pl.cr_x[i], pl.cr_y[i]) === 1) return 1;
  }
  return 0;
}

// A creature that took a step after the turn's naming (a wait's routine step) is noted where she stands now, so her last sighting is not
// the tile she has just left. Naming her waits for the next turn, as in the reference.
export function feed_note_stepped(game) {
  const pl = game_here(game);
  for (let i = 0; i < pl.cr_n; i++) {
    if (in_sight(game, pl, i) && sighting_kept(game, pl, i) === 1 && pl.cr_hide[i] === 0) {
      her_seen_put(game.her, pl.cr_id[i], game.cell, game.days, pl.cr_y[i] * 256 + pl.cr_x[i]);
    }
  }
  forget_gone(game);
}

// Creature i of the place, in sight now, is named if her kind is named and she is not yet. A kind with no names gets, once on a walk, a row
// of the Log that says why. A kind that keeps a routine also counts its first page (the end's tally); a named kind with no routine has a
// name, a row of the Log and her label, and nothing else; a hiding one of it is not named.
function name_one(game, realm, i) {
  const pl = game_here(game);
  const sp = pl.cr_sp[i];
  const id = pl.cr_id[i];
  const flags = SP_FLAGS[sp];
  const first_of_kind = trip_met_add(game.trip, sp);   // the walk has met her kind (the crate says which kinds)
  if ((flags & SPF_NAMED) === 0) {
    if (first_of_kind === 1) book_kind(game, realm, sp);
    return;
  }
  const routine = (flags & SPF_ROUTINE) !== 0;
  if (id >= ID_MAX || (!routine && !drawn_clear(game, pl, i))) return;   // a visitor from the next cell is not named
  if (game.night.named[id] || !night_met_add(game.night, id, names_free(realm, game.night, id, game.night.met_n, sp))) return;
  if (routine) game_count_page(game);
  if (herd_row_free(game, pl, sp, routine)) book_met(game, realm, id);
  her_met(game, realm, id);
}

// A kind with a routine writes a row for each one named. A kind with none writes one row for a place and a day: the first of her kind
// named here today. The others of the herd get their name and label and no row.
function herd_row_free(game, pl, sp, routine) {
  if (routine) return 1;
  for (let j = 0; j < pl.cr_n; j++) {
    if (pl.cr_sp[j] === sp && pl.cr_id[j] < ID_MAX && game.night.named[pl.cr_id[j]] === 1 && book_has_met(game, pl.cr_id[j])) return 0;
  }
  return 1;
}

// Every creature of the place in sight is named, if she is not yet, and is noted as seen here, now: in the order of the place's list.
// A sighting the explorer can see she has left is dropped after it (forget_gone).
export function feed_name_sight(game, realm) {
  const pl = game_here(game);
  for (let i = 0; i < pl.cr_n; i++) {
    if (!in_sight(game, pl, i)) continue;
    if (pl.cr_hide[i] === 0) game_kinds_put(game, game.slot, pl.cr_sp[i]);   // the map says the place has had her kind in it
    // :3385; a hiding one is not seen
    if (pl.cr_hide[i] === 0 && (SP_FLAGS[pl.cr_sp[i]] & SPF_ROUTINE) !== 0) {
      her_seen_put(game.her, pl.cr_id[i], game.cell, game.days, pl.cr_y[i] * 256 + pl.cr_x[i]);
    }
    name_one(game, realm, i);
    if (pl.cr_hide[i] === 0 && (SP_FLAGS[pl.cr_sp[i]] & SPF_ROUTINE) === 0 && sighting_kept(game, pl, i) === 1) {
      her_seen_put(game.her, pl.cr_id[i], game.cell, game.days, pl.cr_y[i] * 256 + pl.cr_x[i]);
    }
  }
  forget_gone(game);
}

// The check button facing a creature of a known kind with nothing in the hand: a line that says to bring fruit, no light spent.
export function feed_bring(game, i) {
  game_press_start(game);
  game_set_msg(game, MSG_BRING_FRUIT, game_here(game).cr_sp[i], 0);
}

// Does creature `i` take fruit from the hand now: she grazes (ease 0), plays no habit, is not asleep, and has stay left with him beside her
// (the reference's herTakes). One who does not is offered it by the offer's hold (rules/keep.mjs keep_offer).
export function feed_takes(game, i) {
  const place = game_here(game);
  if (place.cr_ease[i] !== 0 || place.cr_hab[i] !== HAB_NONE) return 0;
  if (habit_asleep(game, i, creatures_rt_part(game.spent, 1), 0) === 1) return 0;
  return ease_stay_left(game, i, game.x, game.y) > 0 ? 1 : 0;
}

// The offer: the fruit goes from his hand to hers; she stands eating and is fed for the day. Returns 1 (the act spends
// its light: the caller pays it).
export function feed_offer(game, lv, i) {
  game_press_start(game);
  return feed_give(game, lv, i);
}

// The fruit changes hands and the lines of it are made, over what the press has said so far (the offer's hold says its own first). It
// tells him her bed: on her page, and in the line.
export function feed_give(game, lv, i) {
  const pl = game_here(game);
  const id = pl.cr_id[i];
  const bed = bed_told(game, lv, pl, i);
  game_set_carry(game, 0);
  night_eat_set(game.night, id, EAT_ACTIONS);
  night_fed_add(game.night, id);
  night_earned_add(game.night, id, EARNED_FED);
  game_count_moment(game);   // a hand-fed Loika is a moment of the walk, which the end's yield line counts
  once_spend(game.once, ONCE_TEACH_EATS);   // the fruit teaching line is said no more (awardMoment :3117)
  game_emit(game, EV_FED, id, 0);
  game_note_add(game, { kind: MSG_FED, first: id, second: bed, pri: NOTE_PRI_DAY, age: 0 });
  return 1;
}
