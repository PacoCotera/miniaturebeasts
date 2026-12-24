// The two questions about where a tile is that the reference asks apart. Each caller asks the one the reference asks at that place: most
// ask `inSight` (a note, a naming, a wait's snapshot, the check button's creature), a few also ask `onScreen` (a habit that plays, a
// creature that plays or sleeps and takes the check button).
import { WINDOW_X, WINDOW_Y } from '../data/night.mjs';
import { sight_d2, day_is_light } from '../state/night.mjs';
import { game_here } from '../state/game.mjs';

// Is the tile (x, y) in his sight, wherever it lies: the reference's inSight. By day everything is in it; at night the lamp's
// limit; in the bank the bank's.
export function sight_reaches(game, x, y) {
  const dx = x - game.x;
  const dy = y - game.y;
  const lim = sight_d2(game);
  return lim === 0 || dx * dx + dy * dy <= lim ? 1 : 0;
}

// Is the tile (x, y) on the walk view's screen: the reference's onScreen (tileInView), WINDOW_X across and WINDOW_Y up and down
// of him, whatever his sight reaches.
export function sight_on_screen(game, x, y) {
  return Math.abs(x - game.x) <= WINDOW_X && Math.abs(y - game.y) <= WINDOW_Y ? 1 : 0;
}

// Is creature i before his eyes: not gone or hiding, in clear sight and on the screen (a Tuliko's airing starts only so).
export function sight_before_eyes(game, i) {
  const pl = game_here(game);
  if (pl.cr_gone[i] !== 0 || pl.cr_hide[i] !== 0) return 0;
  return sight_reaches(game, pl.cr_x[i], pl.cr_y[i]) & sight_on_screen(game, pl.cr_x[i], pl.cr_y[i]);
}

// Is it day: before dusk (a Tuliko's airing begins only then).
export function sight_by_day(game) {
  return day_is_light(game.spent) ? 1 : 0;
}
