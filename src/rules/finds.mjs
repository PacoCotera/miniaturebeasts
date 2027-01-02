// The find: the fruit of a bush. What the check button does with the tile in front (a query the bottom line reads), taking the fruit, and
// what is left to take in sight. Writes only through state/. A bush starts full; picking it leaves it bare and puts one fruit in the hand;
// a hand with fruit takes no second (the reference's "Hands full").
import { DIR_DX, DIR_DY, FEAT_BUSH } from '../data/walk.mjs';
import {
  EV_TOOK, CHECK_NONE, CHECK_PUT_DOWN, CHECK_PICK, CHECK_VEILED, CHECK_FULL, CHECK_PUSH, CHECK_TAKE_MAT, CHECK_TAKE_FIND, CHECK_POD,
  CHECK_DIG_POD, CHECK_OFFER, CHECK_OFFER_HOLD, CHECK_KEEP, CHECK_KEEP_TO, CHECK_BRING_FRUIT,
  CHECK_TAKE_HER, CHECK_SWAP, CHECK_CASE_FULL, CHECK_READ_PRINTS, CHECK_COME, CHECK_FACE_POD, MSG_TOOK_FRUIT,
  MSG_SWAPPED, MSG_SWAP_ASK,
} from '../data/codes.mjs';
import { game_set_bare, game_set_carry, game_set_msg, game_emit, game_here, game_press_start } from '../state/game.mjs';
import { COST_TAKE, COST_WAIT } from '../data/day.mjs';
import { UNDER_MAT, PUT_OK, PUT_BESIDE, SWAP_PLAIN, SWAP_SHELL } from '../data/hold.mjs';
import { podw_who, pod_who_code } from '../state/hold.mjs';
import { pod_shell } from '../state/pod-shell.mjs';
import { level_feat_at } from '../state/level.mjs';
import { day_spend } from './day.mjs';
import { seen_is_seen } from './seen.mjs';
import { front_new, front_find, front_pod_at, FRONT_NONE, FRONT_SLAB, FRONT_POD, FRONT_SLAB_LEFT, FRONT_LOIKA, FRONT_FRUIT, FRONT_STONE,
  FRONT_CUP, FRONT_MARK, FRONT_PARTNER } from './front.mjs';
import { partner_come } from './partner.mjs';
import { partner_nose_dug } from './partner-nose.mjs';
import { check_label, check_label_slot } from './check-her.mjs';
import { keep_still, keep_offer, keep_still_nobody, night_or_dawn } from './keep.mjs';
import { idle_way_pick } from './idle-way.mjs';
import { fruit_check, fruit_put_down, fruit_pick_up } from './fruit.mjs';
import { cassettes_under } from './cassette.mjs';
import { pieces_front, pieces_check, pieces_acts, pieces_confirm } from './pieces.mjs';
import { NO_LOIKA } from '../data/night.mjs';
import { feed_offer, feed_bring } from './feed.mjs';
import { night_her_check, night_her_confirm, night_her_take, night_her_cancel, night_close_fed_now } from './night.mjs';
import { slabs_push, slabs_take_left } from './slabs.mjs';
import { pods_take, pods_case_full, pods_put_check, pods_put_down } from './pods.mjs';
import { hold_pod_room } from './hold.mjs';
import { near_reachable } from './near.mjs';
import { idle_check, idle_confirm, idle_bare_check, idle_pod_hers } from './idle.mjs';
import { prints_check, prints_confirm, PRINTS_NEW } from './prints.mjs';

// The bush in front of the explorer as its place in the list, or -1.
export function finds_front(game, lv) {
  return level_feat_at(lv, game.x + DIR_DX[game.facing], game.y + DIR_DY[game.facing]);
}

const front = front_new();

function front_is_ground(front) {
  return front.kind === FRONT_NONE || pieces_front(front) === 1;
}

function front_is_veiled_piece(game, lv) {
  const piece = front.kind === FRONT_STONE || front.kind === FRONT_CUP || front.kind === FRONT_MARK;
  return piece && !seen_is_seen(game, lv, front.x, front.y);
}

// What the check button is with a stone, a cup, a mark or a tuft in front: the answer of its module, or, when it has none, what the button
// says for the ground there (the idle words).
function pieces_check_or_idle(game, lv, world) {
  const own = pieces_check(game, lv, front);
  return own !== CHECK_NONE ? own : idle_check(game, world, lv, front.x, front.y);
}

