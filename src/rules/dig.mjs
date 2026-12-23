// A Rupar's own hole: startled on open ground she goes down where she stands, and the hole stays for the rest of the expedition as a sign
// (the dive of rules/dive.mjs does the going down and the hiding; this makes the hole it goes for). A kind with SPF_DIGS digs on open
// ground of meadow, pond edge, wood and rock field; in a cave, on a tile that holds a set piece, a slab, a pod or a hole already, and
// on a step or a stair she runs as any kind does. A place holds DUG_PLACE_HOLES of her holes at most and the list DUG_HOLES_MAX: past
// that she runs.
// A Rupar's way up a bank (open_way, bank_due, bank_open): her habit of digging up a bank (data/habit.mjs HAB_BANK, played by
// rules/habit.mjs): at her own bank in the afternoon her three digs are the first three beats, each one action of hers, and at the third
// the way is open whole through the step face (the list of what a Rupar left, and the place's walk fields dropped so paths use it); the
// fourth beat is her step up. A flight before the third leaves nothing dug; she may try again. A site already dug is not dug again.
// Writes only through state/ (dug_add, game_emit, game_cr_go).
import { DUG_HOLE, DUG_WAY, DUG_DONE, DUG_PLACE_HOLES, DUG_WAIT } from '../data/dug.mjs';
import { HAB_NONE, ROW_BANK, BANK_WAY_BEAT, habit_row } from '../data/habit.mjs';
import { FACE_ROWS } from '../data/round.mjs';
import { GROUND_CAVE } from '../data/hold.mjs';
import { EV_DUG } from '../data/codes.mjs';
import { SP_FLAGS, SPF_DIGS } from '../data/species.mjs';
import { game_here, game_emit } from '../state/game.mjs';
import { dug_add, dug_at, dug_count, dug_ways_put } from '../state/dug.mjs';
import { game_cr_go } from '../state/creature-turn.mjs';
import { sites_rupar_bank } from './sites-rupar.mjs';
import { stand_ground, stand_on, STAND_PIECE, STAND_SET, STAND_SLAB, STAND_LEFT, STAND_POD } from './stand.mjs';

const IDLE = 0;   // ST_IDLE of data/creatures.mjs
const BLOCKS = STAND_PIECE | STAND_SET | STAND_SLAB | STAND_LEFT | STAND_POD;

// Does creature i dig? Its kind has the flag.
export const digs = (game, i) => ((SP_FLAGS[game_here(game).cr_sp[i]] & SPF_DIGS) !== 0 ? 1 : 0);

// Is there a hole for her to make where she stands, and is it made? Returns 1 when a fresh hole is dug on her tile (EV_DUG tells the view);
// 0 for a kind that does not dig, a cave, ground nobody stands on, a tile that holds a piece or a hole already, and a full place or list.
export function dig_hole(game, level, i) {
  const place = game_here(game);
  const x = place.cr_x[i];
  const y = place.cr_y[i];
  if (digs(game, i) === 0 || level.ground === GROUND_CAVE || stand_ground(level, x, y) === 0) return 0;
  if (dug_at(game.dug, DUG_HOLE, game.cell, x, y) >= 0) return 0;
  if ((stand_on(game, level, x, y, i) & BLOCKS) !== 0 || dug_count(game.dug, DUG_HOLE, game.cell) >= DUG_PLACE_HOLES) return 0;
  if (dug_add(game.dug, DUG_HOLE, game.cell, x, y) === 0) return 0;
  game_emit(game, EV_DUG, x, y);
  return 1;
}

// A way through the bank site of the place in play, `left` the left of its two columns and `lip` its lip row (the site test of
// rules/sites-rupar.mjs sites_bank: the wild Rupar calls it with her own site, the partner will with the tile he faces). The list gets it,
// the place knows it and the walking fields kept for the place are dropped, so paths use it. Returns 1 when it opens, 0 when it was
// open already or the list is full. Every Rupar of the place draws her place of the part again, so the ones that waited go up it.
export function open_way(game, level, left, lip) {
  if (dug_at(game.dug, DUG_WAY, game.cell, left, lip) >= 0 || dug_add(game.dug, DUG_WAY, game.cell, left, lip) === 0) return 0;
  dug_ways_put(game.dug, game.cell, level);
  level.cw.field_n = 0;
  const place = game_here(game);
  for (let k = 0; k < place.cr_n; k++) if (digs(game, k) === 1) game_cr_go(game, k, -1, -1);   // those that waited: its top now
  return 1;
}

