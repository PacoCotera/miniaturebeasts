// The tracks the Probe reads in a cell: the reference's cellSigns and recordSigns for the `tr` part of a sign alone (the beat, the charge,
// the deep read and the pod are not the map's). Three or more of the realm's creatures in a cell, none of them in its cave, leave tracks
// of each of their kinds there. The reading is kept with the world turn it was made on; an empty reading clears the one before. The map
// reads it back (state/map-known.mjs known_tracks_shown). Writes only through state/ (game_tracks_put).
// Callers, by the reference's six callers of recordSigns: the sweep that shows a cell (tracks_show, below, every place the rules show a
// cell), his coming into a place and his leaving it across its edge (rules/expedition.mjs). The reference's other three (back to the reach
// view, crossing a region, reading the deep) have nothing in the rewrite to be called from: no place leads back to the reach view, there is
// one region, and the deep is not built.
import { game_map_reveal, game_tracks_put } from '../state/game.mjs';

export const TRACKS_MIN = 3;   // creatures in a cell that leave tracks

// The kinds (one bit a kind number) of the creatures that stand in `cell` and not in its cave, or none when there are fewer than three.
export function tracks_kinds(roster, cell) {
  let count = 0;
  let kinds = 0;
  for (let i = 0; i < roster.count; i++) {
    if (roster.cell[i] !== cell || roster.cv[i] !== 0) continue;
    count += 1;
    kinds |= 1 << roster.sp[i];
  }
  return count >= TRACKS_MIN ? kinds >>> 0 : 0;
}

// The Probe reads the cell's tracks now.
export function tracks_read(game, cell) {
  game_tracks_put(game, cell, tracks_kinds(game.roster, cell), game.days);
}

// The map shows the cell and the sweep reads its tracks, whether or not it was shown before (the reference's revealCell). Returns 1 when
// the cell was not shown yet.
export function tracks_show(game, cell) {
  const fresh = game_map_reveal(game, cell);
  tracks_read(game, cell);
  return fresh;
}
