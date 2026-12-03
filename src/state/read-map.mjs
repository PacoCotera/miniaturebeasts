// What the map asks of the game's record, read only (docs/map.md): no field and no writer. The map draws a tile in full colour where the
// veil's own bit is lifted, and never reads a level: whether a tile
// no Call could reach shows plainly needs the place's level, which the game holds for nine places only.

// The place of realm cell `cell`: row y of its seen rows has bit x set where tile (x, y) is lifted (the veil's `place.seen`, kept for
// every place and saved).
export function readmap_seen(g, cell) {
  return g.place[cell].seen;
}

// The realm cell the flag stands in: where he set out from this expedition, -1 before he has.
export function readmap_flag_cell(g) {
  return g.start_cell;
}
