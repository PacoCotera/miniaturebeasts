// What the walk writes in the Log (the reference's bookEv): a row at the moment a thing happens, with the day, the world turn, the part of
// day, the place and where it lies from the flag (bookFrom). A Loika met and named ("Met her. She is Mallow now."), a habit noted from far
// or mid, a creep to two steps from her, a keepsake she left. Writes only through state/.
import {
  BOOK_MET, BOOK_KIND, BOOK_HABIT, BOOK_NEAR, BOOK_FIND, BOOK_LIES, LOG_NOTE_OF_HAB, LOG_NOTE_MID, LOG_NOTE_GAVE,
} from '../data/log.mjs';
import { RANGE_MID } from '../data/habit.mjs';
import { book_add, book_when_put } from '../state/book.mjs';
import { day_part } from '../state/night.mjs';
import { book_from } from '../state/book.mjs';
import { realm_land_written } from '../state/realm.mjs';

// Her name's number as the Log's row keeps it: a kind's row has no name (its `who` is the kind).
function book_name_of(game, kind, id) {
  return kind === BOOK_KIND ? 0 : game.night.name_no[id];
}

export function book_row(game, land, kind, id) {
  book_add(game.book, {
    kind, day: game.exp_n, turn: game.days + 1, part: day_part(game.spent), land: realm_land_written(game.world, land),
    atlas: game.trip.atlas,
    name: book_name_of(game, kind, id), from: book_from(game.start_cell, game.cell), who: id,
    from: book_from(game.start_cell, game.cell), who: id,
  });
}

// A Loika is met and named, here, now. realm: the realm's lands, for the word of the place.
export function book_met(game, realm, id) {
  book_row(game, realm.land[game.cell], BOOK_MET, id);
}

// Has a met row of today's expedition been written for creature `id`.
export function book_has_met(game, id) {
  const rows = game.book;
  for (let i = 0; i < rows.count; i++) if (rows.kind[i] === BOOK_MET && rows.who[i] === id && rows.day[i] === game.exp_n) return 1;
  return 0;
}

// A kind that keeps no names is met for the first time on this walk, here, now: the Log says why it has none. `sp` goes in the row's `who`.
export function book_kind(game, realm, sp) {
  book_row(game, realm.land[game.cell], BOOK_KIND, sp);
}

// What a far or mid note's row keeps for the Log's line (data/log.mjs LOG_NOTE_*, plus 1 so that it is never 0): what she was doing, the
// range and whether the note gave what its range gives.
export function book_note_detail(hab, range, gave) {
  return 1 + LOG_NOTE_OF_HAB[hab] +(range === RANGE_MID ? LOG_NOTE_MID : 0) + (gave !== 0 ? LOG_NOTE_GAVE : 0);
}

// A habit is noted from far or mid (from near the row is book_near). land: the land of the place (0 when there is no realm).
export function book_note(game, land, id, detail) {
  book_row(game, land, BOOK_HABIT, id);
  book_when_put(game.book, detail);
}

// He crept to two steps from her and noted her.
export function book_near(game, land, id) {
  book_row(game, land, BOOK_NEAR, id);
}

// She left a keepsake of `item`, now in the case.
export function book_find(game, land, id, item) {
  book_row(game, land, BOOK_FIND, id);
  book_when_put(game.book, item);
}

// A cassette came to lie by Loika `id`'s bed, now.
export function book_lies(game, land, id) {
  book_row(game, land, BOOK_LIES, id);
}
