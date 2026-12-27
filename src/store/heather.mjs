// The Hills' heather, made when a place of a Hills land is loaded and laid into the place's decals: nothing of it is baked, stored or
// fetched. The same land and place give the same heather on every device and every visit: the drifts and the clumps are the land
// maker's hash of the realm's seed at the tile's place in the realm's atlas (data/hash-pos.mjs). Where heather may stand is read from the
// place itself: open turf is what the ground picture paints turf (data/ground-tiles.mjs), where no prop stands and none of a prop's
// picture reaches, and not on steep rock or beside a rim of raised land. A clump stands only where its whole picture lies on open turf.
// It is turf to every rule: the level (the print rule's tiles, store/level.mjs) is made before the heather is laid.
import { hash_pos, hash_share } from '../data/hash-pos.mjs';
import {
  HEATHER_COVER, HEATHER_COL_PX, HEATHER_ROW_PX, HEATHER_DRIFT_MIN, HEATHER_DRIFT_MAX, HEATHER_TAG, HEATHER_SPRITES, HEATHER_RANK,
} from '../data/heather.mjs';
import { GROUND_TILES, GROUND_MASK, GROUND_TURF, GROUND_SCREE } from '../data/ground-tiles.mjs';
import { PLACE_W, PLACE_H } from '../data/place-file.mjs';
import { MAP_W, MAP_H } from '../data/expedition.mjs';
import { ATLAS_W } from '../data/map.mjs';
import { TILE, APRON } from '../data/walk.mjs';
import { FAM_SWEEPS, SPRITE_FLAG_HOLLOW } from '../data/creatures.mjs';

const PIC_W = PLACE_W + 2 * APRON;           // the place's picture in tiles
const PIC_H = PLACE_H + 2 * APRON;
const POINTS_W = PIC_W + 1;                  // the ground's grid points
const POINTS_H = PIC_H + 1;
const WIN_W = PIC_W + 2;                     // the picture's tiles and one tile round them
const WIN_H = PIC_H + 2;
const EMPTY = 65535;
const HEATHER_MAX = 16384;                   // the clumps one place may hold: the densest Hills place of the seeds holds about 8,000
const WALL_MAX = 1024;
const DRIFT_ODDS = HEATHER_COVER * TILE * TILE / (HEATHER_ROW_PX * HEATHER_COL_PX * (HEATHER_DRIFT_MIN + HEATHER_DRIFT_MAX) / 2);
const RANK = new Uint8Array(256);            // the place of a clump's word in the alphabet, by sprite
HEATHER_SPRITES.forEach((sprite, i) => { RANK[sprite] = HEATHER_RANK[i]; });

// The made lists, kept between places: a clump's sprite and its foot in the place's picture, and the order of the clumps, each
// packed with its number into one.
const made = { count: 0, kind: new Uint8Array(HEATHER_MAX), across: new Int16Array(HEATHER_MAX), down: new Int16Array(HEATHER_MAX) };
const order = new Float64Array(HEATHER_MAX);
const open = new Uint8Array(PIC_W * PIC_H);                  // 1 on a picture tile where heather may stand
const turf = new Uint8Array(POINTS_W * POINTS_H);            // at each point, the bit of each of its four cells the ground paints turf
const base = new Uint8Array(POINTS_W * POINTS_H);            // at each point, what the first ground layer paints: 1 turf, 2 scree
// the drifts that reach a tile
const drift = { count: 0, at: new Float64Array(9), down: new Float64Array(9), reach2: new Float64Array(9) };
const own = { has: new Uint8Array(WIN_W * WIN_H), at: new Float64Array(WIN_W * WIN_H), down: new Float64Array(WIN_W * WIN_H),
  reach2: new Float64Array(WIN_W * WIN_H) };                 // the drift each realm tile of the window carries, once
// The props' pictures, and the walls on each tile they reach (a list of wall numbers a tile).
const wall = { count: 0, left: new Int32Array(WALL_MAX), top: new Int32Array(WALL_MAX), wide: new Int32Array(WALL_MAX),
  high: new Int32Array(WALL_MAX), head: new Int16Array(PIC_W * PIC_H), next: new Int16Array(WALL_MAX * 16),
  item: new Int16Array(WALL_MAX * 16), links: 0 };

// What the ground layers of the place paint at each point: turf as bits of the cells round the point, and the first layer's base.
function ground_read(place) {
  const count = POINTS_W * POINTS_H;
  for (let point = 0; point < count; point++) {
    const first = GROUND_TILES[place.layer[point]];
    base[point] = (first & GROUND_TURF) !== 0 ? 1 : (first & GROUND_SCREE) !== 0 ? 2 : 0;
    let bits = (first & GROUND_TURF) !== 0 ? GROUND_MASK : 0;
    for (let layer = 1; layer < place.layer_n; layer++) {
      const tile = place.layer[layer * count + point];
      if (tile === EMPTY) continue;
      const paint = GROUND_TILES[tile];
      bits = (paint & GROUND_TURF) !== 0 ? bits | (paint & GROUND_MASK) : bits & ~(paint & GROUND_MASK);
    }
    turf[point] = bits;
  }
}

