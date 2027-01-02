// Unit tests of step 6: a Loika named at first sight, fruit from the hand, her pod at nightfall, taking her up, first light, and the pod as one row that moves. On the baked place of seed 1 cell 29 (Loikas 8 to 11).
// Run: node --test src/rules/night.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { creatures_tick } from './creatures.mjs';
import { spawn_enter } from './spawn.mjs';
import { feed_name_sight } from './feed.mjs';
import { pods_take } from './pods.mjs';
import {
  night_asleep, night_her_check, night_her_confirm, night_her_cancel, night_fall, night_fall_elsewhere, night_wake, night_dusk,
  night_her_swap_move,
} from './night.mjs';
import { her_keep_put, her_seen_put } from '../state/her.mjs';
import { HINT_BED } from '../data/diet.mjs';
import { turn_arrive } from './turn.mjs';
import { finds_action, finds_confirm } from './finds.mjs';
import { pods_put_down } from './pods.mjs';
import { press_action, press_put_down } from './press.mjs';
import { notes_begin, notes_end } from './notes.mjs';
import { day_spend, day_night_close } from './day.mjs';
import {
  game_new, game_set_pos, game_set_facing, game_set_carry, game_light_spend, game_seen_lift, game_here, game_place, game_set_target,
  game_set_phase, game_held_set, game_set_msg,
} from '../state/game.mjs';
import { podw_put_her, hold_pod_put_her } from '../state/hold.mjs';
import { status_new, status_fill } from './status.mjs';
import { MSG_TAKE_ASK } from '../data/codes.mjs';
import { night_take_ask } from '../ui/night-lines.mjs';
import { night_fed_add, night_met_add, night_sleep_set } from '../state/night.mjs';
import { DAY_PLAYED } from '../data/habit.mjs';
import { names_order } from './loika-names.mjs';
import { LOIKA_NAME_COUNT, LOIKA_NAMES } from '../data/loika-names.mjs';
import { ID_MAX } from '../data/night.mjs';
import { MAP_CELLS, PHASE_PLACE } from '../data/expedition.mjs';
import { place_new, place_view, PLACE_VIEW_OK } from '../store/place.mjs';
import { place_json_bytes } from '../../tools/place-pack.mjs';
import { tiles_load } from '../store/tiles.mjs';
import { PACK_OK } from '../store/pack.mjs';
import { creatures_load, creatures_ranks, CREATURES_OK } from '../store/creatures.mjs';
import { manifest_record } from '../store/seed-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { loika_name } from '../data/loika-names.mjs';
import { DIR_RIGHT, DIR_DOWN } from '../data/walk.mjs';
import {
  ACT_LEFT, ACT_RIGHT, ACT_DOWN, ACT_CONFIRM, MSG_POD_SHUT, MSG_CASE_FULL, MSG_BLOCK_POD, CHECK_NONE, CHECK_CASE_FULL,
  CHECK_STILL, CHECK_OFFER, CHECK_KEEP,
  CHECK_TAKE_HER, MSG_DUSK_FED, MSG_NIGHT_FED, MSG_NIGHT, MSG_WOKE_SET, MSG_POD_OPENED, MSG_TURN_QUIET,
  MSG_NIGHT_FED_MORE, MSG_NIGHT_KINDS, MSG_BLOCK_LOIKA, MSG_TOOK_HER, MSG_NONE, MSG_SWAP_ASK, MSG_SWAPPED, CHECK_SWAP, ACT_UP,
} from '../data/codes.mjs';
import { HOW_NIGHT, NO_LOIKA, EAT_ACTIONS } from '../data/night.mjs';
import { PART_FROM, PART_MIDDAY, PART_DUSK, PART_NIGHT, PART_MORNING, DAY_LIGHT, NOTE_PRI_PLAIN, NOTE_PRI_DAY } from '../data/day.mjs';
import { game_cr_ease_set } from '../state/creature-routine.mjs';

const R = { loika_rank: new Int16Array(ID_MAX), name_order: new Uint8Array(LOIKA_NAME_COUNT), land: new Uint8Array(MAP_CELLS) };   // the realm the names come from
const here = (rel) => new URL(rel, import.meta.url).pathname;
const json = (rel) => JSON.parse(readFileSync(here(rel), 'utf8'));

function world() {
  const place = place_new();
  const viewed = place_view(place_json_bytes(json('../../baked/places/g7-45-41.json')), place);
  const tiles = tiles_load(new Uint8Array(readFileSync(here('../../baked/pack/tiles.pack'))));
  assert.equal(viewed, PLACE_VIEW_OK);
  assert.equal(tiles.err, PACK_OK);
  const made = creatures_load(place, tiles.set, manifest_record(json('../../baked/creatures.json')));
  assert.equal(made.err, CREATURES_OK);
  const lv = level_make(place, tiles.set.blocked);
  lv.cw = made.cw;
  const g = game_new();
  R.loika_rank.fill(-1);
  creatures_ranks(manifest_record(json('../../baked/creatures.json')), R.loika_rank);
  names_order(1, R.name_order);
  game_set_pos(g, 14, 14);
  spawn_enter(g, lv);
  return { g, lv };
}

