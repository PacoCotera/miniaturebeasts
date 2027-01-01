// A note made at this press from its parts (game_note_add's record without the record), as the creatures' lines make theirs: the line
// of what a creature's ease did, its meal, its settle. Equal notes are kept once, at age 0, as game_note_add keeps them (state/game.mjs
// holds the arrays and their writers' rules); every call is counted in note_made.
import { NOTE_MAX, NOTE_PRI_DAY, NOTE_PRI_QUIET } from '../data/day.mjs';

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
  if (game.note_n >= NOTE_MAX && game_note_room(game, pri) === 0) return;
  const at = game.note_n;
  game.note_kind[at] = kind;
  game.note_a[at] = first;
  game.note_b[at] = second;
  game.note_pri[at] = pri;
  game.note_age[at] = 0;
  game.note_n = at + 1;
}

// A note of the day's own priority (dusk, night, the turn, his Rupar's digs).
export function game_note_say_day(game, kind, first, second) {
  game_note_say(game, kind, first, second, NOTE_PRI_DAY);
}

// A full list makes room for a note of priority `pri`: the quietest note under it (the oldest of the quietest) goes. 1 when room was made.
export function game_note_room(game, pri) {
  let at = 0;
  for (let i = 1; i < game.note_n; i++) if (game.note_pri[i] < game.note_pri[at]) at = i;
  if (game.note_pri[at] >= pri) return 0;
  for (let i = at + 1; i < game.note_n; i++) {
    game.note_kind[i - 1] = game.note_kind[i];
    game.note_a[i - 1] = game.note_a[i];
    game.note_b[i - 1] = game.note_b[i];
    game.note_pri[i - 1] = game.note_pri[i];
    game.note_age[i - 1] = game.note_age[i];
  }
  game.note_n -= 1;
  return 1;
}

// The notes of kind `kind` that wait are dropped: a newer one of the same kind replaces them. With `who` (a creature's id) only the notes
// about her go: her id + 1 stands in note_a above `shift` bits (the tell's and the beat's).
export function game_note_drop(game, kind, who = -1, shift = 0) {
  let to = 0;
  for (let i = 0; i < game.note_n; i++) {
    if (game.note_kind[i] === kind && (who < 0 || (game.note_a[i] >> shift) === who + 1)) continue;
    game.note_kind[to] = game.note_kind[i];
    game.note_a[to] = game.note_a[i];
    game.note_b[to] = game.note_b[i];
    game.note_pri[to] = game.note_pri[i];
    game.note_age[to] = game.note_age[i];
    to += 1;
  }
  game.note_n = to;
}

// The notes of kind `kind` become the loudest of the press's notes (one above the loudest other), so the box shows them.
export function game_note_top(game, kind) {
  let loudest = 0;
  for (let i = 0; i < game.note_n; i++) if (game.note_kind[i] !== kind && game.note_pri[i] > loudest) loudest = game.note_pri[i];
  for (let i = 0; i < game.note_n; i++) if (game.note_kind[i] === kind && game.note_pri[i] <= loudest) game.note_pri[i] = loudest + 1;
}

// The notes of kind `kind` become louder than every note of kind `under` in the list (one above the loudest of them), so the box shows them
// and the others wait. Notes of other kinds are left as they are.
export function game_note_over(game, kind, under) {
  let loudest = -1;
  for (let i = 0; i < game.note_n; i++) if (game.note_kind[i] === under && game.note_pri[i] > loudest) loudest = game.note_pri[i];
  if (loudest < 0) return;
  for (let i = 0; i < game.note_n; i++) if (game.note_kind[i] === kind && game.note_pri[i] <= loudest) game.note_pri[i] = loudest + 1;
}

// The notes that wait become the quietest, so the press's own line shows first and they follow it (age is kept: they still run out).
export function game_notes_quiet(game) {
  for (let i = 0; i < game.note_n; i++) game.note_pri[i] = Math.min(game.note_pri[i], NOTE_PRI_QUIET);
}
