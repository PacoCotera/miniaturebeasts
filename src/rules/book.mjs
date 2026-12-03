// What the walk writes in the Log (the reference's bookEv): a row at the moment a thing happens, with the day, the world turn, the part of
// day, the place and where it lies from the flag (bookFrom). The rewrite has one thing to write so far, a Loika met and named ("Met her.
// She is Mallow now."). Writes only through state/.
import { BOOK_MET } from '../data/log.mjs';
import { book_add } from '../state/book.mjs';
import { day_part } from '../state/read-day.mjs';
import { book_from } from '../state/read-book.mjs';

// A Loika is met and named, here, now. realm: the realm's lands, for the word of the place.
export function book_met(g, realm, id) {
  book_add(g.book, BOOK_MET, g.exp_n, g.days + 1, day_part(g.spent), realm.land[g.cell], book_from(g.start_cell, g.cell), id);
}