// Loika `id` is named and fed from the hand today (the reference feeds only a named one).
function fed(g, id) {
  night_met_add(g.night, id, 1);
  night_fed_add(g.night, id);
}

// The explorer beside Loika `id` (to her left), facing her.
function stand_beside(g, id) {
  for (let i = 0; i < game_here(g).cr_n; i++) {
    if (game_here(g).cr_id[i] === id) { game_set_pos(g, game_here(g).cr_x[i] - 1, game_here(g).cr_y[i]); game_set_facing(g, DIR_RIGHT); return i; }
  }
  return -1;
}

test('a Loika in sight is named at first sight, once, and her baked name is the reference\'s', () => {
  const { g } = world();
  game_set_pos(g, game_here(g).cr_x[0], game_here(g).cr_y[0]);
  feed_name_sight(g, R);
  assert.equal(g.night.named[game_here(g).cr_id[0]], 1);
  assert.equal(g.night.met_n >= 1, true);
  const n = g.night.met_n;
  feed_name_sight(g, R);
  assert.equal(g.night.met_n, n);
  // her name is the realm's seeded name at her rank (the partial manifest of the tracked file ranks the ten it lists; the reference's names for whole realms are parity/check-names.mjs's)
  const id = game_here(g).cr_id[0];
  assert.equal(loika_name(g.night.name_no, id), LOIKA_NAMES[R.name_order[R.loika_rank[id]]]);
  assert.equal(loika_name(g.night.name_no, 94), g.night.named[94] ? LOIKA_NAMES[R.name_order[R.loika_rank[94]]] : 'a Loika');
});

test('fruit in the hand and a Loika in front: Offer fruit; she takes it, stands eating two actions, and is fed for the day', () => {
  const { g, lv } = world();
  const i = stand_beside(g, game_here(g).cr_id[0]);
  game_set_carry(g, 1);
  assert.equal(finds_action(g, lv), CHECK_OFFER);
  finds_confirm(g, lv);
  assert.equal(g.carry, 0);
  assert.equal(g.night.fed[game_here(g).cr_id[i]], 1);
  assert.equal(g.night.eat[game_here(g).cr_id[i]], EAT_ACTIONS);
  assert.equal(g.spent, 1);                            // an offer costs one light
  game_set_carry(g, 1);
  assert.equal(finds_action(g, lv), CHECK_KEEP);       // fed today: nothing more to offer her, so keep still
});

test('dusk on a fed day names her; at nightfall her token gives way to her pod on her tile, one row on the ground', () => {
  const { g, lv } = world();
  const i = stand_beside(g, game_here(g).cr_id[0]);
  const id = game_here(g).cr_id[i];
  const x = game_here(g).cr_x[i];
  const y = game_here(g).cr_y[i];
  fed(g, id);
  game_light_spend(g, PART_FROM[PART_DUSK] - 1);
  day_spend(g, lv, 1);
  assert.equal(g.note_kind[g.note_n - 1], MSG_DUSK_FED);
  assert.equal(g.note_a[g.note_n - 1], id);
  game_light_spend(g, PART_FROM[PART_NIGHT] - g.spent - 1);
  const before = game_here(g).cr_n;
  day_spend(g, lv, 1);
  assert.equal(game_here(g).cr_n, before);              // in a place the press closes the sleepers, after the creatures' turn
  day_night_close(g, lv, PART_DUSK);
  assert.equal(game_here(g).cr_n, before - 1);
  assert.equal(night_asleep(g, id), 1);
  assert.equal(game_here(g).pod.count, 1);
  assert.deepEqual([game_here(g).pod.x[0], game_here(g).pod.y[0], game_here(g).pod.how[0], game_here(g).pod.loika[0], game_here(g).pod.bx[0], game_here(g).pod.by[0]], [x, y, HOW_NIGHT, id, x, y]);
  assert.equal(g.note_kind[g.note_n - 1], MSG_NIGHT_FED);
});

