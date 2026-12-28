// The land's own kind meets him where he comes down. He crosses into the Hills or the Tallwood (`land`) from another land
// (rules/expedition.mjs cross_step, after the landing). When the place holds the land's own kind (the first of its row in
// data/home-kinds.mjs OPEN_KINDS: the Untuva, the Tuliko) and none of hers stands on ground he can walk to from where he
// stands, within MEET_NEAR tiles of him, the nearest of hers is put on such ground, MEET_FROM or more tiles from him, in his
// sight and on the screen when a tile there fits. The others stay. Her places for the parts of day are not changed: she
// walks back to them as any wild one does.
import { cheb } from './cheb.mjs';
import { DIR_COUNT, DIR_DX, DIR_DY, WHY_OPEN } from '../data/walk.mjs';
import { LANDK_HILLS } from '../data/map.mjs';
import { OPEN_KINDS } from '../data/home-kinds.mjs';
import { walk_check } from '../state/edge.mjs';
import { game_here } from '../state/game.mjs';
import { game_cr_slide } from '../state/creature-turn.mjs';
import { sight_reaches } from './sight.mjs';
import { STAND_PIECE, STAND_SET, STAND_PAWN, stand_on } from './stand.mjs';
import { spot_free, first_shown } from './spawn.mjs';

const MEET_NEAR = 12;
const MEET_FROM = 3;
const NOT_SEEN = 1 << 10;          // added to the key of a tile he cannot see from where he stands: a tile in his sight comes first

// The ground he can walk from his tile in this place (the game's own walk rules; no step across an edge): 1 a tile, 0 none. A crossing
// into another land is rare, so the walk takes its memory inside the call and keeps none standing.
function walked_fill(level, x, y) {
  const width = level.grid.width;
  const walked = new Uint8Array(width * level.grid.height);
  const walk_q = new Int16Array(width * level.grid.height);
  walked[y * width + x] = 1;
  walk_q[0] = y * width + x;
  let tail = 1;
  for (let head = 0; head < tail; head++) {
    const cx = walk_q[head] % width;
    const cy = (walk_q[head] / width) | 0;
    for (let dir = 0; dir < DIR_COUNT; dir++) {
      const at = (cy + DIR_DY[dir]) * width + cx + DIR_DX[dir];
      if (walk_check(level, cx, cy, dir) !== WHY_OPEN || walked[at] === 1) continue;
      walked[at] = 1;
      walk_q[tail++] = at;
    }
  }
  return walked;
}

function on_site(sites, x, y) {
  for (let k = 0; k < sites.count; k++) if (sites.x[k] === x && sites.y[k] === y) return true;
  return false;
}

// May she be put on tile (x, y): his ground, MEET_FROM or more from him, free, no bush, stone or site.
function meets_fits(game, level, walked, x, y) {
  if (cheb(x, y, game.x, game.y) < MEET_FROM || walked[y * level.grid.width + x] === 0 || spot_free(game, level, x, y) === 0) return false;
  return (stand_on(game, level, x, y, -1) & (STAND_PIECE | STAND_SET | STAND_PAWN)) === 0 && !on_site(level.cw.sites, x, y);
}

// The tile nearest him that fits, one in his sight and on the screen before any other, ties to the lower tile; -1 for none.
function meets_tile(game, level, walked) {
  const grid = level.grid;
  let best = -1;
  let best_key = 1 << 30;
  for (let y = Math.max(0, game.y - MEET_NEAR); y <= Math.min(grid.height - 1, game.y + MEET_NEAR); y++) {
    for (let x = Math.max(0, game.x - MEET_NEAR); x <= Math.min(grid.width - 1, game.x + MEET_NEAR); x++) {
      if (!meets_fits(game, level, walked, x, y)) continue;
      const shown = sight_reaches(game, x, y) === 1 && first_shown(game, level, x, y) === 1;
      const key = (shown ? 0 : NOT_SEEN) + cheb(x, y, game.x, game.y) * 4096 + y * 64 + x;
      if (key < best_key) { best_key = key; best = y * grid.width + x; }
    }
  }
  return best;
}

// Does one of the kind stand on his ground within MEET_NEAR? Else the nearest of them, or -1 when none is in the place.
function meets_nearest(game, level, walked, kind) {
  const place = game_here(game);
  let nearest = -1;
  let nearest_far = 1 << 30;
  for (let i = 0; i < place.cr_n; i++) {
    if (place.cr_sp[i] !== kind) continue;
    const far = cheb(place.cr_x[i], place.cr_y[i], game.x, game.y);
    if (far <= MEET_NEAR && walked[place.cr_y[i] * level.grid.width + place.cr_x[i]] === 1) return -2;
    if (far < nearest_far) { nearest_far = far; nearest = i; }
  }
  return nearest;
}

const OPEN_ROW = 4;                // the kinds of a land in OPEN_KINDS: a row of four, the Hills' first, then the Tallwood's

export function spawn_meets(game, level, land) {
  if (!level.cw || game.x < 0) return;
  const kind = OPEN_KINDS[(land - LANDK_HILLS) * OPEN_ROW];
  const walked = walked_fill(level, game.x, game.y);
  const nearest = meets_nearest(game, level, walked, kind);
  if (nearest < 0) return;
  const tile = meets_tile(game, level, walked);
  if (tile >= 0) game_cr_slide(game, nearest, tile % level.grid.width, (tile / level.grid.width) | 0, 0);
}
