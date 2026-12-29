// Who stands in a place when it is made (the reference's index.html ensureLive :2342-2370). For each creature of the realm's list that is
// in the cell, in the list's order: one that keeps a routine and has haunts stands at the haunt its routine has it at this part of day,
// with no draw; any other is placed by the place's own seeded stream, hash(seed, 'live', cell, expedition), in a spawn area of its kind
// when the place has one, spread 3 and then 2 tiles from those already placed, else in the area, else in any area of its kind, else
// anywhere it can stand. A kind is told from the others by its row of data/species.mjs, never by its number. The same place made twice
// with the same seed has the same creatures on the same tiles. A creature of an old save's list is taken as the save has it
// (spawn_take_list).
// Not built: the reference's step "near a nest, else anywhere": the baked places carry no nest, so that step is the anywhere it falls to;
// and `ready` for a Tuikis in a glow cell on the first two expeditions (the realm's file has no glow cells).
import { cheb } from './cheb.mjs';
import { CR_MAX, SLOT_N, NO_SITE, TILE_KEY } from '../data/creatures.mjs';
import { PLACE_AREA_MAX } from '../data/place-file.mjs';
import { SP_FLAGS, SPF_ROUTINE, SP_SHED_BELOW } from '../data/species.mjs';
import { dock_known_has } from '../state/dock.mjs';
import { game_here } from '../state/game.mjs';
import { seen_is_seen } from './seen.mjs';
import { grid_holds } from '../state/grid.mjs';
import { podw_at } from '../state/hold.mjs';
import { game_cr_slide, game_cr_move } from '../state/creature-turn.mjs';
import { roster_move } from '../state/roster.mjs';
import { realm_cheb } from '../state/realm.mjs';
import { sight_on_screen, sight_reaches } from './sight.mjs';
import { camera_first_shows } from './camera.mjs';
import { APRON, TILE } from '../data/walk.mjs';
import { game_cr_clear, game_cr_add, game_cr_haunts, game_cr_made, game_cr_doings, creature_spec_new } from '../state/creature.mjs';
import { dice_draw_issi, dice_draw_isii, dice_stream_new, dice_stream_below } from './dice.mjs';
import { doings_new, haunts_apart, haunts_doings, haunts_on, haunts_slot, haunts_stand } from './haunts.mjs';
import { sites_walkable } from './sites.mjs';
import { stand_on, stand_ground, stand_haunt_free, stand_walks } from './stand.mjs';
import { dig_spots_make } from './sites-rupar.mjs';
import { night_asleep, creatures_rt_part } from './night.mjs';
import { round_has_places, round_places_stand, round_place_of } from './round.mjs';
import { night_fed_of } from '../state/night.mjs';

const NO_AREA = -1;
const TRIES = 200;                 // draws for one tile before the search gives up (the reference's freeSpot)
const SPREAD = [3, 2];             // the tiles a creature keeps from those placed, then the less it asks when the first does not fit
const HERD_WIDE = 3;               // a kind with more than this many in the cell may spill past its area to space itself
const WIDE_PAD = 3;                // by this many tiles each side
const AVOID_START = 5;             // tiles to keep from where he comes in
const AVOID_START_NEAR = 2;
const AVOID_START_LAST = 4;

// Scratch, fixed as C statics would be: the creatures the place is made with (id, kind, bold), her doings and haunts while she is made,
// the creature being made, the areas of its kind, and the search for a tile (the filters and the box its draws are taken from).
const WILD_ID = new Int16Array(CR_MAX);
const WILD_SP = new Uint8Array(CR_MAX);
const WILD_BOLD = new Uint8Array(CR_MAX);
const DOINGS = doings_new();
const HAUNTS = new Int16Array(SLOT_N);
const MADE = creature_spec_new();
const FREE_CTX = { game: null, lv: null, self: -1 };
const OWN = new Uint8Array(PLACE_AREA_MAX);
const SEARCH = { own_n: 0, area: NO_AREA, any_own: 0, apart: 0, box_x: 0, box_y: 0, box_w: 0, box_h: 0 };

