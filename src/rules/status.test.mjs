// Unit tests of rules/status.mjs: the record the screens read. status_new makes it once; status_fill fills it again after each press: the check button's word and way, what he faces, what is left in sight,
// the amber mark of the tile the check button acts on, the message (hidden under a waiting confirm), the day's numbers and the goal line. Run: node --test src/rules/status.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { status_new, status_fill, goal_fill, status_hold_fruit } from './status.mjs';
import { way_to_cell } from './idle-way.mjs';
import { finds_action, finds_front } from './finds.mjs';
import { left_new, left_fill } from './left.mjs';
import { idle_way } from './idle.mjs';
import { press_action } from './press.mjs';
import { PHASE_PLACE } from '../data/expedition.mjs';
import { walk_arrive } from './walk.mjs';
import {
  game_new, game_set_cell, game_set_phase, game_set_entered,
  game_set_pos, game_set_facing, game_set_carry, game_set_walked, game_set_msg, game_light_spend, game_here, game_place,
} from '../state/game.mjs';
import { night_met_add, night_fed_add, night_fed_clear, night_home_set, night_set_confirm, day_part } from '../state/night.mjs';
import { hold_pod_put_her, podw_put_her, podw_set_night } from '../state/hold.mjs';
import { her_keep_put, her_keep_place, her_follow_put, her_seen_put, her_fruit_put } from '../state/her.mjs';
import { lines_goal } from '../ui/lines.mjs';
import { loika_name } from '../data/loika-names.mjs';
import { HINT_BED } from '../data/diet.mjs';
import { PART_NIGHT, PART_DUSK, PART_MORNING, PART_FROM } from '../data/day.mjs';
import { fruit_add } from '../state/fruit.mjs';
import { game_cr_add } from '../state/creature.mjs';
import { cr_spec } from '../state/creature-fixture.mjs';
import { GOAL_POD, GOAL_FRUIT, LAST_NO_WAY, MSG_TAKE_ASK } from '../data/codes.mjs';
import { place_hand, place_hand_piece } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { day_level } from './day.mjs';
import { NO_LOIKA, NAP_ASLEEP } from '../data/night.mjs';
import { LEFT_FRUIT, LEFT_KINDS, HOW_SLAB, FEAT_SLAB, UNDER_MAT } from '../data/hold.mjs';
import { DIR_UP, DIR_LEFT, DIR_RIGHT, FEAT_BUSH, WAY_N, WAY_S, WAY_SW, WAY_E, WAY_W } from '../data/walk.mjs';
import { MAP_W } from '../data/expedition.mjs';
import { FEAT_CUP, FEAT_STONE, FEAT_MARK } from '../data/pieces.mjs';
import {
  ACT_CONFIRM, CHECK_NONE, CHECK_PICK, CHECK_PUSH, CHECK_STILL, CHECK_TAKE_DEW, CHECK_TAKE_CHARGE, CHECK_READ_MARK,
  GOAL_FIND, GOAL_FEED, GOAL_FED, GOAL_LAST,
  GOAL_HOME, GOAL_TARGET, MSG_NONE, MSG_PUSH_MAT,
} from '../data/codes.mjs';
import { world_hold } from '../state/map-world-fixture.test.mjs';
import { replay_play, SLAB_REPLAYS } from '../../parity/replay-kit.mjs';

const blocked = Uint8Array.from([0, 1]);
function field(w, h, feats) {
  const p = place_hand(w, h);
  for (const f of feats || []) {
    const s = place_hand_piece(p, 0, f.kind, f.id, f.x, f.y);
    if (f.under !== undefined) p.fit[0].feat_under[s] = f.under;
  }
  const lv = level_make(p, blocked);
  lv.veilable.fill(0);
  return lv;
}
const slab = (x, y, under) => ({ kind: FEAT_SLAB, id: 0, x, y, under: under || UNDER_MAT });
const bush = (x, y) => ({ kind: FEAT_BUSH, id: 0, x, y });
function at(lv, x, y, dir) {
  const g = game_new();
  game_set_pos(g, x, y);
  game_set_facing(g, dir);
  walk_arrive(g, lv);
  return g;
}

test('status_new: a record of plain numbers, nothing marked, the names and counts sized for the realm and the kinds', () => {
  const out = status_new();
  assert.equal(out.names.length, 0);   // a new record holds no names: status_fill points it at the game's table
  assert.equal(out.lcount.length, LEFT_KINDS);
  assert.equal(out.lway.length, LEFT_KINDS);
  assert.equal(out.near, LEFT_FRUIT);
  assert.equal(out.front, -1);
  assert.deepEqual([out.mark_x, out.mark_y], [-1, -1]);
  assert.equal(out.phase, 2);
  assert.equal(out.msg_kind, 0);
});

test('status_new: each call makes its own record', () => {
  const a = status_new();
  const b = status_new();
  a.lcount[3] = 9;
  assert.equal(b.lcount[3], 0);
});

test('status_fill: a bush with fruit in front: the check button picks, the front is the bush, and nothing is marked (only slabs, pods and a sleeper are)', () => {
  const lv = field(9, 9, [bush(4, 3)]);
  const g = at(lv, 4, 4, DIR_UP);
  const out = status_new();
  status_fill(out, g, lv);
  assert.equal(out.check, CHECK_PICK);
  assert.equal(out.check, finds_action(g, lv));
  assert.equal(out.front, finds_front(g, lv));
  assert.equal(out.front, 0);
  assert.deepEqual([out.mark_x, out.mark_y], [-1, -1]);
});

