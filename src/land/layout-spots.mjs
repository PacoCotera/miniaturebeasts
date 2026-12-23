// The layout's spots (reference: gen7/adapt7.mjs, finds to the decor's gap): where each find, bush, special, cup and strike mark stands.
// Everything the player can act on stands on a tile reachable on foot from the open ways
// in, outside the ring, and a bush or a mark also off every crown; a thing on a tile that fails moves to the nearest that passes (within
// PLACE_SEARCH tiles), or is not placed.
import { dice_start, dice_str, dice_int, dice_end, dice_draw_isi, dice_draw_isii, dice_draw_isiii } from '../rules/dice.mjs';
import { LAND_W, LAND_H, LAND_NP, T_BLOCK, T_ROCK, T_CLIFF, FEAT_KINDS, FIND_FEAT, PLACE_SEARCH } from './layout-k.mjs';
import { reach_next_to, reach_flood, reach_runs, pts_new, pts_add } from './layout-reach.mjs';

export function spots_used_add(c, i) {
  if (i >= 0 && i < LAND_NP) c.used[i] = 1;
}

export function spots_ok_at(c, x, y, bare) {
  if (x < 0 || y < 0 || x >= LAND_W || y >= LAND_H) return false;
  const i = y * LAND_W + x;
  return c.ground[i] === 1 && !c.ring[i] && !T_BLOCK[c.tiles[i]] && !c.used[i] && (!bare || c.clear[i] === 1);
}

// the first tile in rings of 0 (or r0) to PLACE_SEARCH round (x, y) that passes (and, with `walked`, is on the walk round the
// standing features); -1 when none does
function near_ok(c, x, y, r0, bare, walked) {
  for (let r = r0; r <= PLACE_SEARCH; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || !spots_ok_at(c, x + dx, y + dy, bare)) continue;
    if (walked && !walked[(y + dy) * LAND_W + x + dx]) continue;
    return (y + dy) * LAND_W + x + dx;
  }
  return -1;
}

// the nearest tile that passes, taken
export function spots_settle(c, x, y, bare) {
  const i = near_ok(c, x, y, 0, bare, null);
  if (i >= 0) c.used[i] = 1;
  return i;
}

function feat_count(c, k) {
  const n = c.count[FEAT_KINDS.indexOf(k)];
  c.count[FEAT_KINDS.indexOf(k)] += 1;
  return n;
}

// one find that stands: a pod is a slot (the world's pods take them), a pearl is an empty slot, the rest are the page's features
function find_feature(c, f, i, x, y, what) {
  const k = FIND_FEAT[what], q = dice_draw_isii(c.o.seed, 'slotx7', c.o.cell, i), e = { id: k + feat_count(c, k), kind: k, x, y };
  if (k === 'u') e.full = true;
  if (k === 'k') { e.ch = q % 100 < 10 ? 2 : 0; if (f.forced) e.ch = Math.max(e.ch, 0); }
  if (f.hollow != null) e.hollow = f.hollow;
  c.feats.push(e);
}

// a find nobody could stand beside is dropped; the tile is [x, y] in (c.fx, c.fy), or -1
function find_tile(c, f, what) {
  const x0 = f.x - 1, y0 = f.y - 1;
  c.fx = x0;
  c.fy = y0;
  if (f.what === 'pearl') return reach_next_to(c, x0, y0) ? 0 : -1;
  const i = spots_settle(c, x0, y0, what === 'fruit');
  if (i < 0) return -1;
  c.fx = i % LAND_W;
  c.fy = (i / LAND_W) | 0;
  return 0;
}

// a find that stands: noted, then a pod slot, a pearl's empty slot (nothing) or a feature
function find_keep(c, f, what, i) {
  c.finds.push({ x: c.fx, y: c.fy, what, i });
  if (what === 'pod') {
    const slot = { x: c.fx, y: c.fy, on: true, forced: !!f.forced };
    if (f.herd !== undefined) slot.herd = f.herd;
    c.podSlots.push(slot);
  } else if (f.what !== 'pearl') find_feature(c, f, i, c.fx, c.fy, what);
}

function find_inside(c) {
  return c.fx >= 0 && c.fy >= 0 && c.fx < LAND_W && c.fy < LAND_H;
}

export function spots_finds(c) {
  const list = c.ir.finds, lm = c.ir.landmarks[0];
  if (lm) spots_used_add(c, (lm.y - 1) * LAND_W + lm.x - 1);
  for (let i = 0; i < list.length; i++) {
    const f = list[i], what = f.kinds[0];
    if (find_tile(c, f, what) >= 0 && find_inside(c)) find_keep(c, f, what, i);
  }
}