// At night or dawn her pod on the tile in front comes before a creature standing on that tile (front_at puts creatures first): the press
// takes her up, as when nobody stands there.
function pod_before_creature(game) {
  if (front.kind !== FRONT_LOIKA || !night_or_dawn(game)) return;
  const slot = front_pod_at(game, front.x, front.y);
  if (slot < 0 || game_here(game).pod.loika[slot] === NO_LOIKA) return;
  front.kind = FRONT_POD;
  front.slot = slot;
}

// What the check button does now: what the place's own things say it is (finds_other), unless a creature takes the button (check_label:
// keeping still, offering fruit, her name).
export function finds_action(game, lv, world = null) {
  front_find(game, lv, front);
  pod_before_creature(game);
  const ground = fruit_check(game, lv, front);   // a fruit lying in front, or under his feet with nothing in front and the hand free
  if (ground >= 0) return ground;
  cassettes_under(game, front);   // a cassette under his feet with nothing in front
  return check_label(game, lv, front, finds_other(game, lv, world));
}

// Her pod in front: "Take her up" while a cradle is free or the swap question waits; with none free "Swap" when a pod of the Case can be
// put down (owner 2027-01-01, issue 259), else "Case full" (pods_case_full says why).
function her_pod_check(game, lv) {
  if (night_her_check(game) === CHECK_TAKE_HER || game.night.confirm === front.slot) return CHECK_TAKE_HER;
  return finds_put_ok(game, lv) ? CHECK_SWAP : CHECK_CASE_FULL;
}

// A pod in front: her pod says its own word; an empty one is taken (or dug up) when a cradle is free; with none free both say "Case full".
function finds_pod(game, lv) {
  const place = game_here(game);
  if (place.pod.loika[front.slot] !== NO_LOIKA) return her_pod_check(game, lv);
  if (!hold_pod_room(game)) return CHECK_CASE_FULL;
  return place.pod.bur[front.slot] ? CHECK_DIG_POD : CHECK_POD;
}

// A seen thing in front that is not ground: a slab, a pod, what a slab left, or a bush (bare ones are nothing to act on; with fruit in
// the hand the press is dimmed).
function finds_thing(game, lv, places) {
  if (front.kind === FRONT_SLAB) return CHECK_PUSH;
  if (front.kind === FRONT_POD) return finds_pod(game, lv);
  if (front.kind === FRONT_SLAB_LEFT) return lv.feat_under[front.slot] === UNDER_MAT ? CHECK_TAKE_MAT : CHECK_TAKE_FIND;
  if (!game_here(game).bare[front.slot]) return game.carry ? CHECK_FULL : CHECK_PICK;
  return game.carry ? idle_bare_check(lv, front.x, front.y) : idle_check(game, places, lv, front.x, front.y);
}

// Nothing in front, at night or dawn, and her pod to face: it comes before her prints beside him (check_label keeps it before a creature).
function pod_to_face(game, lv, places) {
  return front.kind === FRONT_NONE && night_or_dawn(game) && idle_check(game, places, lv, front.x, front.y) === CHECK_FACE_POD &&
    idle_pod_hers() === 1;
}

// What the check button is for what is in front, with no creature in mind. A thing in front still under the veil says so and spends
// nothing; a creature in front is check_label's to answer.
function finds_other(game, lv, places) {
  if (pod_to_face(game, lv, places)) return CHECK_FACE_POD;
  // her prints beside him: ✓ reads them once (the reference's patchAction); a print read already is not offered again, the button is
  // the Keep still it would be without it, so Enter never stops on a check that takes no time
  if (front.kind === FRONT_NONE && prints_check(game, lv) === PRINTS_NEW) return CHECK_READ_PRINTS;
  // a stone, a cup or a mark under the veil is unknown until a Call: the reference offers nothing there (its patchAction)
  if (front_is_veiled_piece(game, lv)) return CHECK_VEILED;
  // nothing in front, or a stone, a cup, a mark or a tuft: its module's word, else the idle words (rules/idle.mjs, rules/pieces.mjs)
  if (front_is_ground(front)) return pieces_check_or_idle(game, lv, places);
  if (front.kind === FRONT_LOIKA) return CHECK_NONE;
  if (front.kind === FRONT_PARTNER) return CHECK_COME;   // her partner, told to stay, on the tile in front
  if (!seen_is_seen(game, lv, front.x, front.y)) return CHECK_VEILED;
  return finds_thing(game, lv, places);
}

