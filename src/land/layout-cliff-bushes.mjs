// Fruit bushes in the Cliffs. The reference's finds put a fruit bush only by a decor bush or a tree, which the Cliffs seldom grow, so
// the Azkon had almost nothing to eat there. A Cliffs place (o.cliffs, set by the baker for a land of the fells) that holds no bush
// gets, in CLIFF_BUSH_ODDS of 100, one to CLIFF_BUSH_MAX bushes by the rock.
// Nothing a game has kept moves: a place that has a bush keeps its bushes as they are (the Azkon's and the Untuva's stops are drawn from
// a place's bushes and saved nowhere), the new ones are laid after every other piece of the place (a slab keeps its place in the level's
// list, which the save writes it by), and a bush is kept by its id, which goes on from the place's last. The step runs after the strike
// marks, so the cups, marks and slab stand where they stood; the start's first bush is a bush too, so it keeps its place.
import { dice_draw_isi, dice_draw_isiii } from '../rules/dice.mjs';
import { LAND_W, LAND_H, LAND_NP, T_ROCK, T_CLIFF, FEAT_KINDS } from './layout-k.mjs';
import { spots_ok_at, spots_used_add } from './layout-spots.mjs';
import { reach_next_to } from './layout-reach.mjs';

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
