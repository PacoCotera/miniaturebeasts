// The words of the top bar, the bottom line and the message box, composed from the status record (rules/status.mjs) and the words by code (ui/line-table.mjs). Pure: strings in, strings out,
// no LVGL call, so the parity check reads the same words the screen shows. The forms of the bottom line's middle are the reference's lineBase: the place and what is to take, shortening to the count, then the state alone.
import { WORD_NOTHING_SEEN, WORD_EXPLORED, WORD_NOTHING_LEFT, WORD_TO_TAKE, WORD_MORE_TO_TAKE } from '../data/words.mjs';
import { PHASE_PLACE } from '../data/expedition.mjs';
import { CHECK_TEXT, MSG_TEXT, MSG_COMPOSE } from './line-table.mjs';
import { lines_map_edge } from './lines-map.mjs';
import { hold_left_phrase } from './hold-lines.mjs';
import { MID } from './text.mjs';

// The check button's label ("✓ Pick up the fruit"), or empty when it does nothing.
export function lines_check(st) {
  return CHECK_TEXT[st.check];
}

// The full form names the nearest and then how many more there are: "fruit north · 1 more to take" (or "a pod north", "a pushed slab close by").
function fruit_nearest(st) {
  const near = hold_left_phrase(st.near, 1, st.way);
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
  if (st.phase !== PHASE_PLACE) return [land];
  if (st.edge) return [lines_map_edge(st)];
  const state = st.walked ? WORD_EXPLORED : WORD_NOTHING_SEEN;
  return [land + MID + place_line(st, 0), land + MID + place_line(st, 1), place_line(st, 1), state];
}

// The message box: one thing the last press made, or empty.
export function lines_message(st, land) {
  const compose = MSG_COMPOSE[st.msg_kind];
  return compose === null ? MSG_TEXT[st.msg_kind] : compose(st, land);
}

// The font the screens have (LVGL's built-in pixel font) draws plain ASCII: the middle dot of the editor's words is drawn as a hyphen between spaces (a baked font is a later step, DECISIONS.md).
export function lines_ascii(text) {
  return text.replace(/ · /g, ' - ').replace(/·/g, '-').replace(/▶|▼|▲|◀/g, '').replace(/’/g, '\'');
}