// The creatures the cell holds now: those of the realm's list that are in this cell and not in its cave, in the list's order, as many as a
// place keeps; they have roamed in and out in the world turns (rules/roam.mjs). A game whose seed has no roam file has no list: the place's
// baked Loikas, as the cell was made. Their ids go to WILD_ID, their kinds to WILD_SP, their bold to WILD_BOLD. Returns how many.
function spawn_wild(roster, cw) {
  let count = 0;
  if (roster.count === 0) {
    for (; count < cw.loika_n; count++) {
      WILD_ID[count] = cw.loika_id[count];
      WILD_SP[count] = 0;   // the baked place's list is its Loikas (store/creatures.mjs loika_id), the first kind of the table
      WILD_BOLD[count] = 0;
    }
    return count;
  }
  for (let i = 0; i < roster.count && count < CR_MAX; i++) {
    if (roster.cell[i] !== cw.cell || roster.cv[i] !== 0) continue;
    WILD_ID[count] = roster.id[i];
    WILD_SP[count] = roster.sp[i];
    WILD_BOLD[count] = roster.bold[i];
    count += 1;
  }
  return count;
}

// ---------- the search for a tile ----------
function search_clear() {
  SEARCH.area = NO_AREA;
  SEARCH.any_own = 0;
  SEARCH.apart = 0;
  SEARCH.box_w = 0;
}

// The tiles of area `area` are where the draws are taken from, and the only tiles that count.
function search_area(grid, area) {
  SEARCH.area = area;
  SEARCH.box_x = grid.area_x[area];
  SEARCH.box_y = grid.area_y[area];
  SEARCH.box_w = grid.area_w[area];
  SEARCH.box_h = grid.area_h[area];
}

// The draws are taken from the area `area` with `WIDE_PAD` tiles round it, and any tile counts.
function search_wide(grid, area) {
  SEARCH.area = NO_AREA;
  SEARCH.box_x = Math.max(1, grid.area_x[area] - WIDE_PAD);
  SEARCH.box_y = Math.max(1, grid.area_y[area] - WIDE_PAD);
  SEARCH.box_w = grid.area_w[area] + 2 * WIDE_PAD;
  SEARCH.box_h = grid.area_h[area] + 2 * WIDE_PAD;
}

function area_holds(grid, area, x, y) {
  const right = grid.area_x[area] + grid.area_w[area];
  const bottom = grid.area_y[area] + grid.area_h[area];
  return x >= grid.area_x[area] && y >= grid.area_y[area] && x < right && y < bottom;
}

function own_holds(grid, x, y) {
  for (let i = 0; i < SEARCH.own_n; i++) if (area_holds(grid, OWN[i], x, y)) return 1;
  return 0;
}

// Is the tile at least `distance` from every creature placed so far (the reference's cheb)?
function placed_apart(game, x, y, distance) {
  const place = game_here(game);
  for (let i = 0; i < place.cr_n; i++) {
    if (cheb(x, y, place.cr_x[i], place.cr_y[i]) < distance) return 0;
  }
  return 1;
}

// Can a creature stand on tile (x, y): ground it can reach and stand on, with nothing on it (a hidden pod counts).
export function spot_free(game, level, x, y) {
  const grid = level.grid;
  if (grid.reach[y * grid.width + x] === 0 || !stand_ground(level, x, y)) return 0;
  return stand_on(game, level, x, y, -1) === 0 && podw_at(game_here(game).pod, x, y) < 0 ? 1 : 0;
}

// Is the tile what the search asks for: `avoid` tiles from where he comes in, in the area, in any area of the kind, apart from the others.
function spot_wanted(game, grid, x, y, avoid) {
  if (avoid > 0 && Math.abs(x - grid.spawn_x) + Math.abs(y - grid.spawn_y) < avoid) return 0;
  if (SEARCH.area !== NO_AREA && !area_holds(grid, SEARCH.area, x, y)) return 0;
  if (SEARCH.any_own === 1 && !own_holds(grid, x, y)) return 0;
  return SEARCH.apart === 0 || placed_apart(game, x, y, SEARCH.apart) ? 1 : 0;
}

