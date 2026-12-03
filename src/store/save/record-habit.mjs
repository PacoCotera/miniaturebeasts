// The habits' part of the save's record (format 14; a record of format 13 reads them at their start values: no habit plays, none is
// recorded today, nothing is learnt). pl_cr_hab* are the places' creatures' habit that
// plays (data/habit.mjs HAB_*), the actions of it gone by and the length of her tell, by the place's cell * CR_MAX and the creature's
// place in its list; lc_* are the same for an old save's creature list, with the tiles
// of her four haunts as that save had them (-1 none); night_sleep is the day's record of each Loika's sleep habit (none, played, lost,
// missed) and night_sleep_got what her sleep card has learnt (coat, face and place bits),
// both by the Loika's id. record.mjs spreads it into save_new.
import { CR_MAX, SLOT_N } from '../../data/creatures.mjs';
import { MAP_CELLS, LIVE_CR_MAX } from '../../data/save-limits.mjs';
import { ID_MAX, READ_MAX } from '../../data/night.mjs';

export function habit_rec_new() {
  const n = MAP_CELLS * CR_MAX;
  return {
    pl_cr_hab: new Uint8Array(n),
    pl_cr_hab_n: new Uint8Array(n),
    pl_cr_hab_tell: new Uint8Array(n),
    lc_hs_at: new Int16Array(LIVE_CR_MAX * SLOT_N).fill(-1),
    lc_hab: new Uint8Array(LIVE_CR_MAX),
    lc_hab_n: new Uint8Array(LIVE_CR_MAX),
    lc_hab_tell: new Uint8Array(LIVE_CR_MAX),
    night_sleep: new Uint8Array(ID_MAX),
    night_sleep_got: new Uint8Array(ID_MAX),
    night_read_n: 0,                       // format 19: the prints read today: how many, and for each the Loika and the tile of her haunt
    night_read_id: new Int16Array(READ_MAX),
    night_read_x: new Uint8Array(READ_MAX),
    night_read_y: new Uint8Array(READ_MAX),
  };
}
