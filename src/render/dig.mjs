// What a Rupar's bank habit shows (the page's clock): her tell (her eat frame 1, no soil) and her eat frames 1, 2 and 1 with the three
// soils over them (DIG_EAT, art.rupar_dig),
// and the way she dug, a ground piece (art.dug_way) laid over the plain face: it grows from its foot, a third at her first dig, two
// thirds at her second (render/dig-ramp.mjs), and stands whole once her last dig has shown. A flight before the third takes it
// away. Each dig is one action of hers
// and shows for WILD_DIG_MS at least, whatever the actions: a stage that came sooner waits for the one before, and her last stays its time
// after she has stood up. Only one Rupar digs in a place at a time, so one set of clock values serves; the rules know nothing of it.
import { TILE, APRON, PAWN_SIZE, PLACE_MAX_W, PLACE_MAX_H } from '../data/walk.mjs';
import { DUG_WAY, DUG_WAY_RAIN } from '../data/dug.mjs';
import { ROW_BANK, habit_row } from '../data/habit.mjs';
import { FACE_ROWS } from '../data/round.mjs';
import { WILD_DIG_MS } from '../data/effects.mjs';
import { EV_DIG_HELP, EV_DIG_FROM } from '../data/codes.mjs';
import { game_here } from '../state/game.mjs';
import { PARTNER_AWAY } from '../data/partner.mjs';
import { dug_at } from '../state/dug.mjs';
import { pic_of, port_blit } from './blit.mjs';
import { wl_sprite_table } from './weather.mjs';
import { ramp_pic, RAMP_WHOLE } from './dig-ramp.mjs';

const IDLE = 0;   // ST_IDLE of data/creatures.mjs
export const DIG_EAT = [1, 1, 2, 1];   // her eat frame for the tell (stage 0) and each of the three digs (stages 1 to 3)
const STAGE_LAST = 3;
const WAY_DX = -24;                 // the piece's left, from the cut's left column
const WAY_PULL = 12;                // the pixels whoever is on the cut's rock rows is drawn toward its middle

// The digger on show, in the clock's numbers: her creature number (-1 for none) and the last stage the rules showed (0 to 3) in `show`;
// when
// (ms) her digs began and the place and tile she dug on (the cell, then the row and the column) in `clock`.
// SHOWN is the stage on show now (0 to 3).
const show = new Int8Array([-1, 0, 0]);
const clock = new Int32Array(2);
const WHO = 0;
const WANT = 1;
const SHOWN = 2;
const BEGAN = 0;
const AT = 1;

function dig_begin(game, i, now) {
  const pl = game_here(game);
  show[WHO] = i;
  show[WANT] = 0;
  clock[BEGAN] = now;
  clock[AT] = (game.cell * PLACE_MAX_H + pl.cr_y[i]) * PLACE_MAX_W + pl.cr_x[i];
}

const leave = () => { show[WHO] = -1; return -1; };

// Does creature k play her bank habit now.
const banking = (pl, k) => (habit_row(pl.cr_sp[k], pl.cr_hab[k]) === ROW_BANK ? 1 : 0);

// The stage of her habit the rules are at: 0 her tell, 1 to 3 her three digs (the fourth beat keeps the last).
const stage_of = (pl, i) => Math.max(0, Math.min(pl.cr_hab_n[i] - pl.cr_hab_tell[i] + 1, STAGE_LAST));

const CELL_TILES = PLACE_MAX_W * PLACE_MAX_H;

// Is a sequence of digs on show for creature i: she digs, or has dug and is not startled (the page shows it to its end where she
// dug, however far her actions have taken her), in the place it began in.
function track(game, i, digging, now) {
  const pl = game_here(game);
  if (show[WHO] >= 0 && Math.floor(clock[AT] / CELL_TILES) !== game.cell) show[WHO] = -1;
  if (digging === 1 && show[WHO] !== i && (show[WHO] < 0 || banking(pl, show[WHO]) === 0)) dig_begin(game, i, now);
  return show[WHO] === i && (digging === 1 || pl.cr_st[i] === IDLE) ? 1 : 0;
}

