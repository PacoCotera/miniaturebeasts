// The Rupar's four places (data/round.mjs PLACE_OF_PART_RUPAR), drawn as the Tuikis's are from the realm's seed, her id and the place's own
// bushes, sites and faces, so nothing is saved: a fruit bush, a sunning spot of open ground, her den at the foot of a whole face, and the
// foot of her bank. Each is written into `out` as a one-site list (out.x[0], out.y[0]). Where the place lacks one, the next stands in
// (PLACE_FRUIT and PLACE_BANK by the sunning spot, that by the den, that by a quiet site of the place).
// sites_bank is the one bank site test: the dug way's builds call it too. Reads the level and the creature world; writes only `out`.
// The Tuliko's three places are drawn here too (her edge stands in by the Rupar's sunning ground, her trunk by the quiet site), and the
// Tuikis's gap among the stones (dig_spots_make, at the end).
import { FEAT_BUSH } from '../data/walk.mjs';
import {
  PLACE_FRUIT, PLACE_SUN, PLACE_DEN, PLACE_BANK, FACE_ROWS, BANK_RUN_MIN, BANK_SITES_MAX, PLACE_TULIKO_BUSH, PLACE_TULIKO_EDGE,
  PLACE_TULIKO_TRUNK, PLACE_STONES,
} from '../data/round.mjs';
import { dice_draw_isii, dice_pick_index } from './dice.mjs';
import { sites_open, sites_rock, stones_site, stones_side, sites_field, SITE_FIELD } from './sites.mjs';
import { stand_ground, stand_hidden, stand_bare, stand_walks } from './stand.mjs';
import { trees_each } from '../state/sites.mjs';
import { game_here } from '../state/game.mjs';
import { partner_on } from './partner.mjs';
import { GROUND_ROCK } from '../data/hold.mjs';
import { ID_MAX } from '../data/night.mjs';
import { HAB_DIG, ROW_DIG, habit_row } from '../data/habit.mjs';
import { GAP_MAX, GAP_DRAW_KEY } from '../data/dig-spot.mjs';

const NO_PLACE = -1;
const FALL_BACK = [PLACE_SUN, PLACE_DEN, NO_PLACE, PLACE_SUN];   // what stands in for PLACE_FRUIT .. PLACE_BANK

// Is a set piece on tile (x, y).
function piece_on(lv, x, y) {
  for (let slot = 0; slot < lv.feat_n; slot++) if (lv.feat_x[slot] === x && lv.feat_y[slot] === y) return 1;
  return 0;
}

// Can a creature stand on tile (x, y): ground that walks and is stood on, reached from the ways in, no set piece on it.
export function stands(lv, x, y) {
  return stand_ground(lv, x, y) === 1 && lv.grid.reach[y * lv.grid.width + x] !== 0 && piece_on(lv, x, y) === 0 ? 1 : 0;
}

function steep_at(grid, x, y) {
  return y >= 0 && y < grid.height ? grid.steep[y * grid.width + x] : 0;
}

// Does a raised lip lie over tile (x, y): ground of the top, itself not rock, on the row above.
function lip_over(grid, x, y) {
  return y > 0 && grid.raised[(y - 1) * grid.width + x] === 1 && steep_at(grid, x, y - 1) === 0 ? 1 : 0;
}

// Is tile (x, y) the first rock row of a whole face: FACE_ROWS rows of rock under a raised lip, with ground below, all inside the place.
function face_top(lv, x, y) {
  let rows = 0;
  while (steep_at(lv.grid, x, y + rows) !== 0) rows += 1;
  return lip_over(lv.grid, x, y) === 1 && rows === FACE_ROWS && y + rows < lv.grid.height ? 1 : 0;
}

// Can she stand on tile (x, row) of the top of a cut: raised ground, on the lip row or the row above it.
function top_stands(lv, x, row) {
  return row >= 0 && stands(lv, x, row) === 1 && lv.grid.raised[row * lv.grid.width + x] === 1 ? 1 : 0;
}

