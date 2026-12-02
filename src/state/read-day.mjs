// Read-only query on the day's clock for the screens (a screen never calls a rule): the part of day a count of light spent means. rules/day.mjs re-exports it.
import { DAY_PART_N, PART_FROM } from '../data/day.mjs';

// The part of day after `spent` light is gone: 0 at dawn, the last light is night. Out of range reads as the nearest end.
export function day_part(spent) {
  let part = 0;
  for (let i = 1; i < DAY_PART_N; i++) if (spent >= PART_FROM[i]) part = i;
  return part;
}