// The stage that shows: the one the rules are at, never sooner than WILD_DIG_MS after the one before; once she stands up, the last one
// stays on show for its own time.
function shown(digging, motion, now) {
  if (motion === 0) return digging === 1 ? show[WANT] : leave();
  const elapsed = Math.max(0, now - clock[BEGAN]);
  if (digging === 0 && elapsed >= (show[WANT] + 1) * WILD_DIG_MS) return leave();
  return Math.min(show[WANT], Math.floor(elapsed / WILD_DIG_MS));
}

// Creature i's pose is drawn where she dug while her digs show.
export function dig_stay(pose) {
  const tile = clock[AT] % CELL_TILES;
  pose.x = (tile % PLACE_MAX_W + APRON) * TILE;
  pose.y = (Math.floor(tile / PLACE_MAX_W) + APRON) * TILE;
}

// The stage of creature i's bank habit that shows now (0 her tell, 1 to 3 her digs), or -1 when she shows none. `motion` 0: the stage
// the rules are at, without waiting for the one before.
export function dig_frame(game, i, motion, now) {
  const pl = game_here(game);
  const digging = banking(pl, i);
  if (track(game, i, digging, now) === 0) return show[WHO] === i ? leave() : -1;
  if (digging === 1) show[WANT] = stage_of(pl, i);
  const stage = shown(digging, motion, now);
  show[SHOWN] = stage;
  return stage;
}

// His Rupar's digs (rules/partner-dig.mjs): the press that opened the way began them. She first goes to the bank, one tile a moment
// (DIG_WALK_MS), drawn on each tile in turn; her digs show from then, one dig each WILD_DIG_MS, in the place of that press. Kept from the
// events: when (ms) the digs begin (-1 for none), the realm cell, the tile she stood on at the press and the bank tile she digs on.
const help = new Int32Array([-1, 0, 0, 0, 0, 0]);
const HELP_BEGAN = 0;
const HELP_CELL = 1;
const HELP_FX = 2;
const HELP_FY = 3;
const HELP_TX = 4;
const HELP_TY = 5;
const DIG_WALK_MS = 300;   // one tile of her walk to the bank: half a dig, so a long walk does not drag

// A press's events (`game`'s event `at`): EV_DIG_FROM says the tile she stood on, and comes before EV_DIG_HELP, which says his Rupar began
// to dig a way at `now` (ms) on the tile she now stands on; her walk there comes first. With less motion asked for the way stands whole.
export function dig_help_event(game, at, now, motion) {
  const kind = game.ev_kind[at];
  if (motion === 0 || (kind !== EV_DIG_FROM && kind !== EV_DIG_HELP)) return;
  if (kind === EV_DIG_FROM) {
    help[HELP_FX] = game.ev_a[at];
    help[HELP_FY] = game.ev_b[at];
    return;
  }
  help[HELP_TX] = game_here(game).pt_x;
  help[HELP_TY] = game_here(game).pt_y;
  help[HELP_CELL] = game.cell;
  help[HELP_BEGAN] = now + (Math.abs(help[HELP_TX] - help[HELP_FX]) + Math.abs(help[HELP_TY] - help[HELP_FY])) * DIG_WALK_MS;
}

// Does the show go on? It ends for good when he leaves the place or steps before the digs end (she is called back to his heel): the way
// then stands whole, as the rules made it at the press.
function help_on(game) {
  if (help[HELP_BEGAN] >= 0 && (help[HELP_CELL] !== game.cell || game_here(game).pt_stay !== PARTNER_AWAY)) help[HELP_BEGAN] = -1;
  return help[HELP_BEGAN] >= 0 ? 1 : 0;
}

