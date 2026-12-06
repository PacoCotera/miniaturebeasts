// The day's habit record of an old save (`day.hab`): the keys `fed:<id>` say which named Loikas were fed from the hand today; the record
// carries them, in the order the save lists them, because
// nightfall closes each into her pod (rules/night.mjs). The keys `<id>:sleep`, `<id>:shake` and `<id>:calm` say what her sleep, her shake
// and her calm habit did today (played, lost, missed): they are carried as the day's sleep, shake and calm records. The keys `cw:<id>`
// (how her calm window went:
// drawn, busy, none or off) and `cwc:<id>` (the drawn one came near her) are carried as the day's calm record, the keys `sn:`, `st:` and
// `sight:` (the notes made today) and `read:<id>:<x>,<y>` (the prints read today, rules/prints.mjs) as theirs. The other keys of
// `day.hab` (`calm-logged:<id>`, a bot's count) are not carried, a counted line of the dropped list. `habits{}` (what each named Loika
// has learnt)
// carries what her notes gave, that a range was noted and that the keepsake was given.
import { scan_add } from './scan.mjs';
import { FED_MAX, ID_MAX, READ_MAX } from '../data/night.mjs';
import {
  DAY_PLAYED, DAY_LOST, DAY_MISSED, GOT_COAT, GOT_FACE, GOT_PLACE, REC_NOTED, REC_KEPT, HAB_N, HAB_NONE, HAB_SLEEP, HAB_CALM, HAB_SHAKE,
  HAB_SAMPLE, RANGE_FAR, RANGE_MID, RANGE_NEAR, NOTED_SLEEPER, NOTED_STILL, NOTED_SIGHT, CW_DRAWN, CW_BUSY, CW_ALONE, CW_OFF, CW_CAME,
} from '../data/habit.mjs';

// A key `fed:<id>` of the day's habit record with a plain id inside the rewrite's table. Returns the id, or -1.
function fed_id_of(key, value) {
  if (!value || key.slice(0, 4) !== 'fed:') return -1;
  const digits = key.slice(4);
  if (!/^[0-9]+$/.test(digits) || +digits >= ID_MAX) return -1;
  return +digits;
}

// A key `<id>:sleep`, `<id>:shake` or `<id>:calm` with a plain id inside the table and a state the rewrite names. Returns the id, or -1.
function habit_id_of(key, value, habit) {
  const match = /^([0-9]+):([a-z]+)$/.exec(key);
  if (!match || match[2] !== habit || +match[1] >= ID_MAX || (value !== 'played' && value !== 'lost' && value !== 'missed')) return -1;
  return +match[1];
}

// A key `read:<id>:<x>,<y>`: her prints at the haunt tile read today. Returns [id, x, y], or null when it is not one the table holds.
function read_of(key, value) {
  const match = /^read:([0-9]+):([0-9]+),([0-9]+)$/.exec(key);
  if (!match || !value || +match[1] >= ID_MAX || +match[2] > 255 || +match[3] > 255) return null;
  return [+match[1], +match[2], +match[3]];
}

// a habit's key in the old day.hab, and the record's field
const DAY_RECORDS = [['sleep', 'night_sleep'], ['shake', 'night_shake'], ['calm', 'night_calmed']];
const DAY_STATE ={ played: DAY_PLAYED, lost: DAY_LOST, missed: DAY_MISSED };
const RANGE_OF = { far: RANGE_FAR, mid: RANGE_MID, near: RANGE_NEAR };

// A key of a note made today: `sn:<id>:<range>` of a sleeper, `st:<id>:<range>` of a plain sight, `sight:<id>` the sighting paid. Returns
// [id, the NOTED_* bit], or null when it is not one the table holds.
function noted_of(key, value) {
  const match = /^(sn|st):([0-9]+):(far|mid|near)$/.exec(key);
  if (match && value && +match[2] < ID_MAX) return [+match[2], (match[1] === 'sn' ? NOTED_SLEEPER : NOTED_STILL) + RANGE_OF[match[3]]];
  const sight = /^sight:([0-9]+)$/.exec(key);
  return sight && value && +sight[1] < ID_MAX ? [+sight[1], NOTED_SIGHT] : null;
}

const CW_OF = { drawn: CW_DRAWN, busy: CW_BUSY, none: CW_ALONE, off: CW_OFF };

