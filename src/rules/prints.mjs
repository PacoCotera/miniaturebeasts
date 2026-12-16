// Her prints at a haunt she has left (the reference's printsHere, printsToRead, printsReadNear and readPrints, index.html f901589;
// leftHaunts in src/logic/habits.mjs, printFree and printMark in src/logic/wild-rules.mjs). Her routine keeps her at a haunt for each part
// of the day; the haunts she has moved on from leave prints at their stand tile until the end of the next morning, and the one she bolted
// from leaves its prints at once. The explorer reads them from a tile away: it opens the empty haunt card (when she was there, where she
// went), puts the haunt on her page and writes the Log's row; it gives no Data and spends one light. A print read already opens the card
// again, and spends nothing.
// Writes only through state/ (night_read_set, night_rec_set, her_keep_put, book_add and the haunt card). The place's creatures and haunts
// are read as they are.
// The paw drawn on the print's tile is the pieces pack's (prints_marks gives the tiles and ages; dew turns the page gives its paws are not
// built). Not here: the paw's juice (art for the art desk), a tuft lying on the print (picked up with the tufts' own check), and ✓
// being hers while a named Loika is near (the reference's keep still, which the rewrite does not make).
import {
  PRINT_RT, PRINT_MAX, CAMP_RING, PRINT_AGE_FRESH, PRINT_AGE_OLDER, PRINT_AGE_FAINT, PRINT_MARK_RING, PRINT_NEAR, PRINT_STAY,
  PRINT_WENT_ANY,
  PRINT_SAY_YDAY, PRINT_SAY_BOLTED, PRINT_SAY_WENT, PRINT_SAY_LEFT, PRINT_SAY_FRESH, PRINT_SAY_CAMP,
} from '../data/prints.mjs';
import { SLOT_BED, SLOT_N, NO_SITE, TILE_KEY } from '../data/creatures.mjs';
import { DAY_PART_N, PART_DAWN, PART_MORNING, PART_AFTERNOON, PART_DUSK, PART_NIGHT } from '../data/day.mjs';
import { GROUND_CAVE } from '../data/hold.mjs';
import { FEAT_MARK } from '../data/pieces.mjs';
import { HAB_NONE, HAB_SLEEP, GOT_PLACE } from '../data/habit.mjs';
import { EASE_GONE } from '../data/ease.mjs';
import { HINT_BED, HINT_OF_SITE } from '../data/diet.mjs';
import { BOOK_PRINTS } from '../data/log.mjs';
import { EV_READ_PRINTS, MSG_MORNING_FIND, MSG_NONE } from '../data/codes.mjs';
import { DIR_DX, DIR_DY } from '../data/walk.mjs';
import { haunt_put, haunt_to_put } from '../state/haunt.mjs';
import { game_here, game_emit, game_press_start, game_set_msg } from '../state/game.mjs';
import { grid_holds } from '../state/grid.mjs';
import { camp_set, camp_add, camp_made, camp_id, camp_site, camp_night, camp_tile, camp_read_has, camp_read_add } from '../state/camp.mjs';
import { night_read_has, night_read_add, night_rec_set, night_is_named } from '../state/night.mjs';
import { her_keep_put, her_keep_place } from '../state/her.mjs';
import { book_add, book_when_put } from '../state/book.mjs';
import { day_part } from '../state/night.mjs';
import { book_from } from '../state/book.mjs';
import { cheb } from './cheb.mjs';
import { doings_new, haunts_slot, haunts_stand } from './haunts.mjs';
import { stand_ground } from './stand.mjs';
import { sight_reaches, sight_on_screen } from './sight.mjs';
import { field_for } from './creatures.mjs';
import { sites_walkable } from './sites.mjs';

export const PRINTS_NONE = 0;
export const PRINTS_NEW = 1;       // a print waits to be read
export const PRINTS_AGAIN = 2;     // a print read already lies within reach: it opens the card again