// The reference's freeSpot: up to TRIES tiles drawn from the box (the place inside its ring when there is none), the first that fits, as
// y * TILE_KEY + x, or -1. A tile off the place still spends its two draws.
function spot_find(game, level, stream, avoid) {
  const grid = level.grid;
  for (let tries = 0; tries < TRIES; tries++) {
    const x = SEARCH.box_w > 0 ? SEARCH.box_x + dice_stream_below(stream, SEARCH.box_w) : 1 + dice_stream_below(stream, grid.width - 2);
    const y = SEARCH.box_w > 0 ? SEARCH.box_y + dice_stream_below(stream, SEARCH.box_h) : 1 + dice_stream_below(stream, grid.height - 2);
    if (!grid_holds(grid, x, y)) continue;
    if (spot_free(game, level, x, y) && spot_wanted(game, grid, x, y, avoid)) return y * TILE_KEY + x;
  }
  return -1;
}

// In its own area `mine`: spread from those placed, 3 tiles then 2 (a kind with a herd may spill past the area to do it), then anywhere in
// the area. Returns the tile or -1.
function spot_in_area(game, level, stream, mine, herd) {
  const grid = level.grid;
  for (let step = 0; step < SPREAD.length; step++) {
    search_clear();
    search_area(grid, mine);
    SEARCH.apart = SPREAD[step];
    let spot = spot_find(game, level, stream, AVOID_START);
    if (spot < 0 && herd === 1) {
      search_wide(grid, mine);
      spot = spot_find(game, level, stream, AVOID_START);
    }
    if (spot >= 0) return spot;
  }
  search_clear();
  search_area(grid, mine);
  const spot = spot_find(game, level, stream, AVOID_START);
  if (spot >= 0) return spot;
  return spot_find(game, level, stream, AVOID_START_NEAR);
}

// The tile of a creature no haunt stands: its area `mine` (NO_AREA for none), then any area of its kind, then
// anywhere. Returns -1 when none fits.
function spot_for(game, level, stream, mine, herd) {
  if (mine !== NO_AREA) {
    const spot = spot_in_area(game, level, stream, mine, herd);
    if (spot >= 0) return spot;
  }
  if (SEARCH.own_n > 0) {
    search_clear();
    SEARCH.any_own = 1;
    const spot = spot_find(game, level, stream, AVOID_START);
    if (spot >= 0) return spot;
  }
  search_clear();
  const spot = spot_find(game, level, stream, AVOID_START);
  return spot >= 0 ? spot : spot_find(game, level, stream, AVOID_START_LAST);
}

// ---------- one creature ----------
// The areas of kind `kind` into OWN, in the record's order. Returns how many.
function own_areas(grid, kind) {
  let count = 0;
  for (let area = 0; area < grid.area_n; area++) if (grid.area_kind[area] === kind) OWN[count++] = area;
  SEARCH.own_n = count;
  return count;
}

// The place of creature `id` among the cell's creatures that are not asleep, by id: the areas of a kind are shared out round robin by it.
function mates_before(game, id, wild_n) {
  let before = 0;
  for (let entry = 0; entry < wild_n; entry++) if (WILD_ID[entry] < id && !night_asleep(game, WILD_ID[entry])) before += 1;
  return before;
}

function herd_of(kind, wild_n) {
  let count = 0;
  for (let entry = 0; entry < wild_n; entry++) if (WILD_SP[entry] === kind) count += 1;
  return count > HERD_WIDE ? 1 : 0;
}

// Ready to shed a pod: always for a kind the Station has not identified, else by the kind's share, drawn
// for this creature and this expedition.
function spawn_ready(game, seed, id, kind) {
  if (!dock_known_has(game.dock, kind)) return 1;
  return dice_draw_isii(seed, 'ready', id, game.exp_n) < SP_SHED_BELOW[kind] ? 1 : 0;
}

// A creature that keeps no routine has no doings and no haunts. Returns 0, the answer of haunts_drawn.
function haunts_none() {
  DOINGS.wary = 0;
  DOINGS.drive = 0;
  DOINGS.late = 0;
  HAUNTS.fill(NO_SITE);
  return 0;
}

// Her doings and her haunts after the nights the realm has turned, into DOINGS and HAUNTS. Returns 0 when the place offers her
// no haunts (she has none then).
function haunts_drawn(game, level, id) {
  const cw = level.cw;
  haunts_doings(cw.seed, id, DOINGS);
  DOINGS.fed = night_fed_of(game.night, id);
  HAUNTS.fill(NO_SITE);
  return haunts_on(DOINGS, cw.sites, game.trip.turn, HAUNTS) ? 1 : haunts_none();
}