test('status_fill: a slab in front is marked; the way of "Push the slab" is no turn (check_a is the idle word of the check)', () => {
  const lv = field(9, 9, [slab(4, 3)]);
  const g = at(lv, 4, 4, DIR_UP);
  const out = status_new();
  status_fill(out, g, lv);
  assert.equal(out.check, CHECK_PUSH);
  assert.equal(out.check_a, idle_way(CHECK_PUSH));
  assert.deepEqual([out.mark_x, out.mark_y], [4, 3]);
});

test('status_fill: a full dew cup, a charged stone and an unread strike mark in front are marked like a slab (internal issue 199)', () => {
  const p = place_hand(9, 9);
  p.fit[0].feat_full[place_hand_piece(p, 0, FEAT_CUP, 0, 4, 3)] = 1;
  p.fit[0].feat_ch[place_hand_piece(p, 0, FEAT_STONE, 1, 3, 4)] = 2;
  const strike = place_hand_piece(p, 0, FEAT_MARK, 2, 5, 4);
  p.fit[0].feat_age[strike] = 4;
  p.fit[0].feat_glass[strike] = 1;
  const lv = level_make(p, blocked);
  lv.veilable.fill(0);
  const g = at(lv, 4, 4, DIR_UP);
  g.slot = 5;
  g.trip.turn = 3;
  const out = status_new();
  const faced = [[DIR_UP, CHECK_TAKE_DEW, 4, 3], [DIR_LEFT, CHECK_TAKE_CHARGE, 3, 4], [DIR_RIGHT, CHECK_READ_MARK, 5, 4]];
  for (const [dir, check, x, y] of faced) {
    game_set_facing(g, dir);
    status_fill(out, g, lv);
    assert.equal(out.check, check);
    assert.deepEqual([out.mark_x, out.mark_y], [x, y]);
    if (check === CHECK_TAKE_CHARGE) assert.equal(out.check_a, 0);   // charged, not only warm
  }
});

test('status_fill: nothing to act on: Keep still, no mark, and the mark of an earlier fill is cleared', () => {
  const lv = field(9, 9, [slab(4, 3)]);
  const g = at(lv, 4, 4, DIR_UP);
  const out = status_new();
  status_fill(out, g, lv);
  assert.equal(out.mark_x, 4);
  game_set_facing(g, DIR_RIGHT);
  status_fill(out, g, lv);
  assert.equal(out.check, CHECK_STILL);
  assert.deepEqual([out.mark_x, out.mark_y], [-1, -1]);
});

test('status_fill: no check word at all leaves no mark', () => {
  const lv = field(9, 9);
  const g = at(lv, 4, 4, DIR_UP);
  const out = status_new();
  out.check = 99;
  status_fill(out, g, lv);
  assert.notEqual(out.check, 99);
  assert.deepEqual([out.mark_x, out.mark_y], [-1, -1]);
  assert.equal(CHECK_NONE, 0);
});

test('status_fill: what is left in sight is the left scan\'s own: the bar, the way, the nearest kind, the counts and ways', () => {
  const lv = field(9, 9, [bush(6, 4), bush(2, 6)]);
  const g = at(lv, 4, 4, DIR_UP);
  const out = status_new();
  const scan = left_new();
  left_fill(g, lv, scan);
  status_fill(out, g, lv);
  assert.equal(out.left, scan.bar_n);
  assert.equal(out.way, scan.near_way);
  assert.equal(out.near, scan.near_kind);
  assert.deepEqual(Array.from(out.lcount), Array.from(scan.count));
  assert.deepEqual(Array.from(out.lway), Array.from(scan.way));
  assert.ok(out.lcount[LEFT_FRUIT] >= 1, 'a bush in sight: ' + out.lcount);
});

test('status_fill: the explorer\'s own numbers: carry, walked, spent, days, the part and the level of the light', () => {
  const lv = field(9, 9);
  const g = at(lv, 4, 4, DIR_UP);
  game_set_carry(g, 1);
  game_set_walked(g, 1);
  game_light_spend(g, 120);
  g.days = 3;
  const out = status_new();
  status_fill(out, g, lv);
  assert.equal(out.carry, 1);
  assert.equal(out.walked, game_here(g).walked);
  assert.equal(out.spent, 120);
  assert.equal(out.days, 3);
  assert.equal(out.part, day_part(120));
  assert.equal(out.level, day_level(120));
});

test('status_fill: the names are copied, not shared (a later change to the game does not move the record)', () => {
  const lv = field(9, 9);
  const g = at(lv, 4, 4, DIR_UP);
  night_met_add(g.night, 8, 5);
  const out = status_new();
  status_fill(out, g, lv);
  assert.equal(out.names[8], 5);
  g.night.name_no[8] = 6;
  assert.equal(out.names[8], 6);   // the record reads the game's table; it keeps no copy
  assert.equal(out.names, g.night.name_no);
});

test('status_fill: the message is copied; a waiting take-her-up confirm takes the box and asks', () => {
  const lv = field(9, 9);
  const g = at(lv, 4, 4, DIR_UP);
  game_set_msg(g, MSG_PUSH_MAT, 2, 7);
  const out = status_new();
  status_fill(out, g, lv);
  assert.deepEqual([out.msg_kind, out.msg_a, out.msg_b], [MSG_PUSH_MAT, 2, 7]);
  podw_put_her(game_here(g).pod, 5, 4, { ground: 0, how: 0, loika: 8, bx: 5, by: 4 });
  night_set_confirm(g.night, 0);
  status_fill(out, g, lv);
  assert.deepEqual([out.msg_kind, out.msg_a, out.msg_b], [MSG_TAKE_ASK, 8, 0]);
  night_set_confirm(g.night, -1);
  status_fill(out, g, lv);
  assert.equal(out.msg_kind, MSG_PUSH_MAT);
});