// The prints of the place, as fixed lists: the creature (its place in the place's list), the haunt (its place in the site list), the part
// of day she was there, yesterday's, bolted, the haunt she went to in the dew and the part she left at, the stand tile, the tile the print
// is drawn on (-1 for none).
const PRINT_LIST = {
  count: 0,
  cr: new Uint8Array(PRINT_MAX), site: new Int16Array(PRINT_MAX), part: new Uint8Array(PRINT_MAX), yday: new Uint8Array(PRINT_MAX),
  find: new Int8Array(PRINT_MAX), gone: new Uint8Array(PRINT_MAX), to: new Int16Array(PRINT_MAX), to_part: new Uint8Array(PRINT_MAX),
  sx: new Uint8Array(PRINT_MAX), sy: new Uint8Array(PRINT_MAX), mx: new Int16Array(PRINT_MAX), my: new Int16Array(PRINT_MAX),
};

// What is being listed (the creature, her place's sites and doings), and what the last check chose.
const DOINGS = doings_new();
const WORK = { lv: null, sites: null, creature: 0, cur: NO_SITE, dew_now: 0 };
const PICK = { print: -1, kind: PRINTS_NONE };

// Do two haunts lie at the same tile (a haunt that is none lies nowhere)?
function same_site(first, second) {
  if (first === NO_SITE || second === NO_SITE) return 0;
  return WORK.sites.x[first] === WORK.sites.x[second] && WORK.sites.y[first] === WORK.sites.y[second] ? 1 : 0;
}

// The haunt she keeps at part `part` of the day (the reference's hauntOf).
function haunt_at(game, part) {
  const slot = haunts_slot(DOINGS, PRINT_RT[part]);
  return game_here(game).cr_hs[WORK.creature * SLOT_N + slot];
}

// The dew lies from the start of dusk to the end of the morning.
function dew_lies(part) {
  return part >= PART_DUSK || part <= PART_MORNING ? 1 : 0;
}

// Does a set piece (a bush, a slab, a pod's place; not a mark) stand on the tile.
function feat_on(lv, x, y) {
  for (let feature = 0; feature < lv.feat_n; feature++) {
    if (lv.feat_x[feature] === x && lv.feat_y[feature] === y && lv.feat_kind[feature] !== FEAT_MARK) return 1;
  }
  return 0;
}

// A tile a print may lie on, on the ground alone (the reference's printFree): in the place's inside, reached by the walk, ground she may
// stand on,
// and no set piece of the baked place on it.
export function print_free(lv, x, y) {
  const grid = lv.grid;
  if (x < 1 || y < 1 || x >= grid.width - 1 || y >= grid.height - 1) return 0;
  if (!grid.reach[y * grid.width + x] || !stand_ground(lv, x, y)) return 0;
  return feat_on(lv, x, y) === 0 ? 1 : 0;
}

// Whether the paw sign may be drawn on tile (x, y): a free tile with no crown over it and no decal on it.
export function mark_fits(lv, x, y) {
  if (!print_free(lv, x, y)) return 0;
  const at = y * lv.grid.width + x;
  return lv.grid.clear[at] !== 0 && lv.decal_on[at] === 0 ? 1 : 0;
}

// The tile the print is drawn on (the reference's printMark): the free tile nearest the stand, within PRINT_MARK_RING, with no crown over
// it and no
// decal on it; -1 for none (the read still works).
function print_mark(lv, sx, sy) {
  for (let ring = 0; ring <= PRINT_MARK_RING; ring++) {
    for (let dy = -ring; dy <= ring; dy++) {
      for (let dx = -ring; dx <= ring; dx++) {
        if (cheb(dx, dy, 0, 0) === ring && mark_fits(lv, sx + dx, sy + dy) === 1) return (sy + dy) * TILE_KEY + sx + dx;
      }
    }
  }
  return -1;
}

// What a print is of: the haunt she keeps or kept today, one of yesterday's, or the one she bolted from (read as the lists' yday and gone).
const PRINT_TODAY = 0;
const PRINT_YESTERDAY = 1;
const PRINT_BOLT = 2;
const GONE_CAME = 2;   // in the list's `gone`, which holds 1 for a print she bolted from: the camp's night print, she came by

