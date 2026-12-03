// Read-only query on the day's clock for the screens (a screen never calls a rule): the part of day a count of light spent means. rules/day.mjs re-exports it.
import { DAY_PART_N, PART_FROM, PART_DUSK, PART_NIGHT } from '../data/day.mjs';
import { GONE_NIGHT_AT, GONE_NIGHT_MAX } from '../data/ease.mjs';

// The part of day after `spent` light is gone: 0 at dawn, the last light is night. Out of range reads as the nearest end.
export function day_part(spent) {
  let part = 0;
  for (let i = 1; i < DAY_PART_N; i++) if (spent >= PART_FROM[i]) part = i;
  return part;
}

// The key of a Loika's bolt made in `part` of the day, when `nights` nights have passed (rec.cr_gone_key): a bolt made at dusk or at
// night ends with that night, any other with its part of day. The one place that says so: the rule that makes a bolt, the converter
// and the migration of format 14 all ask here.
export function gone_key(part, nights) {
  return part === PART_DUSK || part === PART_NIGHT ? GONE_NIGHT_AT + Math.min(nights, GONE_NIGHT_MAX) : part;
}
