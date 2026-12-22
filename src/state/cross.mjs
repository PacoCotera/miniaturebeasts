// The step across the map's edge into the land beyond: the rules ask, main changes the land (main-change.mjs), the rule finishes the step
// (rules/expedition.mjs). slot: that land's slot in the atlas (-1 none); cell: the cell across; tile: the tile he lands on, y * 256 + x
// (-1 on the reach view); dir: the way he stepped; along: the row or column he left on; from: the cell he left. Run-time, not saved.
export function cross_new() {
  return { slot: -1, cell: -1, tile: -1, dir: 0, along: -1, from: -1 };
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