// Where she is while she goes to the bank: a straight walk, along the row then along the column, one tile a moment. Fills `at` (WALK_X,
// WALK_Y the tile; WALK_ODD 1 on every other tile; WALK_FACE -1 when she goes left) and says 1; 0 when she is not walking.
export const WALK_X = 0;
export const WALK_Y = 1;
export const WALK_ODD = 2;
export const WALK_FACE = 3;
export function dig_help_walk(game, now, at) {
  if (help_on(game) === 0 || now >= help[HELP_BEGAN]) return 0;
  const along = Math.abs(help[HELP_TX] - help[HELP_FX]);
  const total = along + Math.abs(help[HELP_TY] - help[HELP_FY]);
  const done = total - Math.ceil((help[HELP_BEGAN] - now) / DIG_WALK_MS);
  const [go_x, go_y] = [Math.min(done, along), Math.max(0, done - along)];
  at[WALK_X] = help[HELP_FX] + Math.sign(help[HELP_TX] - help[HELP_FX]) * go_x;
  at[WALK_Y] = help[HELP_FY] + Math.sign(help[HELP_TY] - help[HELP_FY]) * go_y;
  at[WALK_ODD] = done & 1;
  at[WALK_FACE] = help[HELP_TX] < help[HELP_FX] && done < along ? -1 : 1;
  return 1;
}

// Is she still going to the bank (no dig shows yet, and the way is not shown)?
const help_walking = (game, now) => (help_on(game) === 1 && now < help[HELP_BEGAN] ? 1 : 0);

// The dig of his Rupar that shows at `now` (1 to 3), or 0 when none does (she is still walking, or they are over); the last one stays
// on show for its own time, as the digs of a wild one do.
export function dig_help_stage(game, now) {
  if (help_on(game) === 0 || now < help[HELP_BEGAN]) return 0;
  const stage = Math.floor((now - help[HELP_BEGAN]) / WILD_DIG_MS) + 1;
  if (stage > STAGE_LAST) help[HELP_BEGAN] = -1;
  return help[HELP_BEGAN] < 0 ? 0 : stage;
}

// The line of his Rupar's digs that goes with the dig on show (`last`: the last line her press made, 0 to 3): the first line with the first
// dig, and so on; the last when no dig shows; -1 while she goes to the bank (the box says nothing). A line never waits for his steps.
export function dig_help_line(game, now, last) {
  const stage = dig_help_stage(game, now);
  if (help_walking(game, now) === 1) return -1;
  return stage > 0 ? Math.min(stage - 1, last) : last;
}

const help_frames = new WeakMap();

// His Rupar's eat frame of dig `stage` (1 to 3) with the earth of her digs so far over it, made once (the signed pieces are not changed).
export function dig_help_frame(art, stage) {
  let own = help_frames.get(art.creature_rupar_eat);
  if (own === undefined) {
    own = [];
    help_frames.set(art.creature_rupar_eat, own);
  }
  if (own[stage] === undefined) {
    const frame = art.creature_rupar_eat[DIG_EAT[stage]].slice();
    const soil = soils_of(art)[stage - 1];
    for (let at = 0; at < frame.length; at++) if (soil[at] !== 0) frame[at] = soil[at];
    own[stage] = frame;
  }
  return own[stage];
}

// 1 while a dig is on show or waiting to (the page keeps drawing).
export function dig_going() {
  return show[WHO] >= 0 || help[HELP_BEGAN] >= 0 ? 1 : 0;
}

// The earth of her dig `pose.dig` (1 to 3) over her eat frame: drawn as she is (the pawn's size), turned as she is, through her light
// table. A dig shows its own soil and the soils of the digs before it, one picture made once for each (the signed pieces are not changed).
const soils = new WeakMap();

function soils_of(art) {
  let own = soils.get(art.creature_rupar_dig);
  if (own === undefined) {
    own = [];
    const sum = new Uint8Array(PAWN_SIZE * PAWN_SIZE);
    for (const piece of art.creature_rupar_dig) {
      for (let at = 0; at < sum.length; at++) if (piece[at] !== 0) sum[at] = piece[at];
      own.push(sum.slice());
    }
    soils.set(art.creature_rupar_dig, own);
  }
  return own;
}

export function soil_of(art, pose) {
  return pic_of(soils_of(art)[pose.dig - 1], PAWN_SIZE, PAWN_SIZE, pose.face < 0);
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
  if (base !== light.tables.dusk && base !== light.tables.night) return base;
  let own = cut_tables.get(base);
  if (own === undefined) {
    own = base.slice();
    const list = colours_of(piece);
    for (const colour of list) if (base[colour] === colour) own[colour] = base[changed_nearest(art.palette, base, list, colour)];
    cut_tables.set(base, own);
  }
  return own;
}

