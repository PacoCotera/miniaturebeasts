// The words of the top bar, the bottom line and the message box, composed from the status record (rules/status.mjs) and the words by code
// (ui/line-table.mjs). Pure: strings in, strings out, no LVGL call, so the parity check reads the same words the screen shows. The forms of
// the bottom line's middle are the reference's lineBase: the place and what is to take, shortening to the count, then the state alone.
import {
  WORD_NOTHING_SEEN, WORD_KNOLL_CALL, WORD_KNOLL_CALL_SHORT,
  WORD_CLOSE_BY, WORD_EXPLORED, WORD_NOTHING_LEFT, WORD_TO_TAKE, WORD_MORE_TO_TAKE, WORD_WILD_KIND,
  WORD_PARTS,
} from '../data/words.mjs';
import { PHASE_START, PHASE_MAP, PHASE_PLACE } from '../data/expedition.mjs';
import { CHECK_TEXT, MSG_TEXT, MSG_COMPOSE } from './line-table.mjs';
import { lines_map_edge, lines_map_start, lines_map_reach } from './lines-map.mjs';
import { hold_left_phrase } from './hold-lines.mjs';
import { night_swap_foot } from './night-lines.mjs';
import { MID } from './text.mjs';
import { WAY_CLOSE } from '../data/walk.mjs';
import { WORD_SWEEP, WORD_SWEEP_SHORT, WORD_SWEEP_LEAST, WORD_FAR_LAND } from '../data/map-words.mjs';
import {
  GOAL_FIND, GOAL_FEED, GOAL_FED, GOAL_POD, GOAL_HOME, LAST_NO_WAY, GOAL_TARGET, GOAL_LAST, CHECK_TURN, CHECK_WAY_BACK,
  CHECK_READ_MARK, CHECK_READ_PRINTS,
  CHECK_HER_NAME, CHECK_COME, CHECK_KEEP_TO, GOAL_FRUIT, CHECK_PICK, CHECK_TAKE_CHARGE, CHECK_TAKE_DEW, CHECK_TAKE_FIND, CHECK_TAKE_MAT,
  CHECK_POD, CHECK_DIG_POD, CHECK_TAKE_TUFT, MSG_SWAP_ASK, CHECK_UNKNOWN, CHECK_LIFT, CHECK_FULL, CHECK_VEILED,
} from '../data/codes.mjs';
import { WORD_CHECK_TAKE_ENERGY } from '../data/pieces-words.mjs';
import { WORD_PRINTS_READ_CTX } from '../data/prints-words.mjs';
import { WORD_GOAL_FIND, WORD_GOAL_FEED, WORD_GOAL_HOME, WORD_GOAL_HOME_AT } from '../data/words.mjs';
import { WORD_FACE_TURN, WORD_WAY_BACK_TO, WORD_WAY } from '../data/words.mjs';
import {
  WORD_CHECK_TAKE_HER, WORD_BED_BY_DUSK, WORD_BED_NOW, WORD_BED_HERE, WORD_BED_WAIT, WORD_BED_KEEP,
  WORD_STONE_LINE, WORD_STONE_THEN,
} from '../data/night-words.mjs';
import { loika_name } from '../data/loika-names.mjs';
import { WORD_GOAL_FRUIT, WORD_GOAL_FRUIT_HERE, WORD_GOAL_CREATURE, WORD_GOAL_CREATURE_NEAR } from '../data/diet-words.mjs';
import { WORD_DARK_LINE } from '../data/dark-words.mjs';
import { WORD_PARTNER_COME } from '../data/partner-words.mjs';
import { lines_wild_forms } from './lines-wild.mjs';
import { lines_last } from './lines-last.mjs';
import { pieces_mark_ctx } from './pieces-lines.mjs';

// A Loika fed today: when she curls up at her bed and which side it lies, the side only when it is known. From dusk's start (goal_dusk;
// once she sleeps the line is GOAL_POD) it says "At her bed now". Within two tiles of her bed (WAY_CLOSE) no side.
function goal_fed(st) {
  if (st.goal_stone > 0) return WORD_STONE_LINE[st.goal_stone] + WORD_WAY[st.goal_way] + MID + WORD_STONE_THEN;
  const dusk = st.goal_dusk === 1;
  const name = loika_name(st.names, st.goal_id) + MID;
  if (st.goal_way === WAY_CLOSE) return name + WORD_BED_HERE + MID + (dusk ? WORD_BED_KEEP : WORD_BED_WAIT);
  const side = st.goal_way === LAST_NO_WAY ? '' : MID + WORD_WAY[st.goal_way];
  return name + (dusk ? WORD_BED_NOW : WORD_BED_BY_DUSK) + side;
}

