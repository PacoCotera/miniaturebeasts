// The Loika the goal follows (the reference's metBest, followSet and followFront): the one he last faced, watched or noted; before any of
// those, the first he met that has not gone home. A Loika newly seen never takes it.
import { her_follow_put, her_heard_put, her_prints_put } from '../state/her.mjs';
import { game_here } from '../state/game.mjs';
import { night_is_routine, night_is_named, night_rec, day_is_light, at_dawn } from '../state/night.mjs';
import { front_new, front_find, FRONT_LOIKA } from './front.mjs';
import { realm_cheb } from '../state/realm.mjs';
import { PLACE_RECS, PHASE_PLACE } from '../data/expedition.mjs';
import { SP_FLAGS, SPF_ROUTINE } from '../data/species.mjs';
import { feed_sees } from './feed.mjs';
import { cheb } from './cheb.mjs';
import { bed_near } from './bed.mjs';
import { target_place } from '../state/map-target.mjs';
import { HAB_NONE, GOT_COAT, GOT_FACE, GOT_PLACE, TELL_RANGE } from '../data/habit.mjs';
import { MSG_HAB_TELL } from '../data/codes.mjs';
import { GROUND_CAVE, LAND_MEADOWS } from '../data/hold.mjs';
import { HOME_KIND_LANDS } from '../data/home-kinds.mjs';
import { camera_shown_has } from './camera.mjs';
import { ID_MAX, NAP_ASLEEP } from '../data/night.mjs';
import { joined_reaches } from './joined.mjs';

const faced = front_new();
const cut = new Set();   // the Loikas follow_best has found no walk reaches, while it looks for the next

// Where the pod of Loika `id` lies on the ground: its place (cell) and its row there, in `out`; 1 when it does, else 0.
export function follow_pod_of(game, id, out) {
  for (let cell = 0; cell < PLACE_RECS; cell++) {
    const pods = game.place[cell].pod;
    for (let i = 0; i < pods.count; i++) {
      if (pods.loika[i] !== id) continue;
      out.cell = cell;
      out.row = i;
      return 1;
    }
  }
  return 0;
}

const PRINTS_NEAR = 2;    // tiles from the empty spot at which the lead moves on
const PRINTS_REACH = 8;   // tiles on from the spot that the lead moves at most
const SQUARES = GOT_COAT | GOT_FACE | GOT_PLACE;   // the three squares of a habit's record
const lying = { cell: 0, row: 0 };

// Was Loika `id` fed today, or is it dawn and her pod from the night that turned still lies? (The fed list is emptied when the night
// turns; her pod opens at morning, rules/night.mjs night_wake.) Her pod is hers to take until then. A nap pod is not the night's: one
// he never fed does not keep the line.
export function follow_fed(game, id) {
  if (game.night.fed[id] !== 0) return true;
  return at_dawn(game) && follow_pod_of(game, id, lying) === 1 && game.place[lying.cell].pod.night[lying.row] <= NAP_ASLEEP;
}

// The Loika fed today whose pod lies on the ground and is not yet taken up: from nightfall until he takes her up or first light she comes
// before any Loika still to feed. With two such pods, the nearer: by the places between, then by the tiles within his own place.
function follow_sleeper(game) {
  const night = game.night;
  let best = -1;
  let best_gap = 0;
  for (let i = 0; i < night.met_n; i++) {
    const id = night.met_id[i];
    if (night.home[id] !== 0 || !follow_fed(game, id) || follow_pod_of(game, id, lying) === 0) continue;
    const pods = game.place[lying.cell].pod;
    const tiles = lying.cell === game.cell ? Math.abs(pods.x[lying.row] - game.x) + Math.abs(pods.y[lying.row] - game.y) : 0;
    const gap = realm_cheb(lying.cell, game.cell) * 1000 + tiles;
    if (best < 0 || gap < best_gap) { best = id; best_gap = gap; }
  }
  return best;
}

// The tile (y * 256 + x) where Loika `id` stands now when she is within hearing reach of him: the reach at which a habit's tell is heard
// behind the veil (habit.mjs tell_seen: TELL_RANGE tiles, by cheb; never in a cave), she named and not hiding. -1 otherwise.
export function follow_heard_tile(game, id, lv = null) {
  if (game.phase !== PHASE_PLACE || night_is_routine(game.night, id) === 0 || (lv !== null && lv.ground === GROUND_CAVE)) return -1;
  const pl = game_here(game);
  for (let i = 0; i < pl.cr_n; i++) {
    if (pl.cr_id[i] !== id || pl.cr_hide[i] !== 0) continue;
    if (cheb(pl.cr_x[i], pl.cr_y[i], game.x, game.y) <= TELL_RANGE) return pl.cr_y[i] * 256 + pl.cr_x[i];
  }
  return -1;
}