// The stand tile of the haunt her routine keeps at part of day `rt` (HAUNTS and DOINGS drawn), or -1 when none can be stood at.
function haunt_stand_at(game, level, rt) {
  FREE_CTX.game = game;
  FREE_CTX.lv = level;
  FREE_CTX.self = -1;
  return haunts_stand(level.cw.sites, HAUNTS[haunts_slot(DOINGS, rt)], stand_haunt_free, FREE_CTX);
}

// The tile creature `entry` of the list stands at in the part of day it is now: its haunt's when it has one (`haunted`), a Tuikis's place
// when she keeps one; -1 for none.
function part_stand(game, level, haunted, entry) {
  const part = creatures_rt_part(game.spent, 0);
  if (haunted === 1) return haunt_stand_at(game, level, part);
  if (round_has_places(WILD_SP[entry]) === 0) return -1;
  return round_places_stand(game, level, WILD_ID[entry], -1, round_place_of(WILD_SP[entry], part));
}

// Where the creature `entry` of the list stands when the place is made, as y * TILE_KEY + x, or -1 when nowhere fits; its doings and haunts
// are left in DOINGS and HAUNTS. At its haunt when it has one (no draw), else in the places a kind without one is put (spot_for).
function spawn_spot(game, level, stream, entry, wild_n) {
  const kind = WILD_SP[entry];
  const haunted = (SP_FLAGS[kind] & SPF_ROUTINE) !== 0 ? haunts_drawn(game, level, WILD_ID[entry]) : haunts_none();
  const at_haunt = part_stand(game, level, haunted, entry);
  if (at_haunt >= 0) return at_haunt;
  const own_n = own_areas(level.grid, kind);
  const mine = own_n > 0 ? OWN[mates_before(game, WILD_ID[entry], wild_n) % own_n] : NO_AREA;
  return spot_for(game, level, stream, mine, herd_of(kind, wild_n));
}

// ---------- the first walk of a new world ----------
// A new world's first screen has a Loika on it: the place he sets out in, made for the first time on the first expedition. When no Loika
// is in the realm's list for the cell, the nearest Loika of the list moves in (roster_move: her id and her page stay); when none of the
// Loikas stands on the screen, one stands a few tiles from him on ground she can stand on. Nothing else about the place changes.
const NEAR_FROM = 3;               // the tiles a Loika put near him keeps from him, at least and at most
const NEAR_TO = 5;

function first_start(game) {
  return game.exp_n === 1 && game.cell === game.start_cell && game.x >= 0 ? 1 : 0;
}

// The nearest Loika of the realm's list that is not in a cave or in her pod, when the cell holds none.
function first_borrow(game, cell) {
  if (first_start(game) === 0) return;
  const roster = game.roster;
  let best = -1;
  for (let i = 0; i < roster.count; i++) {
    if ((SP_FLAGS[roster.sp[i]] & SPF_ROUTINE) === 0 || roster.cv[i] !== 0 || night_asleep(game, roster.id[i])) continue;
    if (roster.cell[i] === cell) return;
    if (best < 0 || realm_cheb(roster.cell[i], cell) < realm_cheb(roster.cell[best], cell)) best = i;
  }
  if (best >= 0) roster_move(roster, best, cell);
}

// Is tile (x, y) in the picture the page shows at set-out (its camera's first look), as well as on the walk view's screen, and lifted
// of the veil (a creature under it is not drawn)? The window of onScreen is wider than the picture: the page shows about 9 tiles
// across and 11 up and down, and not centred on him.
export function first_shown(game, level, x, y) {
  if (sight_on_screen(game, x, y) === 0 || seen_is_seen(game, level, x, y) === 0) return 0;
  const grid = level.grid;
  const cols = grid.width + 2 * APRON;
  const hero = (game.y + APRON) * cols + game.x + APRON;
  return camera_first_shows(cols * TILE, (grid.height + 2 * APRON) * TILE, hero, (y + APRON) * cols + x + APRON);
}

