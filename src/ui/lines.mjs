// The words of the top bar, the bottom line and the message box, composed from the status record (rules/status.mjs) and the words by code (data/words.mjs). Pure: strings in, strings out,
// no LVGL call, so the parity check reads the same words the screen shows. The forms of the bottom line's middle are the reference's lineBase: the place and what is to take, shortening to the count, then the state alone.
import {
  CHECK_PICK, CHECK_VEILED, CHECK_FULL,
  MSG_CALL_FRUIT, MSG_CALL_NONE, MSG_TOOK_FRUIT, MSG_BLOCK_WATER, MSG_BLOCK_TREE, MSG_BLOCK_STONE, MSG_BLOCK_ROCK, MSG_BLOCK_THING, MSG_BLOCK_VEILED, WAY_CLOSE,
} from '../data/walk.mjs';
import {
  WORD_CHECK_PICK, WORD_CHECK_VEILED, WORD_CHECK_FULL, WORD_NOTHING_SEEN, WORD_EXPLORED, WORD_NOTHING_LEFT, WORD_FRUIT, WORD_CLOSE_BY, WORD_TOOK_FRUIT,
  WORD_FRUIT_HELD, WORD_FRUIT_NONE, WORD_TO_TAKE, WORD_MORE_TO_TAKE, WORD_WAY,
  WORD_BLOCK_WATER, WORD_BLOCK_TREE, WORD_BLOCK_STONE, WORD_BLOCK_ROCK, WORD_BLOCK_THING, WORD_BLOCK_VEILED,
} from '../data/words.mjs';

const MID = ' · ';

export function lines_cap(text) {
  return text.length === 0 ? text : text[0].toUpperCase() + text.slice(1);
}

// The check button's label ("✓ Pick up the fruit"), or empty when it does nothing.
export function lines_check(st) {
  if (st.check === CHECK_PICK) return WORD_CHECK_PICK;
  if (st.check === CHECK_VEILED) return WORD_CHECK_VEILED;
  if (st.check === CHECK_FULL) return WORD_CHECK_FULL;
  return '';
}

// "fruit north", "2 fruit close by": what is in sight to take and which way the nearest lies.
function fruit_phrase(count, way) {
  return (count === 1 ? WORD_FRUIT : count + ' ' + WORD_FRUIT) + ' ' + (way === WAY_CLOSE ? WORD_CLOSE_BY : WORD_WAY[way]);
}

// The full form names the nearest and then how many more there are: "fruit north · 1 more to take".
function fruit_nearest(st) {
  const near = fruit_phrase(1, st.way);
  return st.left > 1 ? near + MID + (st.left - 1) + WORD_MORE_TO_TAKE : near;
}

// The place's part of the bottom line (the reference's placeLine): what is to take, "explored" first once it is.
function place_line(st, short) {
  const take = short ? st.left + WORD_TO_TAKE : fruit_nearest(st);
  if (st.left === 0) return st.walked ? WORD_EXPLORED + MID + WORD_NOTHING_LEFT : WORD_NOTHING_SEEN;
  return st.walked ? WORD_EXPLORED + MID + take : take;
}

// The middle of the bottom line, longest form first; the screen takes the first that fits. land: the place's word, lower case ("meadow").
export function lines_middle(st, land) {
  const state = st.walked ? WORD_EXPLORED : WORD_NOTHING_SEEN;
  return [land + MID + place_line(st, 0), land + MID + place_line(st, 1), place_line(st, 1), state];
}

// The top bar's two words: the place's name (capitalised) and what is in the hand.
export function lines_top_left(land) {
  return lines_cap(land);
}

export function lines_top_right(st) {
  return st.carry ? WORD_FRUIT_HELD : WORD_FRUIT_NONE;
}

// The message box: one thing the last press made, or empty.
export function lines_message(st, land) {
  const kind = st.msg_kind;
  if (kind === MSG_CALL_FRUIT) {
    const phrase = fruit_phrase(st.msg_b >> 1, st.msg_a);
    return (st.msg_b & 1) ? lines_cap(land) + MID + WORD_EXPLORED + MID + phrase : lines_cap(phrase);
  }
  if (kind === MSG_CALL_NONE) return lines_cap(land) + MID + WORD_EXPLORED + MID + WORD_NOTHING_LEFT;
  if (kind === MSG_TOOK_FRUIT) return WORD_TOOK_FRUIT;
  if (kind === MSG_BLOCK_WATER) return WORD_BLOCK_WATER;
  if (kind === MSG_BLOCK_TREE) return WORD_BLOCK_TREE;
  if (kind === MSG_BLOCK_STONE) return WORD_BLOCK_STONE;
  if (kind === MSG_BLOCK_ROCK) return WORD_BLOCK_ROCK;
  if (kind === MSG_BLOCK_THING) return WORD_BLOCK_THING;
  if (kind === MSG_BLOCK_VEILED) return WORD_BLOCK_VEILED;
  return '';
}

// The font the screens have (LVGL's built-in pixel font) draws plain ASCII: the middle dot of the editor's words is drawn as a hyphen between spaces (a baked font is a later step, DECISIONS.md).
export function lines_ascii(text) {
  return text.replace(/ · /g, ' - ').replace(/·/g, '-').replace(/▶|▼|▲|◀/g, '');
}