test('taking her up: the first press opens the confirm and spends nothing, the second moves her one row into the case', () => {
  const { g, lv } = world();
  game_set_pos(g, 5, 5);
  game_set_facing(g, DIR_RIGHT);
  podw_put_her(game_here(g).pod, 6, 5, { ground: 0, how: HOW_NIGHT, loika: 8, bx: 6, by: 5 });
  podw_put_her(game_here(g).pod, 6, 6, { ground: 0, how: HOW_NIGHT, loika: 9, bx: 6, by: 6 });
  game_seen_lift(g, 6, 5);                             // the veil is up on her tile
  assert.equal(finds_action(g, lv), CHECK_TAKE_HER);
  assert.equal(night_her_confirm(g, 0), 0);
  assert.equal(g.night.confirm, 0);
  const out = status_new();
  status_fill(out, g, lv);
  assert.equal(out.msg_kind, MSG_TAKE_ASK);            // the first press shows its confirm: who she is, and what ← does
  assert.equal(night_take_ask(out), 'Take ' + loika_name(out.names, 8) + ' up? · ← Leave her asleep');
  press_action(g, lv, ACT_LEFT);                       // while the confirm waits an arrow does nothing
  assert.equal(g.x, 5);
  night_her_cancel(g);
  assert.equal(g.night.confirm, -1);
  night_her_confirm(g, 0);
  assert.equal(night_her_confirm(g, 0), 1);
  assert.equal(game_here(g).pod.count, 1);
  assert.deepEqual([g.hold.pod_how[0], g.hold.pod_loika[0], g.hold.pod_bx[0], g.hold.pod_by[0]], [HOW_NIGHT, 8, 6, 5]);
  assert.equal(night_asleep(g, 8), 1);
});

test('at night or dawn her pod before a wild one on its tile: the foot reads Take her up and the press takes her up; by day the creature keeps the press', () => {
  const { g, lv } = world();
  const id = game_here(g).cr_id[0];
  const x = game_here(g).cr_x[0];
  const y = game_here(g).cr_y[0];
  podw_put_her(game_here(g).pod, x, y, { ground: 0, how: HOW_NIGHT, loika: 8, bx: x, by: y });   // her pod on the tile a wild one stands on
  game_set_pos(g, x - 1, y);
  game_set_facing(g, DIR_RIGHT);
  game_seen_lift(g, x, y);
  night_met_add(g.night, id, 1);
  game_light_spend(g, PART_FROM[PART_MIDDAY]);
  assert.notEqual(finds_action(g, lv), CHECK_TAKE_HER);   // by day the creature in front keeps the press
  game_light_spend(g, PART_FROM[PART_NIGHT] - g.spent);
  assert.equal(finds_action(g, lv), CHECK_TAKE_HER);
  finds_confirm(g, lv);
  assert.equal(g.night.confirm, 0);
  assert.equal(finds_confirm(g, lv), undefined);
  assert.equal(g.hold.pod_loika[0], 8);                   // the second press took her up, not the wild one
});

test('the take of her pod says its own line, whoever stands on the tile and whatever line of the step before still waits', () => {
  const { g, lv } = world();
  const x = game_here(g).cr_x[1];
  const y = game_here(g).cr_y[1];
  podw_put_her(game_here(g).pod, x, y, { ground: 0, how: HOW_NIGHT, loika: 8, bx: x, by: y });   // her pod on the tile a wild one stands on
  game_set_pos(g, x - 1, y);
  game_set_facing(g, DIR_RIGHT);
  game_seen_lift(g, x, y);
  game_light_spend(g, PART_FROM[PART_NIGHT]);
  game_held_set(g, { kind: MSG_BLOCK_LOIKA, first: 0, second: 0, pri: NOTE_PRI_PLAIN, age: 0 });   // the step at the pod left a line
  press_action(g, lv, ACT_CONFIRM);
  press_action(g, lv, ACT_CONFIRM);
  assert.equal(g.hold.pod_loika[0], 8);
  assert.deepEqual([g.msg_kind, g.msg_a], [MSG_TOOK_HER, 8]);
});

test('the take of her pod keeps a line he has not seen: the night line shows after the take\'s, the step before\'s bump line does not', () => {
  const { g, lv } = world();
  const x = game_here(g).cr_x[1];
  const y = game_here(g).cr_y[1];
  podw_put_her(game_here(g).pod, x, y, { ground: 0, how: HOW_NIGHT, loika: 8, bx: x, by: y });
  game_set_pos(g, x - 1, y);
  game_set_facing(g, DIR_RIGHT);
  game_seen_lift(g, x, y);
  game_light_spend(g, PART_FROM[PART_NIGHT]);
  game_held_set(g, { kind: MSG_NIGHT, first: 40, second: 0, pri: NOTE_PRI_DAY, age: 0 });   // the night line waited behind another
  game_held_set(g, { kind: MSG_POD_SHUT, first: 8, second: 0, pri: NOTE_PRI_PLAIN, age: 0 });   // the step before's bump line
  press_action(g, lv, ACT_CONFIRM);
  press_action(g, lv, ACT_CONFIRM);
  assert.deepEqual([g.msg_kind, g.msg_a], [MSG_TOOK_HER, 8]);
  assert.equal(g.held_n, 1);
  game_set_msg(g, MSG_NONE, 0, 0);   // the next press makes no line of its own
  notes_begin(g);
  notes_end(g);
  assert.deepEqual([g.msg_kind, g.msg_a], [MSG_NIGHT, 40]);
});

