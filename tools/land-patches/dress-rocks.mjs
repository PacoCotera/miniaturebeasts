// The rock field of a dressed patch: the landmark spot, the groups of boulders and the wind pines.
// dress-paint.mjs calls them in this order.
import { spr_of, blit_rle } from '../../src/render/blit.mjs';
import { TILE } from '../../src/data/walk.mjs';
import { PATCH_COLS, PATCH_ROWS, hash } from './dress-field.mjs';
import { tile_at, inner_tiles, foot, is_free, take, block } from './dress-state.mjs';
import { BOULDER, ROCK_TURF, HEATHER, THORN, kind_of } from './dress-pieces.mjs';

const WET = 'sdeh';

// the nine tiles round (tx, ty) hold no water and no edge of the patch
function dry(dress, tx, ty) {
  for (let j = -1; j <= 1; j++) {
    for (let i = -1; i <= 1; i++) {
      const letter = dress.rows[ty + j]?.[tx + i];
      if (letter === undefined || WET.includes(letter)) return false;
    }
  }
  return true;
}

// the cells in an order that only the hash decides
function by_hash(dress, cells, tag) {
  return cells.sort(([ax, ay], [bx, by]) => hash(dress.salt, ax, ay, tag) - hash(dress.salt, bx, by, tag));
}

// ---- the landmark spot: the middle tile of 3 x 3 tiles of dry rock, at least 7 tiles from the patch's middle ----
function clear_rock_3(dress, name, tx, ty) {
  for (let j = -1; j <= 1; j++) {
    for (let i = -1; i <= 1; i++) {
      const open = tile_at(dress, tx + i, ty + j) === name && dress.rows[ty + j][tx + i] === 'r';
      if (!open || !dry(dress, tx + i, ty + j)) return false;
    }
  }
  return true;
}

export function landmark_spot(dress, name) {
  const cand = [];
  for (let ty = 2; ty < PATCH_ROWS - 2; ty++) {
    for (let tx = 2; tx < PATCH_COLS - 2; tx++) {
      if (Math.hypot(tx - PATCH_COLS / 2, ty - PATCH_ROWS / 2) >= 7 && clear_rock_3(dress, name, tx, ty)) cand.push([tx, ty]);
    }
  }
  by_hash(dress, cand, 120);
  if (!cand.length) return;
  dress.spot = cand[0];
  take(dress, [(dress.spot[0] - 1) * TILE, (dress.spot[1] - 1) * TILE, 3 * TILE, 3 * TILE]);
}

// ---- groups of three or four boulders that touch or overlap (within about 40 px), a turf and a shrub against them: five or six a
// patch at uneven distances, two against a grass edge; the rock between stays empty. A boulder blocks its tile. ----
function grass_beside(dress, tx, ty) {
  for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (dress.rows[ty + j]?.[tx + i] === 'g') return true;
  return false;
}

// no two centres nearer than 5 to 9 tiles (a different gap for each), so the distances are uneven; and 6 from the landmark spot
function is_far(dress, centres, [x, y]) {
  const apart = centres.every(([cx, cy], number) => Math.hypot(cx - x, cy - y) >= 5 + hash(dress.salt, cx, cy, 97 + number) * 4);
  return apart && (!dress.spot || Math.hypot(dress.spot[0] - x, dress.spot[1] - y) >= 6);
}

// the dry rock tiles a group may stand on, in the hash's order
function group_cells(dress, name) {
  const cand = [];
  for (let ty = 1; ty < PATCH_ROWS - 1; ty++) {
    for (let tx = 1; tx < PATCH_COLS - 1; tx++) {
      if (tile_at(dress, tx, ty) === name && dress.rows[ty][tx] !== 'x' && dry(dress, tx, ty)) cand.push([tx, ty]);
    }
  }
  return by_hash(dress, cand, 90);
}

// five or six centres: two against a grass edge first, then the rest
function group_centres(dress, name) {
  const cand = group_cells(dress, name), centres = [];
  const want = 5 + Math.floor(hash(dress.salt, 1, 1, 91) * 2);
  for (const cell of cand) if (centres.length < 2 && grass_beside(dress, ...cell) && is_far(dress, centres, cell)) centres.push(cell);
  for (const cell of cand) if (centres.length < want && is_far(dress, centres, cell)) centres.push(cell);
  return centres;
}