// where a first walk stands: the clear tile of the main ground nearest (w/2, h-3); else the spawn point
function start_point(c) {
  let sd = 1e9;
  c.startX = -1;
  c.startY = -1;
  for (let y = 0; y < LAND_H; y++) for (let x = 0; x < LAND_W; x++) {
    const i = y * LAND_W + x;
    if (!c.reach[i] || !c.clear[i] || c.compId[i] !== c.mainComp) continue;
    const d = (x - LAND_W / 2) * (x - LAND_W / 2) + (y - (LAND_H - 3)) * (y - (LAND_H - 3));
    if (d < sd) { sd = d; c.startX = x; c.startY = y; }
  }
  if (c.startX < 0) { c.startX = c.spawnX; c.startY = c.spawnY; }
}

function bush_near_start(c) {
  for (let k = 0; k < c.feats.length; k++) {
    const f = c.feats[k];
    if (f.kind === 'b' && Math.abs(f.x - c.startX) + Math.abs(f.y - c.startY) <= 7) return true;
  }
  return false;
}

// the best-scoring tile three to six steps from the start that a bush may stand on, beside the walk; -1 when none
function bush_tile(c) {
  let best = -1, bsc = -1;
  for (let y = 0; y < LAND_H; y++) for (let x = 0; x < LAND_W; x++) {
    const d = Math.abs(x - c.startX) + Math.abs(y - c.startY);
    if (d < 3 || d > 6 || !spots_ok_at(c, x, y, true) || !reach_next_to(c, x, y)) continue;
    const sc = dice_draw_isiii(c.o.seed, 'firstbush7', c.o.cell, x, y);
    if (sc > bsc) { bsc = sc; best = y * LAND_W + x; }
  }
  return best;
}

// a place a first walk can start in (one of the region's spawn places) always holds a fruit bush within a few tiles of the way in, so a new
// player has fruit to bring to a Loika; nothing is added when a bush already stands there
export function spots_first_bush(c) {
  start_point(c);
  if (!c.o.spawns.includes(c.o.cell) || bush_near_start(c)) return;
  const at = bush_tile(c);
  if (at < 0) return;
  const bx = at % LAND_W, by = (at / LAND_W) | 0;
  c.used[by * LAND_W + bx] = 1;
  c.finds.push({ x: bx, y: by, what: 'fruit', i: -1 });
  c.feats.push({ id: 'b' + feat_count(c, 'b'), kind: 'b', x: bx, y: by });
}

// the hash of a special's tile: the seed, 'special7', the cell, the special's id, then the tile
function special_score(c, id, sx, sy) {
  let h = dice_int(dice_str(dice_int(dice_start(), c.o.seed), 'special7'), c.o.cell);
  h = dice_int(dice_int(dice_str(h, id), sx), sy);
  return dice_end(h);
}

function pod_at(c, x, y) {
  for (let k = 0; k < c.podSlots.length; k++) if (c.podSlots[k].x === x && c.podSlots[k].y === y) return true;
  return false;
}

function special_tile(c, id) {
  let best = -1, bs = -1;
  for (let i = 0; i < LAND_NP; i++) {
    const sx = i % LAND_W, sy = (i / LAND_W) | 0;
    if (!c.ground[i] || c.ring[i] || c.taken[i] || Math.abs(sx - c.spawnX) + Math.abs(sy - c.spawnY) < 6 || !reach_next_to(c, sx, sy) || pod_at(c, sx, sy)) continue;
    const sc = special_score(c, id, sx, sy);
    if (sc > bs) { bs = sc; best = i; }
  }
  return best;
}

// the burrow (the region's gate) and the deep stone: on reachable ground, far from the way in, by seed
export function spots_specials(c) {
  for (let k = 0; k < c.feats.length; k++) c.taken[c.feats[k].y * LAND_W + c.feats[k].x] = 1;
  const ids = [];
  if (c.o.cell === c.o.gate) ids.push('g');
  if (c.o.cell === c.o.deep) ids.push('d');
  for (let s = 0; s < ids.length; s++) {
    const best = special_tile(c, ids[s]);
    if (best < 0) continue;
    c.feats.push({ id: ids[s], kind: ids[s], x: best % LAND_W, y: (best / LAND_W) | 0 });
    c.taken[best] = 1;
  }
  for (let s = 0; s < ids.length; s++) {
    for (let k = 0; k < c.feats.length; k++) if (c.feats[k].id === ids[s]) { spots_used_add(c, c.feats[k].y * LAND_W + c.feats[k].x); break; }
  }
}

// a cup stands where the pawn can come to it: its tile or one beside it is on the walk round the standing features
function cup_came(c, walked, x, y) {
  const dx = [0, 1, -1, 0, 0], dy = [0, 0, 0, 1, -1];
  for (let k = 0; k < 5; k++) {
    const X = x + dx[k], Y = y + dy[k];
    if (X >= 0 && Y >= 0 && X < LAND_W && Y < LAND_H && walked[Y * LAND_W + X]) return true;
  }
  return false;
}

