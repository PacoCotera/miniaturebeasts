// The place's name in the message line lasts PLACE_NAME_MS (the reference's placeNameExpire), counted from the first frame it stands;
// any other message is not timed.
import { PLACE_NAME_MS } from '../data/walk.mjs';
import { MSG_PLACE_NAMED, MSG_LAND_NAMED } from '../data/codes.mjs';

export function name_timer_new() {
  return { since: -1 };
}

// kind: the game's message now. Returns 1 when the name has run its time: the caller clears the message and redraws.
export function name_timer_tick(timer, kind, now) {
  if (kind !== MSG_PLACE_NAMED && kind !== MSG_LAND_NAMED) {
    timer.since = -1;
    return 0;
  }
  if (timer.since < 0) {
    timer.since = now;
    return 0;
  }
  if (now - timer.since < PLACE_NAME_MS) return 0;
  timer.since = -1;
  return 1;
}