// Are the two top tiles of a cut at column x (the lip row and the row above it) and the two tiles at its foot standable, the top raised.
function bank_ready(lv, x, lip) {
  const foot = lip + FACE_ROWS + 1;
  return stands(lv, x, foot) + stands(lv, x + 1, foot) + top_stands(lv, x, lip) + top_stands(lv, x + 1, lip)
    + top_stands(lv, x, lip - 1) + top_stands(lv, x + 1, lip - 1) === 6 ? 1 : 0;
}

// The run of `run` whole faces from column `from` on the face row `top` ends: its site, if it has one, is added to `out`. Returns 0.
function bank_run(lv, out, top, from, run) {
  for (let left = from; left + BANK_RUN_MIN <= from + run && out.count < BANK_SITES_MAX; left++) {
    if (bank_ready(lv, left + 2, top - 1) === 0) continue;
    out.left[out.count] = left + 2;
    out.lip[out.count] = top - 1;
    out.count += 1;
    break;
  }
  return 0;
}

// The face row `top`: the site of each run of whole faces on it.
function bank_row(lv, out, top) {
  let run = 0;
  for (let x = 0; x <= lv.grid.width; x++) {
    run = x < lv.grid.width && face_top(lv, x, top) === 1 ? run + 1 : bank_run(lv, out, top, x - run, run);
  }
}

// The bank sites of the place: in each straight run of BANK_RUN_MIN or more whole faces on one lip row, the first window of that many
// columns whose middle two can be stood on at the foot and on the top (reached today). At most BANK_SITES_MAX, by lip row then column.
// `out` { count, left, lip }: left the left of the two middle columns, lip the lip row; the foot row is lip + FACE_ROWS + 1.
export function sites_bank(lv, out) {
  out.count = 0;
  for (let top = 1; top < lv.grid.height && out.count < BANK_SITES_MAX; top++) bank_row(lv, out, top);
  return out.count;
}

const BANKS = { count: 0, left: new Uint8Array(BANK_SITES_MAX), lip: new Uint8Array(BANK_SITES_MAX) };

// The bank sites of the place, in a record the next call writes over: { count, left, lip } as sites_bank gives them.
export function sites_banks_of(lv) {
  sites_bank(lv, BANKS);
  return BANKS;
}

// The foot row of the cut whose lip row is `lip`.
export const bank_foot = (lip) => lip + FACE_ROWS + 1;

// The candidates of each place, one function each: with `pick` -1 they count, with a number they write candidate `pick` into `out`.
function fruit_nth(level, pick, out) {
  let seen = 0;
  for (let slot = 0; slot < level.feat_n; slot++) {
    if (level.feat_kind[slot] !== FEAT_BUSH) continue;
    if (seen++ === pick) { out.x[0] = level.feat_x[slot]; out.y[0] = level.feat_y[slot]; }
  }
  return seen;
}

// Is site `site` open ground for a sunning spot: a plain, tall-grass or shore site no crown hangs over, no overhang shelters and no
// picture drawn over her hides (she must be seen in the sun).
function sun_site(level, site) {
  const sites = level.cw.sites;
  const at = sites.y[site] * level.grid.width + sites.x[site];
  if (stand_hidden(level, sites.x[site], sites.y[site]) === 1) return 0;
  return sites_open(sites.kind[site]) === 1 && level.grid.clear[at] === 1 && level.grid.shelter[at] === 0 ? 1 : 0;
}

function sun_nth(level, pick, out) {
  const sites = level.cw.sites;
  let seen = 0;
  for (let site = 0; site < sites.count; site++) {
    if (sun_site(level, site) === 0) continue;
    if (seen++ === pick) { out.x[0] = sites.x[site]; out.y[0] = sites.y[site]; }
  }
  return seen;
}

// Is (x, y) the foot of a whole face that she can stand on: the row under its last rock row.
function den_foot(level, x, y) {
  return face_top(level, x, y - FACE_ROWS) === 1 && stands(level, x, y) === 1 ? 1 : 0;
}

