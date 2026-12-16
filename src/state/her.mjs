// What her page keeps of each Loika, inside the one game record (state/game.mjs holds it as g.her): when and where she was met (the
// reference's S.pages[id].met: the day, the part of day, the place,
// where from the flag, and the world turn) and where and when she was last seen (S.seenAt[id]). Plain numbers in fixed arrays indexed by
// the Loika's realm id; the save record holds the same fields
// (store/save/record-pages.mjs) and state/restore-pages.mjs moves them between the two. Her page reads them (rules/her.mjs her_fill), the
// Log's entry of her meeting is state/book.mjs.
// A note names the setter rules call; the save's load (restore-pages.mjs) assigns too. Nothing else outside state/ assigns to them.
// Readers: rules/her.mjs her_fill (every field but keep_x and keep_y) for her page, state/restore-pages.mjs write_pages (every field). The
// haunts' tiles keep_x, keep_y and keep_cell are read by state/map-known.mjs and rules/bed.mjs (the map's Mibis layer: her bed); the
// converter and the walk both put them in the record.
// The Log drops its row after three days, her page keeps hers.
import { ID_MAX } from '../data/night.mjs';
import { DAY_PART_N } from '../data/day.mjs';

export function her_new() {
  return {
    // writer: her_met_put. The expedition's number she was met in; 0 for one never written (an old save).
    day: new Int16Array(ID_MAX),
    turn: new Int16Array(ID_MAX),                 // writer: her_met_put. The world turn
    part: new Uint8Array(ID_MAX),                 // writer: her_met_put. The part of day
    // writer: her_met_put. The land of the place she was met in (its word is WORD_LAND_NAME[land])
    land: new Uint8Array(ID_MAX),
    from: new Uint8Array(ID_MAX),                 // writer: her_met_put. Where that place lies from the flag (data/log.mjs FROM_*)
    seen_cell: new Int16Array(ID_MAX).fill(-1),   // writer: her_seen_put, her_seen_clear. The realm cell she was last seen in, -1 for none
    seen_turn: new Int16Array(ID_MAX),            // writer: her_seen_put. The world turn she was last seen on
    // writer: her_seen_put, her_heard_put, her_seen_gone, her_seen_clear. The tile she stood on then, y * 256 + x, -1 for none
    seen_tile: new Int16Array(ID_MAX).fill(-1),
    // writer: her_seen_put, her_seen_clear. The tile she was last seen on, y * 256 + x, which stays when she is seen to have left it: the
    // goal band's arrow points at it (the reference's S.seenAt[id].x, y), never at her live place. -1 for none
    last_tile: new Int16Array(ID_MAX).fill(-1),
    // writer: her_prints_put, her_prints_clear, her_seen_put, her_heard_put, her_seen_clear. The ids for whom last_tile is where her prints
    // lead (the lead moved on from an empty spot), not where she was seen or heard: the line then reads
    // "her prints lead <side>". Not saved, so a loaded game reads "last seen" there.
    prints: new Set(),
    // writer: her_fruit_put. The bush the fruit line leads to (its feature index in the place of realm cell fruit_cell), held until he has
    // its fruit or it has none; -1 for none. Not saved.
    fruit_bush: -1,
    fruit_cell: -1,
    // writer: her_fruit_put (clears), her_fruit_in_put. While the held bush lies in the place he has just left: the neighbouring place he
    // stepped into (fruit_in_cell) and the first tile he stood on there (fruit_in_x, fruit_in_y); -1 for none. Not saved.
    fruit_in_cell: -1,
    fruit_in_x: -1,
    fruit_in_y: -1,
    // writer: her_follow_put. The Loika the goal follows (the reference's S.follow): the one he last faced, watched or noted; -1 for none
    follow: -1,
    // writer: her_keep_put. The tile in the place of the haunt she was read keeping at a part of day (id * DAY_PART_N + part)
    keep_x: new Uint8Array(ID_MAX * DAY_PART_N),
    keep_y: new Uint8Array(ID_MAX * DAY_PART_N),  // writer: her_keep_put
    // writer: her_keep_put. That haunt's kind (HINT_*, her bed among them); HINT_NONE where she was never read
    keep_k: new Uint8Array(ID_MAX * DAY_PART_N),
    // writer: her_keep_place. The realm cell her haunts lie in (all four are in one place), -1 where none was ever put on her page
    keep_cell: new Int16Array(ID_MAX).fill(-1),
    // writer: her_bed_seen_put. 1 once he saw her at her bed from dusk on, read or not (the reference's pages[id].bed): a row of her page
    bed_seen: new Uint8Array(ID_MAX),
    // writer: her_sharp_put. The game's day the Data sharpened notes were counted on, and how many were sharpened on it (rules/sharpen.mjs)
    sharp_day: 0,
    sharp_n: 0,
    // writer: her_looks_put. Whether she shows the saddle (data/her.mjs LOOKS_*), LOOKS_UNKNOWN until asked
    looks: new Uint8Array(ID_MAX),
  };
}

