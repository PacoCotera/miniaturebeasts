// Unit tests of the goal band's last-seen line (goal_fill of rules/status.mjs, the follow of rules/follow.mjs): which Loika the goal
// follows, when the band says where she was last seen, and the way it points. Run: node --test src/rules/status-last.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { status_new, goal_fill } from './status.mjs';
import { follow_best, follow_set, follow_front } from './follow.mjs';
import { place_hand } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { game_new, game_set_pos, game_here, game_seen_lift, game_set_world, game_set_out, game_set_cell } from '../state/game.mjs';
import { world_new, world_add } from '../state/world.mjs';
import { game_told_put } from '../state/creature-routine.mjs';
import { night_met_add, night_home_set, night_fed_add } from '../state/night.mjs';
import { her_seen_put, her_seen_gone, her_seen_clear } from '../state/her.mjs';
import { MAP_W, PHASE_MAP, PHASE_PLACE } from '../data/expedition.mjs';
import { GOAL_LAST, GOAL_FED, GOAL_FEED, GOAL_FIND, LAST_NO_WAY } from '../data/codes.mjs';
import { game_cr_add } from '../state/creature.mjs';
import { cr_spec } from '../state/creature-fixture.mjs';
import { WAY_S, WAY_E, WAY_W, WAY_N, WAY_NE, WAY_NW, WAY_CLOSE } from '../data/walk.mjs';

const CELL = 5 * MAP_W + 5;
const lv = level_make(place_hand(30, 30), Uint8Array.from([0, 1]));

// Two Loikas met, 40 first and 41 second; he stands in cell CELL on the map.
function met_two() {
  const g = game_new();
  g.cell = CELL;
  g.phase = PHASE_MAP;
  night_met_add(g.night, 40, 1);
  night_met_add(g.night, 41, 2);
  return g;
}

test('the goal follows the first Loika met until he faces, watches or notes another', () => {
  const g = met_two();
  assert.equal(follow_best(g), 40);
  follow_set(g, 41);
  assert.equal(follow_best(g), 41);
  night_home_set(g.night, 41, 1);
  assert.equal(follow_best(g), 40, 'one gone home is skipped');
});

test('a Loika not named is never followed', () => {
  const g = met_two();
  follow_set(g, 42);
  assert.equal(g.her.follow, -1);
  assert.equal(follow_best(g), 40);
});

test('with none met the goal is to find one', () => {
  const g = game_new();
  assert.equal(follow_best(g), -1);
});

test('a Loika met but never seen leaves the goal as it was: feed her', () => {
  const g = met_two();
  const out = status_new();
  goal_fill(out, g);
  assert.equal(out.goal_id, 40, 'her side of the wall: the line is hers again');
});

test('a Loika seen in another place is said by the way to that place, cream today and mist on an earlier day', () => {
  const g = met_two();
  g.days = 3;
  her_seen_put(g.her, 40, 5 * MAP_W + 3, 3, 7 * 256 + 9);
  const out = status_new();
  goal_fill(out, g);
  assert.deepEqual([out.goal, out.goal_id, out.goal_way, out.goal_seen], [GOAL_LAST, 40, WAY_W, 1]);
  g.days = 4;
  goal_fill(out, g);
  assert.equal(out.goal_seen, 0);
});

test('seen in the place he stands in, the way is by the tile, and "here" on his own tile', () => {
  const g = met_two();
  g.phase = PHASE_PLACE;
  game_set_pos(g, 10, 10);
  her_seen_put(g.her, 40, CELL, 0, 4 * 256 + 10);
  const out = status_new();
  goal_fill(out, g);
  assert.equal(out.goal, GOAL_LAST);
  assert.equal(out.goal_way, WAY_N);
  her_seen_put(g.her, 40, CELL, 0, 6 * 256 + 12);
  goal_fill(out, g);
  assert.equal(out.goal_way, WAY_NE);
  her_seen_put(g.her, 40, CELL, 0, 10 * 256 + 10);
  goal_fill(out, g);
  assert.equal(out.goal_way, WAY_CLOSE);
});

