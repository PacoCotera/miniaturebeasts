// Internal issue 211: a Loika fed by hand after the light has gone to night never became a pod; the close ran only on the action that
// crossed into night. Fed in the night she lies down in her pod at her bed; one not fed stays a creature; one fed by day and woken
// stays as she was.
// Run: node --test src/rules/night-fed-late.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawn_enter } from './spawn.mjs';
import { night_asleep } from './night.mjs';
import { bed_kept } from './bed.mjs';
import { finds_action, finds_confirm } from './finds.mjs';
import { game_new, game_set_pos, game_set_facing, game_set_carry, game_light_spend, game_here } from '../state/game.mjs';
import { night_met_add, night_fed_add } from '../state/night.mjs';
import { PART_FROM, PART_NIGHT, PART_DUSK } from '../data/day.mjs';
import { CHECK_OFFER, MSG_NIGHT_FED } from '../data/codes.mjs';
import { HOW_NIGHT } from '../data/night.mjs';
import { DIR_RIGHT } from '../data/walk.mjs';
import { day_spend } from './day.mjs';
import { place_new, place_view, PLACE_VIEW_OK } from '../store/place.mjs';
import { place_json_bytes } from '../../tools/place-pack.mjs';
import { tiles_load } from '../store/tiles.mjs';
import { creatures_load, creatures_ranks } from '../store/creatures.mjs';
import { manifest_record } from '../store/seed-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { names_order } from './loika-names.mjs';
import { LOIKA_NAME_COUNT } from '../data/loika-names.mjs';
import { ID_MAX } from '../data/night.mjs';
import { MAP_CELLS } from '../data/expedition.mjs';

const R = { loika_rank: new Int16Array(ID_MAX), name_order: new Uint8Array(LOIKA_NAME_COUNT), land: new Uint8Array(MAP_CELLS) };
const here = (rel) => new URL(rel, import.meta.url).pathname;
const json = (rel) => JSON.parse(readFileSync(here(rel), 'utf8'));

// The baked place of seed 1 cell 29 with him beside Loika 0 (named), fruit in his hand, at `light` spent.
function world(light) {
  const place = place_new();
  assert.equal(place_view(place_json_bytes(json('../../baked/places/g7-45-41.json')), place), PLACE_VIEW_OK);
  const tiles = tiles_load(new Uint8Array(readFileSync(here('../../baked/pack/tiles.pack'))));
  const made = creatures_load(place, tiles.set, manifest_record(json('../../baked/creatures.json')));
  const lv = level_make(place, tiles.set.blocked);
  lv.cw = made.cw;
  const g = game_new();
  R.loika_rank.fill(-1);
  creatures_ranks(manifest_record(json('../../baked/creatures.json')), R.loika_rank);
  names_order(1, R.name_order);
  game_set_pos(g, 14, 14);
  spawn_enter(g, lv);
  const pl = game_here(g);
  night_met_add(g.night, pl.cr_id[0], 1);
  game_set_pos(g, pl.cr_x[0] - 1, pl.cr_y[0]);
  game_set_facing(g, DIR_RIGHT);
  game_light_spend(g, light);
  game_set_carry(g, 1);
  return { g, lv, id: pl.cr_id[0] };
}

test('fed in the night she is a pod at her bed, in the same press', () => {
  const { g, lv, id } = world(PART_FROM[PART_NIGHT] + 40);
  assert.equal(finds_action(g, lv), CHECK_OFFER);
  finds_confirm(g, lv);
  const pl = game_here(g);
  assert.equal(night_asleep(g, id), 1);
  assert.equal(pl.pod.count, 1);
  const bed = bed_kept(g, id);
  assert.ok(bed >= 0, 'feeding told her bed');
  assert.deepEqual([pl.pod.x[0], pl.pod.y[0], pl.pod.how[0], pl.pod.loika[0]], [bed & 255, bed >> 8, HOW_NIGHT, id]);
  assert.equal(g.note_kind[g.note_n - 1], MSG_NIGHT_FED);
});

test('fruit offered at dusk does not make a pod before nightfall', () => {
  const { g, lv, id } = world(PART_FROM[PART_DUSK] + 5);
  finds_confirm(g, lv);
  assert.equal(night_asleep(g, id), 0);
  assert.equal(game_here(g).pod.count, 0);
});

test('a Loika not fed in the night is no pod', () => {
  const { g, lv, id } = world(PART_FROM[PART_NIGHT] + 40);
  day_spend(g, lv, 1);
  assert.equal(night_asleep(g, id), 0);
  assert.equal(game_here(g).pod.count, 0);
});

test('a Loika fed by day and woken at nightfall stays up through the night', () => {
  const { g, lv, id } = world(PART_FROM[PART_NIGHT] + 40);
  night_fed_add(g.night, id);
  game_here(g).cr_ease[0] = 1;
  day_spend(g, lv, 1);
  assert.equal(night_asleep(g, id), 0);
});