// His hand is empty and a Loika is not fed: the line leads to the fruit, to the bush he faces ("here") or the side of the one he is led to.
function goal_fruit(st) {
  if (st.check === CHECK_PICK) return WORD_GOAL_FRUIT_HERE[st.pick_bush === 1 ? 0 : 1];
  const name = loika_name(st.names, st.goal_id);
  return WORD_GOAL_FRUIT[0] + WORD_WAY[st.goal_way] + WORD_GOAL_FRUIT[1] + name + WORD_GOAL_FRUIT[2];
}

// The first rung: a Loika to find, or (in a place no Loika lives in, rules/goal-find.mjs) a creature: the named one near, else any.
function goal_find(st) {
  if (st.goal_any === 0) return WORD_GOAL_FIND;
  return st.goal_id < 0 ? WORD_GOAL_CREATURE : loika_name(st.names, st.goal_id) + WORD_GOAL_CREATURE_NEAR;
}

// The goal line under the top bar (the reference's goalLine), or empty when there is none to show.
export function lines_goal(st) {
  if (st.goal === GOAL_TARGET) return st.goal_name + MID + WORD_WAY[st.goal_id];
  if (st.goal === GOAL_LAST) return lines_last(st);
  if (st.goal === GOAL_FIND) return goal_find(st);
  if (st.goal === GOAL_FRUIT) return goal_fruit(st);
  if (st.goal === GOAL_FEED) return loika_name(st.names, st.goal_id) + WORD_GOAL_FEED;
  if (st.goal === GOAL_FED) return goal_fed(st);
  if (st.goal === GOAL_POD) return loika_name(st.names, st.goal_id) + MID + WORD_CHECK_TAKE_HER + MID + WORD_WAY[st.goal_way];
  if (st.goal === GOAL_HOME) return st.goal_way === WAY_CLOSE ? WORD_GOAL_HOME_AT : WORD_GOAL_HOME + MID + WORD_WAY[st.goal_way];
  return '';
}

// The foot's two parts: the check label and the way out's word (back: the menu's, or the box's while the swap question is open).
// While that question is open both follow its row (night_swap_foot). A label with no act (a creature's name, "Unknown creature", "Hands
// full", "Veiled · Call to see": Call is the button that acts) has no ✓ before it: ✓ does nothing on it, so nothing tells him to press.
// The first three stand in stone; "Veiled · Call to see" (it names the button that acts) and the lift words (another button) stand in bone.
export function lines_foot(st, back) {
  if (st.msg_kind === MSG_SWAP_ASK) return night_swap_foot(st);
  const label = st.check === CHECK_HER_NAME || st.check === CHECK_UNKNOWN || st.check === CHECK_FULL;
  return { ok: lines_check(st), back, dim: label, plain: label || st.check === CHECK_VEILED || st.check === CHECK_LIFT };
}

// The check button's label ("✓ Pick up the fruit"), or empty when it does nothing.
export function lines_check(st) {
  if (st.check === CHECK_TURN) return WORD_FACE_TURN + WORD_WAY[st.check_a];
  if (st.check === CHECK_WAY_BACK) return WORD_WAY_BACK_TO + WORD_WAY[st.check_a];
  if (st.check === CHECK_HER_NAME) return loika_name(st.names, st.check_a) + MID + WORD_WILD_KIND;
  if (st.check === CHECK_COME) return st.pt_name + WORD_PARTNER_COME;
  if (st.check === CHECK_TAKE_CHARGE && st.check_a === 1) return WORD_CHECK_TAKE_ENERGY;   // a stone that is only warm
  // a hold at camp runs to the next part of day (dawn at night)
  if (st.check === CHECK_KEEP_TO) {
    return CHECK_TEXT[st.check] + WORD_PARTS[(st.part + 1) % WORD_PARTS.length];
  }
  return CHECK_TEXT[st.check];
}

