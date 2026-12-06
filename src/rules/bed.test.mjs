// Internal issue 202: feeding tells him her bed. On the baked place of seed 1 cell 29 with him beside Loika 0 (named), fruit in his hand.
// Run: node --test src/rules/bed.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawn_enter } from './spawn.mjs';
import { finds_confirm } from './finds.mjs';
import { bed_tile, bed_kept } from './bed.mjs';
import { game_new, game_set_pos, game_set_facing, game_set_carry, game_here } from '../state/game.mjs';
import { night_met_add } from '../state/night.mjs';
import { MSG_FED } from '../data/codes.mjs';
import { HINT_BED } from '../data/diet.mjs';
import { PART_NIGHT, DAY_PART_N } from '../data/day.mjs';
import { DIR_RIGHT } from '../data/walk.mjs';
import { place_new, place_view, PLACE_VIEW_OK } from '../store/place.mjs';
import { place_json_bytes } from '../../tools/place-pack.mjs';
import { tiles_load } from '../store/tiles.mjs';
import { creatures_load } from '../store/creatures.mjs';
import { manifest_record } from '../store/seed-hand.test.mjs';
import { level_make } from '../store/level.mjs';

const here = (rel) => new URL(rel, import.meta.url).pathname;
const json = (rel) => JSON.parse(readFileSync(here(rel), 'utf8'));

function world() {
  const place = place_new();
  assert.equal(place_view(place_json_bytes(json('../../baked/places/g7-45-41.json')), place), PLACE_VIEW_OK);
  const tiles = tiles_load(new Uint8Array(readFileSync(here('../../baked/pack/tiles.pack'))));
  const made = creatures_load(place, tiles.set, manifest_record(json('../../baked/creatures.json')));
  const lv = level_make(place, tiles.set.blocked);
  lv.cw = made.cw;
  const g = game_new();
  game_set_pos(g, 14, 14);
  spawn_enter(g, lv);
  const pl = game_here(g);
  night_met_add(g.night, pl.cr_id[0], 1);
  game_set_pos(g, pl.cr_x[0] - 1, pl.cr_y[0]);
  game_set_facing(g, DIR_RIGHT);
  game_set_carry(g, 1);
  return { g, lv, pl, id: pl.cr_id[0] };
}

test('the bed of a Loika is the tile of her bed site; one with no bed site has none', () => {
  const { lv, pl } = world();
  const tile = bed_tile(lv, pl, 0);
  assert.ok(tile >= 0);
  assert.deepEqual([tile & 255, tile >> 8].every((n) => n >= 0 && n < 64), true);
  assert.equal(bed_tile({ cw: null }, pl, 0), -1);
});

test('she takes the fruit: her bed goes on her page as the haunt she keeps at night, and the fed line carries it', () => {
  const { g, lv, pl, id } = world();
  assert.equal(bed_kept(g, id), -1);
  const tile = bed_tile(lv, pl, 0);
  finds_confirm(g, lv);
  assert.equal(bed_kept(g, id), tile);
  assert.equal(g.her.keep_k[id * DAY_PART_N + PART_NIGHT], HINT_BED);
  const at = g.note_kind.slice(0, g.note_n).lastIndexOf(MSG_FED);
  assert.ok(g.note_b[at] > 0, 'the line says her bed');
});