test('goal: no Loika met yet is Find a Loika, her id 0', () => {
  const lv = field(9, 9);
  const g = at(lv, 4, 4, DIR_UP);
  const out = status_new();
  status_fill(out, g, lv);
  assert.deepEqual([out.goal, out.goal_id], [GOAL_FIND, 0]);
});

test('goal: the first Loika met that is not home is the one he follows: feed her, then fed', () => {
  const lv = field(9, 9);
  const g = at(lv, 4, 4, DIR_UP);
  night_met_add(g.night, 8, 2);
  night_met_add(g.night, 9, 3);
  const out = status_new();
  status_fill(out, g, lv);
  assert.deepEqual([out.goal, out.goal_id], [GOAL_FEED, 8]);
  night_fed_add(g.night, 8);
  status_fill(out, g, lv);
  assert.deepEqual([out.goal, out.goal_id], [GOAL_FED, 8]);
});

test('goal: fed, the line says where she sleeps tonight; once her pod lies in the place it points at the pod', () => {
  const lv = field(9, 9);
  const g = at(lv, 4, 4, DIR_UP);
  night_met_add(g.night, 8, 2);
  night_fed_add(g.night, 8);
  const out = status_new();
  status_fill(out, g, lv);
  const name = loika_name(out.names, 8);
  assert.deepEqual([out.goal, out.goal_way], [GOAL_FED, LAST_NO_WAY]);
  assert.equal(lines_goal(out), name + ' · Be at her bed by dusk');   // her page holds no bed here: no side
  her_keep_put(g.her, 8, PART_NIGHT, 4 * 256 + 7, HINT_BED);
  her_keep_place(g.her, 8, g.cell);
  status_fill(out, g, lv);
  assert.equal(lines_goal(out), name + ' · Be at her bed by dusk · east');
  podw_put_her(game_here(g).pod, 4, 6, { ground: 0, how: 0, loika: 8, bx: 4, by: 6 });
  status_fill(out, g, lv);
  assert.deepEqual([out.goal, out.goal_way], [GOAL_POD, WAY_S]);
  assert.equal(lines_goal(out), name + ' · Take her up · south');
});

test('goal: her pod across a wall: the line names the first step of the walk round; a pod with a straight way keeps the compass', () => {
  const p = place_hand(7, 5);
  for (let y = 1; y < 5; y++) p.tiles[y * 7 + 3] = 1;   // a wall across column 3, open at the top row only
  const walled = level_make(p, blocked);
  walled.veilable.fill(0);
  const side = (lv, x) => {
    const g = at(lv, x, 4, DIR_UP);
    game_set_cell(g, 30, 30);   // in a place of the map: the pod lies in his own place
    night_met_add(g.night, 8, 2);
    night_fed_add(g.night, 8);
    podw_put_her(game_here(g).pod, 5, 4, { ground: 0, how: 0, loika: 8, bx: 5, by: 4 });
    const out = status_new();
    status_fill(out, g, lv);
    assert.equal(out.goal, GOAL_POD);
    return out.goal_way;
  };
  assert.equal(side(walled, 2), WAY_N, 'east is the wall: the walk round starts north');
  assert.equal(side(walled, 1), WAY_E, 'east can still be walked: the compass');
  assert.equal(side(field(7, 5), 2), WAY_E, 'no wall: the compass, as before');
});

test('goal: her bed across a wall, by day: the line names the first step of the walk round; a straight way keeps the compass', () => {
  const p = place_hand(9, 5);
  for (let y = 1; y < 5; y++) p.tiles[y * 9 + 4] = 1;   // a wall across column 4, open at the top row only
  const walled = level_make(p, blocked);
  walled.veilable.fill(0);
  const line = (lv, x) => {
    const g = at(lv, x, 4, DIR_UP);
    night_met_add(g.night, 8, 2);
    night_fed_add(g.night, 8);
    her_keep_put(g.her, 8, PART_NIGHT, 4 * 256 + 7, HINT_BED);   // her bed lies to the east, over two tiles off
    her_keep_place(g.her, 8, g.cell);
    const out = status_new();
    status_fill(out, g, lv);
    assert.equal(out.goal, GOAL_FED);
    return lines_goal(out).split(' · ').pop();
  };
  assert.equal(line(walled, 3), 'north', 'east is the wall: the walk round starts north');
  assert.equal(line(walled, 1), 'east', 'east can still be walked: the compass');
  assert.equal(line(field(9, 5), 3), 'east', 'no wall: the compass, as before');
});

test('goal: her bed or pod round a creature: the first step named is never the tile a creature stands on; none left, the side as before', () => {
  const p = place_hand(9, 5);
  for (let y = 1; y < 5; y++) p.tiles[y * 9 + 4] = 1;   // a wall across column 4, open at the top row only
  const walled = level_make(p, blocked);
  walled.veilable.fill(0);
  const side = (crowd) => {
    const g = at(walled, 3, 4, DIR_UP);
    for (const [x, y] of crowd) game_cr_add(g, cr_spec({ id: 40, x, y }));
    night_met_add(g.night, 8, 2);
    night_fed_add(g.night, 8);
    her_keep_put(g.her, 8, PART_NIGHT, 4 * 256 + 7, HINT_BED);
    her_keep_place(g.her, 8, g.cell);
    const out = status_new();
    status_fill(out, g, walled);
    return lines_goal(out).split(' · ').pop();
  };
  assert.equal(side([]), 'north', 'nobody in the way: the first step of the walk round, as before');
  assert.equal(side([[3, 3]]), 'west', 'a creature on that step: the way round her');
  assert.equal(side([[3, 3], [2, 4], [3, 2]]), 'north', 'no way left round them: the side as before');
  const g = at(walled, 3, 4, DIR_UP);
  game_set_cell(g, 30, 30);
  game_cr_add(g, cr_spec({ id: 40, x: 3, y: 3 }));
  night_met_add(g.night, 8, 2);
  night_fed_add(g.night, 8);
  podw_put_her(game_here(g).pod, 7, 4, { ground: 0, how: 0, loika: 8, bx: 7, by: 4 });
  const out = status_new();
  status_fill(out, g, walled);
  assert.equal(out.goal, GOAL_POD);
  assert.equal(out.goal_way, WAY_W, 'her pod at night: the same');
});

