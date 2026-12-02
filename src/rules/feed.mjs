// Feeding a wild Loika from the hand (the reference's nameSeen, herFruitAction and offer). A Loika in sight of the explorer is named at first sight; with fruit in the hand and a named Loika in front of him at ease,
// the check button reads "Offer fruit": she takes it from his hand, stands eating for two actions, and is fed for the day (tonight she sleeps in her pod: rules/night.mjs).
// Writes only through state/. Not here, later steps': her ease and hearing (a heard step raises it, and the check button then offers fruit that she takes once she is at ease again), her habits, and "Keep still" in front of her.
import { EV_FED, CHECK_NONE, CHECK_OFFER, MSG_FED } from '../data/codes.mjs';
import { EAT_ACTIONS, WINDOW_X, WINDOW_Y, SIGHT_NIGHT_SQ } from '../data/night.mjs';
import { PART_NIGHT, NOTE_PRI_DAY } from '../data/day.mjs';
import { game_events_clear, game_msg_clear, game_count_press, game_set_carry, game_emit, game_note_add, game_count_page, game_count_moment, game_here } from '../state/game.mjs';
import { night_met_add, night_fed_add, night_eat_set } from '../state/night.mjs';
import { trip_met_add } from '../state/bay.mjs';
import { SP_LOIKA } from '../data/hold.mjs';
import { day_part } from './day.mjs';
import { book_met } from './book.mjs';
import { her_met } from './her.mjs';
import { names_free } from './loika-names.mjs';

// Is the tile (x, y) in the explorer's sight: inside the walk view's window, and at night within the lamp's three tiles and a half.
export function feed_in_sight(g, x, y) {
  const dx = x - g.x;
  const dy = y - g.y;
  if (Math.abs(dx) > WINDOW_X || Math.abs(dy) > WINDOW_Y) return 0;
  if (day_part(g.spent) === PART_NIGHT && dx * dx + dy * dy > SIGHT_NIGHT_SQ) return 0;
  return 1;
}

// Every Loika of the place in sight is named, if she is not yet: in the order of the place's list.
export function feed_name_sight(g, realm) {
  const pl = game_here(g);
  for (let i = 0; i < pl.cr_n; i++) {
    if (!feed_in_sight(g, pl.cr_x[i], pl.cr_y[i])) continue;
    trip_met_add(g.trip, SP_LOIKA);   // the walk has met her kind (the crate says which kinds)
    if (!g.night.named[pl.cr_id[i]] && night_met_add(g.night, pl.cr_id[i], names_free(realm, g.night, pl.cr_id[i], g.night.met_n))) { game_count_page(g); book_met(g, pl.cr_id[i]); her_met(g, pl.cr_id[i]); }   // naming her is the first page of her record, which the end's tally counts, a row of the Log, and what her page keeps
  }
}

// The check button in front of the Loika at place `i` of the list: with fruit in the hand and nothing fed her today, "Offer fruit". Fed already, or no fruit: the reference's "Keep still", a hold (a later step's), is here no act.
export function feed_check(g, i) {
  const pl = game_here(g);
  if (!g.carry) return CHECK_NONE;
  if (g.night.fed[pl.cr_id[i]]) return CHECK_NONE;
  if (!feed_in_sight(g, pl.cr_x[i], pl.cr_y[i])) return CHECK_NONE;
  return CHECK_OFFER;
}

// The offer: the fruit goes from his hand to hers; she stands eating and is fed for the day. Returns 1 (the act spends its light: the caller pays it).
export function feed_offer(g, i) {
  const id = game_here(g).cr_id[i];
  game_events_clear(g);
  game_msg_clear(g);
  game_count_press(g);
  game_set_carry(g, 0);
  night_eat_set(g.night, id, EAT_ACTIONS);
  night_fed_add(g.night, id);
  game_count_moment(g);   // a hand-fed Loika is a moment of the walk, which the end's yield line counts
  game_emit(g, EV_FED, id, 0);
  game_note_add(g, MSG_FED, id, 0, NOTE_PRI_DAY, 0);
  return 1;
}