// `count` notes were sharpened with Data on game day `day`: the day's count stands from here on.
export function her_sharp_put(her, day, count) {
  her.sharp_day = day;
  her.sharp_n = count;
}

// The answer to whether Loika `id` shows the saddle (LOOKS_PLAIN or LOOKS_SADDLE) is kept: it stands from here on.
export function her_looks_put(her, id, looks) {
  her.looks[id] = looks;
}

// She was met: `met` is { day, turn, part, land, from }, the fields of the arrays above.
export function her_met_put(her, id, met) {
  her.day[id] = met.day;
  her.turn[id] = met.turn;
  her.part[id] = met.part;
  her.land[id] = met.land;
  her.from[id] = met.from;
}

// She is in the explorer's sight, here, on this tile (y * 256 + x), on this world turn: the last sighting is this one.
export function her_seen_put(her, id, cell, turn, tile) {
  her.seen_cell[id] = cell;
  her.seen_turn[id] = turn;
  her.seen_tile[id] = tile;
  her.last_tile[id] = tile;
  her.prints.delete(id);
}

// Loika `id` is heard on this tile (y * 256 + x), in the place she was last seen in: her last tile is this one, and not yet seen empty.
export function her_heard_put(her, id, tile) {
  her.seen_tile[id] = tile;
  her.last_tile[id] = tile;
  her.prints.delete(id);
}

// He came to the empty spot she was last seen at: her prints lead on, and the tile he is led to is this one (y * 256 + x). She is not seen
// there and the cell and turn stay.
export function her_prints_put(her, id, tile) {
  her.seen_tile[id] = -1;
  her.last_tile[id] = tile;
  her.prints.add(id);
}

// A new day starts without the prints flag.
export function her_prints_clear(her) {
  her.prints.clear();
}

// The fruit line leads to bush `bush` of the place at realm cell `cell` (-1 for none) until it is put again.
export function her_fruit_put(her, cell, bush) {
  her.fruit_cell = cell;
  her.fruit_bush = bush;
  her.fruit_in_cell = -1;
}

// He stepped out of the held bush's place into the place at realm cell `cell`, on tile (x, y): the fruit line leads back over it.
export function her_fruit_in_put(her, cell, x, y) {
  her.fruit_in_cell = cell;
  her.fruit_in_x = x;
  her.fruit_in_y = y;
}

// He faced, watched or noted Loika `id`: the goal follows her from now.
export function her_follow_put(her, id) {
  her.follow = id;
}

// Her prints were read at the haunt she keeps at `part` of the day, on this tile (y * 256 + x): her page
// says where she keeps then (rules/prints.mjs).
export function her_keep_put(her, id, part, tile, kind) {
  const at = id * DAY_PART_N + part;
  her.keep_x[at] = tile & 255;
  her.keep_y[at] = tile >> 8;
  her.keep_k[at] = kind;
}

// The haunts her page keeps lie in the place at `cell`: the map shows them there, whether or not she is seen there.
export function her_keep_place(her, id, cell) {
  her.keep_cell[id] = cell;
}

// He saw Loika `id` at her bed from dusk on: her page keeps her bed from now.
export function her_bed_seen_put(her, id) {
  her.bed_seen[id] = 1;
}

// The tile she was last seen on is in the explorer's sight and she is not on it: the tile goes, the cell and the turn stay.
export function her_seen_gone(her, id) {
  her.seen_tile[id] = -1;
}

// Her pod went home: nobody is left to have seen.
export function her_seen_clear(her, id) {
  her.seen_cell[id] = -1;
  her.seen_turn[id] = 0;
  her.seen_tile[id] = -1;
  her.last_tile[id] = -1;
  her.prints.delete(id);
}