function den_nth(level, pick, out) {
  let seen = 0;
  for (let y = 0; y < level.grid.height; y++) {
    for (let x = 0; x < level.grid.width; x++) {
      if (den_foot(level, x, y) === 0) continue;
      if (seen++ === pick) { out.x[0] = x; out.y[0] = y; }
    }
  }
  return seen;
}

// Is a way dug through the bank site (left, lip) of this place.
function way_open(level, left, lip) {
  for (let k = 0; k < level.way_n; k++) if (level.way_x[k] === left && level.way_y[k] === lip) return 1;
  return 0;
}

// Her bank is the foot of a bank site (the left of the cut's two middle columns); once a way is dug there, the top, above the lip.
function bank_nth(level, pick, out) {
  const count = sites_bank(level, BANKS);
  if (pick < 0) return count;
  const up = way_open(level, BANKS.left[pick], BANKS.lip[pick]) === 1;
  out.x[0] = BANKS.left[pick];
  out.y[0] = BANKS.lip[pick] + (up ? -1 : FACE_ROWS + 1);
  return count;
}

// The bank site Rupar `id` draws: out.x[0] its left column, out.y[0] its lip row. 0 when the place has none.
export function sites_rupar_bank(level, id, out) {
  const count = sites_bank(level, BANKS);
  if (count === 0) return 0;
  const pick = dice_pick_index(dice_draw_isii(level.cw.seed, 'places', id, PLACE_BANK), count);
  out.x[0] = BANKS.left[pick];
  out.y[0] = BANKS.lip[pick];
  return 1;
}

// Where the Rupars that are not the one at her bank stand round it: tiles from its left column and from its foot row (its top row once the
// way is dug), none more than four away, none two next to each other in a row. A place's draw turns the list, so no two show the same.
const SPREAD_DX = [-3, 4, 2, -1, -4, 1, -2];
const SPREAD_DY = [1, 1, 2, 3, 3, 4, 0];
const CUT = { x: [0], y: [0] };

// The tile Rupar `id`, the `rank`th of those that keep this bank (rank 0 digs, and goes up first: her tile is the bank's own), stands on
// round her bank into `out`; 0 (and `out` as it was) for the one of rank 0 and when the place has no bank.
export function sites_rupar_spread(level, id, rank, out) {
  if (rank <= 0 || sites_rupar_bank(level, id, CUT) === 0) return 0;
  const turn = dice_pick_index(dice_draw_isii(level.cw.seed, 'spread', CUT.x[0], CUT.y[0]), SPREAD_DX.length);
  const at = (rank - 1 + turn) % SPREAD_DX.length;
  out.x[0] = CUT.x[0] + SPREAD_DX[at];
  out.y[0] = way_open(level, CUT.x[0], CUT.y[0]) === 1 ? CUT.y[0] - 1 - SPREAD_DY[at] : CUT.y[0] + FACE_ROWS + 1 + SPREAD_DY[at];
  return 1;
}

// Does Rupar `id` have a sunning spot of her own in this place (no stand-in): 1, else 0 (146 places in 8,883 have none).
export function sites_rupar_sun_own(level) {
  return sun_nth(level, -1, null) > 0 ? 1 : 0;
}

const NTH = [fruit_nth, sun_nth, den_nth, bank_nth];   // PLACE_FRUIT .. PLACE_BANK

// Her own place `which`, one of its candidates by her draw into `out` (never the one that stands in for it); 0 when the place has none.
export function place_own(level, id, which, out) {
  const count = NTH[which - PLACE_FRUIT](level, -1, out);
  if (count === 0) return 0;
  NTH[which - PLACE_FRUIT](level, dice_pick_index(dice_draw_isii(level.cw.seed, 'places', id, which), count), out);
  return 1;
}

