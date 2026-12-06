// Feeding a wild Loika from the hand (the reference's nameSeen and offer). A Loika in sight of the explorer is named at first sight; with
// fruit in the hand and a named Loika in front of him the check button reads "Offer fruit" (rules/check-her.mjs decides that): she takes it
// from his hand, stands eating for two actions, and is fed for the day
// (tonight she sleeps in her pod: rules/night.mjs). Writes only through
// state/. Her ease and hearing are rules/ease.mjs and her habits rules/habit.mjs, not here.
import { EV_FED, MSG_FED, MSG_BRING_FRUIT } from '../data/codes.mjs';
import { EAT_ACTIONS } from '../data/night.mjs';
import { SP_FLAGS, SPF_ROUTINE } from '../data/species.mjs';
import { NOTE_PRI_DAY } from '../data/day.mjs';
import {
  game_events_clear, game_msg_clear, game_count_press, game_set_carry, game_emit, game_note_add, game_count_page, game_count_moment,
  game_here, game_set_msg, game_kinds_put,
} from '../state/game.mjs';
import { night_met_add, night_fed_add, night_eat_set } from '../state/night.mjs';
import { trip_met_add } from '../state/bay.mjs';
import { once_spend } from '../state/once.mjs';
import { ONCE_TEACH_EATS } from '../data/once.mjs';
import { her_seen_put, her_seen_gone } from '../state/her.mjs';
import { ID_MAX } from '../data/night.mjs';
import { sight_reaches, sight_on_screen } from './sight.mjs';
import { book_met, book_kind } from './book.mjs';
import { her_met } from './her.mjs';
import { names_free } from './loika-names.mjs';
import { habit_asleep } from './habit.mjs';
import { bed_told } from './bed.mjs';
import { creatures_rt_part } from './creatures.mjs';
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

// The reference's nameSeen: creature `i` is on the screen (not `away`) and in sight.
function in_sight(game, pl, i) {
  return sight_on_screen(game, pl.cr_x[i], pl.cr_y[i]) === 1 && sight_reaches(game, pl.cr_x[i], pl.cr_y[i]) === 1;
}

// Is Loika `id` in the explorer's sight now, in the place he stands in, and not hiding? The goal band says where she was
// last seen only when she is not in sight.
export function feed_sees(game, id) {
  const pl = game_here(game);
  for (let i = 0; i < pl.cr_n; i++) {
    if (pl.cr_id[i] === id && pl.cr_hide[i] === 0 && in_sight(game, pl, i)) return 1;
  }
  return 0;
}

// A creature that took a step after the turn's naming (a wait's routine step) is noted where she stands now, so her last sighting is not
// the tile she has just left. Naming her waits for the next turn, as in the reference.
export function feed_note_stepped(game) {
  const pl = game_here(game);
  for (let i = 0; i < pl.cr_n; i++) {
    if (in_sight(game, pl, i) && (SP_FLAGS[pl.cr_sp[i]] & SPF_ROUTINE) !== 0 && pl.cr_hide[i] === 0) {
      her_seen_put(game.her, pl.cr_id[i], game.cell, game.days, pl.cr_y[i] * 256 + pl.cr_x[i]);
    }
  }
  forget_gone(game);
}

// Every creature of the place in sight is named, if she is not yet, and is noted as seen here, now: in the order of the place's list.
// A sighting the explorer can see she has left is dropped after it (forget_gone).
export function feed_name_sight(game, realm) {
  const pl = game_here(game);
  for (let i = 0; i < pl.cr_n; i++) {
    if (!in_sight(game, pl, i)) continue;
    const first_of_kind = trip_met_add(game.trip, pl.cr_sp[i]);   // the walk has met her kind (the crate says which kinds)
    if (pl.cr_hide[i] === 0) game_kinds_put(game, game.slot, pl.cr_sp[i]);   // and the map says the place has had her kind in it
    // one that keeps no routine is not named or noted here (the next species jobs); the Log says once why it has no name
    if ((SP_FLAGS[pl.cr_sp[i]] & SPF_ROUTINE) === 0) {
      if (first_of_kind === 1) book_kind(game, realm, pl.cr_sp[i]);
      continue;
    }
    // :3385; a hiding one is not seen
    if (pl.cr_hide[i] === 0) her_seen_put(game.her, pl.cr_id[i], game.cell, game.days, pl.cr_y[i] * 256 + pl.cr_x[i]);
    // naming her is the first page of her record, which the end's tally counts, a row of the Log, and what her page keeps
    const id = pl.cr_id[i];
    if (!game.night.named[id] && night_met_add(game.night, id, names_free(realm, game.night, id, game.night.met_n))) {
      game_count_page(game); book_met(game, realm, id); her_met(game, realm, id);
    }
  }
  forget_gone(game);
}

// The check button facing a creature of a known kind with nothing in the hand: a line that says to bring fruit, no light spent.
export function feed_bring(game, i) {
  game_events_clear(game);
  game_msg_clear(game);
  game_count_press(game);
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
  game_events_clear(game);
  game_msg_clear(game);
  game_count_press(game);
  return feed_give(game, lv, i);
}

// A Loika eats fruit lying on the ground: she is fed for the day as from his hand, no Data (the reference's awardMoment, :3115-3117: fed
// flag, the teaching line spent, her line), and her bed goes on her page for tonight's pod. She stands eating from the seek (rules/seek.mjs).
export function feed_ground(game, lv, i) {
  const pl = game_here(game);
  const id = pl.cr_id[i];
  const bed = bed_told(game, lv, pl, i);
  night_fed_add(game.night, id);
  once_spend(game.once, ONCE_TEACH_EATS);
  game_note_add(game, { kind: MSG_FED, first: id, second: bed, pri: NOTE_PRI_DAY, age: 0 });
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
  game_count_moment(game);   // a hand-fed Loika is a moment of the walk, which the end's yield line counts
  once_spend(game.once, ONCE_TEACH_EATS);   // the fruit teaching line is said no more (awardMoment :3117)
  game_emit(game, EV_FED, id, 0);
  game_note_add(game, { kind: MSG_FED, first: id, second: bed, pri: NOTE_PRI_DAY, age: 0 });
  return 1;
}