// One print, when its haunt has a tile to stand on: `kind` is what it is of, `to` the haunt she went to in the dew from the part `to_part`.
function list_push(site, part, kind, to, to_part) {
  const at = haunts_stand(WORK.sites, site, print_free, WORK.lv);
  if (at < 0 || PRINT_LIST.count >= PRINT_MAX) return;
  const k = PRINT_LIST.count;
  const mark = print_mark(WORK.lv, at % TILE_KEY, (at / TILE_KEY) | 0);
  PRINT_LIST.cr[k] = WORK.creature;
  PRINT_LIST.site[k] = site;
  PRINT_LIST.part[k] = part;
  PRINT_LIST.yday[k] = kind === PRINT_YESTERDAY ? 1 : 0;
  PRINT_LIST.find[k] = -1;
  PRINT_LIST.gone[k] = kind === PRINT_BOLT ? 1 : 0;
  PRINT_LIST.to[k] = to;
  PRINT_LIST.to_part[k] = to_part;
  PRINT_LIST.sx[k] = at % TILE_KEY;
  PRINT_LIST.sy[k] = (at / TILE_KEY) | 0;
  PRINT_LIST.mx[k] = mark < 0 ? -1 : mark % TILE_KEY;
  PRINT_LIST.my[k] = mark < 0 ? -1 : (mark / TILE_KEY) | 0;
  PRINT_LIST.count += 1;
}

// Is a print of this haunt listed for the creature already?
function listed(site) {
  for (let k = 0; k < PRINT_LIST.count; k++) if (PRINT_LIST.cr[k] === WORK.creature && same_site(PRINT_LIST.site[k], site)) return 1;
  return 0;
}

// A haunt she left at part `part`, the latest leave first (the reference's `add` in leftHaunts): not the haunt she keeps now, and one print
// for each tile.
// In the dew the print points to the haunt she went to, when the next part is in the dew too and that haunt lies elsewhere.
function left_add(game, site, part, yday) {
  if (site === NO_SITE || same_site(site, WORK.cur) || listed(site)) return;
  const next = (part + 1) % DAY_PART_N;
  const to = WORK.dew_now && dew_lies(next) ? haunt_at(game, next) : NO_SITE;
  const goes = to !== NO_SITE && !same_site(to, site);
  list_push(site, part, yday === 1 ? PRINT_YESTERDAY : PRINT_TODAY, goes ? to : NO_SITE, goes ? next : 0);
}

// The prints of creature `i` (the reference's leftHaunts): the haunt she bolted from, the haunts she kept earlier today and has moved on
// from, and
// while the dew's morning lasts yesterday's afternoon, dusk and night (none on the first day: there is no yesterday).
function creature_prints(game, i, part) {
  const pl = game_here(game);
  WORK.creature = i;
  DOINGS.wary = pl.cr_wary[i];
  DOINGS.drive = pl.cr_drive[i];
  DOINGS.late = pl.cr_late[i];
  WORK.cur = haunt_at(game, part);
  WORK.dew_now = dew_lies(part);
  if (pl.cr_gone[i] !== 0 && WORK.cur !== NO_SITE) list_push(WORK.cur, part, PRINT_BOLT, NO_SITE, 0);
  for (let part_of_day = part - 1; part_of_day >= 0; part_of_day--) {
    const here = haunt_at(game, part_of_day);
    if (!same_site(here, haunt_at(game, part_of_day + 1))) left_add(game, here, part_of_day, 0);
  }
  if (part > PART_MORNING || game.exp_n === 1) return;
  for (let part_of_day = DAY_PART_N - 1; part_of_day >= PART_AFTERNOON; part_of_day--) {
    const here = haunt_at(game, part_of_day);
    if (!same_site(here, haunt_at(game, (part_of_day + 1) % DAY_PART_N))) left_add(game, here, part_of_day, 1);
  }
}

// Does she keep any haunt (a creature of a kind with no routine keeps none)?
function keeps_haunts(game, i) {
  for (let slot = 0; slot < SLOT_N; slot++) if (game_here(game).cr_hs[i * SLOT_N + slot] !== NO_SITE) return 1;
  return 0;
}

// The prints lying in the place now, into the list (the reference's printsHere). None in a cave.
function prints_fill(game, lv) {
  PRINT_LIST.count = 0;
  if (!lv.cw || lv.ground === GROUND_CAVE) return;
  WORK.lv = lv;
  WORK.sites = lv.cw.sites;
  const part = day_part(game.spent);
  camp_prints(game, part);   // the find's prints first: they win the read when an ordinary print lies as near
  for (let i = 0; i < game_here(game).cr_n; i++) {
    if (keeps_haunts(game, i)) creature_prints(game, i, part);
  }
}

