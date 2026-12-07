// The ease part of the save's record (format 15; a record of format 14 reads them at their start values: every Loika at ease, no stay
// counted, a bolt kept as migrate.mjs says). pl_cr_* are the
// places' creatures' ease (data/ease.mjs EASE_*), the quiet count at it, the stay's count and the bolt's end (the key and the count of far
// actions), by the place's cell * CR_MAX and the creature's place in
// its list; lc_* are the same for an old save's creature list. record.mjs spreads it into save_new.
import { CR_MAX } from '../../data/creatures.mjs';
import { MAP_CELLS, LIVE_CR_MAX } from '../../data/save-limits.mjs';
import { GONE_NONE } from '../../data/ease.mjs';

export function ease_rec_new() {
  const slots = MAP_CELLS * CR_MAX;
  return {
    pl_cr_ease: new Uint8Array(slots),
    pl_cr_quiet: new Uint8Array(slots),
    pl_cr_crowd: new Uint8Array(slots),
    pl_cr_gone_key: new Int16Array(slots).fill(GONE_NONE),
    pl_cr_gone_rest: new Uint8Array(slots),
    // Added in format 41 (a record of 40 reads none kept: 0): the action count of a Loika's next idle beat (the reference's live.bt).
    pl_cr_bt: new Uint16Array(slots),
    lc_ease: new Uint8Array(LIVE_CR_MAX),
    lc_quiet: new Uint8Array(LIVE_CR_MAX),
    lc_crowd: new Uint8Array(LIVE_CR_MAX),
    lc_gone_key: new Int16Array(LIVE_CR_MAX).fill(GONE_NONE),
    lc_gone_rest: new Uint8Array(LIVE_CR_MAX),
    lc_gone_tile: new Int16Array(LIVE_CR_MAX).fill(-1),   // the tile her bolt walks to, y * TILE_KEY + x (-1 none)
  };
}
