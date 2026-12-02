// The day's habit record of an old save (`day.hab`): the keys `fed:<id>` say which named Loikas were fed from the hand today; the record carries them, in the order the save lists them, because
// nightfall closes each into her pod (rules/night.mjs). The other keys of `day.hab` (played, lost, missed, the sightings paid) are not carried: they stay a counted line of the dropped list.
import { scan_add } from './scan.mjs';
import { FED_MAX, ID_MAX } from '../data/night.mjs';

// A key `fed:<id>` of the day's habit record with a plain id inside the rewrite's table. Returns the id, or -1.
function fed_id_of(key, value) {
  if (!value || key.slice(0, 4) !== 'fed:') return -1;
  const digits = key.slice(4);
  if (!/^[0-9]+$/.test(digits) || +digits >= ID_MAX) return -1;
  return +digits;
}

export function conv_day_hab(sc, rec, hab) {
  if (!hab || typeof hab !== 'object' || Array.isArray(hab)) return;
  const keys = Object.keys(hab);
  let left = 0;
  for (let i = 0; i < keys.length; i++) {
    const id = fed_id_of(keys[i], hab[keys[i]]);
    if (id < 0) left += 1;
    else if (rec.night_fed_count < FED_MAX) {
      rec.night_fed_id[rec.night_fed_count] = id;
      rec.night_fed_count += 1;
    } else left += 1;
  }
  if (left > 0) scan_add(sc, 'day.hab', left);
}