// the box a piece's foot would take at (x, y) on the rock, or null
function free_on(dress, name, kind, [x, y]) {
  const box = foot(spr_of(dress.set, kind), x, y);
  return is_free(dress, box, (letter) => letter === name) ? box : null;
}

// the numbers of one group: its centre cell, where it starts (x0, y0), how many boulders, the angle they start at, and `number`, its number
function group_spec(dress, [cx, cy], number) {
  const salt = dress.salt;
  return { cx, cy, number, x0: cx * TILE + TILE / 2, y0: cy * TILE + TILE / 2 + 6, count: 3 + Math.floor(hash(salt, cx, cy, 93) * 2),
    start: hash(salt, cx, cy, 98) * Math.PI * 2 };
}

// the boulder of try `step`: the first on the middle, the next ones 12 to 24 px from the middle, round it; null when it does not fit.
// have: how many boulders the group holds
function boulder_at(dress, name, spec, { step, have }) {
  const { cx, cy } = spec, salt = dress.salt;
  const ang = spec.start + step * 2.4, dist = have === 0 ? 0 : 12 + hash(salt, cx + step, cy, 99 + spec.number) * 12;
  const x = Math.round(spec.x0 + Math.cos(ang) * dist), y = Math.round(spec.y0 + Math.sin(ang) * dist * 0.6);
  const kind = kind_of(BOULDER, (have * 0.37 + hash(salt, cx, cy, 61 + step)) % 1, hash(salt, cx, cy, 62 + step));
  const tx = Math.floor(x / TILE), ty = Math.floor((y - 1) / TILE);
  if (tile_at(dress, tx, ty) !== name || dress.rows[ty][tx] === 'x') return null;
  const box = free_on(dress, name, kind, [x, y]);
  return box ? { entry: [kind, x, y, tx, ty], box } : null;
}

function boulders_of(dress, name, spec) {
  const group = [], boxes = [];
  for (let step = 0; step < spec.count * 4 && group.length < spec.count; step++) {
    const found = boulder_at(dress, name, spec, { step, have: group.length });
    if (!found) continue;
    group.push(found.entry);
    boxes.push(found.box);
  }
  return { group, boxes };
}

// a turf and a shrub against the group: first a rock turf, then heather or thorn
function lean_piece(dress, name, spec, { group, step }) {
  const { cx, cy } = spec, salt = dress.salt;
  const pieces = step === 0 ? ROCK_TURF : hash(salt, cx, cy, 95) < 0.5 ? HEATHER : THORN;
  const kind = kind_of(pieces, hash(salt, cx, cy, 96 + step), hash(salt, cx, cy, 101 + step));
  for (let turn = 0; turn < 12; turn++) {
    const [, gx, gy] = group[(step + turn) % group.length], ang = hash(salt, cx, cy, 110 + turn + step * 20) * Math.PI * 2;
    const x = Math.round(gx + Math.cos(ang) * 16), y = Math.round(gy + Math.sin(ang) * 10);
    const box = free_on(dress, name, kind, [x, y]);
    if (!box) continue;
    take(dress, box);
    const spr = spr_of(dress.set, kind);
    blit_rle(dress.decals, x - spr.ax, y - spr.ay, spr);
    return;
  }
}

function lay_group(dress, name, centre, number) {
  const spec = group_spec(dress, centre, number), { group, boxes } = boulders_of(dress, name, spec);
  if (group.length < 2) return;
  for (const box of boxes) take(dress, box);
  for (const [kind, x, y, tx, ty] of group) { dress.props.push([y, kind, x]); block(dress, tx, ty); }
  for (let step = 0; step < 2; step++) lean_piece(dress, name, spec, { group, step });
}

export function boulder_groups(dress, name) {
  for (const [number, centre] of group_centres(dress, name).entries()) lay_group(dress, name, centre, number);
}

// ---- wind pines: two or three, on rock, at the rock's edge or beside a boulder group, apart from each other and from the
// landmark spot ----
// grass or a bank two tiles off the rock
function rock_edge(dress, name, tx, ty) {
  for (let j = -2; j <= 2; j++) {
    for (let i = -2; i <= 2; i++) {
      const letter = dress.rows[ty + j]?.[tx + i];
      if (letter !== undefined && tile_at(dress, tx + i, ty + j) !== name && 'gh'.includes(letter)) return true;
    }
  }
  return false;
}