// ---------- the morning find ----------
// W4 (owner 2026-11-22 12:5x: "you may find footprints ... next day"): after a night at the camp, the tile an expedition ended on, the
// named wild ones whose way passed within CAMP_RING tiles of it left prints there. Her way is the walk her routine takes between two
// haunts, by the walking distance the creatures step by: from the haunt she keeps at dusk to her night haunt, and from it to the haunt
// she keeps at first light. The print lies on the tile of her way nearest the camp that a print may lie on; a way that comes nowhere
// within the ring leaves none. No tuft: the game keeps no record of a night's rain (the weather's band moves only with the expedition's
// own clock).

// The tile of the way down the walking distance `field`, one step on from tile `at` (y * TILE_KEY + x) that has `steps` steps to go: the
// first neighbour (up, down, left, right) nearer the target, or -1.
function way_next(lv, field, at, steps) {
  const width = lv.grid.width;
  for (let dir = 0; dir < 4; dir++) {
    const x = (at % TILE_KEY) + DIR_DX[dir];
    const y = ((at / TILE_KEY) | 0) + DIR_DY[dir];
    if (grid_holds(lv.grid, x, y) && field[y * width + x] >= 0 && field[y * width + x] < steps) return y * TILE_KEY + x;
  }
  return -1;
}

// The tile of the way down the walking distance `field` from tile `from` that lies nearest the camp, within CAMP_RING of it and fit for
// a print (the nearest first on a tie, from the start); -1 for none.
function way_nearest(lv, camp, field, from) {
  let best = -1;
  let gap = CAMP_RING + 1;
  let at = from;
  for (let steps = field[((from / TILE_KEY) | 0) * lv.grid.width + (from % TILE_KEY)]; at >= 0 && steps >= 0; steps--) {
    const tile_x = at % TILE_KEY;
    const tile_y = (at / TILE_KEY) | 0;
    const near = cheb(tile_x, tile_y, camp.at_x, camp.at_y);
    if (near < gap && mark_fits(lv, tile_x, tile_y) === 1) { gap = near; best = at; }
    at = way_next(lv, field, at, steps);
  }
  return best;
}

// The tile of her way from the haunt `left` to the haunt `reached` that lies nearest the camp (way_nearest); -1 for none, and for a way
// of no length (the same haunt, or two that stand on one tile).
function way_tile(lv, camp, left, reached) {
  if (left === NO_SITE || reached === NO_SITE || same_site(left, reached)) return -1;
  const from = haunts_stand(lv.cw.sites, left, print_free, lv);
  const to = haunts_stand(lv.cw.sites, reached, print_free, lv);
  if (from < 0 || to < 0 || from === to) return -1;
  return way_nearest(lv, camp, field_for(lv.cw, lv, to % TILE_KEY, (to / TILE_KEY) | 0), from);
}

// The prints of the night just passed over the camp, into the camp record: for each named wild one of the place, her two ways.
function camp_find_make(game, lv) {
  const camp = game.trip.camp;
  const pl = game_here(game);
  WORK.sites = lv.cw.sites;
  for (let i = 0; i < pl.cr_n; i++) {
    if (night_is_named(game.night, pl.cr_id[i]) === 0) continue;
    WORK.creature = i;
    DOINGS.wary = pl.cr_wary[i];
    DOINGS.drive = pl.cr_drive[i];
    DOINGS.late = pl.cr_late[i];
    const dusk = haunt_at(game, PART_DUSK);
    const night = haunt_at(game, PART_NIGHT);
    const dawn = haunt_at(game, PART_DAWN);
    const first = way_tile(lv, camp, dusk, night);
    const second = way_tile(lv, camp, night, dawn);
    if (first >= 0) camp_add(camp, pl.cr_id[i], night, 1, first);
    if (second >= 0) camp_add(camp, pl.cr_id[i], dawn, 0, second);
  }
}

// The night has just passed before a set-out: the camp is the tile the expedition ended on (where he still stands, a saved sealed screen
// too), and the morning that has just turned waits for the camp's place to be entered (camp_find_arrive).
export function camp_find_dawn(game) {
  camp_set(game.trip.camp, game.cell, game.x, game.y, game.days);
}

