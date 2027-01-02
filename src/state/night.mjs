// The records of the night inside the one game record (state/game.mjs holds it as g.night): which Loikas have been met and named, which
// were fed today, who stands eating, who woke this press, and the pod a "take her up" waits on. Plain numbers in fixed arrays indexed by
// the Loika's realm id (the reference's S.named, S.metIds, habDay()['fed:' + id], c.eat and S.ui.swap). A note names the setter rules call;
// the file's own copy, clear and load functions and the save's load (restore.mjs) assign too. Nothing outside state/ assigns to them. Her
// pod itself is a row of state/hold.mjs (the ground list or the case): one row, moved, never copied.
import { SP_FLAGS, SPF_ROUTINE, SPF_ROUND, SPF_SUNS, SP_SETTLE, SP_WET, WET_AIRS } from '../data/species.mjs';
import { HAB_N, DAY_NONE, CW_STATE, CW_CAME } from '../data/habit.mjs';
import { ROUND_EATING, ROUND_NAPPING } from '../data/round.mjs';
import { ID_MAX, FED_MAX, MET_MAX, READ_MAX, SIGHT_NIGHT_SQ } from '../data/night.mjs';
import { SIGHT_FOG_SQ } from '../data/weather.mjs';
import { DAY_PART_N, PART_FROM, PART_MORNING, PART_DUSK, PART_NIGHT, CALL_R_NIGHT } from '../data/day.mjs';
import { PARTNER_CALL_FOG } from '../data/partner.mjs';
import { partner_lights, partner_glow_reach } from './partner-lights.mjs';
import { GONE_NIGHT_AT, GONE_NIGHT_MAX } from '../data/ease.mjs';
import { CALL_R } from '../data/walk.mjs';
import { weather_in_bank } from './weather.mjs';

export function night_new() {
  return {
    named: new Uint8Array(ID_MAX),          // writer: night_met_add. 1 once she has been met and named.
    name_no: new Uint16Array(ID_MAX),       // writer: night_met_add. Her name's number (data/loika-names.mjs), 0 until she is met.
    met_n: 0,                               // writer: night_met_add
    met_id: new Int16Array(MET_MAX),        // writer: night_met_add. The order they were met.
    fed: new Uint8Array(ID_MAX),            // writer: night_fed_add, night_fed_clear. 1 while she is fed today.
    fed_n: 0,                               // writer: night_fed_add, night_fed_clear
    fed_id: new Int16Array(FED_MAX),        // writer: night_fed_add, night_fed_clear. The order they were fed.
    eat: new Uint8Array(ID_MAX),            // writer: night_eat_set, night_eat_tick. Actions she still stands eating.
    // writer: night_woke_set, night_woke_take. 1 for a Loika whose pod opened in this press: her routine starts with the next.
    woke: new Uint8Array(ID_MAX),
    // writer: night_home_set. The expedition (1 to 255) her pod went home in a sealed crate, 0 before: the realm never makes her again.
    home: new Uint8Array(ID_MAX),
    // writer: night_earned_add. What he did with her, for good (data/night.mjs EARNED_*): fed by hand, settled, followed.
    earned: new Uint8Array(ID_MAX),
    // writer: night_sleep_set, night_sleep_clear. The day's record of her sleep habit (data/habit.mjs DAY_*): none, played,
    // lost. Cleared with the fed flags.
    sleep: new Uint8Array(ID_MAX),
    // writer: night_shake_set, night_shake_clear. The day's record of her shake habit, the same codes as sleep's. Cleared with it.
    shake: new Uint8Array(ID_MAX),
    // writer: restore, night_calmed_set, night_calmed_clear. The day's record of her calm habit, the codes of sleep's. Cleared with it.
    calmed: new Uint8Array(ID_MAX),
    // writer: restore, night_calm_set, night_calm_came, night_calm_clear. How her calm window went today (data/habit.mjs CW_*, and CW_CAME
    // once the drawn one came near). Cleared with the day's sleep record.
    calm_win: new Uint8Array(ID_MAX),
    // writer: restore, night_rec_set. What she has learnt and given of each habit, a byte for each of her habits (index id * HAB_N + the
    // habit's code, data/habit.mjs: the plain sight is HAB_NONE): the GOT_* bits, REC_NOTED and REC_KEPT.
    hab_rec: new Uint8Array(ID_MAX * HAB_N),
    // writer: restore, night_noted_add, night_noted_clear. The day's notes of her: the NOTED_* bits.
    noted: new Uint8Array(ID_MAX),
    // writer: night_read_add, night_read_clear. The day's record of her prints read, one row each: the Loika and the tile of her haunt
    // (the reference's habDay()['read:' + id + ':' + x + ',' + y]).
    read_n: 0,
    read_id: new Int16Array(READ_MAX),
    read_x: new Uint8Array(READ_MAX),
    read_y: new Uint8Array(READ_MAX),
    // writer: night_set_confirm. The pod (place in the ground list) a "take her up" waits on, -1 when none.
    confirm: -1,
    // writer: night_set_confirm, night_swap_move. The row the swap question marks (the Case's pods, then the way out); not saved.
    swap: 0,
  };
}