// A key of the calm window of the day: `cw:<id>` how it went (drawn, busy, none or off), `cwc:<id>` that the drawn one came near her.
// Returns [id, the CW_* bits], or null when it is not one the table holds.
function calm_of(key, value) {
  const match = /^(cw|cwc):([0-9]+)$/.exec(key);
  if (!match || !value || +match[2] >= ID_MAX) return null;
  if (match[1] === 'cwc') return [+match[2], CW_CAME];
  return CW_OF[value] === undefined ? null : [+match[2], CW_OF[value]];
}

// A key of the day's notes, calm window or prints read: carried into the record when the record has room. Returns 1 when it was.
function day_key(rec, key, value) {
  const noted = noted_of(key, value);
  if (noted !== null) {
    rec.night_noted[noted[0]] |= 1 << noted[1];
    return 1;
  }
  const calm = calm_of(key, value);
  if (calm !== null) {
    rec.night_calm_win[calm[0]] |= calm[1];
    return 1;
  }
  const read = read_of(key, value);
  if (read === null || rec.night_read_n >= READ_MAX) return 0;
  rec.night_read_id[rec.night_read_n] = read[0];
  rec.night_read_x[rec.night_read_n] = read[1];
  rec.night_read_y[rec.night_read_n] = read[2];
  rec.night_read_n += 1;
  return 1;
}

// One key of the day's habit record: carried into the record when it is one of the kinds the rewrite keeps and the record has room.
// Returns 1 when it was.
function hab_key(rec, key, value) {
  const id = fed_id_of(key, value);
  if (id >= 0) {
    if (rec.night_fed_count >= FED_MAX) return 0;
    rec.night_fed_id[rec.night_fed_count] = id;
    rec.night_fed_count += 1;
    return 1;
  }
  for (const [habit, record] of DAY_RECORDS) {
    const kept = habit_id_of(key, value, habit);
    if (kept < 0) continue;
    rec[record][kept] = DAY_STATE[value];
    return 1;
  }
  return day_key(rec, key, value);
}

export function conv_day_hab(sc, rec, hab) {
  if (!hab || typeof hab !== 'object' || Array.isArray(hab)) return;
  const keys = Object.keys(hab);
  let left = 0;
  for (let i = 0; i < keys.length; i++) left += 1 - hab_key(rec, keys[i], hab[keys[i]]);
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

// One Loika's records of what she has done (by habit): what her notes gave, that a range was noted and that the keepsake was given are
// carried; returns how many records stay dropped.
function habits_of(rec, id, kinds) {
  if (!kinds || typeof kinds !== 'object') return 1;
  const ok = /^[0-9]+$/.test(id) && +id < ID_MAX;
  const names = Object.keys(kinds);
  let left = 0;
  for (let k = 0; k < names.length; k++) {
    const hab = HAB_OF[names[k]];
    left += ok && hab !== undefined ? habit_record(rec, +id, hab, kinds[names[k]]) : 1;
  }
  return left;
}

const HAB_OF = { still: HAB_NONE, sleep: HAB_SLEEP, calm: HAB_CALM, shake: HAB_SHAKE };
const HAB_FIELDS_CARRIED = ['got', 'ranges', 'sample'];

// What her notes gave: `got` { coat, face, place } as three bits.
function got_bits(got) {
  if (!got) return 0;
  return (got.coat ? GOT_COAT : 0) | (got.face ? GOT_FACE : 0) | (got.place ? GOT_PLACE : 0);
}

// One habit's record of her: what her notes gave, a range noted when `ranges` is not empty, the keepsake given when `sample` is set and
// the habit leaves one (the reference's SAMPLE: a tuft of the shake habit is the hold's, so it stays dropped). Returns 1 when the record
// holds more than that (the best range, the plays and sightings, which nothing reads), else 0.
function habit_record(rec, id, hab, old) {
  if (!old || typeof old !== 'object') return 1;
  const noted = old.ranges && Object.keys(old.ranges).length > 0 ? REC_NOTED : 0;
  const kept = old.sample && HAB_SAMPLE[hab] !== 0 ? REC_KEPT : 0;
  rec.night_hab_rec[id * HAB_N + hab] = got_bits(old.got) | noted | kept;
  const tuft = old.sample && kept === 0;
  return tuft || Object.keys(old).some((field) => !HAB_FIELDS_CARRIED.includes(field)) ? 1 : 0;
}
