// Where a step across a place's edge puts him: the tile the grids give (edge_landing) when nothing stands on it, else the reference's
// entryPoint search: the walkable tile nothing stands on and no crown hangs over, on the ground the way in leads to, nearest the tile
// across (the row or column he left on, clamped to the place), first along the edge crossed and then anywhere, ties to the lower tile
// index. What stands on a tile is the one query (stand_on) as the reference's occupant reads it: a Loika not hiding, a set piece, a pod, a
// slab and what it left, a fruit; the explorer himself never counts. Reads state/ and the level record, writes nothing.
import { DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT } from '../data/walk.mjs';
import { level_feat_at } from '../state/level.mjs';
import { stand_on, STAND_PIECE, STAND_LOIKA_OUT, STAND_POD, STAND_SLAB, STAND_LEFT, STAND_FRUIT } from './stand.mjs';

const TAKEN = STAND_PIECE | STAND_LOIKA_OUT | STAND_POD | STAND_SLAB | STAND_LEFT | STAND_FRUIT;
// Added to the distance of a tile with a crown over it: more than any distance on a 256-wide grid, so a clear tile always comes first.
const UNCLEAR = 1 << 20;
const COMP_SIDE_OF_DIR = [1, 0, 3, 2];   // the way in by a step up is the south side's ground (grid.comp_side: north, south, west, east)

function clamp(k, limit) {
  return k < 0 ? 0 : k >= limit ? limit - 1 : k;
}

// Is tile (x, y) of the place `lv` taken, for a way in?
function landing_taken(game, lv, x, y) {
  return (stand_on(game, lv, x, y, -1) & TAKEN) !== 0 || level_feat_at(lv, x, y) >= 0;
}

// Whether a way in may land on tile (x, y): ground he can reach, on the ground `want` (0: any; -1: any, reached or not: only among the
// tiles of a walk back), with nothing standing on it (the reference asks that when the place is live, not as a guess).
function landing_fits(game, lv, x, y, want) {
  const grid = lv.grid;
  const i = y * grid.width + x;
  if (AIM.joined !== null && AIM.joined[i] === 0) return false;
  return (want < 0 || grid.reach[i]) && (want <= 0 || grid.comp[i] === want) && !landing_taken(game, lv, x, y);
}

// What a search aims at: the tile in doubled coordinates (so the middle of a side counts), the ground wanted (0: any), whether it keeps
// to the target's row or column, and the tiles it keeps to (null: any).
const KEEP_ANY = 0;
const KEEP_ROW = 1;
const KEEP_COLUMN = 2;
const AIM = { x2: 0, y2: 0, want: 0, keep: KEEP_ANY, joined: null };

function aim_set(x2, y2, want, keep, joined = null) {
  AIM.x2 = x2;
  AIM.y2 = y2;
  AIM.want = want;
  AIM.keep = keep;
  AIM.joined = joined;
}

// How far tile (x, y) is from the aim (squared, in doubled coordinates; a tile with a crown over it is UNCLEAR more), or -1 when it does
// not fit or leaves the row or column the aim keeps to.
function landing_key(game, lv, x, y) {
  if (!landing_fits(game, lv, x, y, AIM.want)) return -1;
  if ((AIM.keep === KEEP_ROW && 2 * y !== AIM.y2) || (AIM.keep === KEEP_COLUMN && 2 * x !== AIM.x2)) return -1;
  const unclear = lv.grid.clear[y * lv.grid.width + x] ? 0 : UNCLEAR;
  return (2 * x - AIM.x2) * (2 * x - AIM.x2) + (2 * y - AIM.y2) * (2 * y - AIM.y2) + unclear;
}

