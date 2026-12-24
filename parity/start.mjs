// How every core checker starts a game: the way the page does. A start-up fact (the realm's names, the seed of the genomes) is added here once, not in each check-core-*.mjs.
// The page's start is rules/resume.mjs (names_order and night_names_set before anything is taken up); a replay has no save, so its start is the seed the replay names and the tracked manifest's ranks.
import { readFileSync } from 'node:fs';
import { place_new, place_view, PLACE_VIEW_OK } from '../src/store/place.mjs';
import { place_json_bytes } from '../tools/place-pack.mjs';
import { tile_set } from './set-files.mjs';
import { level_make } from '../src/store/level.mjs';
import { creatures_load, creatures_ranks, manifest_load, CREATURES_OK } from '../src/store/creatures.mjs';
import { realm_json_bytes, manifest_json_bytes } from '../tools/seed-pack.mjs';
import { realm_load, REALM_OK } from '../src/store/realm.mjs';
import { world_new, world_add } from '../src/state/world.mjs';
import { game_new, game_set_cell, game_set_pos, game_set_facing, game_light_spend } from '../src/state/game.mjs';
import { trip_set_seed } from '../src/state/bay.mjs';
import { weather_clear } from '../src/state/weather.mjs';
import { rest_idle_set } from '../src/state/rest.mjs';
import { walk_arrive } from '../src/rules/walk.mjs';
import { names_order } from '../src/rules/loika-names.mjs';
import { press_action } from '../src/rules/press.mjs';
import { feed_name_sight } from '../src/rules/feed.mjs';
import { DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT } from '../src/data/walk.mjs';
import { day_lengths_set } from '../src/data/day.mjs';
import { ID_MAX } from '../src/data/night.mjs';
import { MAP_CELLS } from '../src/data/expedition.mjs';
import { LOIKA_NAME_COUNT } from '../src/data/loika-names.mjs';
import { SP_N } from '../src/data/species.mjs';

export const BAKED = new URL('../baked/', import.meta.url).pathname;
export const DIRS = { up: DIR_UP, down: DIR_DOWN, left: DIR_LEFT, right: DIR_RIGHT };
// The baked places a replay chain can hold, by the cell each says it is.
const PLACE_FILES = ['g7-35-52', 'g7-36-52', 'g7-37-52', 'g7-35-53', 'g7-45-41'];

export const json = (path) => JSON.parse(readFileSync(path, 'utf8'));

// The older replays were recorded on a reference whose fixture kept only the bushes and slabs (record-ref-*.mjs FIXTURE); the grid they are played on has the same, the stones, cups, marks and the cave's
// pieces taken off. The pieces have their own replays (record-ref-12.mjs).
export function recorded_grid(grid) {
  return { ...grid, feats: grid.feats.filter((f) => f.kind === 'b' || f.kind === 's'), strikes: [] };
}

// The land the baked place files name (every one of the 15,360 says "meadow"): the word the single-place checkers give the messages.
export const START_LAND = 'meadow';

// The place record of a baked file, made from the JSON's own grid (taken as the replay wants it, BEFORE it is packed) by the bridge. Exits 2 when
// the file is not whole (every checker did).
function place_of_file(file, grid_of) {
  const rec = json(file);
  const place = place_new();
  if (place_view(place_json_bytes({ ...rec, grid: grid_of(rec.grid) }), place) !== PLACE_VIEW_OK) {
    console.error('a baked file is not whole: ' + file);
    process.exit(2);
  }
  return place;
}

// The place of a baked file and the walk table: { place, walk, lv }. plain: the finds taken out (the step 1b replays were recorded on a plain
// place); 'full': every find stays (the stone replays).
export function start_place(file, plain) {
  const walk = { blocked: tile_set().blocked };
  const place = place_of_file(file, (grid) => (plain === 'full' ? grid : plain ? { ...grid, feats: [] } : recorded_grid(grid)));
  return { place, walk, lv: level_make(place, walk.blocked) };
}

// The place of a baked file as the older replays were recorded on it (recorded_grid): the record, for a world's chain.
export function start_recorded_place(file) {
  return place_of_file(file, recorded_grid);
}

// The wild Loikas of the place from the tracked manifest (baked/creatures.json): { cw, everyone }. Exits 2 when it is not whole.
export function start_creatures(place, file) {
  const made = creatures_load(place, tile_set(), manifest_load(manifest_json_bytes(json(BAKED + 'creatures.json'))).manifest);
  if (made.err !== CREATURES_OK) { console.error('a baked file is not whole: ' + file); process.exit(2); }
  return { cw: made.cw, everyone: Array.from(made.cw.loika_id.slice(0, made.cw.loika_n)) };
}