// A sleeper's pod takes a cradle like any pod (owner 2026-12-04, internal issue 214): two sleepers ride in the case, a third pod is refused.
test('the case holds two sleepers; a third pod of any kind finds no cradle', () => {
  const { g } = world();
  const pods = game_here(g).pod;
  podw_put_her(pods, 6, 5, { ground: 0, how: HOW_NIGHT, loika: 8, bx: 6, by: 5 });
  podw_put_her(pods, 6, 6, { ground: 0, how: HOW_NIGHT, loika: 9, bx: 6, by: 6 });
  podw_put_her(pods, 6, 7, { ground: 0, how: HOW_NIGHT, loika: 10, bx: 6, by: 7 });
  assert.equal(night_her_check(g), CHECK_TAKE_HER);
  night_her_confirm(g, 0);
  assert.equal(night_her_confirm(g, 0), 1);
  assert.equal(night_her_check(g), CHECK_TAKE_HER);
  night_her_confirm(g, 0);
  assert.equal(night_her_confirm(g, 0), 1);
  assert.deepEqual([g.hold.pod_n, g.hold.pod_loika[0], g.hold.pod_loika[1]], [2, 8, 9]);
  assert.equal(night_her_check(g), CHECK_CASE_FULL);   // "Case full": the press says why and takes nothing
  assert.equal(night_her_confirm(g, 0), 0);
  assert.equal(g.hold.pod_n, 2);
  assert.equal(pods.count, 1);
});

test('a sleeper and a plain pod share the cradles', () => {
  const { g } = world();
  const pods = game_here(g).pod;
  podw_put_her(pods, 6, 5, { ground: 0, how: HOW_NIGHT, loika: 8, bx: 6, by: 5 });
  podw_put_her(pods, 6, 6, { ground: 0, how: 0, loika: NO_LOIKA, bx: 0, by: 0 });
  night_her_confirm(g, 0);
  assert.equal(night_her_confirm(g, 0), 1);
  assert.equal(pods_take(g, 0), 1);
  assert.deepEqual([g.hold.pod_n, g.hold.pod_loika[0], g.hold.pod_loika[1]], [2, 8, NO_LOIKA]);
});

// Her page holds her bed (told when she took the fruit): a tile of the place that is not where she stands.
function tell_bed(g, id, x, y) {
  her_keep_put(g.her, id, PART_NIGHT, y * 256 + x, HINT_BED);
}

test('her pod lies at her bed, not where she stands; a pod on her bed sends her pod to where she stands', () => {
  const { g, lv } = world();
  const i = stand_beside(g, game_here(g).cr_id[0]);
  const id = game_here(g).cr_id[i];
  const bed = [game_here(g).cr_x[i] + 4, game_here(g).cr_y[i]];
  fed(g, id);
  tell_bed(g, id, bed[0], bed[1]);
  night_fall(g, lv, 50);
  const pod = game_here(g).pod;
  assert.deepEqual([pod.x[0], pod.y[0], pod.bx[0], pod.by[0]], [bed[0], bed[1], bed[0], bed[1]]);
  const j = stand_beside(g, game_here(g).cr_id[0]);
  const other = game_here(g).cr_id[j];
  podw_put_her(game_here(g).pod, game_here(g).cr_x[j] + 2, game_here(g).cr_y[j], { ground: 0, how: 0, loika: NO_LOIKA, bx: 0, by: 0 });
  fed(g, other);
  tell_bed(g, other, game_here(g).cr_x[j] + 2, game_here(g).cr_y[j]);
  const stood = [game_here(g).cr_x[j], game_here(g).cr_y[j]];
  night_fall(g, lv, 50);
  assert.deepEqual([game_here(g).pod.x[2], game_here(g).pod.y[2]], stood);
});

test('nightfall closes a fed Loika of a place he is not in, at her bed there, with no line; one with her ease up is left', () => {
  const { g, lv } = world();
  const pl = game_here(g);
  const id = pl.cr_id[0];
  const ease_up = pl.cr_id[1];
  fed(g, id);
  fed(g, ease_up);
  her_seen_put(g.her, id, 7, 0, 0);
  her_seen_put(g.her, ease_up, 7, 0, 0);
  tell_bed(g, id, 9, 9);
  game_cr_ease_set(g, 1, 1, 0);
  const there = game_place(g, 7);
  there.cr_n = pl.cr_n;
  for (let i = 0; i < pl.cr_n; i++) {
    there.cr_id[i] = pl.cr_id[i];
    there.cr_ease[i] = pl.cr_ease[i];
  }
  pl.cr_n = 0;
  const notes = g.note_n;
  night_fall_elsewhere(g, { lv: Object.assign(new Array(MAP_CELLS).fill(null), { 7: lv }) });
  assert.deepEqual([there.pod.count, there.pod.x[0], there.pod.y[0], there.pod.loika[0]], [1, 9, 9, id]);
  assert.equal(g.note_n, notes);
  assert.equal(night_asleep(g, ease_up), 0);
});