// He comes into a place, the camp's on the morning after the night at it: the find is made, from the creatures standing there and the
// haunts they keep (the prints' own reading of yesterday's: today's haunts), once; and the day's first line says so when something lies. A
// camp in a cave, or where no named wild one's way passes, leaves nothing, and no line is said.
export function camp_find_arrive(game, lv) {
  const camp = game.trip.camp;
  if (camp.made !== 0 || camp.days !== game.days || camp.cell !== game.cell || !lv.cw || lv.ground === GROUND_CAVE) return;
  if (day_part(game.spent) > PART_MORNING) return;   // the morning is over: no print lies any more, and no line says one does
  camp_made(camp);
  if (lv.cw.sites.count === 0) sites_walkable(lv.cw, lv);   // a place taken up from a save: its sites are made when the creatures need them
  camp_find_make(game, lv);
  if (camp.count > 0 && game.msg_kind === MSG_NONE) game_set_msg(game, MSG_MORNING_FIND, 0, 0);
  // (never over a line the arrival already said)
}

// The prints the find lists while it lies: the camp's place on its own morning, until the morning ends. Each is the wild one's print
// for the haunt her way led to; she is found again by her id, and the print lies on the tile of her way.
function camp_prints(game, part) {
  const camp = game.trip.camp;
  if (camp.count === 0 || camp.days !== game.days || camp.cell !== game.cell || part > PART_MORNING) return;
  const pl = game_here(game);
  for (let j = 0; j < camp.count && PRINT_LIST.count < PRINT_MAX; j++) {
    let i = 0;
    while (i < pl.cr_n && pl.cr_id[i] !== camp_id(camp, j)) i++;
    if (i < pl.cr_n) camp_print(camp, i, j);
  }
}

// Print `j` of the find, for the creature in place `i` of the list, as the next entry.
function camp_print(camp, i, j) {
  const k = PRINT_LIST.count;
  const night = camp_night(camp, j);
  PRINT_LIST.cr[k] = i;
  PRINT_LIST.site[k] = camp_site(camp, j);
  PRINT_LIST.part[k] = night === 1 ? PART_NIGHT : PART_DAWN;
  PRINT_LIST.yday[k] = night;
  PRINT_LIST.find[k] = j;
  PRINT_LIST.gone[k] = night === 1 ? GONE_CAME : 0;
  PRINT_LIST.to[k] = NO_SITE;
  PRINT_LIST.to_part[k] = 0;
  PRINT_LIST.sx[k] = camp_tile(camp, j) % TILE_KEY;
  PRINT_LIST.sy[k] = (camp_tile(camp, j) / TILE_KEY) | 0;
  PRINT_LIST.mx[k] = PRINT_LIST.sx[k];
  PRINT_LIST.my[k] = PRINT_LIST.sy[k];
  PRINT_LIST.count += 1;
}

// Where the explorer reads print k from: the tile it is drawn on, else its stand tile.
function print_x(k) {
  return PRINT_LIST.mx[k] >= 0 ? PRINT_LIST.mx[k] : PRINT_LIST.sx[k];
}
function print_y(k) {
  return PRINT_LIST.mx[k] >= 0 ? PRINT_LIST.my[k] : PRINT_LIST.sy[k];
}

// Was her haunt of print k read today (the night's record).
function was_haunt_read(game, k) {
  const site = PRINT_LIST.site[k];
  return night_read_has(game.night, game_here(game).cr_id[PRINT_LIST.cr[k]], WORK.sites.x[site], WORK.sites.y[site]);
}

// A print of the find is read by its own mark for the day (what was read at her haunts says nothing of it).
function was_read(game, k) {
  if (PRINT_LIST.find[k] >= 0) return camp_read_has(game.trip.camp, PRINT_LIST.find[k]) === 1;
  return was_haunt_read(game, k);
}

// The print waiting to be read (the reference's printsToRead): within a tile of it, not read today, and she gone, hiding
// or more than PRINT_STAY from it.
function print_to_read(game) {
  const pl = game_here(game);
  for (let k = 0; k < PRINT_LIST.count; k++) {
    const i = PRINT_LIST.cr[k];
    if (was_read(game, k) || cheb(game.x, game.y, print_x(k), print_y(k)) > PRINT_NEAR) continue;
    const away = cheb(pl.cr_x[i], pl.cr_y[i], PRINT_LIST.sx[k], PRINT_LIST.sy[k]) > PRINT_STAY;
    if (pl.cr_gone[i] !== 0 || pl.cr_hide[i] !== 0 || away) return k;
  }
  return -1;
}

