// The habits' part of the save's record (format 14; a record of format 13 reads them at their start values: no habit plays, none is
// recorded today, nothing is learnt). pl_cr_hab* are the places' creatures' habit that
// plays (data/habit.mjs HAB_*), the actions of it gone by and the length of her tell, by the place's cell * CR_MAX and the creature's
// place in its list; lc_* are the same for an old save's creature list, with the tiles
// of her four haunts as that save had them (-1 none); night_sleep is the day's record of each Loika's sleep habit (none, played, lost,
// missed) by the Loika's id. Format 20: night_hab_rec what she has learnt and given of each habit (the GOT_* bits, noted, the keepsake;
// a byte for each of her habits, her id * HAB_N + the habit) and night_noted the day's notes of her; pl_cr_hab_notes and lc_hab_notes the
// ranges noted of a play. record.mjs spreads it into save_new.
import { CR_MAX, SLOT_N } from '../../data/creatures.mjs';
import { MAP_CELLS, LIVE_CR_MAX } from '../../data/save-limits.mjs';
import { ID_MAX, READ_MAX } from '../../data/night.mjs';
import { HAB_N } from '../../data/habit.mjs';

export function habit_rec_new() {
  const slots = MAP_CELLS * CR_MAX;
  return {
    pl_cr_hab: new Uint8Array(slots),
    pl_cr_hab_n: new Uint8Array(slots),
    pl_cr_hab_tell: new Uint8Array(slots),
    pl_cr_hab_notes: new Uint8Array(slots),   // format 20: the ranges noted of the play in progress
    lc_hs_at: new Int16Array(LIVE_CR_MAX * SLOT_N).fill(-1),
    lc_hab: new Uint8Array(LIVE_CR_MAX),
    lc_hab_n: new Uint8Array(LIVE_CR_MAX),
    lc_hab_tell: new Uint8Array(LIVE_CR_MAX),
    lc_hab_notes: new Uint8Array(LIVE_CR_MAX),
    night_sleep: new Uint8Array(ID_MAX),
    night_shake: new Uint8Array(ID_MAX),             // format 24: the day's record of her shake habit
    night_hab_rec: new Uint8Array(ID_MAX * HAB_N),   // format 20: what she has learnt and given of each habit (was night_sleep_got)
    night_noted: new Uint8Array(ID_MAX),             // format 20: the day's notes of her
    night_calm_win: new Uint8Array(ID_MAX),          // format 24: how her calm window went today (CW_* of data/habit.mjs)
    night_calmed: new Uint8Array(ID_MAX),            // format 31: the day's record of her calm habit
    night_read_n: 0,                       // format 19: the prints read today: how many, and for each the Loika and the tile of her haunt
    night_read_id: new Int16Array(READ_MAX),
    night_read_x: new Uint8Array(READ_MAX),
    night_read_y: new Uint8Array(READ_MAX),
  };
}
