// What a wait says the creatures in view did (the reference's waitSnap and waitChanges, index.html f901589 :3241-3275): the creatures in
// sight are read before the wait's action and after it, each that changed is given one verb, and those that did the same are one part
// ("two Loikas wander"). The parts that are not a wander come first, and only the first two are said. A part is the packed number of
// data/wait-words.mjs (the verb, the count, the kind); ui/wait-lines.mjs makes the words. A kind is named in the field whether or not the
// Station has identified it, as the box names it. The snapshot is one fixed record of this module, filled in place. Reads the place;
// writes nothing of the game.
import {
  WCR_VIEW, WCR_ATE, WCR_EAT, WCR_SEEK, WCR_RUN, WCR_COVER, WCR_SETTLE, WCR_WANDER, WCR_HOLE, WCR_GONE, WCR_ROUTINE,
  WCR_N_SHIFT, WCR_N_MASK, WCR_SP_SHIFT,
} from '../data/wait-words.mjs';
import { CR_MAX, ST_IDLE, ST_ALERT, ST_WATCH, ST_FLEE, ST_SHELTER, ST_EAT, ST_SEEK } from '../data/creatures.mjs';
import { SP_FLAGS, SPF_EATS } from '../data/species.mjs';
import { game_here } from '../state/game.mjs';
import { CALM_MAX } from '../state/creature.mjs';
import { sight_reaches } from './sight.mjs';

const SAID_MAX = 2;       // the reference says the first two parts
const CALM_SETTLED = 2;   // a creature that has settled this far "settles a little more"
const ENTERED_STATE = Uint8Array.from([ST_EAT, ST_SEEK, ST_FLEE, ST_SHELTER]);   // a state it came to ...
const ENTERED_VERB = Uint8Array.from([WCR_EAT, WCR_SEEK, WCR_RUN, WCR_COVER]);   // ... and what is said of it
const UNSETTLED = (1 << ST_ALERT) | (1 << ST_WATCH) | (1 << ST_FLEE);   // the states it is back from when idle again
const VERB_MASK = (1 << WCR_N_SHIFT) - 1;   // a group's key: the verb in the low bits, the kind above

const before_id = new Int16Array(CR_MAX);
const before_x = new Uint8Array(CR_MAX);
const before_y = new Uint8Array(CR_MAX);
const before_sp = new Uint8Array(CR_MAX);
const before_st = new Uint8Array(CR_MAX);
const before_calm = new Uint8Array(CR_MAX);

// The groups made after the wait, in the order each was first made: its key (verb and kind), and how many did it.
const group_key = new Uint16Array(CR_MAX);
const group_n = new Uint8Array(CR_MAX);
const BEFORE = 0;   // count[BEFORE]: how many creatures were read before the wait
const GROUPS = 1;   // count[GROUPS]: how many groups were made after it
const count = new Uint8Array(2);
const said = new Uint16Array(SAID_MAX);

// A creature the reference's wait reads: not hiding and in sight.
export function in_view(game, place, i) {
  return place.cr_hide[i] === 0 && sight_reaches(game, place.cr_x[i], place.cr_y[i]) === 1 ? 1 : 0;
}

// Read the creatures in sight before the wait's action.
export function wait_creatures_before(game) {
  const place = game_here(game);
  count[BEFORE] = 0;
  for (let i = 0; i < place.cr_n; i++) {
    if (in_view(game, place, i) === 0) continue;
    before_id[count[BEFORE]] = place.cr_id[i];
    before_x[count[BEFORE]] = place.cr_x[i];
    before_y[count[BEFORE]] = place.cr_y[i];
    before_sp[count[BEFORE]] = place.cr_sp[i];
    before_st[count[BEFORE]] = place.cr_st[i];
    before_calm[count[BEFORE]] = place.cr_calm[i];
    count[BEFORE] += 1;
  }
}

function before_of(id) {
  for (let at = 0; at < count[BEFORE]; at++) if (before_id[at] === id) return at;
  return -1;
}

// The verb of a change of state: it came to a state of ENTERED, it finished eating, or it is idle again after being startled; -1 for none.
// The tests cannot both hold for one creature, so the reference's order among them does not matter.
function state_verb(was, now) {
  if (was === ST_EAT && now !== ST_EAT) return WCR_ATE;
  if (now === ST_IDLE && ((UNSETTLED >> was) & 1) === 1) return WCR_ROUTINE;
  for (let k = 0; k < ENTERED_STATE.length; k++) if (now === ENTERED_STATE[k] && was !== now) return ENTERED_VERB[k];
  return -1;
}