test('heard: her last tile moves with her; out of hearing the line reads "last seen" toward where she was last heard', () => {
  const g = met_two();
  g.phase = PHASE_PLACE;
  game_set_pos(g, 10, 10);
  her_seen_put(g.her, 40, CELL, 0, 4 * 256 + 10);   // seen to the north, then she walks off to the east
  game_cr_add(g, cr_spec({ id: 40, x: 18, y: 10, drive: 100 }));
  const out = status_new();
  follow_front(g, lv);
  goal_fill(out, g);
  assert.deepEqual([out.goal, out.goal_way, out.goal_heard], [GOAL_LAST, WAY_E, 1], 'within hearing, off the picture: heard to the east');
  assert.equal(g.her.last_tile[40], 10 * 256 + 18);
  assert.ok(g.her.seen_tile[40] >= 0, 'still has her mark');
  game_here(g).cr_x[0] = 24;                         // 14 tiles: beyond hearing
  follow_front(g, lv);
  goal_fill(out, g);
  const want = [GOAL_LAST, WAY_E, 0];
  assert.deepEqual([out.goal, out.goal_way, out.goal_heard], want, 'beyond hearing: last seen, the side she was last heard');
});

test('her pod going home forgets the sighting, and the goal is to feed the next', () => {
  const g = met_two();
  her_seen_put(g.her, 40, CELL - 1, 0, 0);
  her_seen_clear(g.her, 40);
  assert.equal(g.her.last_tile[40], -1);
  night_home_set(g.night, 40, 1);
  const out = status_new();
  goal_fill(out, g);
  assert.deepEqual([out.goal, out.goal_id], [GOAL_FEED, 41]);
});

test('no Loika met: find one', () => {
  const g = game_new();
  g.cell = CELL;
  g.phase = PHASE_MAP;
  const out = status_new();
  goal_fill(out, g);
  assert.equal(out.goal, GOAL_FIND);
});

test('her tell heard, she off the picture: the last-seen line points at where she stands now, not where she was seen', () => {
  const g = game_new();
  g.cell = CELL;
  g.phase = PHASE_PLACE;
  game_set_pos(g, 4, 4);
  night_met_add(g.night, 41, 1);
  game_cr_add(g, cr_spec({ id: 41, x: 4, y: 12, drive: 100 }));   // 8 tiles south: off a 7-tall half screen
  her_seen_put(g.her, 41, CELL, 3, 4 * 256 + 4);   // last seen at the west side
  game_here(g).cr_hab[0] = 1;
  const out = status_new();
  goal_fill(out, g);
  game_told_put(g, 41, 1);
  goal_fill(out, g);
  assert.deepEqual([out.goal, out.goal_id, out.goal_way], [GOAL_LAST, 41, WAY_S]);
});

test('fruit in hand, she off the picture: the line keeps her and says the side of where she was seen, whatever she does now', () => {
  const g = met_two();
  g.phase = PHASE_PLACE;
  game_set_pos(g, 10, 10);
  g.carry = 1;
  game_cr_add(g, cr_spec({ id: 40, x: 10, y: 22, drive: 100 }));   // south, off the screen, not where she was seen
  her_seen_put(g.her, 40, CELL, 0, 4 * 256 + 10);   // last seen north
  follow_set(g, 40);
  const out = status_new();
  goal_fill(out, g);
  assert.deepEqual([out.goal, out.goal_id, out.goal_way], [GOAL_LAST, 40, WAY_N]);
  game_set_pos(g, 16, 10);   // he moved: the line says where she was last seen from where he stands now
  goal_fill(out, g);
  assert.deepEqual([out.goal_id, out.goal_way], [40, WAY_NW]);
  game_set_pos(g, 10, 4);   // he reached the place and she is not in the picture: "here", no way back
  goal_fill(out, g);
  assert.deepEqual([out.goal_id, out.goal_way], [40, WAY_CLOSE]);
});

