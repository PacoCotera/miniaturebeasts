// What a Rupar's three digs show (the page's clock): her eat frames 1, 2 and 1 with the three soils over them (DIG_EAT, art.rupar_dig),
// and the way she dug, a ground piece (art.dug_way) laid over the plain face once her last dig has shown. Each dig is one action of hers
// and shows for WILD_DIG_MS at least, whatever the actions: a dig that came sooner waits for the one before, and her last stays its time
// after she has stood up. Fixed arrays by creature; the rules know nothing of it.
import { TILE, APRON, PAWN_SIZE } from '../data/walk.mjs';
import { DUG_WAY, DUG_BEATS, DUG_SEATS as CR_MAX, ST_DIG } from '../data/dug.mjs';
import { FACE_ROWS } from '../data/round.mjs';
import { WILD_DIG_MS } from '../data/effects.mjs';
import { game_here } from '../state/game.mjs';
import { pic_of, port_blit } from './blit.mjs';
import { wl_sprite_table } from './weather.mjs';

const IDLE = 0;   // ST_IDLE of data/creatures.mjs
export const DIG_EAT = [1, 2, 1];   // her eat frame for each of the three digs
const WAY_DX = -24;                 // the piece's left, from the cut's left column

const began = new Int32Array(CR_MAX).fill(-1);   // when (ms) the digs began on the tile, -1 for none
const want = new Int8Array(CR_MAX);              // the last dig the rules showed: 0 to 2
const at_cell = new Int16Array(CR_MAX);
const at_x = new Uint8Array(CR_MAX);
const at_y = new Uint8Array(CR_MAX);

function dig_begin(game, i, now) {
  const pl = game_here(game);
  began[i] = now;
  want[i] = 0;
  at_cell[i] = game.cell;
  at_x[i] = pl.cr_x[i];
  at_y[i] = pl.cr_y[i];
}

const leave = (i) => { began[i] = -1; return -1; };

// Is a sequence of digs on creature i's tile now: it began there and she digs still, or stands from it. One that moved on is over.
function track(game, i, digging, now) {
  const pl = game_here(game);
  if (began[i] >= 0 && (at_cell[i] !== game.cell || at_x[i] !== pl.cr_x[i] || at_y[i] !== pl.cr_y[i])) began[i] = -1;
  if (digging === 1 && began[i] < 0) dig_begin(game, i, now);
  return began[i] >= 0 && (digging === 1 || pl.cr_st[i] === IDLE) ? 1 : 0;
}

// The dig that shows: the one the rules are at, never sooner than WILD_DIG_MS after the one before; once she stands, the last for its time.
function shown(i, digging, motion, now) {
  if (motion === 0) return digging === 1 ? want[i] : leave(i);
  const elapsed = Math.max(0, now - began[i]);
  if (digging === 0 && elapsed >= (want[i] + 1) * WILD_DIG_MS) return leave(i);
  return Math.min(want[i], Math.floor(elapsed / WILD_DIG_MS));
}

// The dig of creature i that shows now, 0 to 2, or -1 when she shows none. `motion` 0: the rules' dig, no waiting.
export function dig_frame(game, i, motion, now) {
  const pl = game_here(game);
  const digging = pl.cr_st[i] === ST_DIG ? 1 : 0;
  if (track(game, i, digging, now) === 0) return leave(i);
  if (digging === 1) want[i] = DUG_BEATS - pl.cr_t[i];
  return shown(i, digging, motion, now);
}

// 1 while some dig is on show or waiting to (the page keeps drawing).
export function dig_going() {
  for (let i = 0; i < CR_MAX; i++) if (began[i] >= 0) return 1;
  return 0;
}

// Is a Rupar digging, or standing from it, at the foot of the way (left, lip) of this place: its piece waits for her last dig.
function dig_busy(game, left, lip) {
  const foot = lip + FACE_ROWS + 1;
  for (let i = 0; i < CR_MAX; i++) {
    if (began[i] >= 0 && at_cell[i] === game.cell && at_x[i] >= left - 1 && at_x[i] <= left + 2 && Math.abs(at_y[i] - foot) <= 1) return 1;
  }
  return 0;
}

// The earth of her dig `pose.dig` over her eat frame: drawn as she is (the pawn's size), turned as she is, through her light table.
export function soil_of(art, pose) {
  return pic_of(art.creature_rupar_dig[pose.dig], PAWN_SIZE, PAWN_SIZE, pose.face < 0);
}

// The ways dug in this place that `seen` says are in sight, each a ground piece over its face: the cut's left column less WAY_DX, the first
// rock row down, through the light of the ground at the cut. Under every sprite.
export function ways_draw(port, art, sc, seen) {
  const dug = sc.game.dug;
  const piece = sc.pieces_art === null || sc.pieces_art === undefined ? undefined : sc.pieces_art.dug_way;
  if (piece === undefined) return;
  for (let i = 0; i < dug.count; i++) {
    if (dug.kind[i] !== DUG_WAY || dug.cell[i] !== sc.game.cell || dig_busy(sc.game, dug.x[i], dug.y[i]) === 1) continue;
    if (seen(sc, dug.x[i] + APRON, dug.y[i] + 1 + APRON) === 0 && seen(sc, dug.x[i] + APRON, dug.y[i] + FACE_ROWS + APRON) === 0) continue;
    const lut = wl_sprite_table(sc.wl, dug.x[i] + APRON, dug.y[i] + 1 + APRON, port.x, sc.light.art);
    port_blit(port, (dug.x[i] + APRON) * TILE + WAY_DX, (dug.y[i] + 1 + APRON) * TILE, piece, lut);
  }
}
