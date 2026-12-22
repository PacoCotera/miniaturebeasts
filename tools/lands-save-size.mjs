// How big the save's text is with one, two and three lands walked, each filled as a well walked land is: every place of the map shown
// to the last row, and (with --full) every other list of the land at two digits too. Uses the save's own parts (store/save/lands.mjs).
// usage: node tools/lands-save-size.mjs [--full]   prints the text's length for 1 to 3 lands and how many lands the browser's 5 MB holds
import { save_new } from '../src/store/save/record.mjs';
import { codec_write } from '../src/store/save/codec.mjs';
import { land_put_away, land_bring_in, land_set_out } from '../src/store/save/lands.mjs';
import { SAVE_LAND } from '../src/data/save-lands.mjs';
import { MAP_CELLS, ROWS_MAX } from '../src/data/save-limits.mjs';

const BROWSER_STORE = 5 * 1024 * 1024;
const full = process.argv.includes('--full');

// The land in play filled as a well walked one: all rows of all places shown, and with --full every other list at two digits.
function fill(rec) {
  for (const key of SAVE_LAND) {
    const list = rec[key];
    if (!full || !ArrayBuffer.isView(list) || key.startsWith('tile_')) continue;
    list.fill(list instanceof Float64Array ? 0.77 : 77);
  }
  rec.tile_count = MAP_CELLS;
  for (let cell = 0; cell < MAP_CELLS; cell++) { rec.tile_cell[cell] = cell; rec.tile_h[cell] = ROWS_MAX; }
  rec.tile_rows.fill(0xffffffff);
}

const rec = save_new();
rec.land_n = 3;
rec.land_slot[1] = 13;
rec.land_slot[2] = 14;
land_set_out(rec);
for (let lands = 1; lands <= 3; lands++) {
  fill(rec);
  const length = codec_write(rec).length;
  const fit = Math.floor(BROWSER_STORE / (length / lands));
  console.log(`${lands} walked: ${length} characters; at this size the browser's 5 MB holds ${fit} lands`);
  if (lands < 3) {
    land_put_away(rec, 0);
    land_bring_in(rec, lands, 0);
  }
}