test('with no target set, dusk on a fed day makes the first fed Loika the target; a target already set stays', () => {
  const { g, lv } = world();
  const id = game_here(g).cr_id[0];
  fed(g, id);
  her_seen_put(g.her, id, 7, 0, 0);
  game_light_spend(g, PART_FROM[PART_DUSK] - 1);
  day_spend(g, lv, 1);
  assert.equal(g.target_who, id);
  game_set_target(g, 5);
  night_dusk(g, 50);
  assert.deepEqual([g.target, g.target_who], [5, -1]);
});

test('a fed Loika whose ease is up at nightfall is not closed into her pod: only he wakes her', () => {
  const { g, lv } = world();
  const i = stand_beside(g, game_here(g).cr_id[0]);
  const id = game_here(g).cr_id[i];
  fed(g, id);
  game_cr_ease_set(g, i, 1, 0);
  night_fall(g, lv, 50);
  assert.equal(game_here(g).pod.count, 0);
  assert.equal(game_here(g).cr_n, 4);
  game_cr_ease_set(g, i, 0, 0);
  night_fall(g, lv, 50);
  assert.equal(game_here(g).pod.count, 1);
});

test('the start of morning: her pod opens and she stands on its tile; one moved off her bed says so; first light leaves it shut', () => {
  const { g, lv } = world();
  const i = stand_beside(g, game_here(g).cr_id[0]);
  const id = game_here(g).cr_id[i];
  fed(g, id);
  night_fall(g, lv, 50);
  assert.equal(game_here(g).cr_n, 3);
  game_here(g).pod.bx[0] += 1;                                    // her bed was a tile off: she woke where her pod lay
  game_light_spend(g, DAY_LIGHT - g.spent - 1);
  day_spend(g, lv, 1);
  assert.equal(g.days, 1);
  assert.equal(game_here(g).pod.count, 1, 'the day turned, the dawn is not morning: her pod is shut');
  game_light_spend(g, PART_FROM[PART_MORNING] - g.spent - 2);
  day_spend(g, lv, 1);
  assert.equal(game_here(g).pod.count, 1, 'the last light of the dawn');
  day_spend(g, lv, 1);
  assert.equal(g.spent, PART_FROM[PART_MORNING]);
  assert.equal(game_here(g).pod.count, 0);
  assert.equal(g.night.fed_n, 0);                      // nobody is fed in the new day
  const j = (() => { for (let k = 0; k < game_here(g).cr_n; k++) if (game_here(g).cr_id[k] === id) return k; return -1; })();
  assert.equal(j >= 0, true);
  let said = 0;
  for (let k = 0; k < g.note_n; k++) if (g.note_kind[k] === MSG_WOKE_SET) said = 1;
  assert.equal(said, 1);
  night_wake(g, lv, 1);                                // nothing left to open
  assert.equal(game_here(g).pod.count, 0);
});

test('the pods that open on their beds at morning say so once: the first\'s name and how many others, over the news that waits', () => {
  const opened = (count) => {
    const { g, lv } = world();
    const pl = game_here(g);
    for (let n = 0; n < count; n++) { fed(g, pl.cr_id[n]); game_cr_ease_set(g, n, 0); }
    night_fall(g, lv, 50);
    assert.equal(pl.pod.count, count);
    game_light_spend(g, DAY_LIGHT - g.spent - 1);
    day_spend(g, lv, 1);                                                    // the night passes: the dawn, her pod shut
    game_light_spend(g, PART_FROM[PART_MORNING] - 1 - g.spent);
    game_held_set(g, { kind: MSG_TURN_QUIET, first: 0, second: 0, pri: NOTE_PRI_DAY, age: 1 });   // the turn's news still waits
    notes_begin(g);
    day_spend(g, lv, 1);
    notes_end(g);
    assert.equal(pl.pod.count, 0);
    return g;
  };
  const one = opened(1);
  assert.deepEqual([one.msg_kind, one.msg_b], [MSG_POD_OPENED, 0]);
  const two = opened(2);
  assert.deepEqual([two.msg_kind, two.msg_b], [MSG_POD_OPENED, 1]);
  assert.equal(two.held_n, 1, 'the news waits one press behind the line');
  assert.equal(two.held_kind[0], MSG_TURN_QUIET);
});

test('the night line about her pod is not said once her pod opened: not waiting, not in the box, not on the press after', () => {
  const { g, lv } = world();
  const pl = game_here(g);
  fed(g, pl.cr_id[0]);
  game_cr_ease_set(g, 0, 0);
  night_fall(g, lv, 50);
  game_light_spend(g, DAY_LIGHT - g.spent - 1);
  day_spend(g, lv, 1);
  game_light_spend(g, PART_FROM[PART_MORNING] - 1 - g.spent);
  game_held_set(g, { kind: MSG_NIGHT_FED, first: 8, second: 0, pri: NOTE_PRI_DAY, age: 0 });   // it waited through the night, new at every slice of the rest
  game_set_msg(g, MSG_NIGHT_FED, 8, 0);                                                        // and stands in the box's fields from the slice before
  notes_begin(g);
  day_spend(g, lv, 1);
  notes_end(g);
  assert.equal(g.msg_kind, MSG_POD_OPENED);
  assert.equal(g.held_n, 0);
  game_set_msg(g, MSG_NONE, 0, 0);   // the next press makes no line of its own
  notes_begin(g);
  notes_end(g);
  assert.equal(g.msg_kind, MSG_NONE);
});