// A kind that does not take fruit (the Tuikis at the dew) has no seek, eat or meal verb: her own quiet line says what she does.
function says_fruit_verb(verb, sp) {
  const fruit = verb === WCR_SEEK || verb === WCR_EAT || verb === WCR_ATE;
  return !fruit || (SP_FLAGS[sp] & SPF_EATS) !== 0;
}

// What creature i did (a WCR_ verb), or -1 when it did nothing to say; `at` is its place in the snapshot, -1 when it was not in sight
// before. A change of state first, then a settle, then a step.
function verb_of(place, i, at) {
  if (at < 0) return WCR_VIEW;
  const changed = state_verb(before_st[at], place.cr_st[i]);
  if (changed >= 0 && says_fruit_verb(changed, place.cr_sp[i])) return changed;
  if ((place.cr_calm[i] > before_calm[at] || place.cr_calm[i] === CALM_MAX) && place.cr_calm[i] >= CALM_SETTLED) return WCR_SETTLE;
  return before_x[at] !== place.cr_x[i] || before_y[at] !== place.cr_y[i] ? WCR_WANDER : -1;
}

function group_add(verb, kind) {
  const key = verb | (kind << WCR_N_SHIFT);
  for (let group = 0; group < count[GROUPS]; group++) {
    if (group_key[group] === key) { group_n[group] += 1; return; }
  }
  group_key[count[GROUPS]] = key;
  group_n[count[GROUPS]] = 1;
  count[GROUPS] += 1;
}

// The place's own number of the creature of this id, or -1 when it is not in the place any more.
function index_of(place, id) {
  for (let i = 0; i < place.cr_n; i++) if (place.cr_id[i] === id) return i;
  return -1;
}

// A group's part: the verb, the count and the kind.
function part_of(group) {
  const key = group_key[group];
  const verb = key & VERB_MASK;
  const kind = key >> WCR_N_SHIFT;
  const many = Math.min(group_n[group], WCR_N_MASK);
  return verb | (many << WCR_N_SHIFT) | (kind << WCR_SP_SHIFT);
}

function is_wander(group) {
  return (group_key[group] & VERB_MASK) === WCR_WANDER ? 1 : 0;
}

// The two parts said: the groups that are not a wander first, each in the order made.
function parts_pick() {
  let said_n = 0;
  said.fill(0);
  for (let wander = 0; wander <= 1; wander++) {
    for (let group = 0; group < count[GROUPS] && said_n < SAID_MAX; group++) {
      if (is_wander(group) === wander) { said[said_n] = part_of(group); said_n += 1; }
    }
  }
  return said_n;
}

// What the creature that was in sight (place `at` of the snapshot) did to leave it: WCR_HOLE when it hides now, WCR_GONE when it left its
// tile or the place, -1 for none (it is in sight still, or it stands where it stood and his sight shrank, at night or in a bank).
function gone_verb(game, place, at) {
  const i = index_of(place, before_id[at]);
  if (i < 0) return WCR_GONE;
  if (in_view(game, place, i) === 1) return -1;
  if (place.cr_hide[i] !== 0) return WCR_HOLE;
  return before_x[at] !== place.cr_x[i] || before_y[at] !== place.cr_y[i] ? WCR_GONE : -1;
}

// Read the creatures in sight after the wait and make the parts of what they did; returns how many (0 to 2).
export function wait_creatures_diff(game) {
  const place = game_here(game);
  count[GROUPS] = 0;
  for (let i = 0; i < place.cr_n; i++) {
    if (in_view(game, place, i) === 0) continue;
    const verb = verb_of(place, i, before_of(place.cr_id[i]));
    if (verb >= 0) group_add(verb, place.cr_sp[i]);
  }
  for (let at = 0; at < count[BEFORE]; at++) {
    const verb = gone_verb(game, place, at);
    if (verb >= 0) group_add(verb, before_sp[at]);
  }
  return parts_pick();
}

// The first or the second part said (`which` 0 or 1); the wait puts it in the high half of a message number, after the weather's parts.
export function wait_creatures_part(which) {
  return said[which];
}

// How many creatures were in sight before the wait.
export function wait_seen_count() {
  return count[BEFORE];
}

// Was the creature of this id in sight before the wait.
export function wait_seen_has(id) {
  return before_of(id) >= 0 ? 1 : 0;
}

// Was the creature of this id in sight before the wait and on another tile than (x, y).
export function wait_seen_moved(id, x, y) {
  const at = before_of(id);
  return at >= 0 && (before_x[at] !== x || before_y[at] !== y) ? 1 : 0;
}