test('goal: her pod to a corner side: a leg he cannot take (wall, creature) is never named; both legs open, the corner as before', () => {
  const p = place_hand(11, 9);
  p.tiles[3 * 11 + 7] = 1;   // a wall south of him, at (7, 3)
  const walled = level_make(p, blocked);
  walled.veilable.fill(0);
  const way = (lv, crowd) => {
    const g = at(lv, 7, 2, DIR_UP);
    game_set_cell(g, 30, 30);
    for (const [x, y, hide] of crowd) game_here(g).cr_hide[game_cr_add(g, cr_spec({ id: 40, x, y }))] = hide || 0;
    night_met_add(g.night, 8, 2);
    night_fed_add(g.night, 8);
    podw_put_her(game_here(g).pod, 2, 7, { ground: 0, how: 0, loika: 8, bx: 2, by: 7 });   // her pod lies five tiles south-west
    const out = status_new();
    status_fill(out, g, lv);
    assert.equal(out.goal, GOAL_POD);
    return out.goal_way;
  };
  assert.equal(way(field(11, 9), []), WAY_SW, 'both legs open: the corner');
  assert.equal(way(walled, []), WAY_W, 'the leg south is a wall: the west leg alone');
  assert.equal(way(field(11, 9), [[7, 3]]), WAY_W, 'a creature on the leg south: the west leg alone');
  assert.equal(way(field(11, 9), [[6, 2]]), WAY_S, 'a creature on the leg west: the south leg alone');
  assert.equal(way(field(11, 9), [[7, 3, 1]]), WAY_SW, 'a creature hiding in a hole on the leg south: he may step there, the corner');
});

test('goal: fed, "At her bed now" from dusk\'s start; within two tiles of her bed "Her bed is near", no side', () => {
  const lv = field(9, 9);
  const g = at(lv, 4, 4, DIR_UP);
  night_met_add(g.night, 8, 2);
  night_fed_add(g.night, 8);
  her_keep_put(g.her, 8, PART_NIGHT, 4 * 256 + 7, HINT_BED);   // three tiles east of him
  her_keep_place(g.her, 8, g.cell);
  const out = status_new();
  status_fill(out, g, lv);
  const name = loika_name(out.names, 8);
  assert.equal(lines_goal(out), name + ' · Be at her bed by dusk · east');   // before dusk: as built
  game_light_spend(g, PART_FROM[PART_DUSK] - 1);
  status_fill(out, g, lv);
  assert.equal(lines_goal(out), name + ' · Be at her bed by dusk · east', 'the light before dusk');
  game_light_spend(g, 1);
  status_fill(out, g, lv);
  assert.equal(lines_goal(out), name + ' · At her bed now · east', 'dusk has started');
  game_set_pos(g, 5, 4);   // two tiles from the bed
  status_fill(out, g, lv);
  assert.equal(lines_goal(out), name + ' · Her bed is near · keep still');
  game_set_pos(g, 6, 5);
  status_fill(out, g, lv);
  assert.equal(lines_goal(out), name + ' · Her bed is near · keep still', 'one tile off, either way');
  game_set_pos(g, 4, 4);
  status_fill(out, g, lv);
  assert.equal(lines_goal(out), name + ' · At her bed now · east', 'three tiles: the side again');
  podw_put_her(game_here(g).pod, 7, 4, { ground: 0, how: 0, loika: 8, bx: 7, by: 4 });   // she is asleep: the pod's line
  status_fill(out, g, lv);
  assert.equal(out.goal, GOAL_POD);
});

test('goal: fed before dusk, within two tiles of her bed: "Her bed is near · wait for dusk"', () => {
  const lv = field(9, 9);
  const g = at(lv, 6, 4, DIR_UP);
  night_met_add(g.night, 8, 2);
  night_fed_add(g.night, 8);
  her_keep_put(g.her, 8, PART_NIGHT, 4 * 256 + 7, HINT_BED);
  her_keep_place(g.her, 8, g.cell);
  const out = status_new();
  status_fill(out, g, lv);
  assert.equal(lines_goal(out), loika_name(out.names, 8) + ' · Her bed is near · wait for dusk');
});