function hold_act(action) {
  return action === CHECK_PUSH || action === CHECK_TAKE_MAT || action === CHECK_TAKE_FIND || action === CHECK_POD ||
    action === CHECK_DIG_POD;
}

// What the check button's act is and where it lands: the takes of slabs and pods are in rules/slabs.mjs and rules/pods.mjs. Returns 1 when
// something was spent, so the caller pays the day's light.
function finds_confirm_hold(game, lv, action) {
  if (action === CHECK_PUSH) return slabs_push(game, lv, front.slot);
  if (action === CHECK_TAKE_MAT || action === CHECK_TAKE_FIND) return slabs_take_left(game, lv, front.slot);
  if (action === CHECK_POD || action === CHECK_DIG_POD) return pods_take(game, front.slot);
  return 0;
}

// A fruit taken from the bush in front: the one act that opens a press of its own and pays its light itself.
function finds_pick_bush(game, lv) {
  const slot = finds_front(game, lv);
  game_press_start(game);
  game_set_bare(game, game.slot, slot, 1);
  game_set_carry(game, 1);
  game_set_msg(game, MSG_TOOK_FRUIT, 0, 0);
  game_emit(game, EV_TOOK, FEAT_BUSH, slot);
  day_spend(game, lv, COST_TAKE);
}


// The swap question is open and the Case is full: the marked row chosen (the Case's pod `game.night.swap`, or the way out after them).
// A pod goes down as the Case's own Put down does it, then she is taken up as the Take up does it, in one press. Returns 1 when the
// pod was put down and she was taken (the caller pays both takes' light); the way out leaves her asleep.
function night_her_swap(game, lv, at) {
  const row = game.night.swap;
  if (row >= game.hold.pod_n) {
    night_her_cancel(game);
    return 0;
  }
  const her = podw_who(game_here(game).pod, at);
  const down = game.hold.pod_loika[row] === NO_LOIKA ? SWAP_PLAIN : pod_who_code(game.hold.pod_name[row], game.hold.pod_sp[row]);
  if (pods_put_down(game, lv, row) === 0) return 0;
  night_her_take(game, at);
  game_set_msg(game, MSG_SWAPPED, her, down);
  return 1;
}

// A pod of the Case as a swap row: who it is (SWAP_PLAIN for a plain one) and the picture it wears (its shell times SWAP_SHELL).
function swap_row_code(hold, at) {
  if (at >= hold.pod_n) return 0;
  const who = hold.pod_loika[at] === NO_LOIKA ? SWAP_PLAIN : pod_who_code(hold.pod_name[at], hold.pod_sp[at]);
  return who + SWAP_SHELL * pod_shell(hold.pod_loika[at], hold.pod_sp[at], hold.pod_ground[at]);
}

// The status record's rows of the swap question: while the confirm waits with no cradle free its kind is the swap's, and each pod of
// the Case says who it is (NO_LOIKA for a plain one) and the picture it wears.
export function finds_swap_fill(out, game) {
  const hold = game.hold;
  const on = game.night.confirm >= 0 && hold_pod_room(game) === 0;
  if (on) out.msg_kind = MSG_SWAP_ASK;
  out.swap_n = on ? hold.pod_n : 0;
  out.swap_row = game.night.swap;
  out.swap_a = swap_row_code(hold, 0);
  out.swap_b = swap_row_code(hold, 1);
}

// ✓ on her pod: the question opens (spends nothing), then the second press takes her up; with no cradle free it is the swap, which puts the
// marked pod of the Case down and takes her in one press, paying what the two takes pay (each pays its light as they do alone).
function finds_take_her(game, lv) {
  if (hold_pod_room(game) === 1 || game.night.confirm !== front.slot) return night_her_confirm(game, front.slot);
  if (night_her_swap(game, lv, front.slot) === 1) day_spend(game, lv, 2 * COST_TAKE);
  return 0;
}

// The acts on a creature or a pod: fruit offered, her pod taken up (the first press opens the confirm, the second takes her), and a push
// or a take of what a slab left or a pod into the case. Returns 1 when something was spent, a refusal 0.
function finds_take_there(game, lv, action) {
  if (action === CHECK_OFFER) {
    const spent = feed_offer(game, lv, front.slot);
    night_close_fed_now(game, lv, front.slot);
    return spent;
  }
  if (action === CHECK_TAKE_HER || action === CHECK_SWAP) return finds_take_her(game, lv);
  if (action === CHECK_CASE_FULL) pods_case_full(game, front.slot);
  return hold_act(action) ? finds_confirm_hold(game, lv, action) : 0;
}