test('a pod that lay in a place through a night he was away opens when he comes back, with no line; the same night it stays shut', () => {
  const { g, lv } = world();
  game_here(g).cr_n = 0;                                          // arrives in an empty place: nobody of hers is in its list
  podw_put_her(game_here(g).pod, 6, 5, { ground: 0, how: HOW_NIGHT, loika: 8, bx: 6, by: 5 });
  turn_arrive(g, lv, g.slot);
  assert.equal(game_here(g).pod.count, 1);                            // the night it closed in is not over: she sleeps on
  game_light_spend(g, 0);
  g.days = 1;                                          // a night has passed while he was elsewhere
  turn_arrive(g, lv, g.slot);
  assert.equal(game_here(g).pod.count, 1);                            // he comes in at the dawn: her pod is shut till morning
  game_light_spend(g, PART_FROM[PART_MORNING]);
  turn_arrive(g, lv, g.slot);
  assert.equal(game_here(g).pod.count, 0);
  assert.equal(game_here(g).cr_n, 1);
  assert.deepEqual([game_here(g).cr_id[0], game_here(g).cr_x[0], game_here(g).cr_y[0]], [8, 6, 5]);
  assert.equal(g.note_n, 0);
});

test('a pod in the case stays asleep through the turn, and her routine does not place her in the place', () => {
  const { g, lv } = world();
  const i = stand_beside(g, game_here(g).cr_id[0]);
  const id = game_here(g).cr_id[i];
  fed(g, id);
  night_fall(g, lv, 50);
  game_set_pos(g, game_here(g).pod.x[0] - 1, game_here(g).pod.y[0]);
  game_set_facing(g, DIR_RIGHT);
  night_her_confirm(g, 0);
  night_her_confirm(g, 0);
  game_light_spend(g, DAY_LIGHT - g.spent - 1);
  day_spend(g, lv, 1);
  assert.equal(night_asleep(g, id), 1);
  spawn_enter(g, lv);
  for (let k = 0; k < game_here(g).cr_n; k++) assert.notEqual(game_here(g).cr_id[k], id);
  assert.equal(finds_action(g, lv), CHECK_STILL);
  press_action(g, lv, ACT_CONFIRM);
});

test('a fed Loika who has no name is not closed at nightfall and not counted as fed; named, she is', () => {
  const { g, lv } = world();
  const id = game_here(g).cr_id[0];
  night_fed_add(g.night, id);
  night_fall(g, lv, 10);
  assert.equal(night_asleep(g, id), 0);
  assert.equal(g.note_kind[g.note_n - 1], MSG_NIGHT);
  night_met_add(g.night, id, 1);
  night_fall(g, lv, 10);
  assert.equal(night_asleep(g, id), 1);
  assert.equal(g.note_kind[g.note_n - 1], MSG_NIGHT_FED);
});

// The Loika's way to her bed at night: where she stands after each creatures' turn at light 550, from where `world()` puts her.
function bed_way(i0) {
  const { g, lv } = world();
  const pl = game_here(g);
  for (let i = 0; i < pl.cr_n; i++) night_sleep_set(g.night, pl.cr_id[i], DAY_PLAYED);   // her sleep habit would hold her within a tile of her bed: this is her walk alone
  game_light_spend(g, PART_FROM[PART_NIGHT]);
  const way = [[pl.cr_x[i0], pl.cr_y[i0]]];
  for (let k = 0; k < 40; k++) {
    creatures_tick(g, lv, 0);
    const p = [pl.cr_x[i0], pl.cr_y[i0]];
    if (p[0] === way[way.length - 1][0] && p[1] === way[way.length - 1][1]) break;
    way.push(p);
  }
  return way;
}

test('the action that crosses into night: her step to her bed comes first, then she closes, her pod on her bed', () => {
  const way = bed_way(0);
  assert.ok(way.length >= 2);
  const bed = way[way.length - 1];
  const { g, lv } = world();
  const pl = game_here(g);
  const id = pl.cr_id[0];
  const from = way[way.length - 2];   // one step (two tiles) from her bed: closed first, she would lie there
  pl.cr_x[0] = from[0];
  pl.cr_y[0] = from[1];
  fed(g, id);
  game_set_pos(g, 2, 2);
  game_light_spend(g, PART_FROM[PART_NIGHT] - 1);
  press_action(g, lv, ACT_LEFT);
  assert.equal(g.spent, PART_FROM[PART_NIGHT]);
  assert.equal(night_asleep(g, id), 1);
  assert.equal(pl.pod.count, 1);
  assert.deepEqual([pl.pod.x[0], pl.pod.y[0]], bed);
});

