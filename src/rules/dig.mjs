// A Rupar's own hole: startled on open ground she goes down where she stands, and the hole stays for the rest of the expedition as a sign
// (the dive of rules/dive.mjs does the going down and the hiding; this makes the hole it goes for). A kind with SPF_DIGS digs on open
// ground of meadow, pond edge, wood and rock field; in a cave, on a tile that holds a set piece, a slab, a pod or a hole already, and
// on a step or a stair she runs as any kind does. A place holds DUG_PLACE_HOLES of her holes at most and the list DUG_HOLES_MAX: past
// that she runs.
// A Rupar's way up a bank (open_way, dig_start, dig_act): at her own bank in the afternoon she digs three times, each one action of hers,
// and at the third the way is open whole through the step face (the list of what a Rupar left, and the place's walk fields dropped so
// paths use it). A flight or his fruit before the third leaves nothing dug; she may try again. A site already dug is not dug again.
// Writes only through state/ (dug_add, game_emit, game_cr_state, game_cr_go).
import { DUG_HOLE, DUG_WAY, DUG_DONE, DUG_PLACE_HOLES, DUG_BEATS, DUG_WAIT, ST_DIG } from '../data/dug.mjs';
import { FACE_ROWS } from '../data/round.mjs';
import { GROUND_CAVE } from '../data/hold.mjs';
import { EV_DUG } from '../data/codes.mjs';
import { SP_FLAGS, SPF_DIGS } from '../data/species.mjs';
import { game_here, game_emit } from '../state/game.mjs';
import { dug_add, dug_at, dug_count, dug_ways_put } from '../state/dug.mjs';
import { game_cr_state, game_cr_go } from '../state/creature-turn.mjs';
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

// Rupar i's own bank site, `SITE` { x: left, y: lip }, when she stands at its foot, within one tile: 1, else 0.
function at_bank_foot(game, level, i) {
  const place = game_here(game);
  if (sites_rupar_bank(level, place.cr_id[i], SITE) === 0) return 0;
  const foot = SITE.y[0] + FACE_ROWS + 1;
  return place.cr_x[i] >= SITE.x[0] - 1 && place.cr_x[i] <= SITE.x[0] + 2 && Math.abs(place.cr_y[i] - foot) <= 1 ? 1 : 0;
}

// Does some creature of the place dig now: one digs at a time, the others wait.
function digging_here(game) {
  const place = game_here(game);
  for (let k = 0; k < place.cr_n; k++) if (place.cr_st[k] === ST_DIG) return 1;
  return 0;
}

// Does Rupar i begin to dig: her kind digs, it is the afternoon and not raining, she is idle at the foot of her own bank, a moment after
// she came (DUG_WAIT), nobody else in the place is digging, and that site is not dug. Returns 1 when she bends to the first dig, which
// is her action for that turn.
export function dig_start(game, level, i, afternoon, raining) {
  const place = game_here(game);
  if (afternoon === 0 || raining === 1 || digs(game, i) === 0 || place.cr_st[i] !== IDLE || game.acts % DUG_WAIT !== 0) return 0;
  if (digging_here(game) === 1) return 0;
  if (at_bank_foot(game, level, i) === 0) return 0;
  if (dug_at(game.dug, DUG_WAY, game.cell, SITE.x[0], SITE.y[0]) >= 0) return 0;
  if (dug_at(game.dug, DUG_DONE, game.cell, SITE.x[0], SITE.y[0]) >= 0) return 0;
  game_cr_state(game, i, ST_DIG, DUG_BEATS);
  return 1;
}

// One action of a digging Rupar: the next dig (cr_t counts what is left, and shows which soil), the third opens the way, and the action
// after it she stands up and goes up it. His fruit on the ground ends it at once: nothing is dug.
export function dig_act(game, level, i) {
  const place = game_here(game);
  const left = place.cr_t[i] - 1;
  if (left > 0 && place.fruit.count === 0) {
    game_cr_state(game, i, ST_DIG, left);
    if (left === 1 && at_bank_foot(game, level, i) === 1) open_way(game, level, SITE.x[0], SITE.y[0]);
    return;
  }
  game_cr_state(game, i, IDLE, 0);
}
