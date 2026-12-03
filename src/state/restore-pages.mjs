// The Log's rows, her met rows and her last sightings in the record and out of it (format 17). Like restore.mjs it assigns to the game
// record's fields and goes through no rule; the record's
// fields are store/save/record-pages.mjs's, the game's are state/book.mjs and state/her.mjs.
import { BOOK_MAX } from '../data/log.mjs';
import { ID_MAX } from '../data/night.mjs';

export function load_pages(rec, g) {
  const b = g.book;
  b.n = rec.book_n;
  for (let i = 0; i < BOOK_MAX; i++) {
    b.kind[i] = rec.book_kind[i];
    b.day[i] = rec.book_day[i];
    b.turn[i] = rec.book_turn[i];
    b.part[i] = rec.book_part[i];
    b.land[i] = rec.book_land[i];
    b.from[i] = rec.book_from[i];
    b.who[i] = rec.book_who[i];
    b.when[i] = rec.book_when[i];
  }
  const h = g.her;
  for (let id = 0; id < ID_MAX; id++) {
    h.day[id] = rec.her_day[id];
    h.turn[id] = rec.her_turn[id];
    h.part[id] = rec.her_part[id];
    h.land[id] = rec.her_land[id];
    h.from[id] = rec.her_from[id];
    h.seen_cell[id] = rec.seen_cell[id];
    h.seen_turn[id] = rec.seen_turn[id];
  }
  h.keep_x.set(rec.her_keep_x);
  h.keep_y.set(rec.her_keep_y);
  h.keep_k.set(rec.her_keep_k);
}

export function write_pages(rec, g) {
  const b = g.book;
  rec.book_n = b.n;
  for (let i = 0; i < BOOK_MAX; i++) {
    rec.book_kind[i] = b.kind[i];
    rec.book_day[i] = b.day[i];
    rec.book_turn[i] = b.turn[i];
    rec.book_part[i] = b.part[i];
    rec.book_land[i] = b.land[i];
    rec.book_from[i] = b.from[i];
    rec.book_who[i] = b.who[i];
    rec.book_when[i] = b.when[i];
  }
  const h = g.her;
  for (let id = 0; id < ID_MAX; id++) {
    rec.her_day[id] = h.day[id];
    rec.her_turn[id] = h.turn[id];
    rec.her_part[id] = h.part[id];
    rec.her_land[id] = h.land[id];
    rec.her_from[id] = h.from[id];
    rec.seen_cell[id] = h.seen_cell[id];
    rec.seen_turn[id] = h.seen_turn[id];
  }
  rec.her_keep_x.set(h.keep_x);
  rec.her_keep_y.set(h.keep_y);
  rec.her_keep_k.set(h.keep_k);
}