// Every step she is heard (follow_heard_tile) in the place she was last seen in and not in the picture, that tile is where she was last
// seen from now: the line toward it reads "last seen <side>" when she walks out of hearing, and the tile is still unseen empty.
function follow_heard_note(game, lv) {
  for (let id = 0; id < ID_MAX; id++) {
    if (game.her.seen_cell[id] !== game.cell) continue;
    const tile = follow_heard_tile(game, id, lv);
    if (tile >= 0 && feed_sees(game, id) === 0) her_heard_put(game.her, id, tile);
  }
}

// 1 when Loika `id` was last seen in the place he stands in, that tile is in the picture with her not on it (feed.mjs forget_gone drops
// seen_tile when it has been in his sight so, and keeps last_tile), and she is not in the picture: she has moved on from it. Once the
// tile has left the picture it is 0 again and the line names its side.
export function follow_past(game, id) {
  if (game.phase !== PHASE_PLACE || game.her.seen_cell[id] !== game.cell) return 0;
  const tile = game.her.last_tile[id];
  if (tile < 0 || game.her.seen_tile[id] >= 0 || camera_shown_has(game, tile & 255, tile >> 8) === 0) return 0;
  return feed_sees(game, id) === 1 ? 0 : 1;
}

// Is Loika `id` named, not gone home and not one no walk reaches (`cut`, while follow_best looks for the next)?
function follow_open(night, id) {
  return id >= 0 && !cut.has(id) && night_is_routine(night, id) === 1 && night.home[id] === 0 ? 1 : 0;
}

// Is Loika `id`, the one he follows, still the line's: named and not gone home, and fed with her pod not taken, or unfed and on the screen;
// with fruit in his hand an unfed one he has seen keeps the line off the screen too, until she is fed or the fruit is gone, or he has come
// to the place she was last seen, she has moved on and is beyond hearing (the line then reads the place alone).
function follow_kept(game, id, lv) {
  const night = game.night;
  if (follow_open(night, id) === 0) return 0;
  if (night.fed[id] !== 0 || follow_on_screen(game, id) === 1) return 1;
  if (game.carry <= 0 || game.her.seen_cell[id] < 0) return 0;
  return follow_past(game, id) === 1 && follow_heard_tile(game, id, lv) < 0 ? 0 : 1;
}

// Is the creature `i` of the place a named Loika whose habit plays, her tell line shown to him (game.told: named, not hiding, within the
// tell's range when it was said) and a square of her record of it still to learn? Fed or noted before does not matter.
function told_is(game, pl, i) {
  const id = pl.cr_id[i];
  if (!game.told.has(id) || cut.has(id)) return 0;
  if (pl.cr_hab[i] === HAB_NONE || pl.cr_hide[i] !== 0 || night_is_routine(game.night, id) === 0) return 0;
  if (game.night.home[id] !== 0 || (SQUARES & ~night_rec(game.night, id, pl.cr_hab[i])) === 0) return 0;
  return cheb(pl.cr_x[i], pl.cr_y[i], game.x, game.y) <= TELL_RANGE ? 1 : 0;
}

// The nearest Loika whose habit plays and is told (told_is): the line is hers from the tell until it has played, is lost or every square of
// it is learned, wherever she stands on the screen and whoever held the line. -1 for none.
function follow_told(game) {
  return game.phase === PHASE_PLACE ? follow_nearest(game, told_is) : -1;
}

// 1 when the message box shows a tell line (`kind`) and no Loika whose habit plays and whose tell was shown is in the picture: the line
// then says no "keep still" (keeping still from there notes nothing; the top line names her and the side). Else 0.
export function follow_tell_away(game, kind) {
  if (kind !== MSG_HAB_TELL) return 0;
  const pl = game_here(game);
  for (let i = 0; i < pl.cr_n; i++) {
    // one whose habit plays and whose tell was shown is in the picture
    if (game.told.has(pl.cr_id[i]) && pl.cr_hab[i] !== HAB_NONE && feed_sees(game, pl.cr_id[i]) === 1) return 0;
  }
  return 1;
}

