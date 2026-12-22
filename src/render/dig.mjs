// What a Rupar's three digs show (the page's clock): her eat frames 1, 2 and 1 with the three soils over them (DIG_EAT, art.rupar_dig),
// and the way she dug, a ground piece (art.dug_way) laid over the plain face once her last dig has shown. Each dig is one action of hers
// and shows for WILD_DIG_MS at least, whatever the actions: a dig that came sooner waits for the one before, and her last stays its time
// after she has stood up. Only one Rupar digs in a place at a time, so one set of clock values serves; the rules know nothing of it.
import { TILE, APRON, PAWN_SIZE } from '../data/walk.mjs';
import { DUG_WAY, DUG_BEATS, ST_DIG } from '../data/dug.mjs';
import { FACE_ROWS } from '../data/round.mjs';
import { WILD_DIG_MS } from '../data/effects.mjs';
import { LEVEL_NIGHT, LEVEL_DUSK } from '../data/day.mjs';
import { game_here } from '../state/game.mjs';
import { pic_of, port_blit } from './blit.mjs';
import { wl_sprite_table } from './weather.mjs';

const IDLE = 0;   // ST_IDLE of data/creatures.mjs
export const DIG_EAT = [1, 2, 1];   // her eat frame for each of the three digs
const WAY_DX = -24;                 // the piece's left, from the cut's left column
const WAY_PULL = 12;                // the pixels whoever is on the cut's rock rows is drawn toward its middle

// The digger on show: her creature number (-1 for none), when (ms) her digs began, the last dig the rules showed (0 to 2), and the place
// and the tile she dug on.
let who = -1;
let began = -1;
let want = 0;
let at_cell = 0;
let at_x = 0;
let at_y = 0;

function dig_begin(game, i, now) {
  const pl = game_here(game);
  who = i;
  began = now;
  want = 0;
  at_cell = game.cell;
  at_x = pl.cr_x[i];
  at_y = pl.cr_y[i];
}

const leave = () => { who = -1; return -1; };

// Is a sequence of digs on show for creature i: she digs, or has dug and is not startled (the page shows it to its end where she
// dug, however far her actions have taken her), in the place it began in.
function track(game, i, digging, now) {
  const pl = game_here(game);
  if (who >= 0 && at_cell !== game.cell) who = -1;
  if (digging === 1 && who !== i && (who < 0 || pl.cr_st[who] !== ST_DIG)) dig_begin(game, i, now);
  return who === i && (digging === 1 || pl.cr_st[i] === IDLE) ? 1 : 0;
}

// The dig that shows: the one the rules are at, never sooner than WILD_DIG_MS after the one before; once she stands, the last for its time.
function shown(digging, motion, now) {
  if (motion === 0) return digging === 1 ? want : leave();
  const elapsed = Math.max(0, now - began);
  if (digging === 0 && elapsed >= (want + 1) * WILD_DIG_MS) return leave();
  return Math.min(want, Math.floor(elapsed / WILD_DIG_MS));
}

// Creature i's pose is drawn where she dug while her digs show.
export function dig_stay(pose) {
  pose.x = (at_x + APRON) * TILE;
  pose.y = (at_y + APRON) * TILE;
}

// The dig of creature i that shows now, 0 to 2, or -1 when she shows none. `motion` 0: the rules' dig, no waiting.
export function dig_frame(game, i, motion, now) {
  const pl = game_here(game);
  const digging = pl.cr_st[i] === ST_DIG ? 1 : 0;
  if (track(game, i, digging, now) === 0) return who === i ? leave() : -1;
  if (digging === 1) want = DUG_BEATS - pl.cr_t[i];
  return shown(digging, motion, now);
}

// 1 while a dig is on show or waiting to (the page keeps drawing).
export function dig_going() {
  return who >= 0 ? 1 : 0;
}

// The earth of her dig `pose.dig` over her eat frame: drawn as she is (the pawn's size), turned as she is, through her light table.
export function soil_of(art, pose) {
  return pic_of(art.creature_rupar_dig[pose.dig], PAWN_SIZE, PAWN_SIZE, pose.face < 0);
}