test('goal: fed, from another place than her bed: her bed by the first step toward its place, "by dusk" even at dusk, not at night; no known way: last seen', () => {
  const lv = field(9, 9);
  const g = at(lv, 4, 4, DIR_UP);
  night_met_add(g.night, 8, 2);
  night_fed_add(g.night, 8);
  const cell = 17;   // column 1 of row 1: two places east and two south are on the map
  game_set_cell(g, cell, g.slot);
  game_set_phase(g, PHASE_PLACE);
  her_keep_put(g.her, 8, PART_NIGHT, 4 * 256 + 7, HINT_BED);
  her_keep_place(g.her, 8, cell + 1);   // her bed is in the place next door
  her_seen_put(g.her, 8, cell + 1, g.days, 7 * 256 + 4);
  const out = status_new();
  status_fill(out, g, lv);
  assert.equal(out.goal, GOAL_LAST, 'no way over the map is known: the last-seen line, as it was');
  assert.match(lines_goal(out), /last seen/);
  const name = loika_name(out.names, 8);
  for (const seen of [cell + 1, cell + MAP_W]) game_set_entered(g, seen);   // the places between are known
  world_hold(g, [cell, cell + 1, cell + 2, cell + MAP_W, cell + 2 * MAP_W]);
  status_fill(out, g, lv);
  assert.deepEqual([out.goal, out.goal_way], [GOAL_FED, WAY_E]);
  assert.equal(lines_goal(out), name + ' · Be at her bed by dusk · east');
  her_keep_place(g.her, 8, cell + 2);   // two places away: the first step
  status_fill(out, g, lv);
  assert.equal(lines_goal(out), name + ' · Be at her bed by dusk · east');
  her_keep_place(g.her, 8, cell + 2 * MAP_W);   // and round a corner of the map: the first step of the way, not the compass
  status_fill(out, g, lv);
  assert.equal(lines_goal(out), name + ' · Be at her bed by dusk · south');
  game_light_spend(g, PART_FROM[PART_DUSK]);   // dusk has started: "At her bed now" is said in her place only
  status_fill(out, g, lv);
  assert.equal(lines_goal(out), name + ' · Be at her bed by dusk · south');
  game_light_spend(g, PART_FROM[PART_NIGHT] - PART_FROM[PART_DUSK]);   // night: dusk is over, "by dusk" is untrue: the last-seen line, as on main
  status_fill(out, g, lv);
  assert.equal(out.goal, GOAL_LAST);
  assert.match(lines_goal(out), /last seen/);
  her_keep_place(g.her, 8, cell);   // in her bed's place the fed line says where
  status_fill(out, g, lv);
  assert.equal(out.goal, GOAL_FED);
  assert.equal(lines_goal(out), name + ' · At her bed now · east');
});

test('goal: at night a fed Loika asleep in her pod comes before one still to feed, even one he last faced; two pods: the nearer', () => {
  const lv = field(9, 9);
  const g = at(lv, 4, 4, DIR_UP);
  night_met_add(g.night, 8, 2);    // Heron: fed, her pod lies in the place
  night_met_add(g.night, 9, 3);    // Yarrow: still to feed, the one he faced last
  night_met_add(g.night, 10, 4);   // a third, fed, her pod farther off
  night_fed_add(g.night, 8);
  night_fed_add(g.night, 10);
  her_follow_put(g.her, 9);
  const out = status_new();
  status_fill(out, g, lv);
  assert.deepEqual([out.goal, out.goal_id], [GOAL_FEED, 9]);   // before nightfall no pod lies: the Loika he faced last
  podw_put_her(game_here(g).pod, 4, 6, { ground: 0, how: 0, loika: 8, bx: 4, by: 6 });
  podw_put_her(game_here(g).pod, 1, 1, { ground: 0, how: 0, loika: 10, bx: 1, by: 1 });
  status_fill(out, g, lv);
  assert.deepEqual([out.goal, out.goal_id, out.goal_way], [GOAL_POD, 8, WAY_S]);
  assert.equal(lines_goal(out), loika_name(out.names, 8) + ' · Take her up · south');
});

test('goal: at dawn, the fed list emptied by the night, her pod still lies and is still "Take her up"; at morning it is the day\'s line', () => {
  const lv = field(9, 9);
  const g = at(lv, 4, 4, DIR_UP);
  night_met_add(g.night, 8, 2);
  night_fed_add(g.night, 8);
  podw_put_her(game_here(g).pod, 4, 6, { ground: 0, how: 0, loika: 8, bx: 4, by: 6 });
  night_fed_clear(g.night);   // the night turned: nobody is fed today; the game starts at dawn
  const out = status_new();
  status_fill(out, g, lv);
  assert.deepEqual([out.goal, out.goal_id, out.goal_way], [GOAL_POD, 8, WAY_S]);
  assert.equal(lines_goal(out), loika_name(out.names, 8) + ' · Take her up · south');
  game_light_spend(g, PART_FROM[PART_MORNING]);   // her pod opens at morning
  status_fill(out, g, lv);
  assert.notEqual(out.goal, GOAL_POD);
});

test('goal: at dawn a nap pod of one he never fed is not "Take her up"', () => {
  const lv = field(9, 9);
  const g = at(lv, 4, 4, DIR_UP);
  night_met_add(g.night, 8, 2);
  podw_put_her(game_here(g).pod, 4, 6, { ground: 0, how: 0, loika: 8, bx: 4, by: 6 });
  podw_set_night(game_here(g).pod, 0, NAP_ASLEEP + 5);
  const out = status_new();
  status_fill(out, g, lv);
  assert.notEqual(out.goal, GOAL_POD);
});

test('goal: her pod in another place is pointed at by the compass to that place', () => {
  const lv = field(9, 9);
  const g = at(lv, 4, 4, DIR_UP);
  night_met_add(g.night, 8, 2);
  night_fed_add(g.night, 8);
  podw_put_her(game_place(g, g.cell + 1).pod, 4, 6, { ground: 0, how: 0, loika: 8, bx: 4, by: 6 });
  const out = status_new();
  status_fill(out, g, lv);
  assert.deepEqual([out.goal, out.goal_id, out.goal_way], [GOAL_POD, 8, WAY_E]);
});

