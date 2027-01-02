// The Log: the Companion's notebook, as the reference's drawLog and logKey (commit f901589). The screen's own state (open or shut, which
// day's page, the entry at the top, the entry marked) and the page read from the game's rows (game.book); reading it spends no light and
// moves nothing. The paper, the ruled lines, the margin, the tabs and the marked
// entry's brackets are painted into the view's picture (render/cargo.mjs's
// panels), the words on LVGL labels in the reference's type, the part-of-day pictures and the Loika's sketch (store/faceart.mjs) on LVGL
// images. Only LVGL's own calls, from api.json.
import { lv } from '../lvgl/lv.mjs';
import { SCREEN_H, BAR_H, VIEW_W, VIEW_H, LINE_H } from '../data/walk.mjs';
import { PHASE_PLACE } from '../data/expedition.mjs';
import { ACT_UP, ACT_DOWN, ACT_RIGHT, ACT_CONFIRM, ACT_BACK, ACT_CASE } from '../data/codes.mjs';
import { WORD_PARTS, word_of_land } from '../data/words.mjs';
import { WORD_SPECIES_PLURAL } from '../data/species-words.mjs';
import {
  BOOK_PRINTS, BOOK_MET, BOOK_HABIT, BOOK_NEAR, BOOK_FIND, BOOK_FED, BOOK_KIND, BOOK_LIES, FROM_FLAG, LOG_Y0, LOG_Y1,
  FACE_PAGE_X, FACE_PAGE_Y, FACE_PAGE_W, FACE_PAGE_H,
} from '../data/log.mjs';
import { habit_log_line, near_log_line, find_log_line } from './habit-lines.mjs';
import {
  WORD_LOG_TITLE, WORD_LOG_EMPTY,
  WORD_LOG_DAY, WORD_LOG_EARLIER, WORD_LOG_MOVES, WORD_LOG_AT_FLAG, WORD_LOG_FROM_FLAG, WORD_LOG_WAYS,
  WORD_LOG_THE, WORD_LOG_MET, WORD_LOG_MET_KIND, WORD_LOG_CALL, WORD_LOG_KIND, WORD_LOG_FED, WORD_LOG_HER_PAGE, WORD_NEXT_PAGE,
} from '../data/log-words.mjs';
import { cassette_lies_of } from './cassette-lines.mjs';
import { WORD_HER_COUNT } from '../data/her-words.mjs';
import { WORD_LOG_PRINTS, WORD_PRINTS_WAS_HERE, WORD_PRINTS_WHEN, WORD_PRINTS_WHEN_YDAY } from '../data/prints-words.mjs';
import { DAY_PART_N } from '../data/day.mjs';
import { WORD_CASE_TITLE, WORD_CASE_BACK } from '../data/hold-words.mjs';
import { WORD_MENU } from '../data/end-words.mjs';
import { loika_name_of } from '../data/loika-names.mjs';
import { book_from } from '../state/book.mjs';
import { her_pages, her_pages_new } from '../state/her-list.mjs';
import { WORD_LOG_NOBODY } from '../data/her-kind-words.mjs';
import { night_is_routine, name_is_routine, night_has_her_page, name_has_her_page } from '../state/night.mjs';
import { fill, panel, brackets } from '../render/cargo.mjs';
import { rect } from '../render/blit.mjs';
import { MID } from './text.mjs';
import { screen_root, screen_hide_message } from './screen.mjs';
import { bar_make, image_make, type_label_make, TYPE_NORMAL, TYPE_BIG, COL_SOIL, COL_BARK, COL_CLAY } from './parts.mjs';
import { topbar_make, topbar_put, topbar_case } from './topbar.mjs';
import { line_make, line_show } from './line.mjs';
import { type_clean, type_w, type_wrap, type_clip } from './type.mjs';
import { put, put_right, menu_from } from './cargo.mjs';
import { tabs_show, face_part, face_day_make, face_day_show, face_day_hide, FACE_LOG } from './case-tabs.mjs';