// The place's first Loika, the one put near him when none is in the picture; -1 when none stands in the place.
function first_loika(game, level) {
  const place = game_here(game);
  let first = -1;
  for (let i = 0; i < place.cr_n; i++) {
    if ((SP_FLAGS[place.cr_sp[i]] & SPF_ROUTINE) === 0) continue;
    if (first_shown(game, level, place.cr_x[i], place.cr_y[i]) === 1 && sight_reaches(game, place.cr_x[i], place.cr_y[i]) === 1) return -1;
    if (first < 0) first = i;
  }
  return first;
}

// May a Loika be put on tile (x, y): near him, on ground she can stand on, in his sight, on the screen and apart from the creatures.
function near_fits(game, level, x, y) {
  const far = cheb(x, y, game.x, game.y);
  if (far < NEAR_FROM || far > NEAR_TO || !grid_holds(level.grid, x, y) || !spot_free(game, level, x, y)) return 0;
  return sight_reaches(game, x, y) === 1 && first_shown(game, level, x, y) === 1 && placed_apart(game, x, y, 2) === 1 ? 1 : 0;
}

// The box's tiles that fit, counted when `pick` is -1, else the pick'th of them (as y * TILE_KEY + x), or -1.
function near_tiles(game, level, pick) {
  const side = 2 * NEAR_TO + 1;
  let count = 0;
  for (let at = 0; at < side * side; at++) {
    const x = game.x - NEAR_TO + (at % side);
    const y = game.y - NEAR_TO + ((at / side) | 0);
    if (near_fits(game, level, x, y) === 0) continue;
    if (count === pick) return y * TILE_KEY + x;
    count++;
  }
  return pick < 0 ? count : -1;
}

function first_near(game, level, stream) {
  if (first_start(game) === 0) return;
  const i = first_loika(game, level);
  const count = i < 0 ? 0 : near_tiles(game, level, -1);
  if (count === 0) return;
  const tile = near_tiles(game, level, dice_stream_below(stream, count));
  game_cr_slide(game, i, tile % TILE_KEY, (tile / TILE_KEY) | 0, 0);
}

// The explorer arrives in the place: its creatures are made (the module's header).
export function spawn_enter(game, level) {
  const cw = level.cw;
  sites_walkable(cw, level);
  game_cr_clear(game);
  first_borrow(game, cw.cell);
  const wild_n = spawn_wild(game.roster, cw);
  const stream = dice_stream_new(dice_draw_issi(cw.seed, 'live', String(cw.cell), game.exp_n));
  for (let entry = 0; entry < wild_n; entry++) {
    if (night_asleep(game, WILD_ID[entry])) continue;   // she is a pod, on the ground or in the case
    const spot = spawn_spot(game, level, stream, entry, wild_n);
    if (spot < 0) continue;
    MADE.id = WILD_ID[entry];
    MADE.sp = WILD_SP[entry];
    MADE.x = spot % TILE_KEY;
    MADE.y = (spot / TILE_KEY) | 0;
    MADE.wary = DOINGS.wary;
    MADE.drive = DOINGS.drive;
    MADE.late = DOINGS.late;
    MADE.bold = WILD_BOLD[entry];
    MADE.ready = spawn_ready(game, cw.seed, WILD_ID[entry], WILD_SP[entry]);
    const at = game_cr_add(game, MADE);
    if (at < 0) continue;
    for (let slot = 0; slot < SLOT_N; slot++) game_cr_haunts(game, at, slot, HAUNTS[slot]);
  }
  first_near(game, level, stream);
}

// ---------- a place an old save lists ----------
// The creatures of an old save's list stand as the save has them (the reference keeps a place's creatures for the whole expedition, and a
// place with none has none), so none is made and none is left out. What a save does not hold is the doings and haunts of one that keeps a
// routine: they are drawn here, for each as for one made now (one no haunt can hold keeps her tile and no haunt).
function spawn_take_list(game, level) {
  const cw = level.cw;
  sites_walkable(cw, level);
  const place = game_here(game);
  for (let i = 0; i < place.cr_n; i++) {
    if ((SP_FLAGS[place.cr_sp[i]] & SPF_ROUTINE) === 0) continue;
    haunts_doings(cw.seed, place.cr_id[i], DOINGS);
    game_cr_doings(game, i, DOINGS.wary, DOINGS.drive, DOINGS.late);
    const saved = haunts_saved(place, cw.sites, i);
    // Hers as the save has them when they hold; else drawn again, and when nothing can be drawn they stay as the save has them, or none.
    if (saved !== SAVED_HOLD && !haunts_on(DOINGS, cw.sites, game.trip.turn, HAUNTS)) haunts_saved(place, cw.sites, i);
    for (let slot = 0; slot < SLOT_N; slot++) game_cr_haunts(game, i, slot, HAUNTS[slot]);
  }
}