// the blocked tiles of rock: a boulder group stands there
function blocked_rock(dress, name) {
  const blocked = [];
  for (let ty = 0; ty < PATCH_ROWS; ty++) {
    for (let tx = 0; tx < PATCH_COLS; tx++) {
      if (dress.rows[ty][tx] === 'x' && tile_at(dress, tx, ty) === name) blocked.push([tx, ty]);
    }
  }
  return blocked;
}

// dry rock at the rock's edge or beside a boulder group (a blocked tile within 2.5)
function pine_spot(dress, name, blocked, [tx, ty]) {
  const rock = tile_at(dress, tx, ty) === name && dress.rows[ty][tx] === 'r' && dry(dress, tx, ty);
  if (!rock) return false;
  return rock_edge(dress, name, tx, ty) || blocked.some(([bx, by]) => Math.hypot(bx - tx, by - ty) <= 2.5);
}

function pine_cells(dress, name) {
  const blocked = blocked_rock(dress, name), cand = [];
  for (let ty = 3; ty < PATCH_ROWS - 1; ty++) {
    for (let tx = 2; tx < PATCH_COLS - 2; tx++) if (pine_spot(dress, name, blocked, [tx, ty])) cand.push([tx, ty]);
  }
  return by_hash(dress, cand, 130);
}

// apart from the pines laid (9 tiles) and from the landmark spot (5 tiles)
function pine_apart(dress, done, [tx, ty]) {
  const spot = dress.spot;
  return !(done.some(([px, py]) => Math.hypot(px - tx, py - ty) < 9) || (spot && Math.hypot(spot[0] - tx, spot[1] - ty) < 5));
}

export function wind_pines(dress, name) {
  const pine = dress.art['wind-pine'], want = 2 + Math.floor(hash(dress.salt, 2, 2, 131) * 2), done = [];
  for (const cell of pine_cells(dress, name)) {
    if (done.length >= want) break;
    if (!pine_apart(dress, done, cell)) continue;
    const [tx, ty] = cell, x = tx * TILE + TILE / 2, y = ty * TILE + TILE - 6, box = foot(pine, x, y);
    if (!is_free(dress, box, (letter) => letter === name)) continue;
    take(dress, box); dress.props.push([y, pine, x]); block(dress, tx, ty); done.push(cell);
  }
  dress.pines = done;
}

// ---- small standing stones and rock arches as scenery: one or two, on dry rock beside a pine or a boulder group ----
const NEAR = [1.5, 4];   // how far from a pine or a boulder group's blocked tile (tiles)
function beside_something(dress, name, blocked, [tx, ty]) {
  const near = ([bx, by]) => { const gap = Math.hypot(bx - tx, by - ty); return gap >= NEAR[0] && gap <= NEAR[1]; };
  return dress.pines.some(near) || blocked.some(near);
}

// the stone or the arch stands 9 tiles from another and 5 from the landmark spot
function scenery_apart(dress, done, [tx, ty]) {
  const spot = dress.spot;
  return !done.some(([px, py]) => Math.hypot(px - tx, py - ty) < 9) && !(spot && Math.hypot(spot[0] - tx, spot[1] - ty) < 5);
}

export function rock_scenery(dress, name) {
  const blocked = blocked_rock(dress, name), want = 1 + Math.floor(hash(dress.salt, 3, 3, 132) * 2), done = [];
  const on_rock = (tx, ty) => tile_at(dress, tx, ty) === name && dress.rows[ty][tx] === 'r' && dry(dress, tx, ty);
  const cand = inner_tiles((tx, ty) => on_rock(tx, ty) && beside_something(dress, name, blocked, [tx, ty]));
  for (const cell of by_hash(dress, cand, 133)) {
    if (done.length >= want) break;
    if (!scenery_apart(dress, done, cell)) continue;
    const [tx, ty] = cell, arch = (done.length + Math.floor(hash(dress.salt, 4, 4, 134) * 2)) % 2 !== 0;
    const piece = dress.art[arch ? 'rock-arch' : 'standing-stone'];
    const x = tx * TILE + TILE / 2, y = ty * TILE + TILE - 6, box = foot(piece, x, y);
    if (!is_free(dress, box, (ground, letter) => ground === name && letter === 'r')) continue;
    take(dress, box); dress.props.push([y, piece, x]); block(dress, tx, ty); done.push(cell);
  }
}