function cup_move(c, f, to) {
  const x = to % LAND_W, y = (to / LAND_W) | 0;
  for (let k = 0; k < c.finds.length; k++) {
    const q = c.finds[k];
    if (q.what === 'dew' && q.x === f.x && q.y === f.y) { q.x = x; q.y = y; break; }
  }
  f.x = x;
  f.y = y;
  c.used[to] = 1;
  c.taken[to] = 1;
}

// a cup that the walk round the standing features cannot come to (a hollow or a stone beside it can shut it in with the blocked ground)
// moves to the nearest tile that is on that walk
export function spots_cups(c) {
  const solid = new Uint8Array(LAND_NP), walked = new Uint8Array(LAND_NP);
  for (let k = 0; k < c.feats.length; k++) if (c.feats[k].kind !== 'u') solid[c.feats[k].y * LAND_W + c.feats[k].x] = 1;
  const runs = reach_runs(c, 0), pts = pts_new(runs.n + 1);
  for (let k = 0; k < runs.n; k++) if (!solid[runs.y[k] * LAND_W + runs.x[k]]) pts_add(pts, runs.x[k], runs.y[k]);
  reach_flood(c, walked, 1, pts, solid, -1, false);
  for (let k = 0; k < c.feats.length; k++) {
    const f = c.feats[k];
    if (f.kind !== 'u' || cup_came(c, walked, f.x, f.y)) continue;
    const to = near_ok(c, f.x, f.y, 1, false, walked);
    if (to >= 0) cup_move(c, f, to);
  }
}

// strike marks: ground decals, on open walkable ground off every crown, on a tile no find holds
export function spots_strikes(c) {
  const list = c.ir.strikes;
  for (let i = 0; i < list.length; i++) {
    const m = list[i], at = spots_settle(c, m.x - 1, m.y - 1, true);
    if (at >= 0) c.strikes.push({ id: 'm' + i, x: at % LAND_W, y: (at / LAND_W) | 0, age: m.age, glass: !!m.glass });
  }
}

// decor keeps a one-tile gap round a find (a pearl has none) and a strike mark, and none stands on the foot of one below
// it that its picture would cover
function in_gap(c, d) {
  const dx = Math.floor(d.x / 48) - 1, dy = Math.floor(d.y / 48) - 1;
  for (let k = 0; k < c.finds.length; k++) {
    const f = c.finds[k];
    if (f.what !== 'pearl' && Math.abs(dx - f.x) <= 1 && dy - f.y >= -1 && dy - f.y <= 2) return true;
  }
  for (let k = 0; k < c.strikes.length; k++) {
    const f = c.strikes[k];
    if (Math.abs(dx - f.x) <= 1 && dy - f.y >= -1 && dy - f.y <= 2) return true;
  }
  return false;
}

// the cliff's own pieces (faces, corners, ends, sides, fill, foot) are the rock, not decor: they stay whatever lies beside them
function is_cliff_piece(c, d) {
  const kind = String(c.rules.sprites[d.kind].kind);
  return kind.startsWith('cliff-') || kind.startsWith('way-up');
}

// the decals kept (c.decals) and the decor's own part of them (c.kept: the ones whose picture a fruit that falls must stay clear of)
export function spots_decals(c) {
  const all = c.place.decals;
  for (let k = 0; k < all.length; k++) {
    const gap = in_gap(c, all[k]);
    if (!gap) c.kept.push(all[k]);
    if (!gap || is_cliff_piece(c, all[k])) c.decals.push(all[k]);
  }
}

// Fruit bushes in the Cliffs. The reference's finds put a fruit bush only by a decor bush or a tree, which the Cliffs seldom grow, so
// the Azkon had almost nothing to eat there. A Cliffs place (o.cliffs, set by the baker for a land of the fells) that holds no bush
// gets, in CLIFF_BUSH_ODDS of 100, one to CLIFF_BUSH_MAX bushes by the rock.
// Nothing a game has kept moves: a place that has a bush keeps its bushes as they are (the Azkon's and the Untuva's stops are drawn from
// a place's bushes and saved nowhere), the new ones are laid after every other piece of the place (a slab keeps its place in the level's
// list, which the save writes it by), and a bush is kept by its id, which goes on from the place's last. The step runs after the strike
// marks, so the cups, marks and slab stand where they stood; the start's first bush is a bush too, so it keeps its place.
export const CLIFF_BUSH_ODDS = 50;   // in 100, of the Cliffs places with no bush: the one number of the amount
export const CLIFF_BUSH_MAX = 3;
const KEEP_OFF = 2;   // tiles a bush keeps from a way in, the start, a piece (an outpost's too) and a way up's bank
const KEEP_APART = 2;   // tiles between two new bushes
const ROCK_NEAR = 2;   // tiles a bush stands from the rock, when the place has a tile that passes by one