const rain_tables = new WeakMap();

// The storm's table with the dug way's own steps set (one copy is made, not one a frame).
function rain_table(storm) {
  let own = rain_tables.get(storm);
  if (own === undefined) {
    own = storm.slice();
    for (let i = 0; i < DUG_WAY_RAIN.length; i += 2) own[DUG_WAY_RAIN[i]] = DUG_WAY_RAIN[i + 1];
    rain_tables.set(storm, own);
  }
  return own;
}

// The level that says which bank a Rupar began her habit at last (state/level.mjs bank_x, bank_y).
const NO_BANK = { bank_x: -1, bank_y: -1 };
const bank_lv = (game) => (game.world !== null && game.slot >= 0 && game.world.lv[game.slot]) || NO_BANK;

// A way is shown whole, but while her digs show at its bank (a wild Rupar's, or his own Rupar's) it is the stage she has dug to: 0 nothing,
// 1 and 2 the foot's third and two thirds (RAMP_WHOLE: all). Nobody digs there when the page shows none.
function ramp_stage(sc, left, lip) {
  const lv = bank_lv(sc.game);
  if (lv.bank_x !== left || lv.bank_y !== lip) return RAMP_WHOLE;
  const helped = dig_help_stage(sc.game, sc.now);
  if (helped > 0) return helped;
  if (help_walking(sc.game, sc.now) === 1) return 0;
  return show[WHO] >= 0 ? show[SHOWN] : RAMP_WHOLE;
}

// Is the cut of the way at `at` in sight (`seen` says it of a tile of the picture).
const ramp_seen = (sc, seen, at) => (seen(sc, at.x + APRON, at.y + 1 + APRON) === 1 ? 1 : seen(sc, at.x + APRON, at.y + FACE_ROWS + APRON));

const way_piece = (sc) => (sc.pieces_art === null || sc.pieces_art === undefined ? undefined : sc.pieces_art.dug_way);

function ramp_put(port, art, sc, seen, at) {
  const piece = way_piece(sc);
  const stage = ramp_stage(sc, at.x, at.y);
  if (stage <= 0 || ramp_seen(sc, seen, at) === 0) return;
  const taken = wl_sprite_table(sc.wl, at.x + APRON, at.y + 1 + APRON, port.x, cut_table(art, piece, sc.light));
  const lut = taken === sc.wl.storm ? rain_table(taken) : taken;
  port_blit(port, (at.x + APRON) * TILE + WAY_DX, (at.y + 1 + APRON) * TILE, ramp_pic(piece, art.palette, stage), lut);
}

const SPOT = { x: 0, y: 0 };
const spot_of = (x, y) => { SPOT.x = x; SPOT.y = y; return SPOT; };

// Is her digging on show in this place; the one who dug in another place shows no more.
function digging_here(sc) {
  if (show[WHO] >= 0 && Math.floor(clock[AT] / CELL_TILES) !== sc.game.cell) show[WHO] = -1;
  return show[WHO] >= 0 ? 1 : 0;
}

// The ways dug in this place that `seen` says are in sight, each a ground piece over its face: the cut's left column less WAY_DX, the first
// rock row down, through the light of the ground at the cut. Under every sprite. The bank a Rupar is digging now is one too, once her
// first dig has shown, though the list has not got it before her third.
export function ways_draw(port, art, sc, seen) {
  const dug = sc.game.dug;
  if (way_piece(sc) === undefined) return;
  for (let i = 0; i < dug.count; i++) {
    if (dug.kind[i] === DUG_WAY && dug.cell[i] === sc.game.cell) ramp_put(port, art, sc, seen, spot_of(dug.x[i], dug.y[i]));
  }
  const lv = bank_lv(sc.game);
  if (digging_here(sc) === 1 && dug_at(dug, DUG_WAY, sc.game.cell, lv.bank_x, lv.bank_y) < 0) {
    ramp_put(port, art, sc, seen, spot_of(lv.bank_x, lv.bank_y));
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