// Is the picture tile (tx, ty) turf all over: the four points' bits for it set.
function turf_cell(tx, ty) {
  const at = ty * POINTS_W + tx;
  return (turf[at] & 1) !== 0 && (turf[at + 1] & 2) !== 0 && (turf[at + POINTS_W] & 4) !== 0 && (turf[at + POINTS_W + 1] & 8) !== 0;
}

// Is the raised picture tile (tx, ty) turf on top: a point under it paints turf and none paints scree.
function top_turf(tx, ty) {
  const at = ty * POINTS_W + tx;
  const turfs = (base[at] === 1) + (base[at + 1] === 1) + (base[at + POINTS_W] === 1) + (base[at + POINTS_W + 1] === 1);
  const screes = (base[at] === 2) + (base[at + 1] === 2) + (base[at + POINTS_W] === 2) + (base[at + POINTS_W + 1] === 2);
  return turfs > 0 && screes === 0;
}

// Does the tile (gx, gy) of the walk grid, or a tile round it, bound steep rock or a step between raised and low land?
function rim_near(place, gx, gy) {
  const here = place.raised[gy * place.width + gx];
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const across = gx + dx, down = gy + dy;
      if (across < 0 || down < 0 || across >= place.width || down >= place.height) continue;
      if (place.steep[down * place.width + across] !== 0 || place.raised[down * place.width + across] !== here) return true;
    }
  }
  return false;
}

// May heather stand on the picture tile (tx, ty) as the ground and the grid say: turf all over (a raised tile: turf on top), and neither
// steep nor beside steep rock or a rim.
function open_tile(place, tx, ty) {
  const gx = tx - APRON, gy = ty - APRON;
  if (gx < 0 || gy < 0 || gx >= place.width || gy >= place.height) return turf_cell(tx, ty);
  if (place.steep[gy * place.width + gx] !== 0 || rim_near(place, gx, gy)) return false;
  return place.raised[gy * place.width + gx] !== 0 ? top_turf(tx, ty) : turf_cell(tx, ty);
}

function open_read(place) {
  for (let ty = 0; ty < PIC_H; ty++) {
    for (let tx = 0; tx < PIC_W; tx++) open[ty * PIC_W + tx] = open_tile(place, tx, ty) ? 1 : 0;
  }
}

// The walls on each tile a prop's picture reaches.
function wall_tiles(number) {
  const left = wall.left[number], top = wall.top[number];
  const tx0 = Math.max(0, Math.floor(left / TILE)), tx1 = Math.min(PIC_W - 1, Math.floor((left + wall.wide[number] - 1) / TILE));
  const ty0 = Math.max(0, Math.floor(top / TILE)), ty1 = Math.min(PIC_H - 1, Math.floor((top + wall.high[number] - 1) / TILE));
  for (let ty = ty0; ty <= ty1; ty++) {
    for (let tx = tx0; tx <= tx1 && wall.links < wall.item.length; tx++) {
      wall.item[wall.links] = number;
      wall.next[wall.links] = wall.head[ty * PIC_W + tx];
      wall.head[ty * PIC_W + tx] = wall.links++;
    }
  }
}

// Shuts the picture tile (tx, ty) when it is on the picture.
function shut(tx, ty) {
  if (tx >= 0 && ty >= 0 && tx < PIC_W && ty < PIC_H) open[ty * PIC_W + tx] = 0;
}

// The tiles a prop stands on: its own, and for a hollow trunk the two each side and the three above; tall grass stands on none.
function foot_close(tiles, kind, tx, ty) {
  if (tiles.sprite_fam[kind] === FAM_SWEEPS) return;
  if ((tiles.sprite_flag[kind] & SPRITE_FLAG_HOLLOW) === 0) {
    shut(tx, ty);
    return;
  }
  for (let dx = -2; dx <= 2; dx++) shut(tx + dx, ty);
  for (let dx = -1; dx <= 1; dx++) shut(tx + dx, ty - 1);
}

// The tiles props stand on are not open; the pictures of the props are kept as walls.
function props_read(place, tiles) {
  wall.count = 0;
  wall.links = 0;
  wall.head.fill(-1);
  for (let i = 0; i < place.prop_n; i++) {
    const kind = place.prop_kind[i];
    if (wall.count < WALL_MAX) {
      wall.left[wall.count] = place.prop_x[i] - tiles.sprite_ax[kind];
      wall.top[wall.count] = place.prop_y[i] - tiles.sprite_ay[kind];
      wall.wide[wall.count] = tiles.sprite_w[kind];
      wall.high[wall.count] = tiles.sprite_h[kind];
      wall_tiles(wall.count++);
    }
    foot_close(tiles, kind, Math.floor(place.prop_x[i] / TILE), Math.floor(place.prop_y[i] / TILE));
  }
}

