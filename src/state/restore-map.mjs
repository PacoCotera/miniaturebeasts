// What the map keeps of each place, in the record and out of it (format 22): tracks read, the day a tile was last lifted, fruit known and
// the trodden line; the place he made his target (format 27) his own marks (format 42) and where the cassettes are (format 44).
// Like restore.mjs it assigns to the game record's fields and goes through no rule:
// its record is store/save/record-map.mjs's, the game's fields are state/place.mjs's.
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
  game.last_start = rec.last_start[0];
  game.own_marks.count = rec.mark_count;
  game.own_marks.cell.set(rec.mark_cell);
  game.own_marks.tile_x.set(rec.mark_x);
  game.own_marks.tile_y.set(rec.mark_y);
  game.own_marks.shape.set(rec.mark_shape);
  game.cassette.state.set(rec.cassette_state);
  game.cassette.owner.set(rec.cassette_owner);
  game.cassette.name.set(rec.cassette_name);
  game.cassette.land.set(rec.cassette_land);
  game.cassette.spot.set(rec.cassette_spot);
  game.cassette.cell.set(rec.cassette_cell);
  game.cassette.x.set(rec.cassette_x);
  game.cassette.y.set(rec.cassette_y);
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
  rec.last_start[0] = game.last_start;
  rec.mark_count = game.own_marks.count;
  rec.mark_cell.set(game.own_marks.cell);
  rec.mark_x.set(game.own_marks.tile_x);
  rec.mark_y.set(game.own_marks.tile_y);
  rec.mark_shape.set(game.own_marks.shape);
  rec.cassette_state.set(game.cassette.state);
  rec.cassette_owner.set(game.cassette.owner);
  rec.cassette_name.set(game.cassette.name);
  rec.cassette_land.set(game.cassette.land);
  rec.cassette_spot.set(game.cassette.spot);
  rec.cassette_cell.set(game.cassette.cell);
  rec.cassette_x.set(game.cassette.x);
  rec.cassette_y.set(game.cassette.y);
}