// A print drawn on a tile within a tile of the explorer (the reference's printsReadNear: read already, or not).
function print_near(game) {
  for (let k = 0; k < PRINT_LIST.count; k++) {
    if (PRINT_LIST.mx[k] >= 0 && cheb(game.x, game.y, PRINT_LIST.mx[k], PRINT_LIST.my[k]) <= PRINT_NEAR) return k;
  }
  return -1;
}

// The first named Loika in sight within her stay or playing her habit, as her place in the list, or -1 (the reference's `hn`): the check
// button is hers then (rules/check-her.mjs), so a print read already waits.
export function prints_loika_near(game) {
  const place = game_here(game);
  for (let i = 0; i < place.cr_n; i++) {
    const unseen = night_is_named(game.night, place.cr_id[i]) === 0 || place.cr_hide[i] !== 0 || place.cr_ease[i] >= EASE_GONE;
    if (unseen || sight_reaches(game, place.cr_x[i], place.cr_y[i]) !== 1) continue;
    const plays = place.cr_hab[i] !== HAB_NONE && sight_on_screen(game, place.cr_x[i], place.cr_y[i]) === 1;
    if (plays || cheb(place.cr_x[i], place.cr_y[i], game.x, game.y) <= PRINT_STAY) return i;
  }
  return -1;
}

// Does a print lie beside him that was read already and none waits to be read, whoever is near (the reference's printsReadNear).
export function prints_read_beside(game, lv) {
  if (game.carry !== 0) return 0;
  prints_fill(game, lv);
  return print_to_read(game) < 0 && print_near(game) >= 0 ? 1 : 0;
}

// What the check button does about prints with nothing in front of the explorer, hands free of fruit: PRINTS_NEW when one waits to be read,
// PRINTS_AGAIN
// when a read one lies beside him and no named Loika is near. Remembers which for prints_confirm.
export function prints_check(game, lv) {
  PICK.print = -1;
  PICK.kind = PRINTS_NONE;
  if (game.carry !== 0) return PRINTS_NONE;
  prints_fill(game, lv);
  PICK.print = print_to_read(game);
  if (PICK.print >= 0) {
    PICK.kind = PRINTS_NEW;
    return PRINTS_NEW;
  }
  PICK.print = prints_loika_near(game) < 0 ? print_near(game) : -1;
  PICK.kind = PICK.print >= 0 ? PRINTS_AGAIN : PRINTS_NONE;
  return PICK.kind;
}

// How old print k is, from the parts of the day since she left it (the reference's printAge): fresh while she left in this part or the one
// before, faint in the last part before they go, else older. A print of yesterday's is faint from the first part of today;
// one she bolted from is fresh.
function print_age(game, k) {
  if (PRINT_LIST.gone[k] === 1) return PRINT_AGE_FRESH;
  const now = day_part(game.spent);
  const left_at = PRINT_LIST.yday[k] === 1 ? PRINT_LIST.part[k] - DAY_PART_N : PRINT_LIST.part[k];
  const last = PRINT_LIST.yday[k] === 1 ? 1 : DAY_PART_N + 1;
  if (now >= last) return PRINT_AGE_FAINT;
  return now - left_at <= 1 ? PRINT_AGE_FRESH : PRINT_AGE_OLDER;
}

// The prints the place draws, into the status record: the tile and the age of each print that has a tile to lie on.
export function prints_marks(out, game, lv) {
  prints_fill(game, lv);
  out.paw_n = 0;
  for (let k = 0; k < PRINT_LIST.count; k++) {
    if (PRINT_LIST.mx[k] < 0) continue;
    out.paw_x[out.paw_n] = PRINT_LIST.mx[k];
    out.paw_y[out.paw_n] = PRINT_LIST.my[k];
    out.paw_age[out.paw_n] = print_age(game, k);
    out.paw_n += 1;
  }
}

// The tile the print the last check chose is on (the amber corners stand there): its y * TILE_KEY + x.
export function prints_tile() {
  return print_y(PICK.print) * TILE_KEY + print_x(PICK.print);
}

// Where she went, as the card says it: her bed when she left at dusk or night for it, else the kind of the haunt,
// else a haunt with no name.
function went_of(k, sites) {
  if (PRINT_LIST.to_part[k] === PART_DUSK || PRINT_LIST.to_part[k] === PART_NIGHT) return HINT_BED;
  const kind = HINT_OF_SITE[sites.kind[PRINT_LIST.to[k]]];
  return kind === 0 ? PRINT_WENT_ANY : kind;
}

