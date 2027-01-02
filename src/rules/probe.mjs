// What the Probe screen says (the reference's drawProbe), as plain numbers: the Shield, the reach grid, the hold, the Energy, the price of
// the next tier, the signs met and the field guide. Reads the game and the realm; writes only the caller's own record (made once with
// probe_new, filled again each time). The ui never calls a rule: main fills this and the ui reads it. Mid-expedition the Probe is as it set
// out (a docked upgrade applies from the next expedition). The rewrite's reach and hold are tier 1's whatever the tier (the range is the
// tier's, set at set-out: g.range; the hold has two places): the screen shows what the rewrite plays, and the tier word is the Station's.
import { MAP_W } from '../data/expedition.mjs';
import { FIND_PRICE, FIND_DONE, FIND_EMPTY, FIND_SHORT } from '../data/find.mjs';
import { find_in_land, find_set } from '../state/find-kind.mjs';
import { hold_set_mat } from '../state/hold.mjs';
import { game_set_msg } from '../state/game.mjs';
import { MSG_FIND_PICKED } from '../data/codes.mjs';
import { TIER_SHIELD, TIER_MAX } from '../data/dock.mjs';
import { HOLD_PODS, MAT_E, MAT_D, POD_MAX } from '../data/hold.mjs';
import { DOT_HERE, DOT_EXPLORED, DOT_SHOWN, DOT_RING, DOT_MAX, GRID_MAX, GUIDE_SHOWN, TILE_SHOWN, MARK_TILES,
  TILE_HIDDEN } from '../data/probe.mjs';
import { ONCE_TILE } from '../data/once.mjs';
import { once_at } from '../state/once.mjs';
import { dock_on_exp } from './dock.mjs';
import { reach_spread, REACH_CELLS } from '../state/reach.mjs';
import { TIER_RANGE } from '../data/fit.mjs';
import { ring_extra, ring_held } from '../state/ring.mjs';
import { pod_shell } from '../state/pod-shell.mjs';
import { landmark_count } from './signs-marks.mjs';

export function probe_new() {
  return {
    ex: 0, tier: 1, shield_max: 0, shield: 0, hold: 0, pod_n: 0, pod_shell: new Uint8Array(POD_MAX), energy: 0,
    side: 0, ring: 0, x0: 0, y0: 0, dot: new Uint8Array(DOT_MAX), total: 0, filled: 0, lm_found: 0, lm_total: 0,
    sign_n: 0, sign: new Uint8Array(TILE_SHOWN),
    known_n: 0, known: new Uint8Array(GUIDE_SHOWN),
    tier_two: 0,
  };
}

// The tier the expedition set out with, read from its Shield's plates; between expeditions the Station's.
function tier_of(game) {
  const dock = game.dock;
  if (dock_on_exp(game) === 0 || dock.exp_smax === 0) return dock.tier;
  return dock.exp_smax === TIER_SHIELD[TIER_MAX] ? TIER_MAX : 1;
}

// The reach grid: one cell of the square round the start for each cell the Probe reaches; framed where he stands, filled where he has
// explored (been there and walked a place there). With no expedition the whole square is hollow. With a Tuliko along (state/ring.mjs) the
// square is one place wider and its outer ring is gold.
function grid_fill(out, game, realm, ex) {
  const ring = ex ? ring_held(game, out.tier) : ring_extra(game);   // under way, the ring he set out with: the range says so
  const range = ex ? game.range : TIER_RANGE[out.tier] + ring;   // under way, the range he set out with; else the Probe's tier's
  out.side = range * 2 + 1 > GRID_MAX ? 0 : range * 2 + 1;   // a wider square than the page holds draws no grid
  out.ring = ring;
  out.dot.fill(0);
  out.total = 0;
  out.filled = 0;
  if (out.side === 0) return;
  if (!ex) { hollow_fill(out, ring); return; }
  out.x0 = (game.start_cell % MAP_W) - range;
  out.y0 = ((game.start_cell / MAP_W) | 0) - range;
  square_fill(out, game, realm, range);
}

// With no expedition: every dot of the square, the rim gold when the ring is on.
function hollow_fill(out, ring) {
  const side = out.side;
  for (let j = 0; j < side; j++) {
    for (let i = 0; i < side; i++) out.dot[j * side + i] = DOT_SHOWN | (ring === 1 && ring_edge(i, j, side) === 1 ? DOT_RING : 0);
  }
  out.total = side * side;
}

// The dots of the square, from the start of the walk, whichever place it is: his start's own place, then each place the map's own
// crossing reaches from it inside the reach (spread dot by dot, a step to a neighbour that realm_crossable allows: the rule cross_verdict
// asks of the realm). The side rule of a crossing needs the places' levels, which the page does not hold, so it is not asked here: a
// place cut off by the ground inside a place keeps its dot. Her ring, the rim, is gold.
function square_fill(out, game, realm, range) {
  const count = reach_spread(realm, game.start_cell, range);
  for (let k = 0; k < count; k++) dot_shown(out, game, REACH_CELLS[k]);
}

