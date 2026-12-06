// What he knows of the land, for the map's marks (render/mapmarks.mjs) and the card to come: read-only queries, no field of their own, all
// answered from what the game keeps for every place (the lifted tiles, the places walked in, the pods lying there) and what the map file
// and the manifest's sides say. One seen test of a tile stands behind all of them, so a mark and the land under it cannot disagree.
// Tiles are named by their place in the whole land: x across, y down.
import { SP_N } from '../data/species.mjs';
import { NO_LOIKA, ID_MAX } from '../data/night.mjs';
import { DAY_PART_N, PART_NIGHT } from '../data/day.mjs';
import { HINT_BED, HINT_NONE } from '../data/diet.mjs';
import { dock_known_has } from './dock.mjs';
import { weather_in_bank } from './weather.mjs';
import { MAPFILE_CELLS_W, MAPFILE_CELLS_H, MAPFILE_TILES_W, MAPFILE_TILES_H } from '../data/mapfile.mjs';

const LAND_TILES_W = MAPFILE_CELLS_W * MAPFILE_TILES_W;
const LAND_TILES_H = MAPFILE_CELLS_H * MAPFILE_TILES_H;
const GATE_CODES = [7, 8, 9];                 // the side codes of a gate: loose scree, an earth bank, muddy water (docs/place-format.md)
// The tiles along each side, north, south, west, east: the first one's x and y and the step to the next.
const SIDE_TILES = [[0, 0, 1, 0], [0, MAPFILE_TILES_H - 1, 1, 0], [0, 0, 0, 1], [MAPFILE_TILES_W - 1, 0, 0, 1]];

// Is tile (x, y) of the whole land seen on the map: in a place he has been in, or lifted? A tile off the land is not.
export function known_tile_seen(game, x, y) {
  if (x < 0 || y < 0 || x >= LAND_TILES_W || y >= LAND_TILES_H) return 0;
  const cell = ((y / MAPFILE_TILES_H) | 0) * MAPFILE_CELLS_W + ((x / MAPFILE_TILES_W) | 0);
  const place = game.place[cell];
  return place.entered === 1 ? 1 : (place.seen[y % MAPFILE_TILES_H] >>> (x % MAPFILE_TILES_W)) & 1;
}

// Is tile (tx, ty) of the place at `cell` seen on the map?
function place_tile_seen(game, cell, tx, ty) {
  return known_tile_seen(game, (cell % MAPFILE_CELLS_W) * MAPFILE_TILES_W + tx, ((cell / MAPFILE_CELLS_W) | 0) * MAPFILE_TILES_H + ty);
}

// Has the place at `cell` a landmark? `map` is the map file's record (store/mapfile.mjs); a seed with no map file has none.
export function known_has_landmark(map, cell) {
  return map.ok === 1 && map.lm_kind[cell] !== 0 ? 1 : 0;
}

// The name the Station gave the landmark of the place at `cell` (the map file keeps names as bytes of the type's codes), '' for none.
export function known_landmark_name(map, cell) {
  return map.ok === 1 ? String.fromCharCode(...map.names.subarray(map.name_at[cell], map.name_at[cell + 1])) : '';
}

// Is the landmark of the place at `cell` found: the tile it stands on is seen? 0 for a place with no landmark.
export function known_landmark_found(game, map, cell) {
  return known_has_landmark(map, cell) === 1 ? place_tile_seen(game, cell, map.lm_x[cell], map.lm_y[cell]) : 0;
}

// The landmark's name the reach view's bottom line gives a place he has been in (the reference's landWord: the name stands for the land's
// word once he has been in), '' for a place with no landmark, no name, or one he has not been in.
export function known_entered_name(game, map, cell) {
  return game.place[cell].entered === 1 && known_has_landmark(map, cell) === 1 ? known_landmark_name(map, cell) : '';
}

// Is the gate of a side of the place at `cell` learned (the side's code is a gate's, and any tile of the place's row or column along that
// side is seen)? `sides` holds the four codes of every place, north, south, west, east (state/stones.mjs); `side` is 0 to 3 in that order.
export function known_gate_learned(game, sides, cell, side) {
  if (!GATE_CODES.includes(sides[cell * 4 + side])) return 0;
  const [first_x, first_y, step_x, step_y] = SIDE_TILES[side];
  const along = step_x === 1 ? MAPFILE_TILES_W : MAPFILE_TILES_H;
  for (let i = 0; i < along; i++) {
    if (place_tile_seen(game, cell, first_x + i * step_x, first_y + i * step_y) === 1) return 1;
  }
  return 0;
}

// Is pod `i` of the place at `cell` known: it lies in the place, is not hidden, and the tile it lies on is seen? A Loika's pod lies at the
// bed feeding told him, so it is known whether or not its tile is seen (issue 202).
export function known_pod(game, cell, i) {
  const pods = game.place[cell].pod;
  if (i >= pods.count || pods.hid[i] !== 0) return 0;
  return pods.loika[i] !== NO_LOIKA ? 1 : place_tile_seen(game, cell, pods.x[i], pods.y[i]);
}

