// Her prints at a haunt she has left (the reference's printsHere, printsToRead, printsReadNear and readPrints, index.html f901589;
// leftHaunts in
// src/logic/habits.mjs, printFree and printMark in src/logic/wild-rules.mjs). Her routine keeps her at a haunt for each part of the day;
// the haunts she
// has moved on from leave prints at their stand tile until the end of the next morning, and the one she bolted from leaves its prints at
// once. The
// explorer reads them from a tile away: it says when she was there, puts the haunt on her page, and writes the Log's row; it gives no Data
// and spends
// one light. A print read already says its line again, and spends nothing.
// Writes only through state/ (night_read_set, night_rec_set, her_keep_put, book_add and the message). The place's creatures and haunts are
// read as they are.
// Not here: the paw drawn on the print's tile and its juice (art for the art desk), a tuft lying on the print (picked up with the tufts'
// own check),
// and ✓ being hers while a named Loika is near (the reference's keep still, which the rewrite does not make).
import {
  PRINT_RT, PRINT_MAX, PRINT_MARK_RING, PRINT_NEAR, PRINT_STAY, PRINT_WENT_ANY, PRINT_SAY_YDAY, PRINT_SAY_BOLTED, PRINT_SAY_WENT,
  PRINT_SAY_LEFT,
} from '../data/prints.mjs';
import { SLOT_BED, SLOT_N, NO_SITE, TILE_KEY } from '../data/creatures.mjs';
import { DAY_PART_N, PART_MORNING, PART_AFTERNOON, PART_DUSK, PART_NIGHT } from '../data/day.mjs';
import { GROUND_CAVE } from '../data/hold.mjs';
import { FEAT_MARK } from '../data/pieces.mjs';
import { HAB_NONE, HAB_SLEEP, GOT_PLACE } from '../data/habit.mjs';
import { EASE_GONE } from '../data/ease.mjs';
import { HINT_BED, HINT_OF_SITE } from '../data/diet.mjs';
import { BOOK_PRINTS } from '../data/log.mjs';
import { MSG_PRINTS, MSG_PRINTS_AGAIN } from '../data/codes.mjs';
import { game_here, game_events_clear, game_msg_clear, game_count_press, game_set_msg } from '../state/game.mjs';
import { night_read_has, night_read_add, night_rec_set, night_is_named } from '../state/night.mjs';
import { her_keep_put } from '../state/her.mjs';
import { book_add, book_when_put } from '../state/book.mjs';
import { day_part } from '../state/night.mjs';
import { book_from } from '../state/book.mjs';
import { cheb } from './cheb.mjs';
import { doings_new, haunts_slot, haunts_stand } from './haunts.mjs';
import { stand_ground } from './stand.mjs';
import { sight_has } from './sight.mjs';

export const PRINTS_NONE = 0;
export const PRINTS_NEW = 1;       // a print waits to be read
export const PRINTS_AGAIN = 2;     // a print read already lies within reach: it says its line again

// The prints of the place, as fixed lists: the creature (its place in the place's list), the haunt (its place in the site list), the part
// of day she was there, yesterday's, bolted, the haunt she went to in the dew and the part she left at, the stand tile, the tile the print
// is drawn on (-1 for none).
const L = {
  n: 0,
  cr: new Int16Array(PRINT_MAX), site: new Int16Array(PRINT_MAX), part: new Uint8Array(PRINT_MAX), yday: new Uint8Array(PRINT_MAX),
  gone: new Uint8Array(PRINT_MAX), to: new Int16Array(PRINT_MAX), to_part: new Uint8Array(PRINT_MAX),
  sx: new Uint8Array(PRINT_MAX), sy: new Uint8Array(PRINT_MAX), mx: new Int16Array(PRINT_MAX), my: new Int16Array(PRINT_MAX),
};

