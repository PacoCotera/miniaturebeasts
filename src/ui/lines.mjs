// The words of the top bar, the bottom line and the message box, composed from the status record (rules/status.mjs) and the words by code (ui/line-table.mjs). Pure: strings in, strings out,
// no LVGL call, so the parity check reads the same words the screen shows. The forms of the bottom line's middle are the reference's lineBase: the place and what is to take, shortening to the count, then the state alone.
import { WORD_WILD_KIND, WORD_NOTHING_SEEN,WORD_EXPLORED, WORD_NOTHING_LEFT, WORD_TO_TAKE, WORD_MORE_TO_TAKE } from '../data/words.mjs';
import { PHASE_PLACE } from '../data/expedition.mjs';
import { CHECK_TEXT, MSG_TEXT, MSG_COMPOSE } from './line-table.mjs';
import { lines_map_edge } from './lines-map.mjs';
import { hold_left_phrase } from './hold-lines.mjs';
import { MID } from './text.mjs';
import { GOAL_FIND, GOAL_FEED, GOAL_FED, GOAL_HOME, CHECK_TURN, CHECK_WAY_BACK } from '../data/codes.mjs';
import { WORD_GOAL_FIND, WORD_GOAL_FEED, WORD_GOAL_HOME, WORD_FACE_TURN, WORD_WAY_BACK_TO, WORD_WAY } from '../data/words.mjs';
import { loika_name } from '../data/loika-names.mjs';
import { WORD_DARK_LINE } from '../data/dark-words.mjs';

// The goal line under the top bar (the reference's goalLine), or empty when there is none to show.
export function lines_goal(st) {
  if (st.goal === GOAL_FIND) return WORD_GOAL_FIND;
  if (st.goal === GOAL_FEED) return loika_name(st.names, st.goal_id) + WORD_GOAL_FEED;
  if (st.goal === GOAL_FED) return loika_name(st.names, st.goal_id);
  if (st.goal === GOAL_HOME) return WORD_GOAL_HOME;
  return '';
}

// The check button's label ("✓ Pick up the fruit"), or empty when it does nothing.
export function lines_check(st) {
  if (st.check === CHECK_TURN) return WORD_FACE_TURN + WORD_WAY[st.check_a];
  if (st.check === CHECK_WAY_BACK) return WORD_WAY_BACK_TO + WORD_WAY[st.check_a];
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
  const forms = middle_forms(st, land);
  if (st.dark === 0) return forms;
  // a dark Probe: "Probe dark · <what it said>", or alone when none of those fits (:6211)
  const dark = forms.map((c) => WORD_DARK_LINE + (c === '' ? '' : MID + c));
  dark.push(WORD_DARK_LINE);
  return dark;
}

function middle_forms(st, land) {
  if (st.phase !== PHASE_PLACE) return [land];
  if (st.edge) return [lines_map_edge(st)];
  const state = st.walked ? WORD_EXPLORED : WORD_NOTHING_SEEN;
  const forms = [land + MID + place_line(st, 0), land + MID + place_line(st, 1), place_line(st, 1), state];
  return st.wild >= 0 ? [lines_wild(st)].concat(forms) : forms;   // a named Loika in sight leads the line, without the place
}

// A met Loika in sight whose kind is not identified: her name and what she is, never her name alone ("Bracken · a wild Loika"); the reference's nameKind.
export function lines_wild(st) {
  return loika_name(st.names, st.wild) + MID + WORD_WILD_KIND;
}

// The message box: one thing the last press made, or empty.
export function lines_message(st, land) {
  const compose = MSG_COMPOSE[st.msg_kind];
  return compose === null ? MSG_TEXT[st.msg_kind] : compose(st, land);
}

// For the labels still set in LVGL's built-in pixel font (the Case's numbers), which draws plain ASCII: the middle dot of the editor's words is drawn as a hyphen between spaces.
export function lines_ascii(text) {
  return text.replace(/ · /g, ' - ').replace(/·/g, '-').replace(/▶|▼|▲|◀/g, '').replace(/’/g, '\'');
}