// The full form names the nearest and then how many more there are: "fruit north · 1 more to take" (or "a pod
// north", "a pushed slab close by").
function fruit_nearest(st) {
  const near = hold_left_phrase(st.near, 1, st.way);
  return st.left > 1 ? near + MID + (st.left - 1) + WORD_MORE_TO_TAKE : near;
}

// "nothing in sight to take", or what the sweep read out of sight and the way to it ("charged stone north").
function nothing_seen(st) {
  if (st.sweep === 0) return WORD_NOTHING_SEEN;
  return WORD_SWEEP[st.sweep] + ' ' + (st.sweep_way === WAY_CLOSE ? WORD_CLOSE_BY : WORD_WAY[st.sweep_way]);
}

// The short form where the long one has no room: "stone north" (the last form tried before nothing).
function sweep_short(st, words = WORD_SWEEP_SHORT) {
  return words[st.sweep] + ' ' + (st.sweep_way === WAY_CLOSE ? WORD_CLOSE_BY : WORD_WAY[st.sweep_way]);
}

// The short form, then the least where it differs (only a warm stone's: "warm north").
function sweep_forms(st) {
  const least = sweep_short(st, WORD_SWEEP_LEAST);
  return least === sweep_short(st) ? [least] : [sweep_short(st), least];
}

// The place's part of the bottom line (the reference's placeLine): what is to take, "explored" first once it is.
function place_line(st, short) {
  const take = short ? st.left + WORD_TO_TAKE : fruit_nearest(st);
  if (st.left === 0) return st.walked ? WORD_EXPLORED + MID + WORD_NOTHING_LEFT : nothing_seen(st);
  return st.walked ? WORD_EXPLORED + MID + take : take;
}

// The middle of the bottom line, longest form first; the screen takes the first that fits. land: the place's word, lower case ("meadow").
export function lines_middle(st, land) {
  const forms = middle_forms(st, land);
  if (st.dark === 0) return forms;
  // a dark Probe: "Probe dark · <what it said>", or alone when none of those fits (:6211)
  const dark = forms.map((form) => WORD_DARK_LINE + (form === '' ? '' : MID + form));
  dark.push(WORD_DARK_LINE);
  return dark;
}

// The checks that take a thing in front of him.
const TAKES = new Set([
  CHECK_PICK, CHECK_TAKE_CHARGE, CHECK_TAKE_DEW, CHECK_TAKE_FIND, CHECK_TAKE_MAT, CHECK_POD, CHECK_DIG_POD, CHECK_TAKE_TUFT,
]);

// ✓ takes a thing here and the list counts it: the foot says the count, never the stone read out of sight alone (its way word would read as
// the way to the thing ✓ takes).
function sweep_yields(st) {
  return st.left > 0 && TAKES.has(st.check);
}

// The words that must stay in the bottom line: the sweep's short form while it is out of sight, with nothing to take too ('' otherwise).
export function lines_sweep_need(st) {
  if (knoll_says(st)) return WORD_KNOLL_CALL_SHORT;
  return st.sweep !== 0 && !sweep_yields(st) ? sweep_short(st) : '';
}

// The middle's forms, and a border place's word (the land across) with the forms that carry it: the bottom line shows the word whole beside
// the whole check label, or not at all (ui/line.mjs far_placed), so the middle's own forms are those without it.
export function lines_middles(st, land) {
  const far = st.phase === PHASE_PLACE && !st.edge ? lines_far(st) : '';
  if (far === '') return { middle: lines_middle(st, land), far, far_forms: [] };
  return { middle: lines_middle({ ...st, far_kind: -1 }, land), far, far_forms: lines_middle(st, land) };
}

// On a knoll top in the Hills the Call reads all round, and the line says so: unless the Probe is dark, a stone or beat out of sight
// keeps the line, or a creature's words lead it.
function knoll_says(st) {
  return st.knoll === 1 && st.sweep === 0 && st.dark === 0 && st.wild < 0 && st.phase === PHASE_PLACE && !st.edge;
}

// The knoll's words first, in the room the line keeps for them (lines_sweep_need), the long form where it fits.
function knoll_lead(st, forms) {
  if (knoll_says(st)) forms.unshift(WORD_KNOLL_CALL, WORD_KNOLL_CALL_SHORT);
  return forms;
}

