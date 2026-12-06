// What the map keeps of each place, in the record and out of it (format 22): tracks read, the day a tile was last lifted, fruit known and
// the trodden line; and the place he made his target (format 27). Like restore.mjs it assigns to the game record's fields and goes through
// no rule; the record's fields are store/save/record-map.mjs's, the game's are the place record's (state/place.mjs).
import { MAP_CELLS, ROWS_MAX } from '../data/save-limits.mjs';

export function load_map(rec, game) {
  for (let cell = 0; cell < MAP_CELLS; cell++) {
    const place = game.place[cell];
    place.tracks = rec.pl_tracks[cell];
    place.sweep_turn = rec.pl_tracks_turn[cell];
    place.signs = rec.pl_signs[cell];
    place.kinds = rec.pl_kinds[cell];
    place.seen_day = rec.pl_seen_day[cell];
    place.fruit_known = rec.pl_fruit[cell];
    place.trod.set(rec.trod_rows.subarray(cell * ROWS_MAX, (cell + 1) * ROWS_MAX));
  }
  game.target = rec.target_cell[0];
  game.target_who = rec.target_who[0];
}

export function write_map(rec, game) {
  for (let cell = 0; cell < MAP_CELLS; cell++) {
    const place = game.place[cell];
    rec.pl_tracks[cell] = place.tracks;
    rec.pl_tracks_turn[cell] = place.sweep_turn;
    rec.pl_signs[cell] = place.signs;
    rec.pl_kinds[cell] = place.kinds;
    rec.pl_seen_day[cell] = place.seen_day;
    rec.pl_fruit[cell] = place.fruit_known;
    rec.trod_rows.set(place.trod, cell * ROWS_MAX);
  }
  rec.target_cell[0] = game.target;
  rec.target_who[0] = game.target_who;
}