// What is being listed (the creature, her place's sites and doings), and what the last check chose.
const DOINGS = doings_new();
const WORK = { lv: null, sites: null, i: 0, cur: NO_SITE, dew_now: 0 };
const PICK = { k: -1, kind: PRINTS_NONE };

// Do two haunts lie at the same tile (a haunt that is none lies nowhere)?
function same_site(a, b) {
  if (a === NO_SITE || b === NO_SITE) return 0;
  return WORK.sites.x[a] === WORK.sites.x[b] && WORK.sites.y[a] === WORK.sites.y[b] ? 1 : 0;
}

// The haunt she keeps at part `part` of the day (the reference's hauntOf).
function haunt_at(game, part) {
  const slot = haunts_slot(DOINGS, PRINT_RT[part]);
  return game_here(game).cr_hs[WORK.i * SLOT_N + slot];
}

// The dew lies from the start of dusk to the end of the morning.
function dew_lies(part) {
  return part >= PART_DUSK || part <= PART_MORNING ? 1 : 0;
}

// Does a set piece (a bush, a slab, a pod's place; not a mark) stand on the tile.
function feat_on(lv, x, y) {
  for (let s = 0; s < lv.feat_n; s++) {
    if (lv.feat_x[s] === x && lv.feat_y[s] === y && lv.feat_kind[s] !== FEAT_MARK) return 1;
  }
  return 0;
}

// A tile a print may lie on, on the ground alone (the reference's printFree): in the place's inside, reached by the walk, ground she may
// stand on,
// and no set piece of the baked place on it.
function print_free(lv, x, y) {
  const grid = lv.grid;
  if (x < 1 || y < 1 || x >= grid.w - 1 || y >= grid.h - 1) return 0;
  if (!grid.reach[y * grid.w + x] || !stand_ground(lv, x, y)) return 0;
  return feat_on(lv, x, y) === 0 ? 1 : 0;
}

// The tile the print is drawn on (the reference's printMark): the free tile nearest the stand, within PRINT_MARK_RING, with no crown over
// it and no
// decal on it; -1 for none (the read still works).
function print_mark(lv, sx, sy) {
  const grid = lv.grid;
  for (let r = 0; r <= PRINT_MARK_RING; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (cheb(dx, dy, 0, 0) !== r) continue;
        const x = sx + dx;
        const y = sy + dy;
        if (!print_free(lv, x, y)) continue;
        if (grid.clear[y * grid.w + x] !== 0 && lv.decal_on[y * grid.w + x] === 0) return y * TILE_KEY + x;
      }
    }
  }
  return -1;
}

// One print, when its haunt has a tile to stand on.
function list_push(game, site, part, yday, gone, to, to_part) {
  const at = haunts_stand(WORK.sites, site, print_free, WORK.lv);
  if (at < 0 || L.n >= PRINT_MAX) return;
  const k = L.n;
  const mark = print_mark(WORK.lv, at % TILE_KEY, (at / TILE_KEY) | 0);
  L.cr[k] = WORK.i;
  L.site[k] = site;
  L.part[k] = part;
  L.yday[k] = yday;
  L.gone[k] = gone;
  L.to[k] = to;
  L.to_part[k] = to_part;
  L.sx[k] = at % TILE_KEY;
  L.sy[k] = (at / TILE_KEY) | 0;
  L.mx[k] = mark < 0 ? -1 : mark % TILE_KEY;
  L.my[k] = mark < 0 ? -1 : (mark / TILE_KEY) | 0;
  L.n += 1;
}

// Is a print of this haunt listed for the creature already?
function listed(site) {
  for (let k = 0; k < L.n; k++) if (L.cr[k] === WORK.i && same_site(L.site[k], site)) return 1;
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
  list_push(game, site, part, yday, 0, goes ? to : NO_SITE, goes ? next : 0);
}