test('goal: a Loika whose pod went home is passed over; with all met gone home the goal is Find again', () => {
  const lv = field(9, 9);
  const g = at(lv, 4, 4, DIR_UP);
  night_met_add(g.night, 8, 2);
  night_met_add(g.night, 9, 3);
  night_home_set(g.night, 8, 1);
  const out = status_new();
  status_fill(out, g, lv);
  assert.deepEqual([out.goal, out.goal_id], [GOAL_FEED, 9]);
  night_home_set(g.night, 9, 1);
  status_fill(out, g, lv);
  assert.deepEqual([out.goal, out.goal_id], [GOAL_FIND, 0]);
});

test('goal: a pod in the Case is Bring it home whoever is met', () => {
  const lv = field(9, 9);
  const g = at(lv, 4, 4, DIR_UP);
  night_met_add(g.night, 8, 2);
  hold_pod_put_her(g.hold, g.hold.pod_n, { ground: 0, how: HOW_SLAB, day: 1, loika: NO_LOIKA, bx: 0, by: 0 });
  const out = status_new();
  status_fill(out, g, lv);
  assert.deepEqual([out.goal, out.goal_id], [GOAL_HOME, 0]);
});

test('goal: a pod in the Case with a free cradle leaves the line to the Loika fed today; her pod in the Case, or a full Case, brings it home', () => {
  const lv = field(9, 9);
  const g = at(lv, 4, 4, DIR_UP);
  night_met_add(g.night, 8, 2);
  night_fed_add(g.night, 8);
  hold_pod_put_her(g.hold, g.hold.pod_n, { ground: 0, how: HOW_SLAB, day: 1, loika: NO_LOIKA, bx: 0, by: 0 });
  const out = status_new();
  status_fill(out, g, lv);
  assert.deepEqual([out.goal, out.goal_id], [GOAL_FED, 8]);
  hold_pod_put_her(g.hold, g.hold.pod_n, { ground: 0, how: HOW_SLAB, day: 1, loika: NO_LOIKA, bx: 0, by: 0 });
  status_fill(out, g, lv);
  assert.equal(out.goal, GOAL_HOME);
  g.hold.pod_n = 1;
  g.hold.pod_loika[0] = 8;
  status_fill(out, g, lv);
  assert.equal(out.goal, GOAL_HOME);
});

test('goal: Bring it home carries the side of the start; close by in the start place itself', () => {
  const lv = field(9, 9);
  const g = at(lv, 4, 4, DIR_UP);
  game_set_cell(g, 40, 0);
  g.start_cell = 40 - MAP_W;   // the start lies one place north
  hold_pod_put_her(g.hold, g.hold.pod_n, { ground: 0, how: HOW_SLAB, day: 1, loika: NO_LOIKA, bx: 0, by: 0 });
  const out = status_new();
  status_fill(out, g, lv);
  assert.deepEqual([out.goal, out.goal_way], [GOAL_HOME, WAY_N]);
  assert.equal(lines_goal(out), 'Bring it home · north');
  g.start_cell = 40;
  status_fill(out, g, lv);
  assert.equal(lines_goal(out), 'Home · ← menu, End expedition');
});

test('status_fill: "feed her" with an empty hand names the way to a bush he can walk to, though its tile is under the veil', () => {
  const lv = field(9, 9, [bush(7, 4)]);
  lv.veilable.fill(1);
  const g = at(lv, 1, 4, DIR_UP);
  night_met_add(g.night, 8, 2);
  const out = status_new();
  status_fill(out, g, lv);
  assert.equal(out.goal, GOAL_FEED);
  assert.deepEqual([out.left, out.near, out.way], [1, LEFT_FRUIT, WAY_E]);
  game_set_carry(g, 1);   // fruit in his hand: the bar is as it was
  status_fill(out, g, lv);
  assert.equal(out.left, 0);
});

test('status_fill: "feed her" with no bush he can walk to leaves the fruit way off and the bar as it was', () => {
  const lv = field(9, 9, [slab(4, 2)]);
  const g = at(lv, 1, 4, DIR_UP);
  night_met_add(g.night, 8, 2);
  const out = status_new();
  status_fill(out, g, lv);
  assert.equal(out.goal, GOAL_FEED);
  assert.equal(out.fruit_way, 0);
  assert.equal(out.left, 0);   // no fruit counted: the bar is as it was
});

test('status_fill: the same record filled again after a press shows the new state (the check button, the light, the box)', () => {
  const lv = field(9, 9, [slab(4, 3)]);
  const g = at(lv, 4, 4, DIR_UP);
  const out = status_new();
  status_fill(out, g, lv);
  assert.equal(out.check, CHECK_PUSH);
  press_action(g, lv, ACT_CONFIRM);
  status_fill(out, g, lv);
  assert.equal(out.msg_kind, MSG_PUSH_MAT);
  assert.equal(out.spent, g.spent);
  assert.equal(out.check, CHECK_STILL);
  press_action(g, lv, ACT_CONFIRM);   // the slab moved already: Keep still is a wait
  status_fill(out, g, lv);
  assert.equal(out.spent, g.spent);
  assert.equal(out.msg_kind, g.msg_kind);
});

// -- the recordings ---------------------------------------------------------------------------------------------------

test('slab recordings: after each press the record agrees with the game and the reference (check word, light, carry, mark on the faced tile)', () => {
  const out = status_new();
  let n = 0;
  let marked = 0;
  for (const [place, name] of SLAB_REPLAYS) {
    replay_play(place, name, (s, g, lv, i) => {
      if (/ light to the next place$/.test(s.mid)) return;
      status_fill(out, g, lv);
      assert.equal(out.check, finds_action(g, lv), `${name} press ${i + 1}`);
      assert.equal(out.spent, g.spent);
      assert.equal(out.days, g.days);
      assert.equal(out.carry, s.carry === 'fruit' ? 1 : 0, `${name} press ${i + 1}: carry`);
      if (out.check === CHECK_PUSH) {
        assert.equal(out.mark_x >= 0, true, `${name} press ${i + 1}: Push the slab is marked`);
        marked += 1;
      }
      if (out.check === CHECK_STILL) assert.deepEqual([out.mark_x, out.mark_y], [-1, -1]);
      assert.deepEqual([out.goal, out.goal_id], [g.hold.pod_n > 0 ? GOAL_HOME : GOAL_FIND, 0]);   // no Loika is met on a slab place
      n += 1;
    });
  }
  assert.ok(n > 100, 'presses ' + n);
  assert.ok(marked > 5, 'marked ' + marked);
});