// Does the kind (a name number's high byte) settle for him, as the Tuikis do: 1, else 0.
export function night_kind_settles(kind) {
  return SP_SETTLE[kind] !== 0 ? 1 : 0;
}

// Does the kind (a name number's high byte) air its scales after rain, as the Tuliko does: 1, else 0. Her day's bond is that airing.
export function night_kind_airs(kind) {
  return SP_WET[kind] === WET_AIRS ? 1 : 0;
}

// Has the creature with this realm id been met and named. A visitor's id is outside the table: she is never named.
export function night_is_named(night, id) {
  return id < ID_MAX && night.named[id] !== 0 ? 1 : 0;
}

// Has the creature been met and named, and is she of a kind that keeps a routine (her name number holds her kind): the Loika's own life
// (her page, her notes, her last sighting) reads this, not night_is_named.
export function night_is_routine(night, id) {
  return night_is_named(night, id) === 1 && name_is_routine(night.name_no[id]) === 1 ? 1 : 0;
}

// Does the kind in a name number (the Log's row keeps it) keep a routine.
export function name_is_routine(no) {
  return (SP_FLAGS[no >> 8] & SPF_ROUTINE) !== 0 ? 1 : 0;
}

// Has the creature been met and named, and is she of a kind that keeps a routine or a round: the kinds that have a page (the Loika, the
// Untuva). Her page, its pad and the field menu's row read this; her notes and her follow line stay the routine's.
export function night_has_page(night, id) {
  return night_is_named(night, id) === 1 && (SP_FLAGS[night.name_no[id] >> 8] & (SPF_ROUTINE | SPF_ROUND)) !== 0 ? 1 : 0;
}

const SPF_PAGE_KINDS = SPF_ROUTINE | SPF_ROUND | SPF_SUNS;

// Has the creature been met and named, and does her kind have a page of its own to open: a kind with a routine or a round, and the
// Rupar (her slats to the sun, SPF_SUNS). Only her page, its pad and its count read this; night_has_page stays the rules' test, so a
// flag of hers does not change anything she does.
export function night_has_her_page(night, id) {
  return night_is_named(night, id) === 1 && name_has_her_page(night.name_no[id]) === 1 ? 1 : 0;
}

// Does the kind in a name number (the Log's row keeps it) have a page of its own to open: the same kinds as night_has_her_page.
export function name_has_her_page(no) {
  return (SP_FLAGS[no >> 8] & SPF_PAGE_KINDS) !== 0 ? 1 : 0;
}

// She is met: named at first sight with the name number `no`. Returns 1 when she was not named yet; 0 for one named already and for an
// id outside the table (a visitor).
export function night_met_add(night, id, no) {
  if (id < 0 || id >= ID_MAX || night.named[id] || night.met_n >= MET_MAX) return 0;
  night.named[id] = 1;
  night.name_no[id] = no;
  night.met_id[night.met_n] = id;
  night.met_n += 1;
  return 1;
}

// Was the creature of this id fed today: 0 for one the table has no place for (a visitor from the next cell).
export function night_fed_of(night, id) {
  return id < ID_MAX ? night.fed[id] : 0;
}