// The place Rupar `id` keeps for `which` (PLACE_FRUIT .. PLACE_BANK) into `out`: her own, else the one that stands in for it, at last a
// quiet site; 0 when the place has no site at all, so no day.
export function sites_rupar_place(level, id, which, out) {
  for (let at = which; at !== NO_PLACE; at = FALL_BACK[at - PLACE_FRUIT]) if (place_own(level, id, at, out) === 1) return 1;
  return sites_quiet(level, id, out);
}

// A quiet site of the place for creature `id`, as the last place that stands in for any (an outcrop or grove first) into `out`; 0 when the
// place has no site at all. The Azkon's places stand in by it too (rules/sites-azkon.mjs).
export function sites_quiet(level, id, out) {
  const quiet = stones_site(level, id, PLACE_DEN, 1);
  if (quiet < 0) return 0;
  out.x[0] = level.cw.sites.x[quiet];
  out.y[0] = level.cw.sites.y[quiet];
  return 1;
}

// The outcrop sites of the place: the `pick`th lands its tile in `out`; returns how many there are.
export function sites_outcrop_nth(level, pick, out) {
  const sites = level.cw.sites;
  let seen = 0;
  for (let site = 0; site < sites.count; site++) {
    if (sites_rock(sites.kind[site]) === 0) continue;
    if (seen++ === pick) { out.x[0] = sites.x[site]; out.y[0] = sites.y[site]; }
  }
  return seen;
}

// The walking distance from the place's first site to every tile (-1 for none), into a table the caller reads at once: a tile is reached by
// a walk from the place's sites when it is not -1; where the place has no site, every tile is (0).
export function sites_walk_field(level) {
  const sites = level.cw.sites;
  if (sites.count > 0) sites_field(level, sites.x[0], sites.y[0], null, SITE_FIELD); else SITE_FIELD.fill(0);
  return SITE_FIELD;
}

// ---------- the Tuliko's places ----------
// Is tile (x, y) the first rock row of a drop: raised top over FACE_ROWS rows of rock, ground at the foot, lip and foot both stood on.
function lip_of_drop(level, x, y) {
  const { width, steep, raised, reach } = level.grid;
  const lip = (y - 1) * width + x, foot = (y + FACE_ROWS) * width + x;
  if (raised[lip] !== 1 || steep[lip] !== 0 || steep[foot] !== 0 || reach[lip] === 0 || reach[foot] === 0) return 0;
  return stands(level, x, y - 1) === 1 && stands(level, x, y + FACE_ROWS) === 1 && stand_hidden(level, x, y - 1) === 0 ? 1 : 0;
}

// Is the rock under the lip row of (x, y - 1) FACE_ROWS rows high.
function rock_under(level, x, y) {
  const { width, steep } = level.grid;
  return steep[y * width + x] !== 0 && steep[(y + 1) * width + x] !== 0 && steep[(y + 2) * width + x] !== 0 ? 1 : 0;
}

// Does the lip tile (x, y) stand over a whole face: on the grid, FACE_ROWS rows of rock under it that nobody walks (a way a Rupar dug
// through them is walked), and a foot she can stand on.
export function sites_tuliko_drop(level, x, y) {
  if ((x >>> 0) >= level.grid.width || (y >>> 0) + FACE_ROWS >= level.grid.height) return 0;
  return rock_under(level, x, y + 1) * lip_of_drop(level, x, y + 1) * (stand_walks(level, x, y + 1) ? 0 : 1);
}

// The lips of the place's drops, row by row: the `pick`th lands its tile in `out`; returns how many there are.
function lip_nth(level, pick, out) {
  let seen = 0;
  for (let y = 1; y + FACE_ROWS < level.grid.height; y++) {
    for (let x = 0; x < level.grid.width; x++) {
      if (rock_under(level, x, y) === 0 || lip_of_drop(level, x, y) === 0 || seen++ !== pick) continue;
      out.x[0] = x;
      out.y[0] = y - 1;
    }
  }
  return seen;
}