// The land across the side of a border place that opens into it, with the way ("the Cliffs north"); empty when there is none. The bottom
// line shows it only whole beside the whole check label (ui/line.mjs): it may take the room of the way out, never the label's.
export function lines_far(st) {
  return st.far_kind < 0 ? '' : WORD_FAR_LAND[st.far_kind] + ' ' + WORD_WAY[st.far_way];
}

// The forms with the border place's words (the land across) in them: each of the first `count` forms with those words after it where
// there is room, `also` (forms that carry them with something short), those words alone, then the rest: with nothing to take, the place
// and a stone read out of sight give way to the land across, whole or short.
function with_far(forms, far, count, also = []) {
  if (far === '') return forms;
  const near = forms.slice(0, count).flatMap((form) => [form + MID + far, form]);
  return [...near, ...also, far, ...forms.slice(count)];
}

// A stone or beat read out of sight with things to take: the forms that carry both. Where ✓ takes a thing here (sweep_yields) the stone's
// words never stand alone, so the count stays.
function sweep_take_forms(st, land, take, far) {
  const long = nothing_seen(st);
  const yields = sweep_yields(st);
  const forms = [land + MID + place_line(st, 0) + MID + long, land + MID + take + MID + long, take + MID + long,
    ...(yields ? [] : [long]), take + MID + sweep_short(st)];
  const stones = yields ? [take, ...sweep_forms(st)] : [...sweep_forms(st), take];
  const rest = far === '' ? stones : [far, ...stones];
  return [...(far === '' ? forms : forms.flatMap((form) => [form + MID + far, form])), ...rest];
}

// The place's forms, longest first. A border place's words (the land across, lines_far) come after the long forms (the place, the way to
// the fruit, a stone read out of sight) and before the bare count "N to take" and the stone's short form: they win over those two when
// the line must choose. With no border place, a stone or beat out of sight with things to take keeps its words (they never drop,
// "N to take" and the place give way first); otherwise the sweep's short form comes last before nothing. With nothing to take the land
// across stands before the stone's long form too.
function place_forms(st, land) {
  const take = place_line(st, 1);
  const far = lines_far(st);
  if (st.sweep !== 0 && st.left > 0) return sweep_take_forms(st, land, take, far);
  const forms = [land + MID + place_line(st, 0), land + MID + take, take, st.walked ? WORD_EXPLORED : nothing_seen(st)];
  // the sweep's read, short, before nothing; a warm stone's last form keeps "warm"
  const all = [...forms, ...(st.sweep !== 0 ? sweep_forms(st) : [])];
  return with_far(all, far, st.left > 0 ? 1 : 0, st.left > 0 ? [take + MID + far] : [forms[0] + MID + far]);
}

function middle_forms(st, land) {
  if (st.phase === PHASE_START) return lines_map_start(st, land);
  if (st.phase === PHASE_MAP) return lines_map_reach(st, land);
  if (st.phase !== PHASE_PLACE) return [land];
  if (st.edge) return [lines_map_edge(st), ...(st.sweep !== 0 ? sweep_forms(st) : [])];   // the stone's words where the cost has no room
  const forms = place_forms(st, land);
  // a strike mark says what its read adds, before the place
  if (st.check === CHECK_READ_MARK) forms.unshift(...pieces_mark_ctx(st.check_a));
  if (st.check === CHECK_READ_PRINTS) forms.unshift(WORD_PRINTS_READ_CTX);           // prints say what the read does, before the place
  return knoll_lead(st, fruit_lead(st, lines_wild_forms(st, forms)));   // a named Loika in sight leads the line, without the place
}

// A Loika met and not fed, nothing in his hand: the way to fruit leads everything but her own face to face (she is named in the top line).
// Not while the sweep reads a stone out of sight: its words keep the line.
function fruit_lead(st, lead) {
  const loika_way = st.fruit_way === 1 && st.left > 0 && st.wl.faced !== 1 && st.wl.cf !== 1;
  if (loika_way && st.sweep === 0) lead.unshift(hold_left_phrase(st.near, 1, st.way));
  return lead;
}

// The message box: one thing the last press made, or empty.
export function lines_message(st, land) {
  const compose = MSG_COMPOSE[st.msg_kind];
  return compose === null ? MSG_TEXT[st.msg_kind] : compose(st, land);
}
