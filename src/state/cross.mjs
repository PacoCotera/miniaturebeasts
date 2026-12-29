// The step across the map's edge into the land beyond: the rules ask, main changes the land (main-change.mjs), the rule finishes the step
// (rules/expedition.mjs). slot: that land's slot in the atlas (-1 none); cell: the cell across; tile: the tile he lands on, y * 256 + x
// (-1 on the reach view); dir: the way he stepped; along: the row or column he left on; from: the cell he left; landed: 1 from a crossing
// on the reach view until his next map step or his going in (the place he goes into is the first of the land he came into).
// Run-time, not saved.
export function cross_new() {
  return { slot: -1, cell: -1, tile: -1, dir: 0, along: -1, from: -1, landed: 0 };
}

// The step asks for the land of `slot`, the cell across and the tile he lands on, from `from`; the way and
// the row or column are the game's.
export function game_cross_ask(game, slot, cell, tile, from) {
  const ask = game.cross;
  ask.slot = slot;
  ask.cell = cell;
  ask.tile = tile;
  ask.dir = game.facing;
  ask.along = game.facing === 2 || game.facing === 3 ? game.y : game.x;
  ask.from = from;
}

export function game_cross_clear(game) {
  game.cross.slot = -1;
}

// A land he walked into: the cell he came in by, where his flag stands, is its last start (the Map room opens on it).
export function game_flag_is_start(game) {
  game.last_start = game.start_cell;
}

// What the lands he walked on this expedition and left hold for the end: the places entered, the grounds entered (one bit a ground) and
// the places of the reach explored and the reach has. The end counts these with the land in play's own. Run-time: main fills it from the
// save's list of open lands after a change of land, a load and a set-out (main-change.mjs away_fill); the rules only read it.
export function away_new() {
  return { places: 0, grounds: 0, found: 0, total: 0 };
}

export function away_set(away, places, grounds, found, total) {
  away.places = places;
  away.grounds = grounds;
  away.found = found;
  away.total = total;
}
