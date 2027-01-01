// The bottom line as the reference lays it out (drawLine): [check mark, its words, dot, arrow and the way out] divider [the words of the
// place]. 36 px high, the words 12 px under its top, 8 px of padding; the check part and the way out are never dropped, the middle shrinks
// first. Every screen of the Companion has this line, so each builds its own on a bar with line_make and sets it with line_show. Only
// LVGL's own calls, from api.json. Words are given clean (ui/type.mjs type_clean).
import { lv } from '../lvgl/lv.mjs';
import { SCREEN_W, LINE_H } from '../data/walk.mjs';
import {
  COL_NIGHT, COL_SLATE, COL_STONE, COL_MIST, COL_FOG, COL_BONE, COL_ORANGE, rect_make, type_label_make, label_colour, TYPE_NORMAL,
  TYPE_TIGHT
} from './parts.mjs';
import { MID } from './text.mjs';
import { type_w } from './type.mjs';

const PAD = 8;
const TEXT_Y = 12;
const OK_MAX = 29;       // a check label past this many letters is cut with an ellipsis

// parent: a bar of the screen's width and LINE_H high. Returns the record of the line's objects.
export function line_make(parent) {
  rect_make(parent, { x: 0, y: 0, w: SCREEN_W, h: 1 }, COL_NIGHT);
  return {
    check: type_label_make(parent, COL_ORANGE, TYPE_NORMAL),
    ok: type_label_make(parent, COL_BONE, TYPE_TIGHT),
    dot: type_label_make(parent, COL_SLATE, TYPE_NORMAL),
    arrow: type_label_make(parent, COL_FOG, TYPE_NORMAL),
    back: type_label_make(parent, COL_FOG, TYPE_TIGHT),
    sep: rect_make(parent, { x: 0, y: LINE_H, w: 1, h: LINE_H - 16 }, COL_SLATE),
    mid_a: type_label_make(parent, COL_MIST, TYPE_TIGHT),
    mid_b: type_label_make(parent, COL_FOG, TYPE_TIGHT),
  };
}

// What the check button does, cut to 29 letters.
function line_ok_cut(ok) {
  return ok.length > OK_MAX ? ok.slice(0, OK_MAX - 1) + '…' : ok;
}

// The left part laid out so it clears the conditions' divider at sep: the check words give way first: they drop their ': <way>' tail
// whole; with the stone's words beside them (stone) the way out drops next, and only then a label without a tail is cut with '…'.
// Returns x_end.
function line_left_cut(rec, words, sep, stone) {
  const { ok, dim = false, plain = false } = words;
  let back = words.back;
  let ok_cut = line_ok_cut(ok);
  let x_end = line_left(rec, ok_cut, back, dim, plain);
  const colon = ok_cut.indexOf(':');
  if (x_end + PAD > sep && colon > 0) {
    ok_cut = ok_cut.slice(0, colon);
    x_end = line_left(rec, ok_cut, back, dim, plain);
  }
  if (x_end + PAD > sep && stone && back.length > 0) {
    back = '';
    x_end = line_left(rec, ok_cut, back, dim, plain);
  }
  while (x_end + PAD > sep && ok_cut.length > 1) {
    ok_cut = ok_cut.slice(0, ok_cut.length - (ok_cut.endsWith('…') ? 2 : 1)) + '…';
    x_end = line_left(rec, ok_cut, back, dim, plain);
  }
  return x_end;
}

// The middle's text, cut at its last " · " until it fits the room; "" when not even the first part does.
function middle_cut(form, room) {
  let cut = form;
  while (type_w(cut, 1) > room && cut.includes(MID)) cut = cut.slice(0, cut.lastIndexOf(MID));
  return type_w(cut, 1) > room ? '' : cut;
}

// The first of the forms that fits the room, else the last cut to it.
function middle_pick(forms, room) {
  for (let i = 0; i < forms.length; i++) if (type_w(forms[i], 1) <= room) return forms[i];
  return middle_cut(forms[forms.length - 1], room);
}

// The middle that fits the room: '' with no forms.
function middle_for(forms, room) {
  return forms.length > 0 ? middle_pick(forms, room) : '';
}

// The left part: returns where the divider's side starts. With no words for the check button the arrow stands first. dim: the check words
// are stone, not bone (the reference's dimmed ✓). plain: the words stand with no check mark before them (they point at another button).
function line_left(rec, ok, back, dim, plain) {
  let x = PAD;
  const mark = '✓'.repeat(Number(!plain));   // the check mark, or none when the words stand plain
  lv.label_set_text(rec.check, ok.length > 0 ? mark : '');
  lv.label_set_text(rec.ok, ok);
  label_colour(rec.ok, dim ? COL_STONE : COL_BONE);
  lv.label_set_text(rec.dot, ok.length > 0 && back.length > 0 ? '·' : '');
  if (ok.length > 0) {
    lv.obj_set_pos(rec.check, x, TEXT_Y);
    x += mark.length * (type_w(mark, 0) + 5);
    lv.obj_set_pos(rec.ok, x, TEXT_Y);
    x += type_w(ok, 1);
    if (back.length > 0) {
      x += 7;
      lv.obj_set_pos(rec.dot, x, TEXT_Y);
      x += type_w('·', 0) + 7;
    }
  }
  lv.label_set_text(rec.arrow, back.length > 0 ? '←' : '');
  lv.label_set_text(rec.back, back);
  if (back.length > 0) {
    lv.obj_set_pos(rec.arrow, x, TEXT_Y);
    x += type_w('←', 0) + 2;
    lv.obj_set_pos(rec.back, x, TEXT_Y);
    x += type_w(back, 1);
  }
  return x;
}