// The prints of creature `i` (the reference's leftHaunts): the haunt she bolted from, the haunts she kept earlier today and has moved on
// from, and
// while the dew's morning lasts yesterday's afternoon, dusk and night (none on the first day: there is no yesterday).
function creature_prints(game, i, part) {
  const pl = game_here(game);
  WORK.i = i;
  DOINGS.wary = pl.cr_wary[i];
  DOINGS.drive = pl.cr_drive[i];
  DOINGS.late = pl.cr_late[i];
  WORK.cur = haunt_at(game, part);
  WORK.dew_now = dew_lies(part);
  if (pl.cr_gone[i] !== 0 && WORK.cur !== NO_SITE) list_push(game, WORK.cur, part, 0, 1, NO_SITE, 0);
  for (let p = part - 1; p >= 0; p--) {
    if (!same_site(haunt_at(game, p), haunt_at(game, p + 1))) left_add(game, haunt_at(game, p), p, 0);
  }
  if (part > PART_MORNING || game.exp_n === 1) return;
  for (let p = DAY_PART_N - 1; p >= PART_AFTERNOON; p--) {
    if (!same_site(haunt_at(game, p), haunt_at(game, (p + 1) % DAY_PART_N))) left_add(game, haunt_at(game, p), p, 1);
  }
}

// Does she keep any haunt (a creature of a kind with no routine keeps none)?
function keeps_haunts(game, i) {
  for (let s = 0; s < SLOT_N; s++) if (game_here(game).cr_hs[i * SLOT_N + s] !== NO_SITE) return 1;
  return 0;
}

// The prints lying in the place now, into the list (the reference's printsHere). None in a cave.
function prints_fill(game, lv) {
  L.n = 0;
  if (!lv.cw || lv.ground === GROUND_CAVE) return;
  WORK.lv = lv;
  WORK.sites = lv.cw.sites;
  const part = day_part(game.spent);
  for (let i = 0; i < game_here(game).cr_n; i++) {
    if (keeps_haunts(game, i)) creature_prints(game, i, part);
  }
}

// Where the explorer reads print k from: the tile it is drawn on, else its stand tile.
function print_x(k) {
  return L.mx[k] >= 0 ? L.mx[k] : L.sx[k];
}
function print_y(k) {
  return L.mx[k] >= 0 ? L.my[k] : L.sy[k];
}

function was_read(game, k) {
  return night_read_has(game.night, game_here(game).cr_id[L.cr[k]], WORK.sites.x[L.site[k]], WORK.sites.y[L.site[k]]);
}

// The print waiting to be read (the reference's printsToRead): within a tile of it, not read today, and she gone, hiding or more than
// PRINT_STAY from it.
function print_to_read(game) {
  const pl = game_here(game);
  for (let k = 0; k < L.n; k++) {
    const i = L.cr[k];
    if (was_read(game, k) || cheb(game.x, game.y, print_x(k), print_y(k)) > PRINT_NEAR) continue;
    if (pl.cr_gone[i] !== 0 || pl.cr_hide[i] !== 0 || cheb(pl.cr_x[i], pl.cr_y[i], L.sx[k], L.sy[k]) > PRINT_STAY) return k;
  }
  return -1;
}

// A print drawn on a tile within a tile of the explorer (the reference's printsReadNear: read already, or not).
function print_near(game) {
  for (let k = 0; k < L.n; k++) {
    if (L.mx[k] >= 0 && cheb(game.x, game.y, L.mx[k], L.my[k]) <= PRINT_NEAR) return k;
  }
  return -1;
}

