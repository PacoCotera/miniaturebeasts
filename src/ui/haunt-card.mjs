// The empty haunt card: reading her prints at a haunt she has left opens it over the place (docs/map.md, Follow): the haunt's name and
// "empty", when she was there and, when her prints point, where she went; its check button is Follow, which makes the haunt she went to
// the tile the dotted trail leads to. The rule leaves the read in game.haunt (state/haunt.mjs); the card takes its words from there when it
// opens and empties the read when it shuts. The box is painted on the menu's cover (never up together); the words are LVGL labels over it.
// Only LVGL's own calls, from api.json.
import { lv } from '../lvgl/lv.mjs';
import { ACT_CONFIRM, ACT_BACK } from '../data/codes.mjs';
import { SCREEN_H } from '../data/walk.mjs';
import {
  HAUNT_BOX, HAUNT_PAD, HAUNT_TITLE_H, HAUNT_LINE_H, HAUNT_LINES_MAX, HAUNT_TEXT_X, HAUNT_PIC,
} from '../data/haunt-card.mjs';
import { WORD_PRINTS_FOLLOW } from '../data/prints-words.mjs';
import { WORD_CLOSE } from '../data/end-words.mjs';
import { haunt_clear, haunt_follow_put } from '../state/haunt.mjs';
import { haunt_card_draw, cover_clear } from '../render/end.mjs';
import { prints_text, prints_haunt } from './prints-lines.mjs';
import { screen_cover, screen_cover_words, screen_line_set } from './screen.mjs';
import { type_label_make, TYPE_NORMAL, TYPE_BIG, COL_INK, COL_BARK } from './parts.mjs';
import { type_wrap, type_clean } from './type.mjs';
import { put } from './cargo.mjs';

// open: the card is up. title, lines: its words. points: her prints point, so ✓ is Follow. labels: the title's, then the lines'.
// cover: the picture the box is painted on, the menu's own ({ pixels() }, main-load.mjs's cover_image).
const card = { open: 0, title: '', lines: [], points: 0, labels: [], cover: null };

// A label off the screen, below its bottom edge.
function park(label) {
  lv.obj_set_pos(label, 0, SCREEN_H);
}

// picture: the cover's, as menu_build has it. The words are made on the screen's layer for the words of a box over a screen.
export function haunt_card_build(picture) {
  const root = screen_cover_words();
  card.cover = picture;
  card.labels.push(type_label_make(root, COL_INK, TYPE_BIG));
  for (let i = 0; i < HAUNT_LINES_MAX; i++) card.labels.push(type_label_make(root, COL_BARK, TYPE_NORMAL));
  card.labels.forEach(park);
}

export function haunt_card_is_open() {
  return card.open;
}

// Opens the card on the read the rule left in the game.
export function haunt_card_open(game) {
  const read = game.haunt;
  card.open = 1;
  card.title = prints_haunt(read.kind);
  const room = HAUNT_BOX.w - HAUNT_TEXT_X - HAUNT_PAD;
  card.lines = type_wrap(type_clean(prints_text(game.night.name_no, read.who, read.say)), room, HAUNT_LINES_MAX);
  card.points = read.to_x >= 0 ? 1 : 0;
}

// The card's keys: ✓ follows where she went when her prints point, back leaves. Either shuts the card.
export function haunt_card_key(game, action) {
  if (action === ACT_CONFIRM && card.points === 1) haunt_follow_put(game.haunt, game.haunt.to_x, game.haunt.to_y);
  else if (action !== ACT_BACK) return;
  haunt_clear(game.haunt);
  card.open = 0;
}

// The box is as high as the words, or the haunt's picture slot when that is taller.
function box_h() {
  const words = HAUNT_PAD + HAUNT_TITLE_H + card.lines.length * HAUNT_LINE_H + HAUNT_PAD;
  return Math.max(words, HAUNT_PIC.y + HAUNT_PIC.h + HAUNT_PAD);
}

// Paints the box on the cover, puts the cover over the screen and the words on it; the bottom line says what ✓ does. While the card is not
// up the words stand off the screen (the cover is the menu's to take away).
export function haunt_card_show() {
  if (card.open === 0) { card.labels.forEach(park); return; }
  const box = { x: HAUNT_BOX.x, y: HAUNT_BOX.y, w: HAUNT_BOX.w, h: box_h() };
  cover_clear(card.cover.pixels());
  haunt_card_draw(card.cover.pixels(), box);
  screen_cover(1);
  put(card.labels[0], card.title, box.x + HAUNT_PAD, box.y + HAUNT_PAD);
  const text_y = box.y + HAUNT_PAD + HAUNT_TITLE_H;
  for (let i = 1; i < card.labels.length; i++) {
    if (i <= card.lines.length) put(card.labels[i], card.lines[i - 1], box.x + HAUNT_TEXT_X, text_y + (i - 1) * HAUNT_LINE_H);
    else park(card.labels[i]);
  }
  screen_line_set(card.points === 1 ? WORD_PRINTS_FOLLOW : '', WORD_CLOSE, false, []);
}