const SAVED_NONE = 0;     // the save gave her no haunts
const SAVED_HOLD = 1;     // the haunts it gave are all sites she can walk between and stand HAUNT_GAP apart
const SAVED_BROKEN = 2;   // they are not: the reference draws hers again for the night (keepHaunts)

// The haunts an old save gave her, into HAUNTS: the tiles of the save's `ind.hs`, which the place holds in her haunts as -2 - tile
// (game_cr_token_hs). The reference keeps them as drawn the night she was made and draws again only when they do not hold. Each tile is
// the place's site at that tile (the first in the list); a haunt the save has none for is none.
function haunts_saved(place, sites, i) {
  let given = 0;
  let on_ground = 1;
  HAUNTS.fill(NO_SITE);
  for (let slot = 0; slot < SLOT_N; slot++) {
    const saved = place.cr_hs[i * SLOT_N + slot];
    if (saved >= NO_SITE) continue;
    given = 1;
    for (let site = 0; site < sites.count && HAUNTS[slot] === NO_SITE; site++) {
      if (sites.y[site] * TILE_KEY + sites.x[site] === -2 - saved) HAUNTS[slot] = site;
    }
    if (HAUNTS[slot] === NO_SITE) on_ground = 0;
  }
  if (!given) return SAVED_NONE;
  return on_ground && haunts_apart(sites, HAUNTS) ? SAVED_HOLD : SAVED_BROKEN;
}

// The nearest free tile to (x, y), within OFF_RING tiles, as y * TILE_KEY + x; -1 for none. Of one ring the first from the top left.
const OFF_RING = 3;
function free_beside(game, level, x, y) {
  let best = -1;
  let best_ring = OFF_RING + 1;
  for (let dy = -OFF_RING; dy <= OFF_RING; dy++) {
    for (let dx = -OFF_RING; dx <= OFF_RING; dx++) {
      const ring = Math.max(Math.abs(dx), Math.abs(dy));
      if (ring === 0 || ring >= best_ring || spot_free(game, level, x + dx, y + dy) === 0) continue;
      best = (y + dy) * TILE_KEY + x + dx;
      best_ring = ring;
    }
  }
  return best;
}

// The rocks of a Tuikis's gap stand after the creatures are placed: one that was put on a rock tile starts on the nearest free tile beside.
export function spawn_off_rocks(game, level) {
  const place = game_here(game);
  for (let i = 0; i < place.cr_n; i++) {
    if (stand_walks(level, place.cr_x[i], place.cr_y[i]) === 1) continue;
    const to = free_beside(game, level, place.cr_x[i], place.cr_y[i]);
    if (to < 0) continue;
    game_cr_move(game, i, to % TILE_KEY, (to / TILE_KEY) | 0, 0);
    place.cr_px[i] = place.cr_x[i];
    place.cr_py[i] = place.cr_y[i];
  }
}

// The explorer comes into a place: the first time, its wild creatures are made and placed, or taken up from the save's list; after that
// they are where he left them (the reference keeps a place's creatures for the whole expedition).
export function spawn_arrive(game, level) {
  if (!level.cw) return;
  // A resumed game has its creatures made but no list of sites: make the sites there.
  if (game_here(game).cr_made) {
    if (level.cw.sites.count === 0) sites_walkable(level.cw, level);
    dig_spots_make(game, level);   // a place seen again has its rocks standing from the first picture
    return;
  }
  const taken = game_here(game).cr_live;   // a save's list stands as the save has it
  if (taken) spawn_take_list(game, level);
  else spawn_enter(game, level);
  dig_spots_make(game, level);
  if (!taken && level.dgap_n > 0) spawn_off_rocks(game, level);
  game_cr_made(game, game.slot);
}
