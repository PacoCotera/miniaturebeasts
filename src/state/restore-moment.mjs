// What each wild creature did on this expedition, in the record and out of it (format 53: moment_acts). Like restore-dug.mjs it assigns
// to the game record through state/'s writers and goes through no rule. The acts are the land's expedition (data/save-lands.mjs), so
// the whole of them is the land in play's.
import { moment_pack, moment_unpack } from './moment.mjs';

// rec into game.
export function load_moment(rec, game) {
  moment_unpack(game.moment, rec.moment_acts);
}

// game into rec, in place.
export function write_moment(rec, game) {
  moment_pack(game.moment, rec.moment_acts);
}
