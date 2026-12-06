// A note made at this press from its parts (game_note_add's record without the record), as the creatures' lines make theirs: the line
// of what a creature's ease did, its meal, its settle. Equal notes are kept once, at age 0, as game_note_add keeps them (state/game.mjs
// holds the arrays and their writers' rules); every call is counted in note_made.
import { NOTE_MAX } from '../data/day.mjs';

// The place in this press's notes of the one equal in kind and numbers, or -1.
function note_find(game, kind, first, second) {
  for (let i = 0; i < game.note_n; i++) {
    if (game.note_kind[i] === kind && game.note_a[i] === first && game.note_b[i] === second) return i;
  }
  return -1;
}

export function game_note_say(game, kind, first, second, pri) {
  game.note_made += 1;
  const same = note_find(game, kind, first, second);
  if (same >= 0) {
    game.note_age[same] = 0;
    return;
  }
  if (game.note_n >= NOTE_MAX) return;
  const at = game.note_n;
  game.note_kind[at] = kind;
  game.note_a[at] = first;
  game.note_b[at] = second;
  game.note_pri[at] = pri;
  game.note_age[at] = 0;
  game.note_n = at + 1;
}
