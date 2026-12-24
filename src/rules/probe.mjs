// What the Probe screen says (the reference's drawProbe), as plain numbers: the Shield, the reach grid, the hold, the Energy, the price of
// the next tier, the signs met and the field guide. Reads the game and the realm; writes only the caller's own record (made once with
// probe_new, filled again each time). The ui never calls a rule: main fills this and the ui reads it. Mid-expedition the Probe is as it set
// out (a docked upgrade applies from the next expedition). The rewrite's reach and hold are tier 1's whatever the tier (the range is the
// tier's, set at set-out: g.range; the hold has two places): the screen shows what the rewrite plays, and the tier word is the Station's.
import { MAP_W, MAP_H, REACH_MAX } from '../data/expedition.mjs';
import { TIER_SHIELD, TIER_MAX } from '../data/dock.mjs';
import { HOLD_PODS, MAT_E, POD_MAX } from '../data/hold.mjs';
import { DOT_HERE, DOT_EXPLORED, DOT_SHOWN, DOT_RING, DOT_MAX, GRID_MAX, GUIDE_SHOWN, TILE_SHOWN } from '../data/probe.mjs';
import { TILE_COUNT } from '../data/probe-tiles.mjs';
import { ONCE_TILE } from '../data/once.mjs';
import { once_at } from '../state/once.mjs';
import { dock_on_exp } from './dock.mjs';
import { realm_start_index } from '../state/realm.mjs';
import { TIER_RANGE } from '../data/fit.mjs';
import { ring_extra, ring_held } from '../state/ring.mjs';

export function probe_new() {
  return {
    ex: 0, tier: 1, shield_max: 0, shield: 0, hold: 0, pod_n: 0, pod_shell: new Uint8Array(POD_MAX), energy: 0,
    side: 0, ring: 0, x0: 0, y0: 0, dot: new Uint8Array(DOT_MAX), total: 0, filled: 0,
    sign_n: 0, sign: new Uint8Array(TILE_COUNT),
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
  const at = realm_start_index(realm, game.start_cell);
  if (at < 0) return;
  out.x0 = (game.start_cell % MAP_W) - range;
  out.y0 = ((game.start_cell / MAP_W) | 0) - range;
  for (let k = 0; k < realm.reach_n[at]; k++) dot_put(out, game, realm.reach[at * REACH_MAX + k], DOT_SHOWN);
  if (range > TIER_RANGE[1]) ring_fill(out, game, realm, range);
}

// With no expedition: every dot of the square, the rim gold when the ring is on.
function hollow_fill(out, ring) {
  const side = out.side;
  for (let j = 0; j < side; j++) {
    for (let i = 0; i < side; i++) out.dot[j * side + i] = DOT_SHOWN | (ring === 1 && ring_edge(i, j, side) === 1 ? DOT_RING : 0);
  }
  out.total = side * side;
}

// Past the first Probe's square: the places a baked reach does not list, where a place can be stood in; her ring, the rim, is gold.
function ring_fill(out, game, realm, range) {
  const side = out.side;
  for (let j = 0; j < side; j++) {
    for (let i = 0; i < side; i++) {
      if (ring_past(i, j, range) === 0 || ring_land(realm, out.x0 + i, out.y0 + j) === 0) continue;
      dot_put(out, game, (out.y0 + j) * MAP_W + out.x0 + i, DOT_SHOWN | (out.ring === 1 && ring_edge(i, j, side) === 1 ? DOT_RING : 0));
    }
  }
}

// Is the dot (i, j) of the square round the start farther from it than the first Probe reaches?
function ring_past(i, j, range) {
  return Math.abs(i - range) > TIER_RANGE[1] || Math.abs(j - range) > TIER_RANGE[1] ? 1 : 0;
}

// Is (x, y) a place of the map that can be stood in?
function ring_land(realm, x, y) {
  return x >= 0 && x < MAP_W && y >= 0 && y < MAP_H && realm.pass[y * MAP_W + x] === 1 ? 1 : 0;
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
  out.dot[(((cell / MAP_W) | 0) - out.y0) * out.side + (cell % MAP_W) - out.x0] = bits;
  out.total += 1;
}

// The tiles he has met, in the order he met them (metTiles :1085): each once-flag spent that opens a tile, its tile the first time.
// The rewrite spends the flag's at set-out and the fruit's with the fruit sign; the others come with the rules that show them.
// (A tile is listed where its first flag was spent.)
function signs_fill(out, game) {
  out.sign_n = 0;
  for (let i = 0; i < game.once.count && out.sign_n < TILE_SHOWN; i++) {
    const tile = ONCE_TILE[once_at(game.once, i)];
    if (!(tile >= 0) || sign_listed(out, tile) === 1) continue;
    out.sign[out.sign_n] = tile;
    out.sign_n += 1;
  }
}

function sign_listed(out, tile) {
  for (let i = 0; i < out.sign_n; i++) if (out.sign[i] === tile) return 1;
  return 0;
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
  for (let i = 0; i < out.pod_n; i++) out.pod_shell[i] = game.hold.pod_ground[i];
  out.energy = game.hold.mat[MAT_E];
  grid_fill(out, game, realm, ex);
  signs_fill(out, game);
  out.known_n = dock.known_n < GUIDE_SHOWN ? dock.known_n : GUIDE_SHOWN;
  for (let i = 0; i < out.known_n; i++) out.known[i] = dock.known[i];
  out.tier_two = dock.tier < TIER_MAX ? 1 : 0;
}