const LOG_KEEP = 0;      // the press changed nothing outside the Log (or only its marks)
export const LOG_BACK = 1;      // ← : the way it was opened from
export const LOG_CASE = 2;      // ▶ : the next page, the Case
export const LOG_HER = 3;       // ✓ on an entry about a wild one met: her page (log_her names her)

const INK = 1;
const PAPER = 9;
const SAND = 10;
const CLAY = 11;
const PEACH = 36;
const ORANGE = 39;
const ROOM = LOG_Y1 - LOG_Y0;      // the page's room for entries
const LINES_MAX = 16;              // labels for the heads and for the bodies of the entries on one page
const SLOTS = 6;                   // entries on one page, at most (an entry is 72 px at its smallest)
const DAYS_MAX = 4;

const st = { open: 0, day: 0, top: 0, mark: -1, her: -1 };
// The days the book holds, in order: each a first row, a count and where from the flag its page ends.
const dv = { days: 0, day: new Int16Array(DAYS_MAX), first: new Int16Array(DAYS_MAX), count: new Int16Array(DAYS_MAX),
  from: new Uint8Array(DAYS_MAX) };
// The layout of one entry: whether it carries a picture, its body lines, its head lines and its height.
const lay = { pic: 0, ls: [], hd: [], height: 0 };
const obj = {
  top: null, day: null, line: 0, row: null, title: 0, count: 0, from: 0, empty: 0, earlier: 0,
  head: [], body: [], part: [], sketch: [],
};
let faces = null;

// Builds the Log's objects below the screen's edge. hud: the top bar's pieces; art: store/faceart.mjs's pictures made into descriptor
// handles ({ one: [6], two: [6], sketch }).
export function log_build(hud, art) {
  const root = screen_root();
  faces = art;
  obj.top = topbar_make(root, hud);
  obj.day = face_day_make(obj.top.bar, art.one);
  obj.line = bar_make(root, SCREEN_H, LINE_H);
  obj.row = line_make(obj.line);
  obj.title = type_label_make(root, COL_SOIL, TYPE_BIG);
  obj.count = type_label_make(root, COL_BARK, TYPE_NORMAL);
  obj.from = type_label_make(root, COL_BARK, TYPE_NORMAL);
  obj.empty = type_label_make(root, COL_BARK, TYPE_NORMAL);
  obj.earlier = type_label_make(root, COL_CLAY, TYPE_NORMAL);
  for (let i = 0; i < LINES_MAX; i++) {
    obj.head.push(type_label_make(root, COL_BARK, TYPE_NORMAL));
    obj.body.push(type_label_make(root, COL_SOIL, TYPE_NORMAL));
  }
  for (let i = 0; i < SLOTS; i++) {
    obj.part.push(image_make(root, art.two[0], 0, SCREEN_H));
    obj.sketch.push(image_make(root, art.sketch, 0, SCREEN_H));
  }
  log_hide();
}

export function log_is_open() {
  return st.open;
}

// Every object of the page's words and pictures below the screen's edge.
function page_park() {
  const all = [obj.title, obj.count, obj.from, obj.empty, obj.earlier];
  for (let i = 0; i < LINES_MAX; i++) all.push(obj.head[i], obj.body[i]);
  for (let i = 0; i < SLOTS; i++) all.push(obj.part[i], obj.sketch[i]);
  for (let i = 0; i < all.length; i++) lv.obj_set_pos(all[i], 0, SCREEN_H);
}

// Every object of the Log below the screen's edge.
export function log_hide() {
  page_park();
  lv.obj_set_pos(obj.line, 0, SCREEN_H);
  topbar_put(obj.top, SCREEN_H);
  face_day_hide(obj.day);
}

// Opens a page for `day` after the last, whose first entry is `first`; returns its index, or -1 when the book has no room for one more.
function day_add(day, first) {
  if (dv.days >= DAYS_MAX) return -1;
  dv.day[dv.days] = day; dv.first[dv.days] = first; dv.count[dv.days] = 0; dv.days += 1;
  return dv.days - 1;
}