// The left part laid out; the stone's room (need) is asked for only when the middle shown carries its words. Returns x_end.
function line_left_placed(rec, words, sep_b) {
  const { forms, need = '' } = words;
  if (need === '') return line_left_cut(rec, words, sep_b, false);
  const x_end = line_left_cut(rec, words, sep_b - (PAD + 1 + PAD) - type_w(need, 1), true);
  if (middle_for(forms, sep_b - PAD - (x_end + PAD + 1 + PAD)).includes(need)) return x_end;
  const full = line_left_cut(rec, words, sep_b, false);
  if (middle_for(forms, sep_b - PAD - (full + PAD + 1 + PAD)) !== '') return full;
  return line_left_cut(rec, words, sep_b - (PAD + 1 + PAD) - type_w(need, 1), true);
}

// The border place's word (the land across: words.far, in the forms words.far_forms) beside the check label whole, else not at all: the way
// out gives way to it, the label never (a cut or a shortened label is never the price). Returns the left part's x_end when the middle that
// fits carries the word, taking the room of the way out only where the way out kept would leave a form that comes after it; else -1.
function far_placed(rec, words, sep_b) {
  const { far, far_forms, ok, back, dim = false, plain = false } = words;
  const whole = line_ok_cut(ok);
  const room = (x_end) => sep_b - PAD - (x_end + PAD + 1 + PAD);
  const x_back = line_left(rec, whole, back, dim, plain);
  const with_back = middle_for(far_forms, room(x_back));
  if (with_back.includes(far)) return x_back;
  if (back.length === 0) return -1;
  const x_bare = line_left(rec, whole, '', dim, plain);
  const bare = middle_for(far_forms, room(x_bare));
  const rank = (form) => (far_forms.includes(form) ? far_forms.indexOf(form) : far_forms.length);   // a cut form comes last
  return bare.includes(far) && rank(bare) < rank(with_back) ? x_bare : -1;
}

// The left part and the forms to pick the middle from: those with the border word in them (words.far_forms) only where it stands whole.
function line_placed(rec, words, sep_b) {
  const x_far = (words.far ?? '') === '' ? -1 : far_placed(rec, words, sep_b);
  if (x_far >= 0) return { x_end: x_far, forms: words.far_forms };
  return { x_end: line_left_placed(rec, words, sep_b), forms: words.forms };
}

// The middle's two halves: the first mist and the second fog, or the colours the screen names (cols: [first, second]).
function middle_colours(rec, cols) {
  label_colour(rec.mid_a, cols === null ? COL_MIST : cols[0]);
  label_colour(rec.mid_b, cols === null ? COL_FOG : cols[1]);
}

// The whole line. words: { ok, back, forms, dim, plain, head }: ok, back: words ('' for none); forms: the middle's candidates, longest
// first (empty list: no middle, no divider); dim: the check part is dim; plain: the check words stand with no ✓ before them; head: the
// first part of the middle that is mist while the rest is fog ('': the whole middle is mist). The divider is drawn only when the middle
// has words. The conditions section at the right
// (ui/cond-line.mjs) takes the room from its divider: seps { with_wind, without_wind } is where that divider stands with the wind's
// words and without them (SCREEN_W when no section stands). The words stay only when the middle that fits is the same either way (the
// reference's lineCtx) and the left part also clears the divider with them; returns 1 then, else 0. cols: [first, second] colours of the
// split middle, for a half that has nothing left (the watch's "nearer · farther" at its ends).
export function line_show(rec, words, seps = { with_wind: SCREEN_W, without_wind: SCREEN_W }) {
  const { head = '', cols = null } = words;
  middle_colours(rec, cols);
  const sep_a = seps.with_wind;
  const sep_b = seps.without_wind;
  const { x_end, forms } = line_placed(rec, words, sep_b);
  const mx = x_end + PAD + 1 + PAD;
  const r_b = middle_for(forms, sep_b - PAD - mx);
  const r_a = middle_for(forms, sep_a - PAD - mx);
  const word = r_a === r_b && x_end + PAD <= sep_a ? 1 : 0;
  const middle = word === 1 ? r_a : r_b;
  if (middle.length === 0) {
    lv.obj_set_pos(rec.sep, 0, LINE_H);
    lv.label_set_text(rec.mid_a, '');
    lv.label_set_text(rec.mid_b, '');
    return word;
  }
  const split = head !== '';
  const first = split ? (middle.startsWith(head) ? head : '') : middle;
  const second = split ? middle.slice(first.length) : '';
  lv.obj_set_pos(rec.sep, x_end + PAD, 10);
  lv.label_set_text(rec.mid_a, first);
  lv.label_set_text(rec.mid_b, second);
  lv.obj_set_pos(rec.mid_a, mx, TEXT_Y);
  lv.obj_set_pos(rec.mid_b, mx + (first.length > 0 ? type_w(first, 1) + 2 : 0), TEXT_Y);
  return word;
}
