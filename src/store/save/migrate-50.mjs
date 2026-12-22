// Format 49 to 50: the one land's three numbers (region_slot_x, region_slot_y, region_turn_seen) become the list of open lands, one row.
// `old` holds what lift_one_land took out of the text.
import { SAVE_OK, SAVE_ERR_FIELD } from '../../data/save-limits.mjs';

// Lifted from a text older than 50 for the step below. Each is a whole number of the old range (a slot: across and down, 0 to 4).
const LIFTED_49 = [['region_slot_x', 0, 4], ['region_slot_y', 0, 4], ['region_turn_seen', 0, 2 ** 31 - 1]];

export function lift_one_land(doc, old) {
  let err = SAVE_OK;
  for (const [key, least, most] of LIFTED_49) {
    old[key] = doc[key];
    delete doc[key];
    if (old[key] !== undefined && !(Number.isInteger(old[key]) && old[key] >= least && old[key] <= most)) err = SAVE_ERR_FIELD;
  }
  return err;
}

// A record of format 49 held one land as three numbers; the list of open lands now holds it. The three are the list's one row. Their start
// values (slot 2 across, 2 down, turn 0) are what a new game's row holds, so a text that left them out reads the same.
export function migrate_49_to_50(rec, old) {
  rec.land_n = 1;
  const down = old.region_slot_y === undefined ? 2 : old.region_slot_y;
  const across = old.region_slot_x === undefined ? 2 : old.region_slot_x;
  rec.land_slot[0] = down * 5 + across;
  rec.land_opened[0] = 0;
  rec.land_played[0] = old.region_turn_seen === undefined ? 0 : old.region_turn_seen;
  rec.land_now = 0;
  rec.format = 50;
}
