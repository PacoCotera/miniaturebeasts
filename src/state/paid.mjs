// The landmark of a place pays its Data once (rules/landmark-pay.mjs): the place keeps the bit (state/place.mjs paid).

// The place at `cell` has paid its landmark's Data: it never pays again.
export function game_set_paid(game, cell) {
  game.place[cell].paid = 1;
}
