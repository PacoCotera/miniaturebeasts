// What the map asks of the game's record, read only (docs/map.md): no field and no writer. The map draws a place he has been in whole, in
// full colour, and in any other place the tiles whose veil bit is lifted (a Call's reach into the next place). It never reads a level:
// whether a tile no Call could reach shows plainly needs the place's level, which the game holds for nine places only.

// The place of realm cell `cell`: row y of its seen rows has bit x set where tile (x, y) is lifted (the veil's `place.seen`, kept for
// every place and saved).
export function readmap_seen(g, cell) {
  return g.place[cell].seen;
}

// Has he ever been in the place of realm cell `cell`? The record's `entered`, kept for every place and saved, so it holds on the next
// expedition: the map's fog reads the reference's S.seen.been, which an expedition does not start over (ex.entered is `exp_in`).
export function readmap_entered(g, cell) {
  return g.place[cell].entered;
}

// The realm cell the flag stands in: where he set out from this expedition, -1 before he has.
export function readmap_flag_cell(g) {
  return g.start_cell;
}
