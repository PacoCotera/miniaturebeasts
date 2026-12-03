// Feeding a wild Loika from the hand (the reference's nameSeen, herFruitAction and offer). A Loika in sight of the explorer is named at first sight; with fruit in the hand and a named Loika in front of him at ease,
// the check button reads "Offer fruit": she takes it from his hand, stands eating for two actions, and is fed for the day (tonight she sleeps in her pod: rules/night.mjs).
// Writes only through state/. Her ease and hearing are rules/ease.mjs and her habits rules/habit.mjs, not here. The reference's "Keep
// still" in front of her (a hold) is not made: with no offer the button is no act.
import { EV_FED, CHECK_NONE, CHECK_OFFER, MSG_FED } from '../data/codes.mjs';
import { EAT_ACTIONS } from '../data/night.mjs';
import { NOTE_PRI_DAY } from '../data/day.mjs';
import {
  game_events_clear, game_msg_clear, game_count_press, game_set_carry, game_emit, game_note_add, game_count_page, game_count_moment,
  game_here,
} from '../state/game.mjs';
import { night_met_add, night_fed_add, night_eat_set } from '../state/night.mjs';
import { trip_met_add } from '../state/bay.mjs';
import { once_spend } from '../state/once.mjs';
import { ONCE_TEACH_EATS } from '../data/once.mjs';
import { SP_LOIKA } from '../data/hold.mjs';
import { her_seen_put } from '../state/her.mjs';
import { sight_has } from './sight.mjs';
import { book_met } from './book.mjs';
import { her_met } from './her.mjs';
import { names_free } from './loika-names.mjs';

// Every Loika of the place in sight is named, if she is not yet, and is noted as seen here, now: in the order of the place's list.
export function feed_name_sight(g, realm) {
  const pl = game_here(g);
  for (let i = 0; i < pl.cr_n; i++) {
    if (!sight_has(g, pl.cr_x[i], pl.cr_y[i])) continue;
    trip_met_add(g.trip, SP_LOIKA);   // the walk has met her kind (the crate says which kinds)
    if (pl.cr_hide[i] === 0) her_seen_put(g.her, pl.cr_id[i], g.cell, g.days);   // :3385; a hiding one is not seen
    if (!g.night.named[pl.cr_id[i]] && night_met_add(g.night, pl.cr_id[i], names_free(realm, g.night, pl.cr_id[i], g.night.met_n))) { game_count_page(g); book_met(g, realm, pl.cr_id[i]); her_met(g, realm, pl.cr_id[i]); }   // naming her is the first page of her record, which the end's tally counts, a row of the Log, and what her page keeps
  }
}

// The check button in front of the Loika at place `i` of the list: with fruit in the hand and nothing fed her today, "Offer fruit". Fed
// already, or no fruit: the reference's "Keep still" (a hold) is not made, so the button is no act.
export function feed_check(g, i) {
  const pl = game_here(g);
  if (!g.carry) return CHECK_NONE;
  if (g.night.fed[pl.cr_id[i]]) return CHECK_NONE;
  if (!sight_has(g, pl.cr_x[i], pl.cr_y[i])) return CHECK_NONE;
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
  once_spend(g.once, ONCE_TEACH_EATS);   // the fruit teaching line is said no more (awardMoment :3117)
  game_emit(g, EV_FED, id, 0);
  game_note_add(g, MSG_FED, id, 0, NOTE_PRI_DAY, 0);
  return 1;
}
