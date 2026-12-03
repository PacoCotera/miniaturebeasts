// The day's habit record of an old save (`day.hab`): the keys `fed:<id>` say which named Loikas were fed from the hand today; the record carries them, in the order the save lists them, because
// nightfall closes each into her pod (rules/night.mjs). The keys `<id>:sleep` say what her sleep habit did today (played, lost, missed):
// they are carried as the day's sleep record. The other keys of `day.hab`
// (the calm and shake habits' keys, the sightings paid) are not carried: they stay a counted line of the dropped list. `habits{}` (what
// each named Loika has learnt) carries what her sleep card has learnt.
import { scan_add } from './scan.mjs';
import { FED_MAX, ID_MAX } from '../data/night.mjs';
import { DAY_PLAYED, DAY_LOST, DAY_MISSED, GOT_COAT, GOT_FACE, GOT_PLACE } from '../data/habit.mjs';

// A key `fed:<id>` of the day's habit record with a plain id inside the rewrite's table. Returns the id, or -1.
function fed_id_of(key, value) {
  if (!value || key.slice(0, 4) !== 'fed:') return -1;
  const digits = key.slice(4);
  if (!/^[0-9]+$/.test(digits) || +digits >= ID_MAX) return -1;
  return +digits;
}

// A key `<id>:sleep` with a plain id inside the table and a state the rewrite names. Returns the id, or -1.
function sleep_id_of(key, value) {
  const m = /^([0-9]+):sleep$/.exec(key);
  if (!m || +m[1] >= ID_MAX || (value !== 'played' && value !== 'lost' && value !== 'missed')) return -1;
  return +m[1];
}

const SLEEP_STATE = { played: DAY_PLAYED, lost: DAY_LOST, missed: DAY_MISSED };

export function conv_day_hab(sc, rec, hab) {
  if (!hab || typeof hab !== 'object' || Array.isArray(hab)) return;
  const keys = Object.keys(hab);
  let left = 0;
  for (let i = 0; i < keys.length; i++) {
    const id = fed_id_of(keys[i], hab[keys[i]]);
    const sleep = id < 0 ? sleep_id_of(keys[i], hab[keys[i]]) : -1;
    if (sleep >= 0) rec.night_sleep[sleep] = SLEEP_STATE[hab[keys[i]]];
    else if (id < 0) left += 1;
    else if (rec.night_fed_count < FED_MAX) {
      rec.night_fed_id[rec.night_fed_count] = id;
      rec.night_fed_count += 1;
    } else left += 1;
  }
  if (left > 0) scan_add(sc, 'day.hab', left);
}

// What her sleep card has learnt: `habits[id].sleep.got` { coat, face, place } as three bits. What else the old save holds of a habit (the
// ranges noted, the best, plays, the sample, sights; the calm and shake
// habits) stays dropped, counted as one for each such record.
export function conv_habits(sc, rec, habits) {
  if (!habits || typeof habits !== 'object' || Array.isArray(habits)) return;
  const ids = Object.keys(habits);
  let left = 0;
  for (let i = 0; i < ids.length; i++) left += habits_of(rec, ids[i], habits[ids[i]]);
  if (left > 0) scan_add(sc, 'habits', left);
}

// One Loika's records of what she has done (by habit): her sleep card's bits are carried; returns how many records stay dropped.
function habits_of(rec, id, kinds) {
  if (!kinds || typeof kinds !== 'object') return 1;
  const ok = /^[0-9]+$/.test(id) && +id < ID_MAX;
  const names = Object.keys(kinds);
  let left = 0;
  for (let k = 0; k < names.length; k++) left += names[k] === 'sleep' && ok ? sleep_card(rec, +id, kinds.sleep) : 1;
  return left;
}

// Her sleep card's learnt bits from `sleep.got` { coat, face, place }. Returns 1 when the record holds more than that (the notes of her
// sleep), else 0.
function sleep_card(rec, id, sleep) {
  if (!sleep || typeof sleep !== 'object') return 1;
  const got = sleep.got || {};
  rec.night_sleep_got[id] = (got.coat ? GOT_COAT : 0) | (got.face ? GOT_FACE : 0) | (got.place ? GOT_PLACE : 0);
  return Object.keys(sleep).some((f) => f !== 'got') ? 1 : 0;
}
