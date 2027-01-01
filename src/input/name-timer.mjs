// The place's name in the message line lasts PLACE_NAME_MS, the line for a new land LAND_NAME_MS,
// counted from the first frame it stands (the reference's placeNameExpire);
// any other message is not timed.
import { PLACE_NAME_MS, LAND_NAME_MS } from '../data/walk.mjs';
import { MSG_PLACE_NAMED, MSG_LAND_NAMED } from '../data/codes.mjs';

export function name_timer_new() {
  return { since: -1, kind: 0, land: 0 };
}

// kind: the game's message now, land: its first number (the land a land line names), so a line for another land starts its own clock.
// Returns 1 when the name has run its time: the caller clears the message and redraws.
export function name_timer_tick(timer, kind, now, land) {
  if (kind !== MSG_PLACE_NAMED && kind !== MSG_LAND_NAMED) {
    timer.since = -1;
    return 0;
  }
  if (timer.since < 0 || timer.kind !== kind || timer.land !== land) {
    timer.kind = kind;
    timer.land = land;
    timer.since = now;
    return 0;
  }
  if (now - timer.since < (kind === MSG_LAND_NAMED ? LAND_NAME_MS : PLACE_NAME_MS)) return 0;
  timer.since = -1;
  return 1;
}