// The days of the book, and today's page where he stands in a place (its "from" is where he is now).
function days_fill(game) {
  const book = game.book;
  dv.days = 0;
  for (let i = 0; i < book.count; i++) {
    if ((dv.days === 0 || dv.day[dv.days - 1] !== book.day[i]) && day_add(book.day[i], i) < 0) continue;
    dv.count[dv.days - 1] += 1;
    dv.from[dv.days - 1] = book.from[i];
  }
  if (game.phase !== PHASE_PLACE) return;
  let today = -1;
  for (let k = 0; k < dv.days; k++) if (dv.day[k] === game.exp_n) today = k;
  if (today < 0) today = day_add(game.exp_n, book.count);
  if (today >= 0) dv.from[today] = book_from(game.start_cell, game.cell);
}

function from_words(from) {
  return from === FROM_FLAG ? WORD_LOG_AT_FLAG : WORD_LOG_WAYS[from - 1] + WORD_LOG_FROM_FLAG;
}

// When her prints were made, as the row kept it (0 none, else part + 1, and DAY_PART_N more for yesterday's).
function prints_when(when) {
  if (when === 0) return '';
  return when > DAY_PART_N ? WORD_PRINTS_WHEN_YDAY[when - DAY_PART_N - 1] : WORD_PRINTS_WHEN[when - 1];
}

// Her name's number as the row keeps it (the kind in the high byte), so a row reads the same in every land; a row from before the rows
// kept it (0) reads from the tables of the land in play.
function row_name_no(game, i) {
  const kept = game.book.name[i];
  return kept !== 0 ? kept : (game.night.name_no[game.book.who[i]] ?? 0);
}

// Does the entry keep a routine: a met one of a kind that keeps one (the Loika) has her sketch and her page; other rows say yes.
function keeps_routine(game, i) {
  if (game.book.kind[i] !== BOOK_MET) return 1;
  const kept = game.book.name[i];
  return (kept !== 0 ? name_is_routine(kept) : night_is_routine(game.night, game.book.who[i])) === 1 ? 1 : 0;
}

// Does the entry of a met one have her page to open (and her sketch): every kind with a page, not only the one with a routine.
function has_her_page(game, i) {
  if (game.book.kind[i] !== BOOK_MET) return 0;
  const kept = game.book.name[i];
  return kept !== 0 ? name_has_her_page(kept) : night_has_her_page(game.night, game.book.who[i]);
}

// A named one of a kind with no routine: its kind's line, as the row's own first line ('' for any other row).
function kind_line(game, i) {
  if (keeps_routine(game, i) === 1) return '';
  return WORD_LOG_MET_KIND[row_name_no(game, i) >> 8] ?? '';
}

// The row's lines wrapped to the room: a kind line stands alone, the name line starts the next.
export function row_wrap(game, i, room, max) {
  const kind = kind_line(game, i);
  const text = type_clean(row_text(game, i));
  if (kind === '') return type_wrap(text, room, max);
  const first = type_wrap(type_clean(kind.trim()), room, max);
  return first.concat(type_wrap(text.slice(first.join(' ').length + 1), room, max)).slice(0, max);
}

// An entry's words: the line the walk wrote. A kind with no line yet reads as ''.
export function row_text(game, i) {
  const kind = game.book.kind[i];
  const name = loika_name_of(row_name_no(game, i));
  if (kind === BOOK_MET) {
    if (keeps_routine(game, i) === 1) return WORD_LOG_MET[0] + name + WORD_LOG_MET[1];
    return kind_line(game, i) + WORD_LOG_CALL[0] + name + WORD_LOG_CALL[1];
  }
  if (kind === BOOK_LIES) return cassette_lies_of(game, i, row_name_no(game, i)) + '.';
  if (kind === BOOK_KIND) return WORD_SPECIES_PLURAL[game.book.who[i]] + WORD_LOG_KIND;
  if (kind === BOOK_PRINTS) return WORD_LOG_PRINTS[0] + name + WORD_PRINTS_WAS_HERE + prints_when(game.book.when[i]) + WORD_LOG_PRINTS[1];
  return kind === BOOK_FED ? name + WORD_LOG_FED : note_row_text(game, i, name);
}