test('a Loika at her bed when the night comes closes where she stands, as before', () => {
  const way = bed_way(0);
  const bed = way[way.length - 1];
  const { g, lv } = world();
  const pl = game_here(g);
  const id = pl.cr_id[0];
  pl.cr_x[0] = bed[0];
  pl.cr_y[0] = bed[1];
  fed(g, id);
  game_set_pos(g, 2, 2);
  game_light_spend(g, PART_FROM[PART_NIGHT] - 1);
  press_action(g, lv, ACT_LEFT);
  assert.equal(night_asleep(g, id), 1);
  assert.deepEqual([pl.pod.x[0], pl.pod.y[0]], bed);
});

test('with no cradle free, her pod and a plain one say the case is full: the button, the step and the press', () => {
  const { g, lv } = world();
  game_set_pos(g, 5, 5);
  game_set_facing(g, DIR_RIGHT);
  podw_put_her(game_here(g).pod, 6, 5, { ground: 0, how: HOW_NIGHT, loika: 8, bx: 6, by: 5 });
  game_seen_lift(g, 6, 5);
  for (let i = 0; i < 2; i++) hold_pod_put_her(g.hold, i, { ground: 0, how: HOW_NIGHT, day: 0, loika: NO_LOIKA, bx: 0, by: 0 });
  press_action(g, lv, ACT_RIGHT);
  assert.deepEqual([g.msg_kind, g.msg_a], [MSG_CASE_FULL, 8]);   // the step, hers
  assert.equal(finds_action(g, lv), CHECK_CASE_FULL);
  g.msg_kind = 0;
  press_action(g, lv, ACT_CONFIRM);
  assert.deepEqual([g.msg_kind, g.msg_a, g.hold.pod_n, game_here(g).pod.count], [MSG_CASE_FULL, 8, 2, 1]);   // the press takes nothing
  podw_put_her(game_here(g).pod, 5, 6, { ground: 0, how: 0, loika: NO_LOIKA, bx: 0, by: 0 });   // a plain pod below him
  game_set_facing(g, DIR_DOWN);
  game_seen_lift(g, 5, 6);
  assert.equal(finds_action(g, lv), CHECK_CASE_FULL);
  press_action(g, lv, ACT_DOWN);
  assert.deepEqual([g.msg_kind, g.msg_a], [MSG_CASE_FULL, NO_LOIKA]);
});

test('a sleeper taken up and put down again lies on the ground in her pod and wakes at first light, as on her own bed', () => {
  const { g, lv } = world();
  game_set_pos(g, 5, 5);
  game_set_facing(g, DIR_RIGHT);
  podw_put_her(game_here(g).pod, 6, 5, { ground: 0, how: HOW_NIGHT, loika: 8, bx: 6, by: 5 });
  game_seen_lift(g, 6, 5);
  night_her_confirm(g, 0);
  assert.equal(night_her_confirm(g, 0), 1);
  assert.equal(night_asleep(g, 8), 1);
  game_set_facing(g, DIR_DOWN);
  game_set_phase(g, PHASE_PLACE);
  assert.equal(pods_put_down(g, lv, 0), 1);
  const pods = game_here(g).pod;
  assert.deepEqual([g.hold.pod_n, pods.count, pods.loika[0], pods.x[0], pods.y[0], pods.bx[0], pods.by[0]], [0, 1, 8, 5, 6, 6, 5]);
  assert.equal(night_asleep(g, 8), 1);
  assert.equal(night_wake(g, lv, 1), undefined);
  assert.equal(pods.count, 1);   // the night she was put down in is not over
  g.days = 1;   // the turn: a night has passed
  game_light_spend(g, PART_FROM[PART_MORNING] - g.spent);
  night_wake(g, lv, 1);
  assert.equal(pods.count, 0);   // up at the first light, on the tile her pod lay on
  assert.equal(night_asleep(g, 8), 0);
});