// The tile (y * 256 + x) where Loika `id` stands now while her tell or habit is heard (her tell line was shown, her habit plays here and
// she is within the tell's range); -1 otherwise: the last-seen line then points at her, not at the tile she was last seen on.
export function follow_told_tile(game, id) {
  if (game.phase !== PHASE_PLACE || !game.told.has(id)) return -1;
  const pl = game_here(game);
  for (let i = 0; i < pl.cr_n; i++) {
    if (pl.cr_id[i] === id && told_is(game, pl, i) === 1) return pl.cr_y[i] * 256 + pl.cr_x[i];
  }
  return -1;
}

const bed_pod = { cell: 0, row: 0 };

// The fed Loika he stands within two tiles of her bed, her pod not lying, no map target or pod in the Case before it, whether or not her
// own tell is playing (then the top line shows the tell, not the bed), else -1. The hold's filter reads this one (keep.mjs).
export function follow_bed_near(game, lv) {
  if (game.phase !== PHASE_PLACE || game.hold.pod_n > 0 || target_place(game) >= 0) return -1;
  const id = follow_best(game, lv);
  if (id < 0 || game.night.fed[id] === 0 || follow_pod_of(game, id, bed_pod) === 1) return -1;
  return bed_near(game, id) === 1 ? id : -1;
}

// The Loika whose bed line the top line shows ("Her bed is near"): the one at her bed (follow_bed_near) while her tell is not playing.
// The one test the check button and her page share with the line (status.mjs).
export function follow_bed_here(game, lv) {
  const id = follow_bed_near(game, lv);
  return id >= 0 && follow_told_tile(game, id) < 0 ? id : -1;
}

// How close, in tiles, an unfed Loika in sight stands to take the line from a kept one that is out of sight (follow_beside).
const BESIDE_TILES = 3;

// The Loika the goal follows: her id, or -1 when none is met (or all met have gone home). A sleeper in her pod comes first, and a fed
// Loika he follows while her pod is not taken (her line is never displaced). Then the one whose habit plays (follow_told), unless an
// unfed Loika in the picture holds the line: it stays hers (to feed her, or the fruit line for
// her) until she is fed or leaves the picture (by day; by night the tell is as before).
// The holder is the one he follows (faced, watched or noted) while she is unfed and on the screen:
// no other Loika takes the line from her.
// Else the unfed Loika on the screen nearest to him; else the old rule. (follow_pick.) An unfed Loika no walk reaches from where he stands
// is never the one (follow_cut_off): the pick is made again without her, so the line goes to the next Loika or to none.
export function follow_best(game, lv = null) {
  let id = follow_pick(game, lv);
  for (; id >= 0 && follow_cut_off(game, lv, id); id = follow_pick(game, lv)) cut.add(id);
  cut.clear();
  return id;
}

// The tile (y * 256 + x) the top line points at for the unfed Loika `id` in the place he stands in: where her tell is heard, where she is
// heard, where she is in the picture, else where she was last seen; -1 when the line names no tile of this place.
function follow_goal_tile(game, lv, id) {
  const told = follow_told_tile(game, id);
  if (told >= 0) return told;
  const heard = follow_heard_tile(game, id, lv);
  if (heard >= 0) return heard;
  if (feed_sees(game, id) === 1) {
    const pl = game_here(game);
    for (let i = 0; i < pl.cr_n; i++) if (pl.cr_id[i] === id) return pl.cr_y[i] * 256 + pl.cr_x[i];
  }
  return game.her.seen_cell[id] === game.cell ? game.her.last_tile[id] : -1;
}

// Does no walk reach a tile beside the unfed Loika `id` from where he stands? The line never gives a side toward her, nor "feed her": a
// side leads where no step goes. She stays in the world, the picture and the foot.
function follow_cut_off(game, lv, id) {
  if (game.phase !== PHASE_PLACE || follow_fed(game, id)) return false;
  const tile = follow_goal_tile(game, lv, id);
  return tile >= 0 && joined_reaches(game, tile & 255, tile >> 8) === 0;
}

// The pick of follow_best, leaving out the Loikas in `cut`.
function follow_pick(game, lv) {
  const sleeper = follow_sleeper(game);
  if (sleeper >= 0) return sleeper;
  const holder = follow_holder(game, lv);
  const told = follow_told(game);
  if (told >= 0 && told !== holder && holder >= 0 && fed_keeps(game, holder)) return holder;
  if (told >= 0 && !(day_is_light(game.spent) && holder >= 0 && follow_on_screen(game, holder) === 1)) return told;
  return holder;
}

