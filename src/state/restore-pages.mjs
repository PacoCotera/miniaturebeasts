// The Log's rows, her met rows and her last sightings in the record and out of it (format 17). Like restore.mjs it assigns to the game
// record's fields and goes through no rule; the record's
// fields are store/save/record-pages.mjs's, the game's are state/book.mjs and state/her.mjs.
import { BOOK_MAX } from '../data/log.mjs';
import { ID_MAX } from '../data/night.mjs';

function load_book(rec, book) {
  book.count = rec.book_n;
  for (let i = 0; i < BOOK_MAX; i++) {
    book.kind[i] = rec.book_kind[i];
    book.day[i] = rec.book_day[i];
    book.turn[i] = rec.book_turn[i];
    book.part[i] = rec.book_part[i];
    book.land[i] = rec.book_land[i];
    book.atlas[i] = rec.book_atlas[i];
    book.name[i] = rec.book_name[i];
    book.from[i] = rec.book_from[i];
    book.who[i] = rec.book_who[i];
    book.when[i] = rec.book_when[i];
  }
}

function load_her(rec, her) {
  for (let id = 0; id < ID_MAX; id++) {
    her.day[id] = rec.her_day[id];
    her.turn[id] = rec.her_turn[id];
    her.part[id] = rec.her_part[id];
    her.land[id] = rec.her_land[id];
    her.from[id] = rec.her_from[id];
    her.seen_cell[id] = rec.seen_cell[id];
    her.seen_turn[id] = rec.seen_turn[id];
    her.seen_tile[id] = rec.seen_tile[id];
    her.last_tile[id] = rec.last_tile[id];
    her.keep_cell[id] = rec.keep_cell[id];
    her.looks[id] = rec.looks[id];
    her.bed_seen[id] = rec.bed_seen[id];
  }
  her.follow = rec.her_follow[0];
  her.sharp_day = rec.her_sharp[0];
  her.sharp_n = rec.her_sharp[1];
  her.keep_x.set(rec.her_keep_x);
  her.keep_y.set(rec.her_keep_y);
  her.keep_k.set(rec.her_keep_k);
}

export function load_pages(rec, game) {
  load_book(rec, game.book);
  load_her(rec, game.her);
}

function write_book(rec, book) {
  rec.book_n = book.count;
  for (let i = 0; i < BOOK_MAX; i++) {
    rec.book_kind[i] = book.kind[i];
    rec.book_day[i] = book.day[i];
    rec.book_turn[i] = book.turn[i];
    rec.book_part[i] = book.part[i];
    rec.book_land[i] = book.land[i];
    rec.book_atlas[i] = book.atlas[i];
    rec.book_name[i] = book.name[i];
    rec.book_from[i] = book.from[i];
    rec.book_who[i] = book.who[i];
    rec.book_when[i] = book.when[i];
  }
}

function write_her(rec, her) {
  for (let id = 0; id < ID_MAX; id++) {
    rec.her_day[id] = her.day[id];
    rec.her_turn[id] = her.turn[id];
    rec.her_part[id] = her.part[id];
    rec.her_land[id] = her.land[id];
    rec.her_from[id] = her.from[id];
    rec.seen_cell[id] = her.seen_cell[id];
    rec.seen_turn[id] = her.seen_turn[id];
    rec.seen_tile[id] = her.seen_tile[id];
    rec.last_tile[id] = her.last_tile[id];
    rec.keep_cell[id] = her.keep_cell[id];
    rec.looks[id] = her.looks[id];
    rec.bed_seen[id] = her.bed_seen[id];
  }
  rec.her_follow[0] = her.follow;
  rec.her_sharp[0] = her.sharp_day;
  rec.her_sharp[1] = her.sharp_n;
  rec.her_keep_x.set(her.keep_x);
  rec.her_keep_y.set(her.keep_y);
  rec.her_keep_k.set(her.keep_k);
}

export function write_pages(rec, game) {
  write_book(rec, game.book);
  write_her(rec, game.her);
}