// The trees on the place's grid: the `pick`th lands its tile in `out`; returns how many there are.
function tree_nth(level, pick, out) {
  let seen = 0;
  trees_each(level, (x, y) => {
    if (seen++ !== pick) return;
    out.x[0] = x;
    out.y[0] = y;
  });
  return seen;
}

// The fruit bushes of the place: the `pick`th lands its tile in `out`; returns how many there are.
function bush_nth(level, pick, out) {
  let seen = 0;
  for (let slot = 0; slot < level.feat_n; slot++) {
    if (level.feat_kind[slot] !== FEAT_BUSH || seen++ !== pick) continue;
    out.x[0] = level.feat_x[slot];
    out.y[0] = level.feat_y[slot];
  }
  return seen;
}

// Her draw among `count` for `which`.
const pick_of = (level, id, which, count) => dice_pick_index(dice_draw_isii(level.cw.seed, 'places', id, which), count);

// Her own pick of the `nth` list for the draw `which` into `out`; 0 when the list is empty.
function drawn(level, id, which, nth, out) {
  const count = nth(level, -1, out);
  if (count === 0) return 0;
  nth(level, pick_of(level, id, which, count), out);
  return 1;
}

// Her leaves where the place has no bush: the tree after her own trunk (the same one where the place has one tree); 0 when it has none.
function leaves_place(level, id, out) {
  const count = tree_nth(level, -1, out);
  if (count === 0) return 0;
  tree_nth(level, (pick_of(level, id, PLACE_TULIKO_TRUNK, count) + 1) % count, out);
  return 1;
}

// Her edge: the lip of a drop, else an open glade (the sunning ground).
function edge_place(level, id, out) {
  return drawn(level, id, PLACE_TULIKO_EDGE, lip_nth, out) === 1 ? 1 : drawn(level, id, PLACE_SUN, sun_nth, out);
}

// Her bush: a fruit bush, else leaves at a trunk.
function bush_place(level, id, out) {
  return drawn(level, id, PLACE_TULIKO_BUSH, bush_nth, out) === 1 ? 1 : leaves_place(level, id, out);
}

// The place Tuliko `id` keeps for `which` (PLACE_TULIKO_BUSH, PLACE_TULIKO_EDGE or PLACE_TULIKO_TRUNK: a tree, her bed) into `out`, a quiet
// site where the place has no tree; 0 when the place has no site at all, and then she has no day.
export function sites_tuliko_place(level, id, which, out) {
  let found = drawn(level, id, which, tree_nth, out);
  if (which === PLACE_TULIKO_EDGE) found = edge_place(level, id, out);
  if (which === PLACE_TULIKO_BUSH) found = bush_place(level, id, out);
  return found === 1 ? 1 : sites_quiet(level, id, out);
}

// Does Tuliko `id` have a tree for her trunk (not a quiet site that stands in for it)? Its tile is in `out` when she does.
export function sites_tuliko_tree(level, id, out) { return drawn(level, id, PLACE_TULIKO_TRUNK, tree_nth, out); }

// ---------- a Tuikis's gap among the stones (data/dig-spot.mjs; her dig is rules/glow.mjs dig_start) ----------
// In a place of rock ground, where her stones stand (rules/sites.mjs stones_site), one spot of the ground nearest them, and a tile
// beside it that she faces, where two rocks stand. The spot, the side and the rocks are drawn from the realm's seed, her id and the
// place; nothing is saved. The rocks stand from the moment the place is seen, named or not (she is named at first sight, after the
// turn), and after her dig; the tile they stand on is rock underfoot (the level's gaps: level_walks says no). A gap is made only
// where the ground is rock, her spot and the tile she faces are plain ground inside the place's ring (no bush, no stone or cup), and
// the tile she faces is no way through (a passage of one tile that the rocks would shut).
// The gaps are the level's short list dgap_who (her place in the creature list), dgap_x, dgap_y, dgap_face (state/level.mjs level_dgap_of).
const SPOT_RING = 3;   // the spot is the nearest plain ground to her stones within this many tiles