// The palette numbers the piece holds, each once.
function colours_of(piece) {
  const held = new Uint8Array(256);
  for (let at = 0; at < piece.pixels.length; at++) held[piece.pixels[at]] = 1;
  const list = [];
  for (let colour = 1; colour < 256; colour++) if (held[colour] === 1) list.push(colour);
  return list;
}

// The colour of `list` that `table` changes and that lies nearest to `colour` in red, green and blue: the least squared distance,
// and on a tie the first one found in the list.
function changed_nearest(palette, table, list, colour) {
  let best = colour;
  let best_gap = 1 << 30;
  for (const other of list) {
    if (table[other] === other) continue;
    const dr = palette[other * 3] - palette[colour * 3];
    const dg = palette[other * 3 + 1] - palette[colour * 3 + 1];
    const db = palette[other * 3 + 2] - palette[colour * 3 + 2];
    const gap = dr * dr + dg * dg + db * db;
    if (gap < best_gap) { best_gap = gap; best = other; }
  }
  return best;
}

const cut_tables = new WeakMap();

// The table the cut is drawn through: its ground's at dusk and at night. A colour of the piece that table leaves as it is (the piece has
// two browns the face's rock has not, so the dusk and night tables hold no step for them) goes as the nearest colour of the piece that
// table does change, so the whole cut darkens as the rock round it does. By day, and for the storm's and the fog's tables, nothing is
// changed: the table is the one the light gives.
function cut_table(art, piece, light) {
  const base = light.ground;
  if (base === null || (light.level !== LEVEL_DUSK && light.level !== LEVEL_NIGHT)) return base;
  let own = cut_tables.get(base);
  if (own === undefined) {
    own = base.slice();
    const list = colours_of(piece);
    for (const colour of list) if (base[colour] === colour) own[colour] = base[changed_nearest(art.palette, base, list, colour)];
    cut_tables.set(base, own);
  }
  return own;
}

// The ways dug in this place that `seen` says are in sight, each a ground piece over its face: the cut's left column less WAY_DX, the first
// rock row down, through the light of the ground at the cut. Under every sprite.
export function ways_draw(port, art, sc, seen) {
  const dug = sc.game.dug;
  const piece = sc.pieces_art === null || sc.pieces_art === undefined ? undefined : sc.pieces_art.dug_way;
  if (piece === undefined) return;
  for (let i = 0; i < dug.count; i++) {
    if (dug.kind[i] !== DUG_WAY || dug.cell[i] !== sc.game.cell) continue;
    if (seen(sc, dug.x[i] + APRON, dug.y[i] + 1 + APRON) === 0 && seen(sc, dug.x[i] + APRON, dug.y[i] + FACE_ROWS + APRON) === 0) continue;
    const lut = wl_sprite_table(sc.wl, dug.x[i] + APRON, dug.y[i] + 1 + APRON, port.x, cut_table(art, piece, sc.light));
    port_blit(port, (dug.x[i] + APRON) * TILE + WAY_DX, (dug.y[i] + 1 + APRON) * TILE, piece, lut);
  }
}

// How far, in pixels, whoever is drawn at picture pixel (px, py) (a tile's corner) is moved sideways: on the cut's three rock rows toward
// its middle, the left column +WAY_PULL, the right one -WAY_PULL, so the feet are on the ramp and not on the side wall. It grows over the
// step from the lip row and from the foot row, and changes over the step between the columns, so nobody jumps. The walking tiles stay;
// this is the picture only.
export function way_pull(game, px, py) {
  const lv = game.world !== null && game.slot >= 0 ? game.world.lv[game.slot] : null;
  if (lv === null || lv === undefined) return 0;
  for (let k = 0; k < lv.way_n; k++) {
    const left = (lv.way_x[k] + APRON) * TILE;
    const first = (lv.way_y[k] + 1 + APRON) * TILE;   // the first rock row
    const rise = py - (first - TILE);                    // 0 on the lip row
    const fall = first + FACE_ROWS * TILE - py;         // 0 on the foot row
    const grown = Math.min(TILE, rise, fall);
    if (grown <= 0 || px < left - TILE || px > left + 2 * TILE) continue;
    const across = Math.max(-WAY_PULL, Math.min(WAY_PULL, WAY_PULL - Math.trunc((2 * WAY_PULL * (px - left)) / TILE)));
    return Math.trunc((across * grown) / TILE);
  }
  return 0;
}