// The one search (the reference's entryPoint loop): the tile nearest the aim that fits, a tile with no crown over it before any other
// (UNCLEAR). Ties go to the lower tile index. Returns y * 256 + x or -1.
function search(game, lv) {
  let best = -1;
  let best_key = 1 << 30;
  for (let y = 0; y < lv.grid.height; y++) {
    for (let x = 0; x < lv.grid.width; x++) {
      const key = landing_key(game, lv, x, y);
      if (key >= 0 && key < best_key) { best_key = key; best = y * 256 + x; }
    }
  }
  return best;
}

// The landing of a crossing toward dir into `lv`: `land` is the tile the grids give (y * 256 + x), `along` the row or column he left on.
// Returns y * 256 + x.
export function landing_of(game, lv, dir, land, along) {
  if (!landing_taken(game, lv, land & 255, land >> 8)) return land;
  const grid = lv.grid;
  const tx = dir === DIR_RIGHT ? 0 : dir === DIR_LEFT ? grid.width - 1 : clamp(along, grid.width);
  const ty = dir === DIR_DOWN ? 0 : dir === DIR_UP ? grid.height - 1 : clamp(along, grid.height);
  const want = grid.comp_side[COMP_SIDE_OF_DIR[dir]];
  const crossing_up_or_down = dir === DIR_UP || dir === DIR_DOWN;
  aim_set(2 * tx, 2 * ty, want, crossing_up_or_down ? KEEP_ROW : KEEP_COLUMN);
  let at = search(game, lv);
  if (at < 0) {
    aim_set(2 * tx, 2 * ty, want, KEEP_ANY);
    at = search(game, lv);
  }
  return at >= 0 ? at : grid.spawn_y * 256 + grid.spawn_x;
}

// The way in from the map (or a first one) toward dir, dir -1 when there was no side: nearest the middle of the side he came by (the foot
// of the place when there was none, on the place's main ground: the ground of its spawn tile, as the reference's entryPoint asks mainComp).
// The reference's ensureLive asks entryPoint for it with the place live and nothing guessed, so a tile
// something stands on is refused, as for a crossing (a guess, asked before the place is live, would not refuse: no caller here guesses).
// Returns y * 256 + x.
// With `joined` (the place's array of rules/joined.mjs, or null when none is asked) he keeps to the tiles from which a walk leads back to
// the flag's place: the middle of the side among them, else the joined tile nearest it on any ground; where no tile joins, as without.
export function landing_entry(game, lv, dir, joined = null) {
  const grid = lv.grid;
  const want = dir >= 0 ? grid.comp_side[COMP_SIDE_OF_DIR[dir]] : grid.comp[grid.spawn_y * grid.width + grid.spawn_x];
  let at = entry_joined(game, lv, dir, want, joined);
  if (at < 0) at = entry_search(game, lv, dir, want, null);
  return at >= 0 ? at : lv.grid.spawn_y * 256 + lv.grid.spawn_x;
}

// The tile nearest the middle of the side on the ground `want` that fits, among the tiles of `joined` when it is given; -1 for none.
function entry_search(game, lv, dir, want, joined) {
  const grid = lv.grid;
  const x2 = dir === DIR_RIGHT ? 0 : dir === DIR_LEFT ? 2 * (grid.width - 1) : grid.width;
  const y2 = dir === DIR_DOWN ? 0 : dir === DIR_UP ? 2 * (grid.height - 1) : dir >= 0 ? grid.height : 2 * (grid.height - 3);
  aim_set(x2, y2, want, KEEP_ANY, joined);
  return search(game, lv);
}

// The joined tile nearest the middle of the side: on the side's ground first, then on any reached ground, then on any ground at all (a
// pocket cut off from the rest of the place that a walk leaves by); -1 when none joins or none is asked.
function entry_joined(game, lv, dir, want, joined) {
  if (joined === null) return -1;
  let at = entry_search(game, lv, dir, want, joined);
  if (at < 0 && want !== 0) at = entry_search(game, lv, dir, 0, joined);
  return at < 0 ? entry_search(game, lv, dir, -1, joined) : at;
}