// The rows a note writes: a far or mid note, the crept-near row, the keepsake row.
function note_row_text(game, i, name) {
  const kind = game.book.kind[i];
  if (kind === BOOK_HABIT) return habit_log_line(name, game.book.when[i], row_name_no(game, i) >> 8);
  if (kind === BOOK_NEAR) return near_log_line(name);
  return kind === BOOK_FIND ? find_log_line(name, game.book.when[i], row_name_no(game, i) >> 8) : '';
}

// An entry's layout (the reference's logLay and logHead): a picture at the right narrows its lines to 288 px; the head stays on one line
// when it fits, else the place wraps to the next.
function lay_of(game, i) {
  const book = game.book;
  // prints and a met one narrow their lines (the reference's pic); the sketch at the right is the met one's only
  lay.pic = has_her_page(game, i) === 1 || book.kind[i] === BOOK_PRINTS ? 1 : 0;
  lay.ls = row_wrap(game, i, lay.pic === 1 ? 288 : 362, 3);
  const place = WORD_LOG_THE + word_of_land(book.land[i]);
  const first = (book.turn[i] > 0 ? 'T' + book.turn[i] + MID : '') + WORD_PARTS[book.part[i]];
  const room = lay.pic === 1 ? 288 : 360;
  const joined = first + MID + place;
  lay.hd = type_w(type_clean(joined), 0) <= room ? [joined] : [first].concat(type_wrap(type_clean(place), room, 2));
  lay.height = 48 + 24 * (lay.ls.length + lay.hd.length - 1);
}

// The first entry of the day's page that still lets the last stand in the room (the reference's logFitTop), as an index in the day.
function fit_top(game, k) {
  let y = 0;
  let i = dv.count[k];
  while (i > 0) {
    lay_of(game, dv.first[k] + i - 1);
    if (y + lay.height > ROOM) break;
    y += lay.height;
    i -= 1;
  }
  return i;
}

// The page the Log stands on, kept inside the days the book has.
function day_in_book() {
  return st.day < dv.days ? st.day : (dv.days > 0 ? dv.days - 1 : 0);
}

function can_move() {
  return dv.days > 1 || (dv.days === 1 && dv.count[0] > 1) ? 1 : 0;
}

// The record the mark is on among all the Log's records, and how many there are: [place, total]; [0, 0] when the Log is empty or the page
// shown has no record to mark (a new day's page: its place would pass the total).
function record_count(day) {
  let before = 0;
  let total = 0;
  for (let k = 0; k < dv.days; k++) {
    if (k < day) before += dv.count[k];
    total += dv.count[k];
  }
  return total === 0 || dv.count[day] === 0 ? [0, 0] : [before + mark_at(day) + 1, total];
}

// The entry marked: the one chosen, else the first drawn.
function mark_at(k) {
  if (dv.count[k] === 0) return 0;
  const marked = st.mark < 0 ? st.top : st.mark;
  return marked < 0 ? 0 : (marked > dv.count[k] - 1 ? dv.count[k] - 1 : marked);
}

function fits(game, k, top, mark) {
  let y = 0;
  for (let i = top; i <= mark; i++) { lay_of(game, dv.first[k] + i); y += lay.height; }
  return y <= ROOM;
}

// The wild one the marked entry is about, when she is met (the reference's logMarked): her id, else -1 (also for a row of another land).
function marked_who(game) {
  const k = st.day;
  if (dv.count[k] === 0) return -1;
  const i = dv.first[k] + mark_at(k);
  const kind = game.book.kind[i];
  if (game.book.atlas[i] !== game.trip.atlas) return -1;   // the Log is the realm's: her page opens only for a row of the land he is in
  return has_her_page(game, i) === 1 || kind === BOOK_PRINTS ? game.book.who[i] : -1;
}

