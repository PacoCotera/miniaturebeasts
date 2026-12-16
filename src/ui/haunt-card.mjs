// The empty haunt card: reading her prints at a haunt she has left opens it over the place (docs/map.md, Follow): the haunt's name and
// "empty", when she was there and, when her prints point, where she went; its check button is Follow, which makes the haunt she went to
// the tile the dotted trail leads to. The rule leaves the read in game.haunt (state/haunt.mjs); the card takes its words from there when it
// opens and empties the read when it shuts. The box is painted on the menu's cover (never up together); the words are LVGL labels over it.
// Only LVGL's own calls, from api.json.
import { lv } from '../lvgl/lv.mjs';
import { ACT_CONFIRM, ACT_BACK } from '../data/codes.mjs';
import { SCREEN_H } from '../data/walk.mjs';
import {
  HAUNT_BOX, HAUNT_PAD, HAUNT_TITLE_H, HAUNT_LINE_H, HAUNT_LINES_MAX, HAUNT_TEXT_X, HAUNT_PIC, HAUNT_PAW_GAP,
} from '../data/haunt-card.mjs';
import { PROBE_PAW_SIZE } from '../data/probe.mjs';
import { WORD_PRINTS_FOLLOW, WORD_PRINTS_CAMP, WORD_DOT } from '../data/prints-words.mjs';
import { PRINT_SAY_CAMP } from '../data/prints.mjs';
import { WORD_CLOSE } from '../data/end-words.mjs';
import { haunt_clear, haunt_follow_put } from '../state/haunt.mjs';
import { haunt_card_draw, cover_clear } from '../render/end.mjs';
import { prints_text, prints_haunt, prints_trail } from './prints-lines.mjs';
import { screen_cover, screen_cover_words, screen_line_set } from './screen.mjs';
import { type_label_make, image_make, TYPE_NORMAL, TYPE_BIG, COL_BONE, COL_FOG, COL_AMBER } from './parts.mjs';
import { type_wrap, type_clean } from './type.mjs';
import { put } from './cargo.mjs';

// open: the card is up. title, lines: its words; trail: the orange line, empty when her prints do not point. points: her prints point, so ✓
// is Follow. labels: the title's, the lines' and the trail line's.
// paw: the sign before the trail line, the picture her page's "where she keeps" rows end in (an image on the words' layer).
// places: the signed picture of each kind of place, by the haunt's kind less 1 (images on the same layer); place: the kind's, 0 for none.
// cover: the picture the box is painted on, the menu's own ({ pixels() }, main-load.mjs's cover_image).
const card = { open: 0, title: '', lines: [], trail: '', points: 0, labels: [], cover: null, paw: null, places: [], place: 0 };

// A label off the screen, below its bottom edge.
function park(label) {
  lv.obj_set_pos(label, 0, SCREEN_H);
}

// picture: the cover's, as menu_build has it. The words are made on the screen's layer for the words of a box over a screen.
export function haunt_card_build(picture) {
  const root = screen_cover_words();
  card.cover = picture;
  card.labels.push(type_label_make(root, COL_BONE, TYPE_BIG));
  for (let i = 0; i < HAUNT_LINES_MAX; i++) card.labels.push(type_label_make(root, COL_FOG, TYPE_NORMAL));
  card.labels.push(type_label_make(root, COL_AMBER, TYPE_NORMAL));
  card.labels.forEach(park);
}

// paw: the paw's image (main-faces.mjs makes it once for her page too); places: the images of the place pictures, by kind less 1.
export function haunt_card_images_build(paw, places) {
  const root = screen_cover_words();
  card.paw = image_make(root, paw, 0, SCREEN_H);
  card.places = places.map((dsc) => image_make(root, dsc, 0, SCREEN_H));
}

export function haunt_card_is_open() {
  return card.open;
}

// Where the words start: after the picture's slot, or at the card's left pad when the haunt has no picture (no blank band).
function text_x() {
  return card.place === 0 ? HAUNT_PAD : HAUNT_TEXT_X;
}

