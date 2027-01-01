// The news he must not miss: the lines that stand over every other line of the press that raised them (rules/notes.mjs, the one place that
// chooses the box's line). The day's turn: dusk, night (and the cassette's night line, which the code made to stand first on the night's
// card), a new day, her pod that woke where it lay; and what keeps his Probe whole: the lightning warning and a plate lost (the first, and
// "Struck again"). Every other line (a creature's, the wait's own "Kept still", a tell, a beat) stands below them.
import {
  MSG_DUSK, MSG_DUSK_FED, MSG_DUSK_KINDS, MSG_NIGHT, MSG_NIGHT_FED, MSG_NIGHT_FED_MORE, MSG_NIGHT_KINDS, MSG_WOKE_SET,
  MSG_NIGHT_CASSETTE, MSG_NEW_DAY, MSG_PLATE_LOST_FIRST, MSG_STRUCK_AGAIN, MSG_SIGN_WARN,
} from './codes.mjs';

// What a news line's priority is raised by: above any other line's, whatever that one was made at or raised to.
export const NEWS_LIFT = 16;

const NEWS = [];
for (const kind of [
  MSG_DUSK, MSG_DUSK_FED, MSG_DUSK_KINDS, MSG_NIGHT, MSG_NIGHT_FED, MSG_NIGHT_FED_MORE, MSG_NIGHT_KINDS, MSG_WOKE_SET,
  MSG_NIGHT_CASSETTE, MSG_NEW_DAY, MSG_PLATE_LOST_FIRST, MSG_STRUCK_AGAIN, MSG_SIGN_WARN,
]) NEWS[kind] = 1;

// 1 when a message kind is news.
export function news_is(kind) {
  return NEWS[kind] === 1 ? 1 : 0;
}
