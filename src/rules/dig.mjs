// A Rupar's own hole: startled on open ground she goes down where she stands, and the hole stays for the rest of the expedition as a sign
// (the dive of rules/dive.mjs does the going down and the hiding; this makes the hole it goes for). A kind with SPF_DIGS digs on open
// ground of meadow, pond edge, wood and rock field; in a cave, on a tile that holds a set piece, a slab, a pod or a hole already, and
// on a step or a stair she runs as any kind does. A place holds DUG_PLACE_HOLES of her holes at most and the list DUG_HOLES_MAX: past
// that she runs.
// Writes only through state/ (dug_add, game_emit).
import { DUG_HOLE, DUG_PLACE_HOLES } from '../data/dug.mjs';
import { GROUND_CAVE } from '../data/hold.mjs';
import { EV_DUG } from '../data/codes.mjs';
import { SP_FLAGS, SPF_DIGS } from '../data/species.mjs';
import { game_here, game_emit } from '../state/game.mjs';
import { dug_add, dug_at, dug_count } from '../state/dug.mjs';
import { stand_ground, stand_on, STAND_PIECE, STAND_SET, STAND_SLAB, STAND_LEFT, STAND_POD } from './stand.mjs';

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