test('fruit in hand: an unfed Loika within 3 tiles takes the line from the one off the picture; farther, not', () => {
  const g = met_two();
  g.phase = PHASE_PLACE;
  game_set_pos(g, 4, 4);
  game_cr_add(g, cr_spec({ id: 41, x: 6, y: 4, drive: 100 }));   // in the picture, unfed
  her_seen_put(g.her, 40, CELL, 0, 4 * 256 + 10);
  her_seen_put(g.her, 41, CELL, 0, 4 * 256 + 6);
  game_seen_lift(g, 6, 4);   // her tile is seen: she is in the picture
  follow_set(g, 40);
  g.carry = 1;
  assert.equal(follow_best(g), 41, 'beside him with fruit in hand: the line names her');
  game_here(g).cr_x[0] = 9;   // five tiles off, still in the picture
  her_seen_put(g.her, 41, CELL, 0, 4 * 256 + 9);
  game_seen_lift(g, 9, 4);
  assert.equal(follow_best(g), 40, 'farther than 3 tiles: the kept one holds the line');
  g.carry = 0;
  assert.equal(follow_best(g), 41, 'no fruit: the one in the picture, as before');
});

test('fruit in hand: facing or noting another unfed Loika does not take the line, until the fruit is gone', () => {
  const g = met_two();
  her_seen_put(g.her, 40, CELL, 0, 4 * 256 + 10);
  follow_set(g, 40);
  g.carry = 1;
  follow_set(g, 41);
  assert.equal(g.her.follow, 40);
  g.carry = 0;
  follow_set(g, 41);
  assert.equal(g.her.follow, 41, 'no fruit in hand: as before');
});

test('another Loika\'s tell off the picture does not take the line from a fed one he follows', () => {
  const g = met_two();
  g.phase = PHASE_PLACE;
  game_set_pos(g, 10, 10);
  night_fed_add(g.night, 41);
  follow_set(g, 41);
  her_seen_put(g.her, 40, CELL, 0, 10 * 256 + 18);
  game_cr_add(g, cr_spec({ id: 40, x: 18, y: 10, drive: 100 }));   // off a 6-wide screen, within hearing
  const out = status_new();
  goal_fill(out, g, lv);
  assert.equal(out.goal_id, 41, 'before the tell: the fed one holds the line');
  game_here(g).cr_hab[0] = 1;
  game_told_put(g, 40, 1);
  goal_fill(out, g, lv);
  assert.deepEqual([out.goal_id, out.goal], [41, GOAL_FED], 'her tell: the fed one keeps the line (her pod is not taken)');
  game_here(g).cr_hab[0] = 0;
  goal_fill(out, g, lv);
  assert.deepEqual([out.goal_id, out.goal], [41, GOAL_FED]);
});

test('by day, at an empty last-seen spot the lead moves once toward where her prints lead, 8 tiles at most, and again at the next', () => {
  const g = met_two();
  g.phase = PHASE_PLACE;
  game_set_pos(g, 4, 10);
  her_seen_put(g.her, 40, CELL, 0, 10 * 256 + 7);
  game_cr_add(g, cr_spec({ id: 40, x: 29, y: 10, drive: 100 }));   // 22 tiles from the spot: beyond hearing and off the picture
  const out = status_new();
  follow_front(g, lv);
  goal_fill(out, g);
  assert.equal(g.her.last_tile[40], 10 * 256 + 7, 'the spot is 3 tiles off: nothing moves');
  assert.deepEqual([out.goal, out.goal_way, out.goal_prints], [GOAL_LAST, WAY_E, 0]);
  game_set_pos(g, 5, 10);   // within 2 tiles of the spot
  follow_front(g, lv);
  goal_fill(out, g);
  assert.equal(g.her.last_tile[40], 10 * 256 + 15, 'the spot moves 8 tiles on, toward her');
  assert.deepEqual([out.goal, out.goal_way, out.goal_prints], [GOAL_LAST, WAY_E, 1]);
  follow_front(g, lv);
  assert.equal(g.her.last_tile[40], 10 * 256 + 15, 'it moves once, not at every press');
  game_set_pos(g, 14, 10);
  follow_front(g, lv);
  assert.equal(g.her.last_tile[40], 10 * 256 + 23, 'at the new spot the same again');
  game_set_pos(g, 22, 10);
  game_here(g).cr_x[0] = 27;   // she is nearer than 8 tiles from that spot: her own tile
  follow_front(g, lv);
  assert.equal(g.her.last_tile[40], 10 * 256 + 27, 'her own tile when she is nearer than 8 tiles');
  assert.equal(g.her.seen_tile[40] >= 0, true, 'within hearing now: heard, which marks her tile');
  assert.equal(g.her.prints.has(40), false, 'heard: the line is a sighting again');
});

