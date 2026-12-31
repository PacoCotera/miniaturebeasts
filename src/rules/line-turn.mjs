// The stone line's side flips where creatures hold a passage. When he is back on the tile he stood on two presses ago and the line gives
// the side it gave there, after a different one between (it has sent him back and forth), the line is off for the rest of that day in
// that place and her bed's line stands. One press is one light spent; a new place, a new day or a lower light (a new game) starts again.
let cell = -1;
let day = -1;
let spent = -1;
let off = 0;
const sides = [-1, -1, -1];   // the side the line gave, newest first
const tiles = [-1, -1, -1];   // the tile he stood on then

// Records `side` for his tile now (`width` is the place's width); 1 when the line is off.
export function line_turned_back(game, side, width) {
  if (game.cell !== cell || game.days !== day || game.spent < spent) {
    sides.fill(-1);
    off = 0;
  } else if (game.spent > spent) {
    sides.copyWithin(1, 0, 2);
    tiles.copyWithin(1, 0, 2);
  }
  cell = game.cell;
  day = game.days;
  spent = game.spent;
  sides[0] = side;
  tiles[0] = game.y * width + game.x;
  if (sides[2] >= 0 && sides[1] !== sides[2] && side === sides[2] && tiles[0] === tiles[2]) off = 1;
  return off;
}