export function night_fed_add(night, id) {
  if (night.fed[id] || night.fed_n >= FED_MAX) return;
  night.fed[id] = 1;
  night.fed_id[night.fed_n] = id;
  night.fed_n += 1;
}

// A new day: nobody is fed today.
export function night_fed_clear(night) {
  for (let i = 0; i < night.fed_n; i++) night.fed[night.fed_id[i]] = 0;
  night.fed_n = 0;
}

// What the day's record says of the sleep habit of the creature of this id (DAY_*): none for one the table has no place for.
export function night_sleep_of(night, id) {
  return id < ID_MAX ? night.sleep[id] : DAY_NONE;
}

// The day's record of her sleep habit: played or lost (the reference's S.day.hab['id:sleep']).
export function night_sleep_set(night, id, state) {
  night.sleep[id] = state;
}

// A new day: no habit has played today.
export function night_sleep_clear(night) {
  night.sleep.fill(0);
}

// The day's record of her shake habit: played or lost (the reference's S.day.hab['id:shake']).
export function night_shake_set(night, id, state) {
  night.shake[id] = state;
}

// A new day: no shake has played today.
export function night_shake_clear(night) {
  night.shake.fill(0);
}

// The day's record of her calm habit: played or lost (the reference's S.day.hab['id:calm']).
export function night_calmed_set(night, id, state) {
  night.calmed[id] = state;
}

// A new day: no calm habit has played today. An Untuva's meal or nap in progress stays: her saved state keeps it with the place.
// A Loika's codes are 0 to 3, so hers clear.
export function night_calmed_clear(night) {
  for (let id = 0; id < night.calmed.length; id++) night.calmed[id] &= ROUND_NAPPING | ROUND_EATING;
}

// The day's record of an Untuva's round (data/round.mjs ROUND_*): the byte of the calm habit, which no Untuva has, cleared with it.
// A visitor from the next cell (id past the table) keeps no round.
export function night_round_of(night, id) {
  return id < ID_MAX ? night.calmed[id] : 0;
}

export function night_round_set(night, id, record) {
  if (id < ID_MAX) night.calmed[id] = record;
}

// How her calm window went today: CW_NONE until a draw was made or failed.
export function night_calm_of(night, id) {
  return night.calm_win[id] & CW_STATE;
}

// Her calm window went as `state` (CW_*); the drawn one's coming is kept.
export function night_calm_set(night, id, state) {
  night.calm_win[id] = (night.calm_win[id] & CW_CAME) | state;
}

// The drawn one came near her today.
export function night_calm_came(night, id) {
  night.calm_win[id] |= CW_CAME;
}

// A new day: no calm window has gone yet.
export function night_calm_clear(night) {
  night.calm_win.fill(0);
}

// Her record of habit `hab` takes the bits (GOT_*, REC_*).
export function night_rec_set(night, id, hab, bits) {
  night.hab_rec[id * HAB_N + hab] |= bits;
}

// Her record of habit `hab`.
// Has she any habit noted (or its keepsake given), of any of her habits.
export function night_rec_any(night, id) {
  for (let hab = 0; hab < HAB_N; hab++) if (night.hab_rec[id * HAB_N + hab] !== 0) return true;
  return false;
}

export function night_rec(night, id, hab) {
  return night.hab_rec[id * HAB_N + hab];
}

// The day's note NOTED_* `bit` of her is made.
export function night_noted_add(night, id, bit) {
  night.noted[id] |= 1 << bit;
}

// Is the day's note NOTED_* `bit` of her made.
export function night_noted_has(night, id, bit) {
  return (night.noted[id] >> bit) & 1;
}

// A new day: none of her is noted today.
export function night_noted_clear(night) {
  night.noted.fill(0);
}

// Were the prints of Loika `id` at the haunt tile (x, y) read today.
export function night_read_has(night, id, x, y) {
  for (let i = 0; i < night.read_n; i++) if (night.read_id[i] === id && night.read_x[i] === x && night.read_y[i] === y) return 1;
  return 0;
}

// The prints of Loika `id` at the haunt tile (x, y) were read today; a full day's record keeps no more.
export function night_read_add(night, id, x, y) {
  if (night_read_has(night, id, x, y) || night.read_n >= READ_MAX) return;
  night.read_id[night.read_n] = id;
  night.read_x[night.read_n] = x;
  night.read_y[night.read_n] = y;
  night.read_n += 1;
}