// The Loika that holds the line when no tell takes it.
function follow_holder(game, lv) {
  const beside = follow_beside(game);
  if (beside >= 0) return beside;
  const kept = follow_kept(game, game.her.follow, lv);
  if (kept === 1) return game.her.follow;
  const seen = follow_screen(game);
  if (seen >= 0) return seen;
  return follow_old(game);
}

// With fruit in hand, the unfed named Loika in sight within BESIDE_TILES takes the line from the one he follows when she is unfed and not
// in sight (kept only by being heard or last seen); a fed one keeps her line. -1 for none.
function follow_beside(game) {
  const id = game.her.follow;
  if (game.carry <= 0 || (id >= 0 && (game.night.fed[id] !== 0 || follow_on_screen(game, id) === 1))) return -1;
  return follow_nearest(game, beside_is);
}

// Is creature `i` a named unfed Loika in sight within BESIDE_TILES of him?
function beside_is(game, pl, i) {
  return screen_is(game, pl, i) === 1 && cheb(pl.cr_x[i], pl.cr_y[i], game.x, game.y) <= BESIDE_TILES ? 1 : 0;
}

// The old rule: the one he follows if not gone home, else the first he met that has not.
function follow_old(game) {
  const night = game.night;
  const id = game.her.follow;
  if (follow_open(night, id) === 1) return id;
  for (let i = 0; i < night.met_n; i++) {
    if (follow_open(night, night.met_id[i]) === 1) return night.met_id[i];
  }
  return -1;
}

// Is the named Loika `id` on the screen now, in his sight and not yet fed today?
function follow_on_screen(game, id) {
  const night = game.night;
  return game.phase === PHASE_PLACE && !cut.has(id) && night.fed[id] === 0 && night.home[id] === 0 && feed_sees(game, id) === 1 ? 1 : 0;
}

// The id of the creature of this place that stands nearest to him among those `wanted(game, pl, i)` says 1 for; -1 when none.
function follow_nearest(game, wanted) {
  const pl = game_here(game);
  let best = -1;
  let best_d = 0;
  for (let i = 0; i < pl.cr_n; i++) {
    if (wanted(game, pl, i) === 0) continue;
    const dx = pl.cr_x[i] - game.x;
    const dy = pl.cr_y[i] - game.y;
    if (best < 0 || dx * dx + dy * dy < best_d) { best = pl.cr_id[i]; best_d = dx * dx + dy * dy; }
  }
  return best;
}

// Is creature `i` a named Loika-kind routine creature on the screen now, not yet fed today?
function screen_is(game, pl, i) {
  const id = pl.cr_id[i];
  return (SP_FLAGS[pl.cr_sp[i]] & SPF_ROUTINE) !== 0 && night_is_routine(game.night, id) === 1 && follow_on_screen(game, id) === 1 ? 1 : 0;
}

// The named Loika on the screen now, not yet fed today, who stands nearest to him: the goal band speaks of her. -1 when none.
export function follow_screen(game) {
  return game.phase === PHASE_PLACE ? follow_nearest(game, screen_is) : -1;
}

// Is the pod of Loika `id` in the Case (taken up)?
function pod_in_case(game, id) {
  for (let i = 0; i < game.hold.pod_n; i++) if (game.hold.pod_loika[i] === id) return true;
  return false;
}

// Was Loika `id` fed today with her pod not yet taken and she not gone home: her line is never displaced.
export function fed_keeps(game, id) {
  return follow_fed(game, id) && game.night.home[id] === 0 && !pod_in_case(game, id);
}

// Does the Loika he follows (`now`) keep the line against the unfed Loika `id`: she was fed today and her pod is not yet taken, or he holds
// fruit and she is unfed and kept (follow_kept): until she is fed or the fruit is gone.
function follow_holds(game, now, id) {
  const night = game.night;
  if (now < 0 || now === id || night.fed[id] !== 0) return false;
  if (night.fed[now] !== 0) return fed_keeps(game, now);
  return game.carry > 0 && follow_kept(game, now) === 1;
}

// He faced, watched or noted Loika `id`: the goal follows her, if she is named. The Loika he follows keeps the line (follow_holds):
// facing, watching or noting an unfed one does not take it from her (feeding another does: she is fed then).
export function follow_set(game, id) {
  if (night_is_routine(game.night, id) === 1 && !follow_holds(game, game.her.follow, id)) her_follow_put(game.her, id);
}