const SITE = { x: [0], y: [0] };
const OTHER = { x: [0], y: [0] };

// Rupar i's own bank site, `site` { x: left, y: lip }, when she stands at its foot, within one tile: 1, else 0.
function at_bank_foot(game, level, i, site) {
  const place = game_here(game);
  if (sites_rupar_bank(level, place.cr_id[i], site) === 0) return 0;
  const foot = site.y[0] + FACE_ROWS + 1;
  return place.cr_x[i] >= site.x[0] - 1 && place.cr_x[i] <= site.x[0] + 2 && Math.abs(place.cr_y[i] - foot) <= 1 ? 1 : 0;
}

// Does some other creature of the place play a habit now: one scene at a time (the rule of habit_free in rules/habit.mjs, which asks it of
// every start; this file is read by that one), so the digger waits, her day unused.
function scene_on(game, i) {
  const place = game_here(game);
  for (let k = 0; k < place.cr_n; k++) if (k !== i && place.cr_hab[k] !== HAB_NONE) return 1;
  return 0;
}

// Does a named Rupar with a lower id stand idle at the foot of the same bank as `SITE`: she digs it, and the next one at the foot digs
// only when she is away from it.
function lower_at_foot(game, level, i) {
  const place = game_here(game);
  for (let k = 0; k < place.cr_n; k++) {
    if (k === i || digs(game, k) === 0 || place.cr_st[k] !== IDLE || place.cr_id[k] > place.cr_id[i]) continue;
    if (game.night.named[place.cr_id[k]] === 0) continue;
    if (at_bank_foot(game, level, k, OTHER) === 1 && OTHER.x[0] === SITE.x[0] && OTHER.y[0] === SITE.y[0]) return 1;
  }
  return 0;
}

// Is Rupar i in a way to begin her bank habit (`afternoon` the part of day, `raining` the weather): her kind digs, it is the afternoon
// and not raining, she is named and idle a moment after she came (DUG_WAIT), and no other scene of the place is on.
function bank_ready(game, i, afternoon, raining) {
  const place = game_here(game);
  if (afternoon === 0 || raining === 1 || digs(game, i) === 0 || place.cr_st[i] !== IDLE || place.cr_hab[i] !== HAB_NONE) return 0;
  return game.acts % DUG_WAIT !== 0 || game.night.named[place.cr_id[i]] === 0 || scene_on(game, i) === 1 ? 0 : 1;
}

// Is Rupar i's habit of digging up a bank due now: she is ready (bank_ready), at the foot of her own bank, no named Rupar with a lower
// id waits at the same foot, and that site is not dug today. Leaves her bank in SITE.
export function bank_due(game, level, i, afternoon, raining) {
  if (bank_ready(game, i, afternoon, raining) === 0 || at_bank_foot(game, level, i, SITE) === 0) return 0;
  if (lower_at_foot(game, level, i) === 1) return 0;
  const open = dug_at(game.dug, DUG_WAY, game.cell, SITE.x[0], SITE.y[0]) >= 0;
  if (open || dug_at(game.dug, DUG_DONE, game.cell, SITE.x[0], SITE.y[0]) >= 0) return 0;
  level.bank_x = SITE.x[0];   // the page shows the ramp grow here (render/dig.mjs)
  level.bank_y = SITE.y[0];
  return 1;
}

// A beat of her habit: the third opens the way, if she still stands at the foot of her bank.
export function bank_open(game, level, i, beat) {
  const place = game_here(game);
  if (habit_row(place.cr_sp[i], place.cr_hab[i]) !== ROW_BANK || beat !== BANK_WAY_BEAT) return;
  if (at_bank_foot(game, level, i, SITE) === 1) open_way(game, level, SITE.x[0], SITE.y[0]);
}