// Is Loika `id`'s bed to be marked in the place at `cell`: her page holds her bed there (told by feeding her, or read from her prints),
// she is not gone home, and she is not her pod yet (her pod stands in the bed's place on the map)?
export function known_bed(game, cell, id) {
  if (game.her.keep_cell[id] !== cell || game.night.home[id] !== 0) return 0;
  const at = id * DAY_PART_N + PART_NIGHT;
  if (game.her.keep_k[at] !== HINT_BED) return 0;
  const pods = game.place[cell].pod;
  for (let i = 0; i < pods.count; i++) if (pods.loika[i] === id) return 0;
  for (let i = 0; i < game.hold.pod_n; i++) if (game.hold.pod_loika[i] === id) return 0;
  return 1;
}

export const KEEPS_SLOTS = ID_MAX * DAY_PART_N;   // the slots of her page's haunts, a part of the day to each Loika

// Is slot `at` (id * DAY_PART_N + part) of her page a haunt to mark in the place at `cell`: her haunts lie there, she is not gone home, and
// it is one she was read keeping by day, not her bed (the bed has its own mark)?
export function known_keeps(game, cell, at) {
  const id = (at / DAY_PART_N) | 0;
  if (game.her.keep_cell[id] !== cell || game.night.home[id] !== 0) return 0;
  const kind = game.her.keep_k[at];
  return kind !== HINT_NONE && kind !== HINT_BED ? 1 : 0;
}

// The tile (y * 256 + x) of the haunt in slot `at` of her page (id * DAY_PART_N + part).
export function known_keeps_tile(game, at) {
  return game.her.keep_y[at] * 256 + game.her.keep_x[at];
}

// The tile (y * 256 + x) of Loika `id`'s bed on her page.
export function known_bed_tile(game, id) {
  const at = id * DAY_PART_N + PART_NIGHT;
  return game.her.keep_y[at] * 256 + game.her.keep_x[at];
}

// The kinds he has seen in the place at `cell`, one bit a kind number: any creature in sight there, named or not.
export function known_kinds(game, cell) {
  return game.place[cell].kinds;
}

// The tile (y * 256 + x) Loika `id` was last seen on, in the cell she was last seen in: -1 when she was never seen or her pod went home.
export function known_sighting_tile(game, id) {
  return game.her.seen_cell[id] < 0 ? -1 : game.her.seen_tile[id];
}

// Was Loika `id` last seen today, or on an earlier day? Today is the world turn the game is on (the reference's only use of the turn,
// :6167 and :6839: a sighting does not age beyond that). 1 for today, 0 for an earlier day or for never.
export function known_sighting_today(game, id) {
  return game.her.seen_cell[id] >= 0 && game.her.seen_turn[id] === game.days ? 1 : 0;
}

// The kind of Loika `id` as the realm's list holds her, for her picture on the map: the first kind of the table where the game has no list
// (the place's baked Loikas, rules/spawn.mjs) or the list lacks her.
export function known_sighting_kind(game, id) {
  for (let i = 0; i < game.roster.count; i++) if (game.roster.id[i] === id) return game.roster.sp[i];
  return 0;
}

// Are the tracks the Probe read in the place at `cell` shown on the map: the reading is of this turn or the one before, one of its kinds
// is not yet known to the Station, the place is not explored and the cell is not inside the fog bank (the reference's :5117 and :5126 to
// :5128; the weather's record gives the bank, state/weather.mjs weather_in_bank).
export function known_tracks_shown(game, cell) {
  const place = game.place[cell];
  if (place.tracks === 0 || game.days - place.tracks_turn > 1 || place.walked === 1) return 0;
  if (weather_in_bank(game.weather, game.acts, cell) !== 0) return 0;
  for (let sp = 0; sp < SP_N; sp++) {
    if (((place.tracks >>> sp) & 1) === 1 && dock_known_has(game.dock, sp) === 0) return 1;
  }
  return 0;
}

// How many fruit he has seen in the place at `cell` and not taken.
export function known_fruit(game, cell) {
  return game.place[cell].fruit_known;
}

// Has he seen the place at `cell`: been in it, or lifted a tile of it?
export function known_place_seen(game, cell) {
  const place = game.place[cell];
  if (place.entered === 1) return 1;
  for (let ty = 0; ty < MAPFILE_TILES_H; ty++) if (place.seen[ty] !== 0) return 1;
  return 0;
}

// Was the place at `cell` last seen today: the world turn it was last lifted or he was last in it is the game's own?
export function known_place_today(game, cell) {
  return game.place[cell].seen_day === game.days ? 1 : 0;
}

// Does the trodden line cross the place at `cell`: has he stepped on a tile of it this expedition?
export function known_place_trodden(game, cell) {
  const place = game.place[cell];
  for (let ty = 0; ty < MAPFILE_TILES_H; ty++) if (place.trod[ty] !== 0) return 1;
  return 0;
}

// Has he stepped on tile (tx, ty) of the place at `cell` this expedition?
export function known_trodden(game, cell, tx, ty) {
  return (game.place[cell].trod[ty] >>> tx) & 1;
}