function has_bush(lay) {
  for (let k = 0; k < lay.feats.length; k++) if (lay.feats[k].kind === 'b') return true;
  return false;
}

function box_mark(off, x0, y0, x1, y1) {
  for (let y = Math.max(0, y0 - KEEP_OFF); y <= Math.min(LAND_H - 1, y1 + KEEP_OFF); y++) {
    for (let x = Math.max(0, x0 - KEEP_OFF); x <= Math.min(LAND_W - 1, x1 + KEEP_OFF); x++) off[y * LAND_W + x] = 1;
  }
}

// a way in's run of tiles on its side, KEEP_OFF round
function mark_way(off, op) {
  const from = op.from - 1, to = op.to - 1, edge = [0, LAND_H - 1, 0, LAND_W - 1][op.code];
  if (op.code < 2) box_mark(off, from, edge, to, edge);
  else box_mark(off, edge, from, edge, to);
}

// the tiles that keep a bush off: the ways in, the start and the spawn point, every piece and every way up's bank, KEEP_OFF round
function off_mark(lay) {
  const off = new Uint8Array(LAND_NP), banks = lay.ir.banks || [];
  for (let k = 0; k < lay.ops.length; k++) mark_way(off, lay.ops[k]);
  box_mark(off, lay.startX, lay.startY, lay.startX, lay.startY);
  box_mark(off, lay.spawnX, lay.spawnY, lay.spawnX, lay.spawnY);
  for (let k = 0; k < lay.pieces.length; k++) {
    const piece = lay.pieces[k];
    box_mark(off, piece.x, piece.y, piece.x + Math.max(0, piece.w - 1), piece.y);
  }
  for (let k = 0; k < banks.length; k++) box_mark(off, banks[k].x - 1, banks[k].y - 1, banks[k].x + banks[k].w - 2, banks[k].y + 3);
  return off;
}

function rock_near(lay, x, y) {
  for (let dy = -ROCK_NEAR; dy <= ROCK_NEAR; dy++) for (let dx = -ROCK_NEAR; dx <= ROCK_NEAR; dx++) {
    const tx = x + dx, ty = y + dy;
    if (tx < 0 || ty < 0 || tx >= LAND_W || ty >= LAND_H) continue;
    const tile = lay.tiles[ty * LAND_W + tx];
    if (tile === T_ROCK || tile === T_CLIFF) return true;
  }
  return false;
}

function apart(laid, x, y) {
  for (let k = 0; k < laid.length; k++) {
    if (Math.max(Math.abs((laid[k] % LAND_W) - x), Math.abs(((laid[k] / LAND_W) | 0) - y)) < KEEP_APART) return false;
  }
  return true;
}

// may a bush stand on tile i: one that passes, off the marked tiles, apart from the bushes laid, with a reachable tile beside it
function tile_ok(lay, off, laid, x, y) {
  return !off[y * LAND_W + x] && spots_ok_at(lay, x, y, true) && reach_next_to(lay, x, y) && apart(laid, x, y);
}

// the best tile for bush number `round` by its hashed score; one by the rock before any other; -1 when none passes
function best_tile(lay, off, round, laid) {
  let best = -1, bsc = -1, by_rock = false;
  for (let y = 0; y < LAND_H; y++) for (let x = 0; x < LAND_W; x++) {
    if (!tile_ok(lay, off, laid, x, y)) continue;
    const rock = rock_near(lay, x, y), sc = dice_draw_isiii(lay.o.seed, 'cliffbush7', lay.o.cell, round, y * LAND_W + x);
    if (rock === by_rock ? sc <= bsc : !rock) continue;
    best = y * LAND_W + x;
    bsc = sc;
    by_rock = rock;
  }
  return best;
}

export function spots_cliff_bushes(lay) {
  if (!lay.o.cliffs || has_bush(lay) || dice_draw_isi(lay.o.seed, 'cliffbush7odds', lay.o.cell) % 100 >= CLIFF_BUSH_ODDS) return;
  const want = 1 + (dice_draw_isi(lay.o.seed, 'cliffbush7n', lay.o.cell) % CLIFF_BUSH_MAX), off = off_mark(lay), laid = [];
  for (let round = 0; round < want; round++) {
    const at = best_tile(lay, off, round, laid);
    if (at < 0) break;
    const x = at % LAND_W, y = (at / LAND_W) | 0, bush = FEAT_KINDS.indexOf('b');
    laid.push(at);
    spots_used_add(lay, at);
    lay.finds.push({ x, y, what: 'fruit' });
    lay.feats.push({ id: 'b' + lay.count[bush], kind: 'b', x, y });
    lay.count[bush] += 1;
  }
}