// Her spot: the plain tile nearest her stones (the tile itself, then the rings round it, each from the top left), as its place
// in the grid, or -1 for no tile at all.
function gap_spot(lv, sx, sy) {
  for (let ring = 0; ring <= SPOT_RING; ring++) {
    for (let dy = -ring; dy <= ring; dy++) {
      for (let dx = -ring; dx <= ring; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring || stand_bare(lv, sx + dx, sy + dy) === 0) continue;
        return (sy + dy) * lv.grid.width + sx + dx;
      }
    }
  }
  return -1;
}

// Would rocks on a tile cut off a pocket: a walkable tile beside them whose walk, the rocks standing, ends within POCKET_MAX tiles (it
// reached further before). Her own spot and the ground beyond the rocks are the two sides; each must stay open.
const POCKET_MAX = 24;
const POCKET_DX = [1, -1, 0, 0];
const POCKET_DY = [0, 0, 1, -1];

function pocket_seen(seen, count, tile) {
  for (let k = 0; k < count; k++) if (seen[k] === tile) return 1;
  return 0;
}

// Does tile (x, y) walk (a tile off the grid: no)?
function pocket_walks(lv, x, y) {
  return x >= 0 && y >= 0 && x < lv.grid.width && y < lv.grid.height ? stand_walks(lv, x, y) : 0;
}

// Does the walk from tile `start`, with the rocks on tile `rocks`, end within POCKET_MAX tiles, itself too (it reached further before)?
function pocket_closed(lv, start, rocks) {
  const wide = lv.grid.width;
  const seen = lv.cw.scratch;   // the walk's tiles (the creatures' scratch field: nothing else holds it here)
  seen[0] = start;
  let count = 1;
  for (let next = 0; next < count && count <= POCKET_MAX; next++) {
    for (let side = 0; side < 4; side++) {
      const to_x = seen[next] % wide + POCKET_DX[side], to_y = ((seen[next] / wide) | 0) + POCKET_DY[side];
      const tile = to_y * wide + to_x;
      if (tile !== rocks && pocket_walks(lv, to_x, to_y) === 1 && pocket_seen(seen, count, tile) === 0) seen[count++] = tile;
    }
  }
  return Number(count <= POCKET_MAX);
}

// Do rocks on tile `rocks` leave a walkable tile beside them in a pocket?
function gap_pocket(lv, rocks) {
  for (let side = 0; side < 4; side++) {
    const to_x = rocks % lv.grid.width + POCKET_DX[side], to_y = ((rocks / lv.grid.width) | 0) + POCKET_DY[side];
    if (pocket_walks(lv, to_x, to_y) === 1 && pocket_closed(lv, to_y * lv.grid.width + to_x, rocks) === 1) return 1;
  }
  return 0;
}

// Would rocks on tile (x, y) shut a passage of one tile: the ground above and below it walls, with ground beyond toward `face`?
function gap_passage(lv, x, y, face) {
  const shut = stand_walks(lv, x, y - 1) === 0 && stand_walks(lv, x, y + 1) === 0;
  return shut && stand_walks(lv, x + face, y) === 1 ? 1 : 0;
}

// Does an animal of the place (any kind, his partner too) or he himself stand on tile (x, y)?
function gap_occupied(game, x, y) {
  const place = game_here(game);
  for (let i = 0; i < place.cr_n; i++) if (place.cr_x[i] === x && place.cr_y[i] === y) return 1;
  return (game.x === x && game.y === y) || (partner_on(game, x, y) === 1) ? 1 : 0;
}

// May the rocks stand on the tile beside (x, y) toward `face` (1 east, -1 west): plain ground, not a passage of one tile, no walkable
// tile of the place left in a pocket the rocks close, and nobody standing there.
function gap_fits(game, lv, x, y, face) {
  const fx = x + face;
  const refused = stand_bare(lv, fx, y) === 0 || gap_passage(lv, fx, y, face) === 1 || gap_pocket(lv, y * lv.grid.width + fx) === 1;
  return refused || gap_occupied(game, fx, y) === 1 ? 0 : 1;
}