// Is the tile (tx, ty) of the picture open; off the picture, as the nearest tile of it is (the picture's edge goes on in the next place).
function open_at(tx, ty) {
  return open[Math.min(PIC_H - 1, Math.max(0, ty)) * PIC_W + Math.min(PIC_W - 1, Math.max(0, tx))] === 1;
}

// The drift of each realm tile of the window (the picture's tiles and one tile round them): whether the tile carries one, where its centre
// is and the square of its radius.
function drifts_own(seed, origin) {
  const span = HEATHER_DRIFT_MAX - HEATHER_DRIFT_MIN;
  for (let wy = 0; wy < WIN_H; wy++) {
    for (let wx = 0; wx < WIN_W; wx++) {
      const across = origin.across + wx - 1, down = origin.down + wy - 1, at = wy * WIN_W + wx;
      own.has[at] = hash_share(seed, HEATHER_TAG.DRIFT, across, down, 1) < DRIFT_ODDS ? 1 : 0;
      if (own.has[at] === 0) continue;
      own.at[at] = (across + hash_share(seed, HEATHER_TAG.DRIFT_ACROSS, across, down, 0)) * TILE;
      own.down[at] = (down + hash_share(seed, HEATHER_TAG.DRIFT_DOWN, across, down, 0)) * TILE;
      const count = HEATHER_DRIFT_MIN + span * hash_share(seed, HEATHER_TAG.RADIUS, across, down, 0);
      own.reach2[at] = count * HEATHER_ROW_PX * HEATHER_COL_PX / Math.PI;
    }
  }
}

// The drifts of the 3 x 3 squares round the picture tile (tx, ty) that reach the realm tile (wx, wy), into `drift`.
function drifts_near(tx, ty, wx, wy) {
  drift.count = 0;
  for (let row = ty; row <= ty + 2; row++) {
    for (let col = tx; col <= tx + 2; col++) {
      const at = row * WIN_W + col;
      if (own.has[at] === 0) continue;
      const near_across = Math.max(wx * TILE - own.at[at], 0, own.at[at] - wx * TILE - TILE);
      const near_down = Math.max(wy * TILE - own.down[at], 0, own.down[at] - wy * TILE - TILE);
      if (near_across * near_across + near_down * near_down >= own.reach2[at]) continue;
      drift.at[drift.count] = own.at[at];
      drift.down[drift.count] = own.down[at];
      drift.reach2[drift.count++] = own.reach2[at];
    }
  }
}

// Is the clump at (px, py) under a drift (a node at a drift's edge is kept when `edge_kept`)?
function in_drift(px, py, edge_kept) {
  for (let each = 0; each < drift.count; each++) {
    const dist2 = (px - drift.at[each]) * (px - drift.at[each]) + (py - drift.down[each]) * (py - drift.down[each]);
    if (dist2 < drift.reach2[each] && (dist2 < 0.5 * drift.reach2[each] || edge_kept)) return true;
  }
  return false;
}

// Does a wall (a prop's picture) meet the box? Only the walls on the tiles the box reaches are asked.
function wall_hit(left, top, wide, high) {
  for (let ty = Math.max(0, Math.floor(top / TILE)); ty <= Math.min(PIC_H - 1, Math.floor((top + high - 1) / TILE)); ty++) {
    for (let tx = Math.max(0, Math.floor(left / TILE)); tx <= Math.min(PIC_W - 1, Math.floor((left + wide - 1) / TILE)); tx++) {
      for (let at = wall.head[ty * PIC_W + tx]; at >= 0; at = wall.next[at]) {
        const near = wall.item[at];
        if (left < wall.left[near] + wall.wide[near] && wall.left[near] < left + wide && top < wall.top[near] + wall.high[near] &&
            wall.top[near] < top + high) return true;
      }
    }
  }
  return false;
}

// Does the whole picture of a clump (sprite `kind`, foot at (px, py) of the place's picture) lie on open tiles and clear of every prop's?
function fits(tiles, kind, px, py) {
  const left = px - tiles.sprite_ax[kind], top = py - tiles.sprite_ay[kind], wide = tiles.sprite_w[kind], high = tiles.sprite_h[kind];
  for (let ty = Math.floor(top / TILE); ty <= Math.floor((top + high - 1) / TILE); ty++) {
    for (let tx = Math.floor(left / TILE); tx <= Math.floor((left + wide - 1) / TILE); tx++) if (!open_at(tx, ty)) return false;
  }
  return !wall_hit(left, top, wide, high);
}