test('beside her pod with a full Case, ✓ offers a swap: the question has a row for each pod, a row puts that pod down and takes her up', () => {
  const { g, lv } = world();
  game_set_pos(g, 5, 5);
  game_set_facing(g, DIR_RIGHT);
  game_set_phase(g, PHASE_PLACE);
  podw_put_her(game_here(g).pod, 6, 5, { ground: 0, how: HOW_NIGHT, loika: 8, bx: 6, by: 5 });
  game_seen_lift(g, 6, 5);
  hold_pod_put_her(g.hold, 0, { ground: 0, how: HOW_NIGHT, day: 0, loika: 9, bx: 0, by: 0 });
  hold_pod_put_her(g.hold, 1, { ground: 0, how: 0, day: 0, loika: NO_LOIKA, bx: 0, by: 0 });
  assert.equal(finds_action(g, lv), CHECK_SWAP);
  finds_confirm(g, lv);
  assert.deepEqual([g.night.confirm, g.night.swap, g.hold.pod_n, g.spent], [0, 0, 2, 0]);   // the question opens: nothing moves, nothing is spent
  const st = status_new();
  status_fill(st, g, lv);
  assert.deepEqual([st.msg_kind, st.swap_n, st.swap_row], [MSG_SWAP_ASK, 2, 0]);
  assert.equal(finds_action(g, lv), CHECK_TAKE_HER);   // inside the question ✓ says what the existing question's does
  night_her_swap_move(g, ACT_DOWN);
  night_her_swap_move(g, ACT_DOWN);
  night_her_swap_move(g, ACT_DOWN);
  assert.equal(g.night.swap, 0);   // two pods and the way out: round the ends
  night_her_swap_move(g, ACT_UP);
  assert.equal(g.night.swap, 2);
  finds_confirm(g, lv);   // the way out: she is left asleep, nothing moves
  assert.deepEqual([g.night.confirm, g.hold.pod_n, game_here(g).pod.count, g.spent], [-1, 2, 1, 0]);
  finds_confirm(g, lv);
  night_her_swap_move(g, ACT_DOWN);   // the second pod of the Case (a plain one)
  finds_confirm(g, lv);
  assert.deepEqual([g.hold.pod_n, game_here(g).pod.count, g.spent], [2, 1, 2]);   // one take's light for each of the put down and the take
  assert.deepEqual([g.hold.pod_loika[0], g.hold.pod_loika[1]], [9, 8]);
  assert.equal(game_here(g).pod.loika[0], NO_LOIKA);   // the plain pod lies on the ground, shut
  assert.deepEqual([g.msg_kind, g.night.confirm], [MSG_SWAPPED, -1]);
});

test('a step into her pod says her pod stays shut, in the dawn and the night', () => {
  const { g, lv } = world();
  game_set_pos(g, 5, 5);
  game_set_facing(g, DIR_RIGHT);
  podw_put_her(game_here(g).pod, 6, 5, { ground: 0, how: HOW_NIGHT, loika: 8, bx: 6, by: 5 });
  game_seen_lift(g, 6, 5);
  press_action(g, lv, ACT_RIGHT);
  assert.deepEqual([g.msg_kind, g.msg_a], [MSG_POD_SHUT, 8]);   // the dawn
  game_light_spend(g, PART_FROM[PART_NIGHT]);
  press_action(g, lv, ACT_RIGHT);
  assert.deepEqual([g.msg_kind, g.msg_a], [MSG_POD_SHUT, 8]);   // the night
});

test('a step into a pod of hers in the day says the pod\'s plain line', () => {
  const { g, lv } = world();
  game_set_pos(g, 5, 5);
  game_set_facing(g, DIR_RIGHT);
  podw_put_her(game_here(g).pod, 6, 5, { ground: 0, how: HOW_NIGHT, loika: 8, bx: 6, by: 5 });
  game_seen_lift(g, 6, 5);
  game_light_spend(g, PART_FROM[PART_MORNING]);
  press_action(g, lv, ACT_RIGHT);
  assert.equal(g.msg_kind, MSG_BLOCK_POD);
});

test('nightfall with two closed ones: the kinds line when they are not both Loika or not of one kind, else the Loika\'s', () => {
  const night = (kinds) => {
    const { g, lv } = world();
    const pl = game_here(g);
    kinds.forEach((k, n) => { fed(g, pl.cr_id[n]); g.night.name_no[pl.cr_id[n]] = k * 256 + 1 + n; game_cr_ease_set(g, n, 0); });
    night_fall(g, lv, 50);
    return g.note_kind[0];
  };
  assert.equal(night([0, 0]), MSG_NIGHT_FED_MORE);
  assert.equal(night([0, 1]), MSG_NIGHT_KINDS);
  assert.equal(night([1, 1]), MSG_NIGHT_KINDS);
});

test('a pod of the case put down is a press: the light it spends turns the place, so a fed Loika is closed into her pod at nightfall', () => {
  const { g, lv } = world();
  const pl = game_here(g);
  const id = pl.cr_id[0];
  fed(g, id);
  game_set_pos(g, 2, 2);
  game_set_facing(g, DIR_DOWN);
  game_set_phase(g, PHASE_PLACE);
  hold_pod_put_her(g.hold, 0, { ground: 0, how: 0, day: 0, loika: NO_LOIKA, bx: 0, by: 0 });
  game_light_spend(g, PART_FROM[PART_NIGHT] - 1);
  assert.equal(night_asleep(g, id), 0);
  assert.equal(press_put_down(g, lv, 0), 1);
  assert.ok(g.spent >= PART_FROM[PART_NIGHT]);
  assert.equal(night_asleep(g, id), 1);   // closed at the turn of the place, as after any press
  assert.equal(pl.pod.count, 2);   // her pod and the one put down
});