// The realm's Loika names as resume_open sets them into a realm record: the ranks from the tracked manifest, the order from the seed.
export function start_names(r, seed) {
  const list = json(new URL('fixtures/loika-ids-s1.json', import.meta.url).pathname);
  if (seed !== list.seed) throw new Error('no list of the realm\'s Loikas for seed ' + seed + ': parity/make-ranks-s1.mjs makes seed 1\'s');
  // the whole realm's ranks: the tracked baked/creatures.json holds only the baked places' ten, so the list is one place's of a manifest made here
  const everyone = manifest_json_bytes({ seed, places: { all: { cell: 0, ways: [], loika: list.ids } } });
  creatures_ranks(manifest_load(everyone).manifest, r.loika_rank);
  names_order(seed, r.name_order);
}

// The names a game started by start_game names from (a stand-in realm record for the checkers that hold no world).
export const START_NAMES = {
  loika_rank: new Int16Array(ID_MAX), name_order: new Uint8Array(SP_N * LOIKA_NAME_COUNT), land: new Uint8Array(MAP_CELLS),
};

// One press as the checkers play it: a Loika in sight after an action that spent light is named from START_NAMES (the page names from the realm record of its walk, rules/expedition.mjs).
export function press_named(g, lv, action) {
  const spent = g.spent;
  const days = g.days;
  press_action(g, lv, action);
  if (lv.cw && (g.spent !== spent || g.days !== days)) feed_name_sight(g, START_NAMES);
}

// The day the replays were recorded with (the reference's: 600 light, parts from 0, 50, 200, 350, 500, 550; a late one beds down in the last
// 20 light of the dusk) and the day in force (src/data/day.mjs when it was last written, 1800). A replay's presses and its recorded light
// only mean the same on its own day; the rules read the lengths from one place, so no replay and no baseline is changed.
export function day_recorded() {
  day_lengths_set(600, [50, 150, 150, 150, 50, 50], [0, 50, 200, 350, 500, 550], 20);
}
export function day_in_force() {
  day_lengths_set(1800, [150, 450, 450, 450, 150, 150], [0, 150, 600, 1050, 1500, 1650], 60);
}

// A new game for `doc`: the seed the genomes of a pod are made from; START_NAMES is set for its seed. It is played on the recorded day;
// a unit test that then states the day in force puts it back with day_in_force().
export function start_game(doc) {
  day_recorded();
  const g = game_new();
  start_names(START_NAMES, doc.seed);
  trip_set_seed(g.trip, doc.seed);
  rest_idle_set(g.rest, 0);   // the reference's idle Keep still is one wait; the rewrite's own rest of it is not in the recordings
  return g;
}

// The weather taken out after a set-out, as the reference's recorders do (parity/ref-play-lib.mjs and record-ref-7.mjs set storm and fog to null after startExpedition): the recordings were made without it.
// A replay recorded with the weather on (parity/record-ref-12.mjs with WEATHER=1) does not call this. Through the state's own writer; no flag in the rules.
export function start_no_weather(g) {
  weather_clear(g.weather);
}

// Where the replay's walk begins in the place: the cell it is of (the wind a Loika hears him by is the cell's), the tile, the way he faces and the light already spent (a replay of a step before the day has none), then the arrival.
export function start_walk(g, doc, lv) {
  if (doc.cell !== undefined) game_set_cell(g, doc.cell, g.slot);
  game_set_pos(g, doc.start.x, doc.start.y);
  if (doc.start.dir !== undefined && DIRS[doc.start.dir] !== undefined) game_set_facing(g, DIRS[doc.start.dir]);
  if (doc.start.spent !== undefined) game_light_spend(g, doc.start.spent);
  walk_arrive(g, lv);
}

// The world of a replay's chain of cells: the realm and each cell's baked place.
export function start_world(chain) {
  const realm = realm_load(realm_json_bytes(json(BAKED + 'realm.json')));
  const blocked = tile_set().blocked;
  if (realm.err !== REALM_OK) throw new Error('a baked file is not whole');
  const place_of = {};
  for (const name of PLACE_FILES) place_of[json(BAKED + 'places/' + name + '.json').cell] = name;
  start_names(realm.realm, realm.realm.seed);
  const w = world_new(realm.realm);
  for (const cell of chain) {
    world_add(w, cell, level_make(start_recorded_place(BAKED + 'places/' + place_of[cell] + '.json'), blocked));
  }
  return w;
}