export function log_her() {
  return st.her;
}

// The Log opens on the latest day's page, its last entries in view, nothing marked.
export function log_open(game) {
  days_fill(game);
  st.open = 1;
  st.day = dv.days > 0 ? dv.days - 1 : 0;
  st.top = dv.days > 0 ? fit_top(game, st.day) : 0;
  st.mark = -1;
  st.her = -1;
}

export function log_close() {
  st.open = 0;
  log_hide();
}

// The pad and the keys on the Log (the reference's logKey): ← the way back, ▶ the Case, ✓ the marked entry's wild one, ▲▼ the mark from
// entry to entry and over to the next day's page.
export function log_key(game, action) {
  days_fill(game);
  const di = day_in_book();
  st.day = di;
  if (action === ACT_BACK || action === ACT_CASE) return LOG_BACK;
  if (action === ACT_RIGHT) return LOG_CASE;
  if (action === ACT_CONFIRM) {
    const who = marked_who(game);
    if (who < 0) return LOG_KEEP;
    st.her = who;
    return LOG_HER;
  }
  if (action === ACT_UP) mark_up(game, di);
  else if (action === ACT_DOWN) mark_down(game, di);
  return LOG_KEEP;
}

// Turns to page `day`, its last entries in view, nothing marked.
function day_turn(game, day) {
  st.day = day;
  st.top = fit_top(game, day);
  st.mark = -1;
}

// ▲: the mark moves to the entry above, else to the last page of the day before.
function mark_up(game, day) {
  const marked = mark_at(day);
  if (dv.count[day] > 0 && marked > 0) { st.mark = marked - 1; st.top = st.top < marked - 1 ? st.top : marked - 1; }
  else if (day > 0) day_turn(game, day - 1);
}

// ▼: the mark moves to the entry below, the top scrolling until it fits, else to the day after.
function mark_down(game, day) {
  const marked = mark_at(day);
  if (dv.count[day] === 0 || marked >= dv.count[day] - 1) {
    if (day < dv.days - 1) day_turn(game, day + 1);
    return;
  }
  st.mark = marked + 1;
  let top = st.top < marked + 1 ? st.top : marked + 1;
  while (top < marked + 1 && !fits(game, day, top, marked + 1)) top += 1;
  st.top = top;
}

// The Log's bottom line: ✓ Her page on a marked entry about one met, ▲▼ earlier pages where the pages move, then the next page.
function line_set(game) {
  const forms = [(can_move() === 1 ? WORD_LOG_MOVES + ' ' + WORD_LOG_EARLIER + MID : '') + WORD_NEXT_PAGE + WORD_CASE_TITLE];
  const ok = marked_who(game) >= 0 ? type_clean(WORD_LOG_HER_PAGE) : '';
  line_show(obj.row, { ok, back: type_clean(menu_from() === 1 ? WORD_MENU : WORD_CASE_BACK), forms: forms.map(type_clean) });
}

// The page itself: ink ground, the tabs, the paper with its bound edge, the heading rule, the ruled lines and the red margin.
function page_draw(view, game) {
  fill(view, rect(0, BAR_H, VIEW_W, VIEW_H), INK);
  panel(view, rect(FACE_PAGE_X, FACE_PAGE_Y, FACE_PAGE_W, FACE_PAGE_H), PAPER, -1);
  fill(view, rect(FACE_PAGE_X, FACE_PAGE_Y + 4, 2, FACE_PAGE_H - 8), SAND);
  tabs_show(view, FACE_LOG);
  fill(view, rect(16, 104, 418, 2), CLAY);
  for (let y = 136; y <= 544; y += 24) fill(view, rect(16, y, 418, 1), SAND);
  fill(view, rect(58, 116, 1, 434), PEACH);
}

const PAGES = her_pages_new();