// Opens the card on the read the rule left in the game.
export function haunt_card_open(game) {
  const read = game.haunt;
  card.open = 1;
  const camp = (read.say >> PRINT_SAY_CAMP) & 1;   // the morning find's night print: its own heading, and its rows break at the dot
  card.title = camp === 1 ? WORD_PRINTS_CAMP : prints_haunt(read.kind);
  card.place = read.kind;
  const room = HAUNT_BOX.width - text_x() - HAUNT_PAD;
  const rows = prints_text(game.night.name_no, read.who, read.say).split(camp === 1 ? WORD_DOT : '\n');
  card.lines = rows.flatMap((row) => type_wrap(type_clean(row.charAt(0).toUpperCase() + row.slice(1)), room, HAUNT_LINES_MAX))
    .slice(0, HAUNT_LINES_MAX);
  card.points = read.to_x >= 0 ? 1 : 0;
  card.trail = card.points === 1 ? type_clean(prints_trail(game.night.name_no, read.who, read.say)) : '';
}

// The card's keys: ✓ follows where she went when her prints point; ✓ shuts a card with nothing to follow (every other key was taken and
// did nothing, the card stood and the day could not go on); back leaves. Any of them shuts the card.
export function haunt_card_key(game, action) {
  if (action === ACT_CONFIRM && card.points === 1) haunt_follow_put(game.haunt, game.haunt.to_x, game.haunt.to_y);
  else if (action !== ACT_BACK && action !== ACT_CONFIRM) return;
  haunt_clear(game.haunt);
  card.open = 0;
}

// The box is as high as the words and the trail line, or the haunt's picture when that is taller.
function box_h() {
  const lines = card.lines.length + (card.trail === '' ? 0 : 1);
  const words = HAUNT_PAD + HAUNT_TITLE_H + lines * HAUNT_LINE_H + HAUNT_PAD;
  return card.place === 0 ? words : Math.max(words, HAUNT_PIC.y + HAUNT_PIC.h + HAUNT_PAD);
}

// The picture of the haunt's kind in its slot; every picture stands off the screen but that one, and all do for a haunt of no kind.
function place_put(box) {
  card.places.forEach(park);
  if (card.place > 0) lv.obj_set_pos(card.places[card.place - 1], box.x + HAUNT_PIC.x, box.y + HAUNT_PIC.y);
}

// The trail line at `y`, the paw before its words; both stand off the screen when her prints do not point.
function trail_put(box, y) {
  const trail = card.labels[card.labels.length - 1];
  if (card.trail === '') {
    park(trail);
    park(card.paw);
    return;
  }
  lv.obj_set_pos(card.paw, box.x + text_x(), y - 1);
  put(trail, card.trail, box.x + text_x() + PROBE_PAW_SIZE + HAUNT_PAW_GAP, y);
}

// Paints the box on the cover, puts the cover over the screen and the words on it; the bottom line says what ✓ does. While the card is not
// up the words stand off the screen (the cover is the menu's to take away).
export function haunt_card_show() {
  if (card.open === 0) { card.labels.forEach(park); park(card.paw); card.places.forEach(park); return; }
  const height = box_h();
  const box = { x: HAUNT_BOX.left, y: HAUNT_BOX.bottom - height, w: HAUNT_BOX.width, h: height };
  cover_clear(card.cover.pixels());
  haunt_card_draw(card.cover.pixels(), box);
  screen_cover(1);
  place_put(box);
  put(card.labels[0], card.title, box.x + text_x(), box.y + HAUNT_PAD);
  const text_y = box.y + HAUNT_PAD + HAUNT_TITLE_H;
  for (let i = 1; i <= HAUNT_LINES_MAX; i++) {
    if (i <= card.lines.length) put(card.labels[i], card.lines[i - 1], box.x + text_x(), text_y + (i - 1) * HAUNT_LINE_H);
    else park(card.labels[i]);
  }
  trail_put(box, text_y + card.lines.length * HAUNT_LINE_H);
  screen_line_set(card.points === 1 ? WORD_PRINTS_FOLLOW : '', WORD_CLOSE, false, []);
}