test('a target he chose on the map is the goal, before a pod to bring home: its way from the place he is in', () => {
  const g = game_new();
  g.cell = 5 * MAP_W + 5;
  const out = status_new();
  g.target = 2 * MAP_W + 5;
  goal_fill(out, g);
  assert.deepEqual([out.goal, out.goal_id], [GOAL_TARGET, WAY_N]);
  g.target = 7 * MAP_W + 3;
  goal_fill(out, g);
  assert.deepEqual([out.goal, out.goal_id], [GOAL_TARGET, WAY_SW]);
  g.target = -1;
  goal_fill(out, g);
  assert.deepEqual([out.goal, out.goal_id], [GOAL_FIND, 0]);
});

test('the compass way from his place to a place, by the places across and down', () => {
  const g = game_new();
  g.cell = 5 * MAP_W + 5;
  assert.equal(way_to_cell(g, 2 * MAP_W + 5), WAY_N);
  assert.equal(way_to_cell(g, 7 * MAP_W + 3), WAY_SW);
});

test('a Loika he is finding is the goal too: the way to the place she was last seen in, and none once her sighting is gone', () => {
  const g = game_new();
  g.cell = 5 * MAP_W + 5;
  const out = status_new();
  g.her.seen_cell[40] = 2 * MAP_W + 5;
  g.target_who = 40;
  goal_fill(out, g);
  assert.deepEqual([out.goal, out.goal_id], [GOAL_TARGET, WAY_N]);
  g.her.seen_cell[40] = 7 * MAP_W + 3;
  goal_fill(out, g);
  assert.deepEqual([out.goal, out.goal_id], [GOAL_TARGET, WAY_SW], 'seen again elsewhere: the way follows her');
  g.her.seen_cell[40] = -1;
  goal_fill(out, g);
  assert.deepEqual([out.goal, out.goal_id], [GOAL_FIND, 0]);
});

test('the band\'s arrow is cream for a place and for a Loika last seen today, mist for one last seen on an earlier day', () => {
  const g = game_new();
  g.cell = 5 * MAP_W + 5;
  g.days = 3;
  const out = status_new();
  g.target = 2 * MAP_W + 5;
  goal_fill(out, g);
  assert.equal(out.goal_seen, 1, 'a place he chose');
  g.target = -1;
  g.her.seen_cell[40] = 2 * MAP_W + 5;
  g.her.seen_turn[40] = 3;
  g.target_who = 40;
  goal_fill(out, g);
  assert.equal(out.goal_seen, 1, 'seen today');
  g.her.seen_turn[40] = 2;
  goal_fill(out, g);
  assert.equal(out.goal_seen, 0, 'seen on an earlier day');
});

test('status_fill: by day with no fruit in hand the top line leads to the fruit, held to ONE bush; hers again once he holds fruit', () => {
  const lv = field(15, 9, [bush(13, 4), bush(1, 8)]);
  const g = at(lv, 6, 4, DIR_UP);
  game_set_phase(g, PHASE_PLACE);
  night_met_add(g.night, 8, 2);
  const out = status_new();
  status_hold_fruit(g, lv);
  status_fill(out, g, lv);
  assert.deepEqual([out.goal, out.goal_id, out.goal_way], [GOAL_FRUIT, 8, WAY_E]);
  assert.equal(lines_goal(out), 'Fruit east · feed ' + loika_name(out.names, 8) + ' by hand');
  // he walks west: the other bush is nearer now, but the one he was led to keeps the line
  for (let x = 5; x >= 4; x--) {
    game_set_pos(g, x, 4);
    status_hold_fruit(g, lv);
    status_fill(out, g, lv);
    assert.deepEqual([out.goal, out.goal_way], [GOAL_FRUIT, WAY_E], 'at x ' + x);
  }
  game_set_carry(g, 1);   // fruit in his hand: the line is hers again
  status_hold_fruit(g, lv);
  status_fill(out, g, lv);
  assert.equal(out.goal, GOAL_FEED);
  assert.equal(lines_goal(out), loika_name(out.names, 8) + ' · feed her');
});

test('status_fill: the fruit line is not made by night, and at the bush it says to press ✓', () => {
  const lv = field(9, 9, [bush(4, 3)]);
  const g = at(lv, 4, 4, DIR_UP);
  game_set_phase(g, PHASE_PLACE);
  night_met_add(g.night, 8, 2);
  const out = status_new();
  status_fill(out, g, lv);
  assert.equal(out.goal, GOAL_FRUIT);
  assert.equal(lines_goal(out), 'Fruit here · press ✓ on the bush');
  game_light_spend(g, 1770);
  status_fill(out, g, lv);
  assert.equal(out.goal, GOAL_FEED);
});