// A new day: no prints are read today.
export function night_read_clear(night) {
  night.read_n = 0;
}

export function night_eat_set(night, id, left) {
  night.eat[id] = left;
}

// One action of her eating has gone by; returns 1 while she is still eating after it.
export function night_eat_tick(night, id) {
  if (night.eat[id] > 0) night.eat[id] -= 1;
  return night.eat[id] > 0 ? 1 : 0;
}

export function night_woke_set(night, id) {
  night.woke[id] = 1;
}

// The creatures' turn asks whether her pod opened in this press: if so her routine waits for the next one. Returns 1 once.
export function night_woke_take(night, id) {
  const was = night.woke[id];
  night.woke[id] = 0;
  return was;
}

// Her pod went home in the crate sealed into the Bay (the reference's sendSleepersHome).
export function night_home_set(night, id, expedition) {
  // the reference's homeIds[id].d (:1828); a crate may carry 0, and a byte holds 255
  night.home[id] = Math.min(Math.max(expedition, 1), 255);
}

// He did `bit` (EARNED_*) with her: kept for good, unlike the day's fed flag.
export function night_earned_add(night, id, bit) {
  if (id >= 0 && id < ID_MAX) night.earned[id] |= bit;
}

export function night_set_confirm(night, pod) {
  night.confirm = pod;
  night.swap = 0;
}

// The marked row of the swap question moves by `step` (-1 up, 1 down) among `rows` (the Case's pods and the way out), round the ends.
export function night_swap_move(night, step, rows) {
  night.swap = (night.swap + step + rows) % rows;
}

// The part of day after `spent` light is gone: 0 at dawn, the last light is night. Out of range reads as the nearest end.
export function day_part(spent) {
  let part = 0;
  for (let i = 1; i < DAY_PART_N; i++) if (spent >= PART_FROM[i]) part = i;
  return part;
}

// Is it day: the light spent is before dusk (dawn to the last of the afternoon)?
export function day_is_light(spent) {
  return day_part(spent) < PART_DUSK;
}

// The dew lies from the start of dusk to the end of the morning.
export function dew_lies(part) {
  return part >= PART_DUSK || part <= PART_MORNING ? 1 : 0;
}

// The key of a Loika's bolt made in `part` of the day, when `nights` nights have passed (rec.cr_gone_key): a bolt made at dusk or at
// night ends with that night, any other with its part of day. The one place that says so: the rule that makes a bolt, the converter
// and the migration of format 14 all ask here.
export function gone_key(part, nights) {
  return part === PART_DUSK || part === PART_NIGHT ? GONE_NIGHT_AT + Math.min(nights, GONE_NIGHT_MAX) : part;
}

// Is it dawn now (the first light of the day, before morning)?
export function at_dawn(game) {
  return day_part(game.spent) === 0;
}

// Is it night now (the last of the light)?
export function at_night(game) {
  return day_part(game.spent) === PART_NIGHT;
}

function in_bank(game) {
  return weather_in_bank(game.weather, game.acts, game.cell);
}

// The squared sight in whole numbers: 0 for no limit (by day outside the bank), the night's 12 (25 with a Tuikis at his heel), the bank's
// 20 by day; at night in the bank the smaller. `turned`: 1 for the creatures' turn of an action that ended the day, which the
// reference takes before the clock moves on, so in the night that ends.
export function sight_d2(game, turned = 0) {
  const night = partner_lights(game) === 1 ? partner_glow_reach(game) ** 2 : SIGHT_NIGHT_SQ;
  if (turned === 1 || at_night(game)) return in_bank(game) !== 0 ? Math.min(night, SIGHT_FOG_SQ) : night;
  return in_bank(game) !== 0 ? SIGHT_FOG_SQ : 0;
}

// The Call's reach in tiles: 4 at night or in the bank, else 7; in the bank a Tuikis at his heel makes it 6.
export function sight_call_reach(game) {
  if (in_bank(game) !== 0) return partner_lights(game) === 1 ? PARTNER_CALL_FOG : CALL_R_NIGHT;
  return at_night(game) ? CALL_R_NIGHT : CALL_R;
}
