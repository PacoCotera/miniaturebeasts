// Dropping one of his own marks (docs/map.md): from the map, on the tile he stands on. It costs nothing and moves nothing; the marks are
// kept by state/own-marks.mjs, which says what a ninth does.
import { own_marks_put } from '../state/own-marks.mjs';
import { PHASE_PLACE } from '../data/expedition.mjs';

export const DROP_NONE = 0;       // not in a place: no tile to mark
export const DROP_KEPT = 1;       // the mark stands, and all the earlier ones stand
export const DROP_OLDEST = 2;     // the mark stands, and the oldest of eight went to make room

// A mark of `shape` on his tile, which replaces his mark on that tile if one stands there. Says what happened.
export function own_marks_drop(game, shape) {
  if (game.phase !== PHASE_PLACE) return DROP_NONE;
  return own_marks_put(game.own_marks, game.cell, game.x, game.y, shape) === 1 ? DROP_OLDEST : DROP_KEPT;
}