test('by night the pod line rules: an empty spot does not move the lead', () => {
  const g = met_two();
  g.phase = PHASE_PLACE;
  g.spent = 1560;   // dusk
  game_set_pos(g, 11, 10);
  her_seen_put(g.her, 40, CELL, 0, 10 * 256 + 12);
  game_cr_add(g, cr_spec({ id: 40, x: 28, y: 10, drive: 100 }));
  follow_front(g, lv);
  assert.equal(g.her.last_tile[40], 10 * 256 + 12);
});

test('the prints lead on past ground he cannot reach, to the first tile he can', () => {
  const g = met_two();
  g.phase = PHASE_PLACE;
  game_set_pos(g, 7, 10);
  her_seen_put(g.her, 40, CELL, 0, 10 * 256 + 7);
  game_cr_add(g, cr_spec({ id: 40, x: 29, y: 10, drive: 100 }));
  const saved = lv.grid.reach.slice();
  for (let x = 8; x <= 15; x++) lv.grid.reach[10 * lv.grid.width + x] = 0;   // water or rock, 8 tiles wide
  follow_front(g, lv);
  lv.grid.reach.set(saved);
  assert.equal(g.her.last_tile[40], 10 * 256 + 16, 'the first tile he can reach beyond the strip');
  assert.equal(g.her.prints.has(40), true);
});

test('"her prints lead" is the line only in her own place, by day, and not over a new day', () => {
  const g = met_two();
  g.phase = PHASE_PLACE;
  game_set_pos(g, 5, 10);
  her_seen_put(g.her, 40, CELL, 0, 10 * 256 + 7);
  game_cr_add(g, cr_spec({ id: 40, x: 29, y: 10, drive: 100 }));
  follow_front(g, lv);
  const out = status_new();
  const prints = () => { goal_fill(out, g, g.phase === PHASE_PLACE && g.cell === CELL ? lv : null); return out.goal_prints; };
  assert.equal(prints(), 1, 'in her place by day');
  g.spent = 1560;
  assert.equal(prints(), 0, 'from dusk: last seen');
  g.spent = 0;
  g.cell = CELL + 1;
  assert.equal(prints(), 0, 'from another place');
  g.cell = CELL;
  g.phase = PHASE_MAP;
  assert.equal(prints(), 0, 'on the map');
});

// A wall of blocked tiles across a place of 12 x 12 at column 6: the west part and the east part are two places on foot.
function walled() {
  const p = place_hand(12, 12);
  for (let y = 0; y < 12; y++) p.tiles[y * 12 + 6] = 1;
  const w = world_new({});
  world_add(w, CELL, level_make(p, Uint8Array.from([0, 1])));
  const g = met_two();
  game_set_world(g, w);
  game_set_out(g, CELL, 1);
  game_set_cell(g, CELL, CELL);
  g.phase = PHASE_PLACE;
  game_set_pos(g, 2, 5);
  return { g, lv: w.lv[CELL] };
}

test('a Loika no walk reaches is never the one the line points at: the next Loika, or none', () => {
  const { g, lv: wall } = walled();
  game_cr_add(g, cr_spec({ id: 40, x: 9, y: 5, drive: 100 }));
  her_seen_put(g.her, 40, CELL, 0, 5 * 256 + 9);
  const out = status_new();
  follow_front(g, wall);
  goal_fill(out, g, wall);
  assert.deepEqual([out.goal, out.goal_id, out.goal_heard], [GOAL_FEED, 41, 0], 'behind the wall: not picked, the next Loika');
  night_home_set(g.night, 41, 1);
  goal_fill(out, g, wall);
  assert.deepEqual([out.goal, out.goal_id], [GOAL_FIND, 0], 'no other Loika: find one');
  assert.equal(game_here(g).cr_id[0], 40, 'she stays in the place');
  game_set_pos(g, 8, 5);   // on her side of the wall the walk reaches her
  follow_front(g, wall);
  goal_fill(out, g, wall);
  assert.equal(out.goal_id, 40, 'her side of the wall: the line is hers again');
});