// The clumps of the realm tile (wx, wy): the lattice nodes whose feet lie in it and that are under a drift. `origin` is the realm tile of
// the picture's first tile; the clump's foot is put in the picture's pixels.
function tile_make(tiles, seed, wx, wy, origin) {
  for (let row = Math.ceil((wy * TILE - 4) / HEATHER_ROW_PX); row * HEATHER_ROW_PX + 4 < wy * TILE + TILE; row++) {
    const shift = (row & 1) * (HEATHER_COL_PX / 2) + HEATHER_COL_PX / 2;
    for (let col = Math.ceil((wx * TILE - shift) / HEATHER_COL_PX); col * HEATHER_COL_PX + shift < wx * TILE + TILE; col++) {
      const px = col * HEATHER_COL_PX + shift + (hash_pos(seed, HEATHER_TAG.ACROSS, col, row, 0) % 5) - 2;
      const py = row * HEATHER_ROW_PX + 4 + (hash_pos(seed, HEATHER_TAG.DOWN, col, row, 0) % 5) - 2;
      if (Math.floor(px / TILE) !== wx || Math.floor(py / TILE) !== wy) continue;
      if (!in_drift(px, py, hash_share(seed, HEATHER_TAG.EDGE, col, row, 0) < 0.6)) continue;
      const kind = HEATHER_SPRITES[hash_pos(seed, HEATHER_TAG.KIND, col, row, 0) % HEATHER_SPRITES.length];
      const across = px - origin.across * TILE, down = py - origin.down * TILE;
      if (!fits(tiles, kind, across, down) || made.count >= HEATHER_MAX) continue;
      made.kind[made.count] = kind;
      made.across[made.count] = across;
      made.down[made.count++] = down;
    }
  }
}

// The clumps in the order of the place's decals (down, then across, then the pictures' order): each packed with its number into one number,
// so the sort is the numbers' own.
function sort_made() {
  for (let i = 0; i < made.count; i++) order[i] = (((made.down[i] * 2048 + made.across[i]) * 8 + RANK[made.kind[i]]) * HEATHER_MAX) + i;
  order.subarray(0, made.count).sort();
}

// Lays the made clumps among the place's decals (the lists are in the same order), into new lists of the place.
function lay_in(place) {
  sort_made();
  const total = place.decal_n + made.count;
  const across = new Int16Array(total), down = new Int16Array(total), kind = new Uint8Array(total);
  let old = 0, next = 0;
  for (let i = 0; i < total; i++) {
    const clump = next < made.count ? order[next] % HEATHER_MAX : 0;
    const take_old = next >= made.count || (old < place.decal_n && (place.decal_y[old] < made.down[clump] ||
      (place.decal_y[old] === made.down[clump] && place.decal_x[old] <= made.across[clump])));
    if (take_old) {
      across[i] = place.decal_x[old];
      down[i] = place.decal_y[old];
      kind[i] = place.decal_kind[old++];
    } else {
      across[i] = made.across[clump];
      down[i] = made.down[clump];
      kind[i] = made.kind[clump];
      next++;
    }
  }
  place.decal_n = total;
  place.decal_x = across;
  place.decal_y = down;
  place.decal_kind = kind;
}

// Is the picture tile (tx, ty) on the outer ring of a land's edge cell, where the next land's tiles are: no heather of this land's there.
function on_land_edge(cell_x, cell_y, tx, ty) {
  return (cell_x === 0 && tx === 0) || (cell_x === MAP_W - 1 && tx === PIC_W - 1) || (cell_y === 0 && ty === 0) ||
    (cell_y === MAP_H - 1 && ty === PIC_H - 1);
}

// Makes the heather of `place`, a place of the land at atlas slot `slot` of the realm of `seed`, and lays it among the place's decals.
// tiles: the tile set (store/tiles.mjs). Returns how many clumps it made.
export function heather_add(place, tiles, seed, slot) {
  const cell_x = place.cell % MAP_W, cell_y = (place.cell / MAP_W) | 0;
  const origin = { across: ((slot % ATLAS_W) * MAP_W + cell_x) * PLACE_W - APRON,
    down: (((slot / ATLAS_W) | 0) * MAP_H + cell_y) * PLACE_H - APRON };
  made.count = 0;
  ground_read(place);
  open_read(place);
  props_read(place, tiles);
  drifts_own(seed, origin);
  for (let ty = 0; ty < PIC_H; ty++) {
    for (let tx = 0; tx < PIC_W; tx++) {
      if (open[ty * PIC_W + tx] === 0 || on_land_edge(cell_x, cell_y, tx, ty)) continue;
      drifts_near(tx, ty, origin.across + tx, origin.down + ty);
      if (drift.count > 0) tile_make(tiles, seed, origin.across + tx, origin.down + ty, origin);
    }
  }
  if (made.count > 0) lay_in(place);
  return made.count;
}
