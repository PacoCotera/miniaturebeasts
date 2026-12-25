// The landmark of a place pays its Data once (rules/signs-marks.mjs): the place keeps the bit (state/place.mjs paid): 1 paid, 2 found
// and told that it waits for room (says so once; pays when there is room).

// The place at `cell` has paid its landmark's Data: it never pays again.
export function game_set_paid(game, cell) {
  game.place[cell].paid = 1;
}

// The place's landmark waits for room and has said so: it does not say it again.
export function game_set_paid_waits(game, cell) {
  game.place[cell].paid = 2;
}
