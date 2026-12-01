// The Call: the pulse that lifts the veil round the explorer. It lifts a round of CALL_R tiles (CALL_R_NIGHT at night), checks whether the place is now explored, says what is
// left to take in sight, as the reference's callReport: the fruit with its way before the place is explored, the place's name and "explored" after; nothing to say before it is explored says nothing;
// and spends one light (the day's own note, dusk or night or a new day, outranks the report).
// Writes only through state/; events out: EV_CALLED (tiles lifted, fruits in sight).
import { CALL_R } from '../data/walk.mjs';
import { EV_CALLED, MSG_CALL_FRUIT, MSG_CALL_NONE, MSG_CALL_LEFT } from '../data/codes.mjs';
import { game_events_clear, game_msg_clear, game_count_press, game_count_call, game_set_msg, game_emit, game_here } from '../state/game.mjs';
import { COST_CALL, CALL_R_NIGHT, PART_NIGHT } from '../data/day.mjs';
import { day_spend, day_part } from './day.mjs';
import { seen_call_lift, seen_check_walked } from './seen.mjs';
import { LEFT_FRUIT } from '../data/hold.mjs';
import { left_new, left_fill, left_total, left_pack_ways, left_pack_counts } from './left.mjs';
import { pods_call_mark } from './pods.mjs';

const scan = left_new();

export function call_press(g, lv) {
  const pl = game_here(g);
  game_events_clear(g);
  game_msg_clear(g);
  game_count_press(g);
  game_count_call(g);
  const lifted = seen_call_lift(g, lv, g.x, g.y, day_part(g.spent) === PART_NIGHT ? CALL_R_NIGHT : CALL_R);
  seen_check_walked(g, lv);
  pods_call_mark(g, lv);
  left_fill(g, lv, scan);
  const left = scan.count[LEFT_FRUIT];
  // msg_b carries the explored flag in bit 0 and how many fruits are in sight above it
  if (left_total(scan) > 0 && left === left_total(scan)) game_set_msg(g, MSG_CALL_FRUIT, scan.way[LEFT_FRUIT], pl.walked | (left << 1));
  // what is left to take: pods and slabs
  else if (left_total(scan) > 0) game_set_msg(g, MSG_CALL_LEFT, left_pack_ways(scan), pl.walked | (left_pack_counts(scan) << 1));
  else if (pl.walked) game_set_msg(g, MSG_CALL_NONE, 0, 1);
  game_emit(g, EV_CALLED, lifted, left);
  day_spend(g, lv, COST_CALL);
}