// The first named Loika in sight within her stay or playing her habit, as her place in the list, or -1 (the reference's `hn`): the check
// button is hers then (rules/check-her.mjs), so a print read already waits.
export function prints_loika_near(game) {
  const place = game_here(game);
  for (let i = 0; i < place.cr_n; i++) {
    const unseen = night_is_named(game.night, place.cr_id[i]) === 0 || place.cr_hide[i] !== 0 || place.cr_ease[i] >= EASE_GONE;
    if (unseen || sight_has(game, place.cr_x[i], place.cr_y[i]) !== 1) continue;
    if (place.cr_hab[i] !== HAB_NONE || cheb(place.cr_x[i], place.cr_y[i], game.x, game.y) <= PRINT_STAY) return i;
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
  PICK.k = -1;
  PICK.kind = PRINTS_NONE;
  if (game.carry !== 0) return PRINTS_NONE;
  prints_fill(game, lv);
  PICK.k = print_to_read(game);
  if (PICK.k >= 0) {
    PICK.kind = PRINTS_NEW;
    return PRINTS_NEW;
  }
  PICK.k = prints_loika_near(game) < 0 ? print_near(game) : -1;
  PICK.kind = PICK.k >= 0 ? PRINTS_AGAIN : PRINTS_NONE;
  return PICK.kind;
}

// The tile the print the last check chose is on (the amber corners stand there): its y * TILE_KEY + x.
export function prints_tile() {
  return print_y(PICK.k) * TILE_KEY + print_x(PICK.k);
}

// Where she went, as the message says it: her bed when she left at dusk or night for it, else the kind of the haunt, else a haunt
// with no name.
function went_of(k, sites) {
  if (L.to_part[k] === PART_DUSK || L.to_part[k] === PART_NIGHT) return HINT_BED;
  const kind = HINT_OF_SITE[sites.k[L.to[k]]];
  return kind === 0 ? PRINT_WENT_ANY : kind;
}

// The print's message number: the part she was there, yesterday's, bolted, where she went and the part she left at (data/prints.mjs).
function say_of(k, sites) {
  let b = L.part[k] | (L.yday[k] << PRINT_SAY_YDAY) | (L.gone[k] << PRINT_SAY_BOLTED);
  if (L.to[k] !== NO_SITE) b |= (went_of(k, sites) << PRINT_SAY_WENT) | (L.to_part[k] << PRINT_SAY_LEFT);
  return b;
}

// What reading writes of her page: that haunt (its tile and kind, her bed when it is her bed) at that part of day, only once she is named:
// prints read
// before she is met are not hers.
function page_put(game, k, sites) {
  const pl = game_here(game);
  const id = pl.cr_id[L.cr[k]];
  if (night_is_named(game.night, id) === 0) return;
  const site = L.site[k];
  const bed = pl.cr_hs[L.cr[k] * SLOT_N + SLOT_BED];
  her_keep_put(game.her, id, L.part[k], sites.x[site], sites.y[site], same_site(bed, site) ? HINT_BED : HINT_OF_SITE[sites.k[site]]);
}

// The check button pressed on the prints the last check chose. A new read marks the haunt read today, writes her page, the Log's row (land:
// the place's
// land, for the row's words), what her sleep card learns in the dew, and says the line with "her page has it"; it returns 1, for the one
// light it costs.
// A print read already only says its line again; it returns 0.
export function prints_confirm(game, land) {
  const k = PICK.k;
  const sites = WORK.sites;
  const id = game_here(game).cr_id[L.cr[k]];
  game_events_clear(game);
  game_msg_clear(game);
  game_count_press(game);
  if (PICK.kind === PRINTS_AGAIN) {
    game_set_msg(game, MSG_PRINTS_AGAIN, id, say_of(k, sites));
    return 0;
  }
  night_read_add(game.night, id, sites.x[L.site[k]], sites.y[L.site[k]]);
  page_put(game, k, sites);
  book_add(game.book, BOOK_PRINTS, game.exp_n, game.days + 1, day_part(game.spent), land, book_from(game.start_cell, game.cell), id);
  book_when_put(game.book, L.part[k] + 1 + (L.yday[k] ? DAY_PART_N : 0));
  if (L.to[k] !== NO_SITE && (L.part[k] === PART_DUSK || L.part[k] === PART_NIGHT) && L.gone[k] === 0)
    night_rec_set(game.night, id, HAB_SLEEP, GOT_PLACE);
  game_set_msg(game, MSG_PRINTS, id, say_of(k, sites));
  return 1;
}