// The print's number: the part she was there, yesterday's, bolted, where she went and the part she left at (data/prints.mjs).
function say_of(k, sites) {
  const bolted = PRINT_LIST.gone[k] === 1 ? 1 : 0;
  let bits = PRINT_LIST.part[k] | (PRINT_LIST.yday[k] << PRINT_SAY_YDAY) | (bolted << PRINT_SAY_BOLTED);
  if (PRINT_LIST.gone[k] === GONE_CAME) bits |= 1 << PRINT_SAY_CAMP;
  if (PRINT_LIST.to[k] !== NO_SITE) bits |= (went_of(k, sites) << PRINT_SAY_WENT) | (PRINT_LIST.to_part[k] << PRINT_SAY_LEFT);
  return bits;
}

// What the haunt she left is, for the empty haunt card's name: her bed when it is her bed, else the haunt's kind (0 for none).
function left_kind(game, k, sites) {
  const site = PRINT_LIST.site[k];
  const bed = game_here(game).cr_hs[PRINT_LIST.cr[k] * SLOT_N + SLOT_BED];
  return same_site(bed, site) ? HINT_BED : HINT_OF_SITE[sites.kind[site]];
}

// The card of the print: the Loika, her print (`fresh` for a new read), the haunt she left, and the haunt she went to when they point.
function card_put(game, k, sites, fresh) {
  const to = PRINT_LIST.to[k];
  const say = say_of(k, sites) | (fresh << PRINT_SAY_FRESH);
  haunt_put(game.haunt, game_here(game).cr_id[PRINT_LIST.cr[k]], say, left_kind(game, k, sites));
  if (to !== NO_SITE) haunt_to_put(game.haunt, sites.x[to], sites.y[to]);
}

// What reading writes of her page: that haunt (its tile and kind, her bed when it is her bed) at that part of day, only once she is named:
// prints read
// before she is met are not hers.
function page_put(game, k, sites) {
  const pl = game_here(game);
  const id = pl.cr_id[PRINT_LIST.cr[k]];
  if (night_is_named(game.night, id) === 0) return;
  const site = PRINT_LIST.site[k];
  her_keep_put(game.her, id, PRINT_LIST.part[k], sites.y[site] * 256 + sites.x[site], left_kind(game, k, sites));
  her_keep_place(game.her, id, game.cell);
}

// The check button pressed on the prints the last check chose. A new read marks the haunt read today, writes her page, the Log's row (land:
// the place's
// land, for the row's words), what her sleep card learns in the dew, and opens the card with "her page has it"; it returns 1, for the one
// light it costs.
// A print read already only opens the card again; it returns 0.
export function prints_confirm(game, land) {
  const k = PICK.print;
  const sites = WORK.sites;
  const id = game_here(game).cr_id[PRINT_LIST.cr[k]];
  game_press_start(game);
  if (PICK.kind === PRINTS_AGAIN) {
    card_put(game, k, sites, 0);
    return 0;
  }
  // A find's print gives light only when her haunt had not been read before: no second light for what he knows already.
  const known = PRINT_LIST.find[k] >= 0 && was_haunt_read(game, k);
  if (PRINT_LIST.find[k] >= 0) camp_read_add(game.trip.camp, PRINT_LIST.find[k]);
  night_read_add(game.night, id, sites.x[PRINT_LIST.site[k]], sites.y[PRINT_LIST.site[k]]);
  page_put(game, k, sites);
  book_add(game.book, {
    kind: BOOK_PRINTS,
    day: game.exp_n,
    turn: game.days + 1,
    part: day_part(game.spent),
    land,
    from: book_from(game.start_cell, game.cell),
    who: id,
  });
  book_when_put(game.book, PRINT_LIST.part[k] + 1 + (PRINT_LIST.yday[k] ? DAY_PART_N : 0));
  if (PRINT_LIST.to[k] !== NO_SITE && (PRINT_LIST.part[k] === PART_DUSK || PRINT_LIST.part[k] === PART_NIGHT) && PRINT_LIST.gone[k] === 0)
    night_rec_set(game.night, id, HAB_SLEEP, GOT_PLACE);
  card_put(game, k, sites, 1);
  game_emit(game, EV_READ_PRINTS, print_x(k), print_y(k));
  return known ? 0 : 1;
}