// The acts on the ground and its things: the stone family's take, read or press, a fruit of the ground, the fruit of the hand put down,
// a fruit from a bush. Returns 1 when one light is due.
function finds_take_here(game, lv, action) {
  if (pieces_acts(action)) return pieces_confirm(game, lv, action, front);
  if (action === CHECK_PUT_DOWN) return fruit_put_down(game, front.x, front.y);
  if (action !== CHECK_PICK) return 0;
  if (front.kind === FRONT_FRUIT) return fruit_pick_up(game, front.slot);
  finds_pick_bush(game, lv);
  return 0;
}

// What the button does about a creature (rules/check-her.mjs says which): keep still on her, the note and then the hold; offer her fruit
// by keeping still until she is at ease; or a line that says to bring fruit, no light. Returns 1 when the action was one of these.
function creature_confirm(game, lv, world, action) {
  const slot = check_label_slot();
  if (action === CHECK_KEEP_TO && slot < 0) keep_still_nobody(game, lv, world);   // nobody to hold on: the rest to the next part
  else if (action === CHECK_KEEP || action === CHECK_KEEP_TO) keep_still(game, lv, world, slot);
  else if (action === CHECK_OFFER_HOLD) keep_offer(game, lv, world, slot);
  else if (action === CHECK_BRING_FRUIT) feed_bring(game, slot);
  else return 0;
  return 1;
}

// The check button pressed. Only a pick, a push or a take does anything; the other answers spend nothing. The acts of the two groups are
// different actions, so a group that refuses leaves nothing for the other.
export function finds_confirm(game, lv, world = null) {
  const action = finds_action(game, lv, world);
  if (action === CHECK_READ_PRINTS) {   // her prints: a new read costs a light as a note does, one read already costs none
    if (prints_confirm(game, world !== null ? world.realm.land[game.cell] : 0)) day_spend(game, lv, COST_WAIT);
    return;
  }
  if (action === CHECK_COME) {   // she comes back to his heel; nothing is spent
    game_press_start(game);
    partner_come(game);
    return;
  }
  if (idle_confirm(game, lv, action, world)) return;   // keep still, or turn to face a thing: rules/idle.mjs
  if (creature_confirm(game, lv, world, action) === 1) return;
  if (finds_take_there(game, lv, action) === 1 || finds_take_here(game, lv, action) === 1) day_spend(game, lv, COST_TAKE);
  if (action === CHECK_DIG_POD) partner_nose_dug(game);   // a pod is dug up: she is at his heel again
}

// Whether the Case's check button can put a pod down in front or beside him
// (pods_put_check says PUT_OK or PUT_BESIDE): 1 for the ask, else 0.
export function finds_put_ok(game, lv) {
  const put = pods_put_check(game, lv);
  return put === PUT_OK || put === PUT_BESIDE ? 1 : 0;
}

// The pod `k` of the case put down in front, paying what a take pays. Returns 1 when it was.
export function finds_put_down(game, lv, k) {
  if (pods_put_down(game, lv, k) === 0) return 0;
  day_spend(game, lv, COST_TAKE);
  return 1;
}

// The reference's reachableTile (rules/near.mjs, which the check button's lead reads too).
export const finds_reachable_near = near_reachable;

// Whether bush `slot` shows fruit that can be taken: full, seen, and ground to stand on beside it.
export function finds_fruit_in_sight(game, lv, slot) {
  if (lv.feat_kind[slot] !== FEAT_BUSH || game_here(game).bare[slot]) return 0;
  return seen_is_seen(game, lv, lv.feat_x[slot], lv.feat_y[slot]) & finds_reachable_near(lv, lv.feat_x[slot], lv.feat_y[slot]);
}

// The lean of one leg against the longer leg `span`: 1 or -1 when it is more than 15 hundredths of it (3 / 20), else 0.
function leg_lean(leg, span) {
  if (leg * 20 > 3 * span) return 1;
  return leg * 20 < -3 * span ? -1 : 0;
}

// The reference's dirWord(dx, dy, n) with n the longer leg: a leg leans its way when it is more than 15 hundredths of n; one leg more than
// twice the other is said alone. WAY_CLOSE when it leans no way. (idle_way_of is the same word with n the length of the two legs.)
export function finds_way_of(dx, dy) {
  const span = Math.max(Math.abs(dx), Math.abs(dy));
  return idle_way_pick(dx, dy, leg_lean(dy, span), leg_lean(dx, span));
}
