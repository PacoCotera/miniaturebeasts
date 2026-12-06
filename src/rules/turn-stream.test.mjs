// Unit tests of rules/turn-stream.mjs: the world turn's one stream is seeded as the reference's makeRng(hash(seed, 'turn', t)). Run: node --test src/rules/turn-stream.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { turn_stream_run } from './turn-stream.mjs';
import { roam_turn } from './roam.mjs';
import { news_new } from './turn-news.mjs';
import { dice_draw_isi, dice_stream_new } from './dice.mjs';
import { game_new, game_set_world } from '../state/game.mjs';
import { trip_set_seed } from '../state/bay.mjs';
import { MAP_CELLS } from '../data/expedition.mjs';

function world_make() {
  const realm = { land: new Uint8Array(MAP_CELLS), pass: new Uint8Array(MAP_CELLS).fill(1), island: new Uint8Array(MAP_CELLS), edge: new Uint8Array(2 * MAP_CELLS), comp: new Uint8Array(MAP_CELLS), gate: -1 };
  return { realm };
}

function roster_fill(g) {
  g.roster.count = 60;
  for (let i = 0; i < 60; i++) {
    g.roster.id[i] = i + 1;
    g.roster.cell[i] = 20 + i;
  }
}

test('a game with no world turns nothing here', () => {
  const g = game_new();
  roster_fill(g);
  assert.equal(turn_stream_run(g, news_new()), 0);
  assert.equal(g.roster.cell[0], 20);
});

test('the stream is makeRng(hash(seed, "turn", t)): the night\'s roam is the roam on that stream', () => {
  const g = game_new();
  const h = game_new();
  roster_fill(g);
  roster_fill(h);
  game_set_world(g, world_make());
  trip_set_seed(g.trip, 20);
  g.trip.turn = 5; g.trip.camps = 0;
  const moved = turn_stream_run(g, news_new());
  roam_turn(h.roster, world_make().realm, dice_stream_new(dice_draw_isi(20, 'turn', 5)), news_new());
  assert.deepEqual(Array.from(g.roster.cell.slice(0, 60)), Array.from(h.roster.cell.slice(0, 60)));
  assert.ok(moved > 0);
  g.trip.turn = 6; g.trip.camps = 0;
  turn_stream_run(g, news_new());
  assert.notDeepEqual(Array.from(g.roster.cell.slice(0, 60)), Array.from(h.roster.cell.slice(0, 60)));
});
