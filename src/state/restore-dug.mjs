// What a Rupar left on this expedition, in the record and out of it (format 52: dg_*). Like restore-strike.mjs it assigns to the game
// record's fields through state/'s writers and goes through no rule. The list is the land's expedition (data/save-lands.mjs), so the
// whole of it is the land in play's.
import { DUG_MAX } from '../data/dug.mjs';
import { dug_clear, dug_add, dug_sync } from './dug.mjs';

// rec into game.
export function load_dug(rec, game) {
  dug_clear(game.dug);
  for (let i = 0; i < rec.dg_count; i++) dug_add(game.dug, rec.dg_kind[i], rec.dg_cell[i], rec.dg_x[i], rec.dg_y[i]);
  dug_sync(game);
}

// game into rec, in place. The list is cleared past its count, so two records of the same game are the same bytes.
export function write_dug(rec, game) {
  const dug = game.dug;
  rec.dg_count = dug.count;
  for (let i = 0; i < DUG_MAX; i++) {
    rec.dg_cell[i] = dug.cell[i];
    rec.dg_kind[i] = dug.kind[i];
    rec.dg_x[i] = dug.x[i];
    rec.dg_y[i] = dug.y[i];
  }
}