// The index in the grid of realm cell `cell`.
function dot_at(out, cell) {
  return (((cell / MAP_W) | 0) - out.y0) * out.side + (cell % MAP_W) - out.x0;
}

// The shown dot of realm cell `cell`, gold on her rim.
function dot_shown(out, game, cell) {
  const col = (cell % MAP_W) - out.x0;
  const row = ((cell / MAP_W) | 0) - out.y0;
  dot_put(out, game, cell, DOT_SHOWN | (out.ring === 1 && ring_edge(col, row, out.side) === 1 ? DOT_RING : 0));
}

// Is the dot (i, j) of a grid `side` wide on its rim: the partner's ring?
function ring_edge(i, j, side) {
  return i === 0 || j === 0 || i === side - 1 || j === side - 1 ? 1 : 0;
}

// The dot of realm cell `cell` in the grid whose corner is (out.x0, out.y0): framed where he stands, filled where he has explored.
function dot_put(out, game, cell, shown) {
  let bits = shown;
  if (cell === game.cell) bits |= DOT_HERE;
  if (game.been[cell] !== 0 && game.place[cell].walked !== 0) { bits |= DOT_EXPLORED; out.filled += 1; }
  out.dot[dot_at(out, cell)] = bits;
  out.total += 1;
}

// The signs he has met, in the order he met them (metTiles :1085): each once-flag spent that opens a tile, its tile the first time.
// The map's marks are no signs met: their tiles stand first in the list whatever he has met (MARK_TILES: a legend, said or not), so a
// mark's tile is left out here. The rewrite spends the flag's at set-out and the fruit's with the fruit sign; the others come with the
// rules that show them. (A tile is listed where its first flag was spent.)
function signs_fill(out, game) {
  out.sign_n = 0;
  for (let i = 0; i < game.once.count && out.sign_n < TILE_SHOWN; i++) {
    const tile = ONCE_TILE[once_at(game.once, i)];
    if (!(tile >= 0) || MARK_TILES.includes(tile) || TILE_HIDDEN.includes(tile) || sign_listed(out, tile) === 1) continue;
    out.sign[out.sign_n] = tile;
    out.sign_n += 1;
  }
}

function sign_listed(out, tile) {
  for (let i = 0; i < out.sign_n; i++) if (out.sign[i] === tile) return 1;
  return 0;
}

// The guide lists each kind once: the kinds of the Station's mibis, then the kinds it knows.
function guide_add(out, kind) {
  if (out.known_n >= GUIDE_SHOWN) return;
  for (let k = 0; k < out.known_n; k++) if (out.known[k] === kind) return;
  out.known[out.known_n] = kind;
  out.known_n += 1;
}

function kinds_fill(out, dock) {
  out.known_n = 0;
  for (let i = 0; i < dock.mibi_n; i++) guide_add(out, dock.mibi_sp[i]);
  for (let i = 0; i < dock.known_n; i++) guide_add(out, dock.known[i]);
}

// g: the game; realm: state/realm.mjs's record. Fills out.
export function probe_fill(out, game, realm) {
  const dock = game.dock;
  const ex = dock_on_exp(game);
  out.ex = ex;
  out.tier = tier_of(game);
  out.shield_max = ex && dock.exp_smax > 0 ? dock.exp_smax : TIER_SHIELD[out.tier];
  out.shield = ex ? dock.exp_shield : (dock.probe_seen > 0 ? dock.shield : out.shield_max);
  out.hold = HOLD_PODS;
  out.pod_n = game.hold.pod_n;
  for (let i = 0; i < out.pod_n; i++) out.pod_shell[i] = pod_shell(game.hold.pod_loika[i], game.hold.pod_sp[i], game.hold.pod_ground[i]);
  out.energy = game.hold.mat[MAT_E];
  grid_fill(out, game, realm, ex);
  landmark_count(game, out);
  signs_fill(out, game);
  kinds_fill(out, dock);
  out.tier_two = dock.tier < TIER_MAX ? 1 : 0;
}

// Find a kind (data-1): picks `kind` for this expedition, for FIND_PRICE Data (as Sharpen takes its price, rules/sharpen.mjs). Returns
// FIND_*; a kind with no place in the land today, or too little Data, takes nothing. A pick of a different kind replaces the first one and
// takes the price again; ✓ on the kind already picked takes nothing and changes nothing (a double press costs him nothing).
export function find_pick(game, kind) {
  if (find_in_land(game, kind) === 0) return FIND_EMPTY;
  if (game.find_kind !== kind) {
    if (game.hold.mat[MAT_D] < FIND_PRICE) return FIND_SHORT;
    hold_set_mat(game.hold, MAT_D, game.hold.mat[MAT_D] - FIND_PRICE);
    find_set(game, kind);
  }
  game_set_msg(game, MSG_FIND_PICKED, kind, 0);   // the start map says it once the menu shuts, till his next press
  return FIND_DONE;
}
