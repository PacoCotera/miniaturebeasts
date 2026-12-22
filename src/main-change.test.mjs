// Unit tests of the change of land at the map's edge (main-change.mjs): a step west off the Meadows of seed 7 into the Cliffs
// and back, on the
// real baked files (baked/land, linked by tools/worktree-ready.sh; the tests are skipped where the folder is not there).
// Run: node --test src/main-change.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { set_build, set_add, SET_OK } from './store/set.mjs';
import { tile_set } from '../parity/set-files.mjs';
import { SET_LAND_DIR } from './data/sets.mjs';
import { expedition_press, expedition_start, expedition_cross_finish } from './rules/expedition.mjs';
import { resume_open } from './rules/resume.mjs';
import { land_change } from './main-change.mjs';
import { restore_write } from './state/restore.mjs';
import { save_new } from './store/save/record.mjs';
import { game_new, game_set_pos, game_set_facing } from './state/game.mjs';
import { game_cross_clear } from './state/cross.mjs';
import { SAVE_OK } from './data/save-limits.mjs';
import { PHASE_PLACE, MAP_W } from './data/expedition.mjs';
import { ACT_LEFT, ACT_RIGHT, ACT_CONFIRM, MSG_LAND_NAMED } from './data/codes.mjs';
import { LAND_MEADOWS } from './data/hold.mjs';

const BAKED = new URL('../baked/', import.meta.url).pathname;
const SEED = 7;
const CLIFFS = 11;   // slot 1,2 (across 1 + 5 * down 2): the land west of the Meadows
const HERE = 176;    // the Meadows' west border cell the second offered start stands on
const ACROSS = HERE + MAP_W - 1;   // the Cliffs' east border, the same row
const have = existsSync(BAKED + SET_LAND_DIR + SEED + '/lands/1-2/manifest.bin');

// The set of one land folder with the places of `cells` (as the page fetches them).
function land_set(dir, cells, slot) {
  const file = (name) => new Uint8Array(readFileSync(dir + name));
  const tiles = tile_set();
  const built = set_build({
    realm: file('realm.bin'), creatures: file('manifest.bin'), stones: file('stones.bin'), roam: file('roam.bin'), map: file('map.bin'),
    places: [], blocked: tiles.blocked, tiles,
  });
  assert.equal(built.err, SET_OK);
  built.world.slot = slot;
  for (const cell of cells) assert.equal(set_add(built, file('places/' + cell + '.bin')), SET_OK);
  return built;
}

function worlds() {
  const home = BAKED + SET_LAND_DIR + SEED + '/';
  const meadows = land_set(home, [HERE, HERE + 1], LAND_MEADOWS);
  const cliffs = land_set(home + 'lands/1-2/', [ACROSS, ACROSS - 1], CLIFFS);
  meadows.world.beside[2] = cliffs.world;
  cliffs.world.beside[3] = meadows.world;
  return { meadows: meadows.world, cliffs: cliffs.world };
}

// Out from the second start, in the place, on the west edge, facing west.
function walking(rec, world) {
  const game = game_new();
  assert.equal(resume_open(rec, game, world), SAVE_OK);
  game.cursor = HERE;
  expedition_press(game, world, ACT_CONFIRM);
  expedition_press(game, world, ACT_CONFIRM);
  assert.equal(game.phase, PHASE_PLACE);
  game_set_pos(game, 0, 14);
  game_set_facing(game, 2);
  return game;
}

test('west off the edge asks for the Cliffs, the change brings them in; back east the Meadows are as he left them', { skip: !have }, () => {
  const { meadows, cliffs } = worlds();
  const rec = save_new();
  rec.seed = SEED;
  let game = walking(rec, meadows);
  const flag = game.start_cell;
  expedition_press(game, meadows, ACT_LEFT);
  assert.equal(game.cross.slot, CLIFFS, 'the rules ask for the land beyond');
  assert.equal(game.cross.cell, ACROSS);
  assert.equal(game.cell, HERE, 'nothing has moved yet');
  let ask = { ...game.cross };
  let made = land_change(rec, game, meadows, ask, cliffs);
  assert.equal(made.err, SAVE_OK);
  assert.equal(made.fresh, 1);
  game = made.game;
  expedition_cross_finish(game, cliffs, ask, made.fresh, made.opened);
  assert.equal(game.cell, ACROSS);
  assert.equal(game.msg_kind, MSG_LAND_NAMED, 'the land is named the first time');
  assert.equal(game.world, cliffs);
  assert.equal(game.phase, PHASE_PLACE);
  assert.equal(game.start_cell, ACROSS, 'the flag of a land new to the expedition is the place he came in by');
  assert.equal(rec.land_n, 2);
  assert.equal(rec.land_slot[1], CLIFFS);
  assert.equal(rec.land_now, 1);
  assert.notEqual(rec.land_away[0], '', 'the Meadows are put away');
  // back east: the same row, the Meadows as he left them
  game_set_pos(game, game.x, 14);
  game_set_facing(game, 3);
  game_cross_clear(game);
  expedition_press(game, cliffs, ACT_RIGHT);
  assert.equal(game.cross.slot, LAND_MEADOWS);
  ask = { ...game.cross };
  made = land_change(rec, game, cliffs, ask, meadows);
  assert.equal(made.err, SAVE_OK);
  assert.equal(made.fresh, 0, 'the Meadows were walked on this expedition');
  game = made.game;
  expedition_cross_finish(game, meadows, ask, made.fresh, made.opened);
  assert.equal(game.cell, HERE);
  assert.equal(game.start_cell, flag, 'the Meadows\' flag is where he set out');
  assert.equal(rec.land_now, 0);
  assert.notEqual(game.msg_kind, MSG_LAND_NAMED, 'a land he has walked is not named again');
});