// He offers fruit to Loika `id`, who is in front of him: the line is hers whatever it held (the offer is the one thing that moves it).
export function follow_take(game, id) {
  if (night_is_routine(game.night, id) === 1) her_follow_put(game.her, id);
}

// After an action in a place: the Loika he faces is the one followed.
export function follow_front(game, lv) {
  front_find(game, lv, faced);
  if (faced.kind === FRONT_LOIKA) follow_set(game, game_here(game).cr_id[faced.slot]);
  follow_heard_note(game, lv);
  follow_keep(game, lv);
}

// By day, does the line of Loika `id` lead to an empty spot: he stands within PRINTS_NEAR tiles of the tile it leads to (the last-seen
// tile) in the place she was seen in, and she is neither in the picture nor heard?
function prints_due(game, lv, id) {
  const her = game.her;
  if (game.phase !== PHASE_PLACE || !day_is_light(game.spent) || her.seen_cell[id] !== game.cell || her.last_tile[id] < 0) return 0;
  const spot = her.last_tile[id];
  if (cheb(spot & 255, spot >> 8, game.x, game.y) > PRINTS_NEAR) return 0;
  return feed_sees(game, id) === 0 && follow_heard_tile(game, id, lv) < 0 ? 1 : 0;
}

// The tile (y * 256 + x) her prints lead to from the spot (sx, sy), toward where she stands now at (cx, cy): the farthest tile he can
// reach among the first PRINTS_REACH on that way (her own tile when she is nearer); when none of those is ground he can reach (water,
// rock, a cliff), on along the same way to the first tile he can reach (her own tile ends the way). -1 for none.
function prints_tile(lv, sx, sy, cx, cy) {
  const dist = cheb(sx, sy, cx, cy);
  const at = (along) => {
    const x = sx + Math.round(((cx - sx) * along) / dist);
    const y = sy + Math.round(((cy - sy) * along) / dist);
    return lv === null || lv.grid.reach[y * lv.grid.width + x] !== 0 ? y * 256 + x : -1;
  };
  for (let along = Math.min(dist, PRINTS_REACH); along > 0; along--) {
    const tile = at(along);
    if (tile >= 0) return tile;
  }
  for (let along = PRINTS_REACH + 1; along <= dist; along++) {
    const tile = at(along);
    if (tile >= 0) return tile;
  }
  return -1;
}

// At an empty spot (prints_due) the lead moves once, to where her prints lead (prints_tile). The line then reads "her prints lead <side>"
// from there; at the new spot the same again, until she is in the picture or heard. By night her pod line rules.
function follow_prints(game, lv, id) {
  if (prints_due(game, lv, id) === 0) return;
  const spot = game.her.last_tile[id];
  const pl = game_here(game);
  for (let i = 0; i < pl.cr_n; i++) {
    if (pl.cr_id[i] !== id) continue;
    const to = prints_tile(lv, spot & 255, spot >> 8, pl.cr_x[i], pl.cr_y[i]);
    if (to >= 0) her_prints_put(game.her, id, to);
    return;
  }
}

// The Loika the line speaks of is the one it follows from here on, until she is off the screen or fed and gone: she is kept, so a nearer
// Loika walking up later does not take the line. The one whose tell was shown is not written: the line is hers only while her habit
// plays (follow_told), and after it the Loika he followed before has the line again.
export function follow_keep(game, lv = null) {
  const id = follow_best(game, lv);
  if (id >= 0 && !game.told.has(id)) follow_set(game, id);
  if (id >= 0) follow_prints(game, lv, id);
}

// Is the first rung of the goal ladder (no Loika met) for any creature, not a Loika? In a place of another land than the Meadows whose
// ground no Loika lives on "Find a Loika" is not true of the place. The Loika's ground is her row of the home kinds (the first; the same
// lands as land/life-k.mjs LIFE_LOIKA_LANDS: meadow and pond edge). 1 or 0.
export function follow_any_kind(game) {
  const world = game.world;
  if (world === null || world.slot === LAND_MEADOWS || game.cell < 0) return 0;
  return ((HOME_KIND_LANDS[0] >> world.realm.land[game.cell]) & 1) === 0 ? 1 : 0;
}

function named_is(game, pl, i) {
  return night_is_named(game.night, pl.cr_id[i]);
}

// The nearest creature of his place that is named, or -1.
export function follow_named_near(game) {
  return follow_nearest(game, named_is);
}