// The gaps of the last action, noted before the list is made again: her id, spot and face (a gap keeps its side while she holds the spot).
function gap_note(game, lv) {
  const place = game_here(game);
  const note = [];
  for (let k = 0; k < lv.dgap_n; k++) note.push([place.cr_id[lv.dgap_who[k]], lv.dgap_x[k], lv.dgap_y[k], lv.dgap_face[k]]);
  return note;
}

// The side she faced at this spot in the last action, 0 when she had none there.
function gap_kept(note, id, x, y) {
  for (const row of note) if (row[0] === id && row[1] === x && row[2] === y) return row[3];
  return 0;
}

// The side she faces at the spot `at`: `first` (kept, else her draw's), else the other when that tile does not fit; 0 when neither does.
function gap_side(game, lv, first, at) {
  const x = at % lv.grid.width, y = (at / lv.grid.width) | 0;
  if (gap_fits(game, lv, x, y, first) === 1) return first;
  return gap_fits(game, lv, x, y, -first) === 1 ? -first : 0;
}

// Does a gap of an earlier creature of the list have this spot already (a second Tuikis with the same stones has none).
function gap_held(lv, x, y) {
  for (let k = 0; k < lv.dgap_n; k++) if (lv.dgap_x[k] === x && lv.dgap_y[k] === y) return 1;
  return 0;
}

// The gap of creature i into the level when she keeps one: a Tuikis whose stones are in the place (her dig asks that she be named).
function gap_make(game, lv, note, i) {
  const place = game_here(game);
  const id = place.cr_id[i];
  if (habit_row(place.cr_sp[i], HAB_DIG) !== ROW_DIG || id >= ID_MAX) return;   // a Tuikis
  const stones = stones_site(lv, id, PLACE_STONES, 0);
  const at = stones < 0 ? -1 : gap_spot(lv, lv.cw.sites.x[stones], lv.cw.sites.y[stones]);
  const x = at % lv.grid.width, y = (at / lv.grid.width) | 0;
  if (at < 0 || gap_held(lv, x, y) === 1) return;
  const kept = gap_kept(note, id, x, y);   // the side she had at this spot is tried first
  const face = gap_side(game, lv, kept !== 0 ? kept : stones_side(lv, id, GAP_DRAW_KEY), at);
  if (face === 0) return;
  const k = lv.dgap_n;
  lv.dgap_who[k] = i;
  lv.dgap_x[k] = x;
  lv.dgap_y[k] = y;
  lv.dgap_face[k] = face;
  lv.dgap_n = k + 1;
}

// How many Tuikis (a kind that digs, not a gift) the place holds.
function gap_tuikis(game) {
  const place = game_here(game);
  let count = 0;
  for (let i = 0; i < place.cr_n; i++) if (habit_row(place.cr_sp[i], HAB_DIG) === ROW_DIG && place.cr_id[i] < ID_MAX) count++;
  return count;
}

// The gaps of the place's Tuikis, made again: the lists and the tiles of the rocks. Called each action and when she arrives. None
// on any ground but rock (a cave and a meadow have none).
export function dig_spots_make(game, lv) {
  const note = gap_note(game, lv);
  lv.dgap_n = 0;
  if (lv.ground !== GROUND_ROCK || !lv.cw) return;
  const place = game_here(game);
  // The named ones first only where there are more Tuikis than gaps (the fifth named takes an unnamed one's pair); with GAP_MAX or fewer
  // every one keeps her gap whoever is named: the passes must not change who holds a pair of stones two of them share.
  const passes = gap_tuikis(game) > GAP_MAX ? [1, 0] : [-1];
  for (const named of passes) {
    for (let i = 0; i < place.cr_n && lv.dgap_n < GAP_MAX; i++) {
      if (named < 0 || (game.night.named[place.cr_id[i]] !== 0 ? 1 : 0) === named) gap_make(game, lv, note, i);
    }
  }
}