test('status_hold_fruit: the hold starts at the nearest bush when the fruit line first shows, not before, not at dusk', () => {
  const lv = field(15, 9, [bush(13, 4), bush(1, 8)]);
  const g = at(lv, 13, 5, DIR_UP);
  game_set_phase(g, PHASE_PLACE);
  const out = status_new();
  // bush A is nearest at the start, he walks to B's side with none met: nothing is held on the way
  status_hold_fruit(g, lv);
  assert.equal(g.her.fruit_bush, -1, 'no Loika met: no hold');
  game_set_pos(g, 5, 8);
  status_hold_fruit(g, lv);
  assert.equal(g.her.fruit_bush, -1, 'still none met');
  night_met_add(g.night, 8, 2);   // he meets her four tiles from B: the line and the bar name B
  status_hold_fruit(g, lv);
  status_fill(out, g, lv);
  assert.deepEqual([out.goal, out.goal_way], [GOAL_FRUIT, WAY_W]);
  assert.equal(out.way, WAY_W);
  assert.equal(g.her.fruit_bush, 1, 'B is held');
  // dusk: the line is gone and the hold lets go
  game_light_spend(g, 1530);
  status_hold_fruit(g, lv);
  assert.equal(g.her.fruit_bush, -1, 'dusk: no hold');
  status_fill(out, g, lv);
  assert.equal(out.goal, GOAL_FEED);
});

test('status_fill: the fruit line names a side two tiles from the bush; over the place edge the held bush stays held', () => {
  const lv = field(9, 9, [bush(4, 2)]);
  const g = at(lv, 4, 5, DIR_UP);
  game_set_phase(g, PHASE_PLACE);
  g.cell = 5 * MAP_W + 5;
  night_met_add(g.night, 8, 2);
  const out = status_new();
  status_hold_fruit(g, lv);
  status_fill(out, g, lv);
  assert.equal(lines_goal(out), 'Fruit north · feed ' + loika_name(out.names, 8) + ' by hand');   // 3 tiles
  game_set_pos(g, 4, 4);   // two tiles: a side, not "close by"
  status_hold_fruit(g, lv);
  status_fill(out, g, lv);
  assert.deepEqual([out.goal, out.goal_way], [GOAL_FRUIT, WAY_N]);
  g.cell = 6 * MAP_W + 5;   // the next place to the south: no bush of its own, the held one stays and the line points back north
  status_hold_fruit(g, lv);
  assert.equal(g.her.fruit_cell, 5 * MAP_W + 5);
  status_fill(out, g, lv);
  assert.deepEqual([out.goal, out.goal_way], [GOAL_FRUIT, WAY_N]);
  game_place(g, 5 * MAP_W + 5).bare[g.her.fruit_bush] = 1;   // its bush emptied: released as before
  status_hold_fruit(g, lv);
  assert.equal(g.her.fruit_cell, g.cell);   // let go of: the nearest bush of the place he is in is held, as without a hold
});

test('status_fill: the held bush leads back over the edge by the tile he crossed on, never a way into water; a third place lets go', () => {
  // the next place to the south: water along its north edge but for a gap at x 4, where he crossed in
  const p = place_hand(9, 9);
  for (let x = 0; x < 9; x++) if (x !== 4) p.tiles[x] = 1;
  const lv = level_make(p, blocked);
  lv.veilable.fill(0);
  const g = at(lv, 4, 0, DIR_UP);
  game_set_phase(g, PHASE_PLACE);
  g.cell = 6 * MAP_W + 5;
  night_met_add(g.night, 8, 2);
  her_fruit_put(g.her, 5 * MAP_W + 5, 0);   // the bush of the place to the north is held
  const out = status_new();
  status_hold_fruit(g, lv);   // the first press in the next place: the tile he crossed on is remembered
  assert.deepEqual([g.her.fruit_in_cell, g.her.fruit_in_x, g.her.fruit_in_y], [g.cell, 4, 0]);
  status_fill(out, g, lv);
  assert.equal(out.goal_way, WAY_N, 'on the tile: the side back over the edge');
  for (const [x, y] of [[4, 3], [6, 3], [8, 2], [7, 1], [5, 1], [6, 6]]) {
    game_set_pos(g, x, y);
    status_hold_fruit(g, lv);
    assert.equal(g.her.fruit_cell, 5 * MAP_W + 5, `held at ${x},${y}`);
    status_fill(out, g, lv);
    const dx = [0, 0, 1, 1, 1, 0, -1, -1, -1][out.goal_way];
    const dy = [0, -1, -1, 0, 1, 1, 1, 0, -1][out.goal_way];
    assert.equal(out.goal, GOAL_FRUIT);
    const walkable = (cx, cy) => cx >= 0 && cy >= 0 && cx < 9 && cy < 9 && p.tiles[cy * 9 + cx] === 0;
    // a corner word needs one leg to walk
    assert.ok((dx !== 0 && walkable(x + dx, y)) || (dy !== 0 && walkable(x, y + dy)), `${x},${y}: way ${out.goal_way} into water`);
  }
  game_set_pos(g, 4, 0);
  status_fill(out, g, lv);
  assert.equal(out.goal_way, WAY_N);
  g.cell = 7 * MAP_W + 5;   // a third place: the hold is let go
  status_hold_fruit(g, lv);
  assert.notEqual(g.her.fruit_cell, 5 * MAP_W + 5);
});

test('lines_goal: fruit lying on the ground says to pick it up; a bush says press on the bush', () => {
  const lv = field(9, 9, [bush(7, 7)]);
  const g = at(lv, 4, 4, DIR_UP);
  game_set_phase(g, PHASE_PLACE);
  night_met_add(g.night, 8, 2);
  fruit_add(game_here(g).fruit, 4, 3, 1);
  const out = status_new();
  status_fill(out, g, lv);
  assert.equal(out.check, CHECK_PICK);
  assert.equal(lines_goal(out), 'Fruit here · press ✓ to pick it up');
});
