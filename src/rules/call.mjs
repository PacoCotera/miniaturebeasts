// The Call: the pulse that lifts the veil round the explorer. It lifts a round of CALL_R tiles (CALL_R_NIGHT at night), checks whether the place is now explored, says what is
// left to take in sight, as the reference's callReport: the fruit with its way before the place is explored, the place's name and "explored" after; nothing to say before it is explored says nothing;
// and spends one light (the day's own note, dusk or night or a new day, outranks the report).
// Writes only through state/; events out: EV_CALLED (tiles lifted, fruits in sight).
import { EV_CALLED, MSG_CALL_FRUIT, MSG_CALL_NONE, CALL_R } from '../data/walk.mjs';
import { game_events_clear, game_msg_clear, game_count_press, game_count_call, game_set_msg, game_emit } from '../state/game.mjs';
import { COST_CALL, CALL_R_NIGHT, PART_NIGHT } from '../data/day.mjs';
import { day_spend, day_part } from './day.mjs';
import { seen_call_lift, seen_check_walked } from './seen.mjs';
import { finds_left_count, finds_nearest_way } from './finds.mjs';

export function call_press(g, lv) {
  game_events_clear(g);
  game_msg_clear(g);
  game_count_press(g);
  game_count_call(g);
  const lifted = seen_call_lift(g, lv, g.x, g.y, day_part(g.spent) === PART_NIGHT ? CALL_R_NIGHT : CALL_R);
  seen_check_walked(g, lv);
  const left = finds_left_count(g, lv);
  // msg_b carries the explored flag in bit 0 and how many fruits are in sight above it
  if (left > 0) game_set_msg(g, MSG_CALL_FRUIT, finds_nearest_way(g, lv), g.walked | (left << 1));
  else if (g.walked) game_set_msg(g, MSG_CALL_NONE, 0, 1);
  game_emit(g, EV_CALLED, lifted, left);
  day_spend(g, lv, COST_CALL);
}
