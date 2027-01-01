// What the Probe's sweep reads in a cell (the reference's cellSigns and recordSigns, the `tr`, `b` and `k` parts of a sign; the deep read,
// the pod and the gate are not the map's). Tracks: three or more of the realm's creatures in a cell, none of them in its cave, leave
// tracks of each of their kinds there. A slow beat: a pod of the cell not found yet, hidden or still waiting to be buried. A charged
// stone: a stone of the cell's place holds a storm charge, whether the game holds the place or not; a warm stone, in a place with none
// charged, is a sign of its own (docs/differences.md). The
// reading is kept with the world turn it was made on; an empty reading clears the one before. The map reads it back (state/map-known.mjs
// known_signs). Writes only through state/ (game_sweep_put).
// Callers, by the reference's six callers of recordSigns: the sweep that shows a cell (sweep_show, below, every place the rules show a
// cell), his coming into a place and his leaving it across its edge (rules/expedition.mjs). The reference's other three (back to the reach
// view, crossing a region, reading the deep) have nothing in the rewrite to be called from: no place leads back to the reach view, there is
// one region, and the deep is not built.
import { game_map_reveal, game_sweep_put, game_place } from '../state/game.mjs';
import { SWEEP_BEAT, SWEEP_BOLT, SWEEP_WARM, SWEEP_READ } from '../data/map.mjs';
import { stones_charged, stones_warm } from './stones-warm.mjs';
import { game_set_sweep_told } from '../state/sweep-find.mjs';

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

// Does a pod of the cell wait to be found: one lying hidden in the place, or a returned pod that waits for its first visit to be buried
// there (the reference's `h` or an unplaced `x`)?
function sweep_beat(game, cell) {
  const pods = game_place(game, cell).pod;
  for (let i = 0; i < pods.count; i++) if (pods.hid[i] !== 0) return 1;
  for (let i = 0; i < game.dock.pend_n; i++) if (game.dock.pend_cell[i] === cell) return 1;
  return 0;
}

// The SWEEP_* bits of the cell: that it was read (kept if a Call set it; a sweep never sets it), its slow beat, its charged stone, or
// (none charged) its warm stone: the bolt wins where a place has both.
function sweep_signs(game, cell) {
  const read = game_place(game, cell).signs & SWEEP_READ;
  return read | (sweep_beat(game, cell) === 1 ? SWEEP_BEAT : 0) | sweep_stone_bits(game, cell);
}

// The SWEEP_* bits of the stones of the cell: SWEEP_BOLT for a charged one, else SWEEP_WARM for a warm one, none for stones that give nothing.
function sweep_stone_bits(game, cell) {
  if (game.world === null) return 0;
  if (stones_charged(game, game.world, cell) === 1) return SWEEP_BOLT;
  return stones_warm(game, game.world, cell) === 1 ? SWEEP_WARM : 0;
}

// He took a stone in the place of the cell: its reading of the stones is made again, so the map marks only what is still to take
// (a stone drawn this turn gives nothing). The rest of the reading and the turn it was made on stand.
export function sweep_stones_again(game, cell) {
  const place = game_place(game, cell);
  game_sweep_put(game, cell, place.tracks, (place.signs & ~(SWEEP_BOLT | SWEEP_WARM)) | sweep_stone_bits(game, cell), place.sweep_turn);
}

// The Probe reads the cell's signs now.
export function sweep_read(game, cell) {
  game_sweep_put(game, cell, tracks_kinds(game.roster, cell), sweep_signs(game, cell), game.days);
}

// He comes into the place of the cell he stands in: the Probe reads its signs, and says what it read out of sight once (status.mjs).
export function sweep_arrive(game) {
  sweep_read(game, game.cell);
  game_set_sweep_told(game, -1);
}

// The map shows the cell and the sweep reads its signs, whether or not it was shown before (the reference's revealCell). Returns 1 when
// the cell was not shown yet.
export function sweep_show(game, cell) {
  const fresh = game_map_reveal(game, cell);
  sweep_read(game, cell);
  return fresh;
}
