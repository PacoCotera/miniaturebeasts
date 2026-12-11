// economy-flows-1: a seed's whole land read from disk (baked/land/<version>/seeds/<seed>/), as the page reads it, and a new game on it.
import { readFileSync, existsSync } from 'node:fs';
import { tile_set } from '../../../parity/set-files.mjs';
import { set_build, set_add, SET_OK } from '../../../src/store/set.mjs';
import { SET_LAND_DIR } from '../../../src/data/sets.mjs';
import { game_new } from '../../../src/state/game.mjs';
import { expedition_start } from '../../../src/rules/expedition.mjs';
import { names_order } from '../../../src/rules/loika-names.mjs';

const BAKED = process.env.ECON_BAKED || new URL('../../../baked/', import.meta.url).pathname;
const bytes = (p) => new Uint8Array(readFileSync(p));
let TILES = null;

export function world_open(seed) {
  TILES ??= tile_set();
  const dir = BAKED + SET_LAND_DIR + seed + '/';
  const set = set_build({
    realm: bytes(dir + 'realm.bin'), creatures: bytes(dir + 'manifest.bin'), stones: bytes(dir + 'stones.bin'),
    roam: bytes(dir + 'roam.bin'), map: existsSync(dir + 'map.bin') ? bytes(dir + 'map.bin') : null,
    places: [], blocked: TILES.blocked, tiles: TILES,
  });
  if (set.err !== SET_OK) throw new Error('seed ' + seed + ' did not build: ' + set.err);
  set.dir = dir;
  return set;
}

// the places a game wants are added from disk as they are asked for
export function place_ensure(set, cell) {
  if (set.world.lv[cell] || set.has[cell] !== 1) return;
  const r = set_add(set, bytes(set.dir + 'places/' + cell + '.bin'));
  if (r !== SET_OK) throw new Error('place ' + cell + ' of ' + set.dir + ' did not load: ' + r);
}

export function game_start(set) {
  const g = game_new();
  names_order(set.world.realm.seed, set.world.realm.name_order);
  expedition_start(g, set.world);
  return g;
}