// Is no named one in the flip list of her pages (state/her-list.mjs): the empty Log then says how to have one.
function nobody_listed(game) {
  return her_pages(game, PAGES).ids.length === 0;
}

// Shows the Log: paints the page into the view and puts its words and pictures. view: the view's palette numbers; game: the game record
// (read); part: the part of day now.
export function log_show(view, game) {
  days_fill(game);
  const day = day_in_book();
  page_draw(view, game);
  screen_hide_message();
  bar_show(game);
  line_set(game);
  page_park();
  if (dv.days > 0) {
    const head = type_clip(type_clean(WORD_LOG_DAY + dv.day[day]), 400, 3);
    put(obj.title, head, 22, 74);
    const [place, total] = record_count(day);
    if (total > 0) put(obj.count, MID + place + WORD_HER_COUNT + total, 22 + type_w(head, 0, 3), 80);
    put_right(obj.from, from_words(dv.from[day]), 430, 80);
  }
  if (dv.days === 0 || dv.count[day] === 0) {
    put(obj.empty, dv.days === 0 && nobody_listed(game) ? WORD_LOG_NOBODY : WORD_LOG_EMPTY, 68, 128);
  }
  else entries_show(view, game, day);
  if (day > 0) put_right(obj.earlier, '▲ ' + WORD_LOG_EARLIER, 430, 526);
}

// The top bar with the part of day, and the bottom line's place.
function bar_show(game) {
  topbar_put(obj.top, 0);
  const part = face_part(game);
  topbar_case(obj.top, WORD_LOG_TITLE, part >= 0 ? WORD_PARTS[part] : '');
  if (part >= 0) face_day_show(obj.day, part, type_clean(WORD_PARTS[part])); else face_day_hide(obj.day);
  lv.obj_set_pos(obj.line, 0, BAR_H + VIEW_H);
}

// The entries from the top one, while they fit: the part-of-day picture in the margin, the head in bark, the words in soil, the sketch of a
// met one at the right, the brackets on the marked.
function entries_show(view, game, k) {
  const top = st.top < 0 ? 0 : (st.top > dv.count[k] - 1 ? dv.count[k] - 1 : st.top);
  const mark = mark_at(k);
  const at = { top: LOG_Y0, lines: 0, slot: 0 };   // where the next entry goes: its top, the label lines used, the picture slots used
  for (let i = top; i < dv.count[k]; i++) {
    const row = dv.first[k] + i;
    lay_of(game, row);
    if (!entry_fits(at)) break;
    if (i === mark) brackets(view, rect(62, at.top - 4, 372, lay.height - 16), ORANGE);
    entry_put(game, row, at);
    at.lines += lay.hd.length > lay.ls.length ? lay.hd.length : lay.ls.length;
    at.slot += 1;
    at.top += lay.height;
  }
}

// Whether the entry laid out in `lay` still has room: on the page, in the picture slots and in the label lines.
function entry_fits(at) {
  return at.top + lay.height <= LOG_Y1 && at.slot < SLOTS && at.lines + lay.hd.length <= LINES_MAX && at.lines + lay.ls.length <= LINES_MAX;
}

// One entry at `at`: the part-of-day picture in the margin, the head, the words and, for a met one, the sketch.
function entry_put(game, row, at) {
  lv.image_set_src(obj.part[at.slot], faces.two[game.book.part[row]]);
  lv.obj_set_pos(obj.part[at.slot], 22, at.top);
  for (let j = 0; j < lay.hd.length; j++) put(obj.head[at.lines + j], lay.hd[j], 68, at.top + 2 + j * 24);
  for (let j = 0; j < lay.ls.length; j++) put(obj.body[at.lines + j], lay.ls[j], 68, at.top + 26 + (lay.hd.length - 1) * 24 + j * 24);
  if (has_her_page(game, row) === 1) {
    lv.image_set_src(obj.sketch[at.slot], faces.kind[row_name_no(game, row) >> 8] ?? faces.sketch);
    lv.obj_set_pos(obj.sketch[at.slot], 378, at.top + 8);
  }
}
