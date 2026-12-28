// What the night's world turn tells (the reference's realmTurn :4101-4130): the turn's draws leave a tally (a kind's drift) and
// `news_notes` makes the day's notes from it, at most three, in the reference's order. The tally is made for the night and let go with
// it (nothing of it is held between turns).
import { MAP_W, MAP_CELLS } from '../data/expedition.mjs';
import { NOTE_PRI_DAY } from '../data/day.mjs';
import { MSG_TURN_FRUIT, MSG_TURN_MOVED, MSG_TURN_STORM, MSG_TURN_YOUNG, MSG_TURN_QUIET } from '../data/codes.mjs';
import { ROAM_FIELDS, ROAM_F_KIND } from '../data/seed-file.mjs';
import { SP_N } from '../data/species.mjs';
import { WAY_CLOSE } from '../data/walk.mjs';
import { LAND_OPEN, TURN_PLACE_HEATH } from '../data/turn.mjs';
import { realm_in_hills } from '../state/realm.mjs';
import { game_note_add } from '../state/game.mjs';
import { weather_last_storm_set } from '../state/weather.mjs';
import { dock_known_has } from '../state/dock.mjs';
import { kind_told } from './told.mjs';
import { idle_way_over } from './idle-way.mjs';
import { turn_place_kind } from './turn-place.mjs';

const NEWS_LINES = 3;     // the reference's `lines.slice(0, 3)`: the young one's line comes only while there is room
const NEWS_MOVED_MIN = 2; // a kind that moved fewer times than this is not told of
const NEWS_STEPS_SPAN = 4096; // above any count of creatures: a drift's rank is known, way, count

// dx, dy, steps: a kind's drift in x and in y, and how many steps it made; kinds: the kinds of the land (kinds_of), kinds_n how many;
// charged: the cells where the storm charged a stone, charged_n how many; marked_n: the cells the storm had marked; young_kind and
// young_cell: the first young one that came (-1 when none came).
export function news_new() {
  return {
    dx: new Int16Array(SP_N), dy: new Int16Array(SP_N), steps: new Int16Array(SP_N), kinds: new Uint8Array(SP_N), kinds_n: 0,
    charged: new Int16Array(MAP_CELLS), charged_n: 0, marked_n: 0, young_kind: -1, young_cell: -1,
  };
}

// A young one of kind `sp` came to `cell`; only the first is told.
export function news_young(news, sp, cell) {
  if (news.young_cell >= 0) return;
  news.young_kind = sp;
  news.young_cell = cell;
}

// The storm charged a stone in `cell`.
export function news_charged(news, cell) {
  news.charged[news.charged_n++] = cell;
}

// kinds: the kinds the land holds, in the order the new game's list first has them (the reference's hereKinds: the land's kinds, each of
// which the new game's list holds; the baked lists of all 58 seeds give the kinds in that order). Returns how many.
export function kinds_of(realm, kinds) {
  let count = 0;
  for (let i = 0; i < realm.roam_n; i++) {
    const sp = realm.roam_cr[i * ROAM_FIELDS + ROAM_F_KIND];
    let at = 0;
    while (at < count && kinds[at] !== sp) at++;
    if (at === count) kinds[count++] = sp;
  }
  return count;
}

// A creature of kind `sp` stepped from cell `from` to cell `to`.
export function news_moved(news, sp, from, to) {
  news.dx[sp] += (to % MAP_W) - (from % MAP_W);
  news.dy[sp] += ((to / MAP_W) | 0) - ((from / MAP_W) | 0);
  news.steps[sp] += 1;
}

// The kind to tell of: one that moved twice or more, known kinds first, then those that drifted a way, then the most steps; the first of
// the land's kinds when equal. A kind not known tells only when it drifted a way. Returns the kind, or -1.
function moved_kind(game, news) {
  let best = -1;
  let best_rank = 0;
  for (let k = 0; k < news.kinds_n; k++) {
    const sp = news.kinds[k];
    if (news.steps[sp] < NEWS_MOVED_MIN) continue;
    const known = dock_known_has(game.dock, sp);
    const way = idle_way_over(news.dx[sp], news.dy[sp], news.steps[sp]);
    if (known === 0 && way === WAY_CLOSE) continue;
    const rank = ((known * 2 + (way !== WAY_CLOSE ? 1 : 0)) * NEWS_STEPS_SPAN) + news.steps[sp];
    if (rank > best_rank) {
      best = sp;
      best_rank = rank;
    }
  }
  return best;
}

// One of the turn's lines, said after "Night passed"; returns 1, the lines it makes.
function say(game, kind, first, second) {
  game_note_add(game, { kind, first, second, pri: NOTE_PRI_DAY, age: 0 });
  return 1;
}

// The herd's line: the kind and the way it drifted, or that it spread out. Returns how many lines it made.
function moved_say(game, news) {
  const sp = moved_kind(game, news);
  if (sp < 0) return 0;
  const way = idle_way_over(news.dx[sp], news.dy[sp], news.steps[sp]);
  return say(game, MSG_TURN_MOVED, kind_told(game, sp) === 1 ? sp : -1, way);
}

// The kind of place a turn's line names: open ground in the Hills is the heath.
function place_told(game, place) {
  return place === LAND_OPEN && realm_in_hills(game.world) === 1 ? TURN_PLACE_HEATH : place;
}

// The storm's line, said once: where it charged stones, and again only when that place changed. What it said is kept (a turn that
// charged nothing keeps the last word, unless the storm marked nothing at all). Returns how many lines it made.
function storm_say(game, news) {
  const weather = game.weather;
  const place = news.charged_n > 0 ? place_told(game, turn_place_kind(game.world.realm, news.charged, news.charged_n)) : -1;
  let lines = 0;
  if (place >= 0 && weather.last_storm === 0) lines = say(game, MSG_TURN_STORM, place, 0);
  else if (place >= 0 && weather.last_storm !== place + 1) lines = say(game, MSG_TURN_STORM, place, 1);
  if (place >= 0 || news.marked_n === 0) weather_last_storm_set(weather, place);
  return lines;
}

// The young one's line, where it came: told only when the turn has room for it. Returns how many lines it made.
function young_say(game, news) {
  if (news.young_cell < 0) return 0;
  const place = place_told(game, turn_place_kind(game.world.realm, [news.young_cell], 1));
  return say(game, MSG_TURN_YOUNG, kind_told(game, news.young_kind) === 1 ? news.young_kind : -1, place);
}

// The notes of the night's turn: `borne` is how many bushes bear again. A turn with nothing to tell says so.
export function news_notes(game, news, borne) {
  news.kinds_n = game.world === null ? 0 : kinds_of(game.world.realm, news.kinds);
  let lines = moved_say(game, news) + storm_say(game, news);
  if (borne > 0) lines += say(game, MSG_TURN_FRUIT, borne, 0);
  if (lines < NEWS_LINES) lines += young_say(game, news);
  if (lines === 0) say(game, MSG_TURN_QUIET, 0, 0);
}
