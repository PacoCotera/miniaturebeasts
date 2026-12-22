// The change of land at the map's edge, the one path for a step in a place and a step on the reach view. The rules ask for
// it (game.cross, state/cross.mjs); main holds the record and the worlds, so main calls this, swaps what it holds for what
// comes back, and the rule finishes the step (rules/expedition.mjs expedition_cross_finish). Order, as the reference's
// crossRegion: the game goes into the record, the land in play is put away and the land beyond brought in
// (store/save/lands.mjs), the game is made again from the record over the far world.
import { SAVE_OK, SAVE_ERR_FIELD, LANDS_MAX } from './data/save-limits.mjs';
import { SAVE_LAND } from './data/save-lands.mjs';
import { restore_write } from './state/restore.mjs';
import { game_new } from './state/game.mjs';
import { save_new } from './store/save/record.mjs';
import { codec_unpack } from './store/save/codec.mjs';
import { land_put_away, land_bring_in, land_walked_now } from './store/save/lands.mjs';
import { land_of_record } from './store/land.mjs';
import { resume_open } from './rules/resume.mjs';
import { away_set } from './state/cross.mjs';
import { realm_start_index } from './state/realm.mjs';
import { MAP_CELLS, REACH_MAX } from './data/expedition.mjs';

// The grounds he entered on this expedition, one bit each, in the land `world` (what the end reads of a land that is away).
export function land_grounds(game, world) {
  let grounds = 0;
  for (let cell = 0; cell < MAP_CELLS; cell++) {
    if (game.place[cell].exp_in !== 0 && world.lv[cell] !== null) grounds |= 1 << world.lv[cell].ground;
  }
  return grounds;
}

// The row of the list of open lands that holds atlas slot `slot`, or -1.
export function land_row(rec, slot) {
  for (let row = 0; row < rec.land_n; row++) if (rec.land_slot[row] === slot) return row;
  return -1;
}

// Can the land of `slot` be brought in? Its row (made when the land is new) comes back, or -1 when its text is damaged or the list is full:
// the step is refused and nothing has changed.
function land_ready(rec, slot) {
  const row = land_row(rec, slot);
  if (row < 0) return rec.land_n < LANDS_MAX ? rec.land_n : -1;
  if (rec.land_away[row] === '') return -1;   // the land in play, or never put away: not a land to step into from here
  return codec_unpack(rec.land_away[row], SAVE_LAND, save_new()) === SAVE_OK ? row : -1;
}

// The places the land of `slot` names in its put-away text that `has` holds files for: where he walked, stood, set out from, and
// where its creatures, pods and stones sit (land_of_record). [] for the land in play, a new land and a damaged text. The text is large:
// call it once a crossing, never at a press.
export function land_away_cells(rec, slot, has) {
  const row = land_row(rec, slot);
  if (row < 0 || rec.land_away[row] === '') return [];
  const text = save_new();
  return codec_unpack(rec.land_away[row], SAVE_LAND, text) === SAVE_OK ? land_of_record(text, has) : [];
}

// A land new to the realm (`row` is the list's next) joins the list of open lands, with the world turn.
function land_open(rec, row, slot) {
  if (row !== rec.land_n) return;
  rec.land_n += 1;
  rec.land_slot[row] = slot;
  rec.land_opened[row] = rec.turn;
}

// The land in play is put away and the land of `row` brought in, `ask.cell` the place he comes in by. Returns the code.
function land_swap(rec, game, world, ask, row) {
  const err = land_put_away(rec, land_grounds(game, world));
  return err === SAVE_OK ? land_bring_in(rec, row, ask.cell) : err;
}

// He stands in the cell across, on the tile he lands on (the reach view's step stands on no tile: the cell is the screen's); the game is
// made again from the record over `far`. Sets out.err and out.game.
function land_arrive(rec, ask, far, out) {
  rec.exp_cell = ask.cell;
  if (ask.tile >= 0) { rec.exp_x = ask.tile & 255; rec.exp_y = ask.tile >> 8; }
  rec.exp_facing = ask.dir;
  const next = game_new();
  out.err = resume_open(rec, next, far);
  out.game = out.err === SAVE_OK ? next : null;
}

// The land in play (`game` over `world`, kept in `rec`) is put away and the land of `ask.slot` brought in, standing in the cell across,
// `far` its world. Returns { err, game, fresh, opened }: the game made again over `far` (null when err is not SAVE_OK, and nothing has
// changed in the record), fresh 1 when the land was not walked on this expedition, opened 1 when it is new to the realm, and missed:
// the world turns it was away for.
export function land_change(rec, game, world, ask, far) {
  const out = { err: SAVE_ERR_FIELD, game: null, fresh: 0, opened: 0, missed: 0 };
  const row = land_ready(rec, ask.slot);
  if (row < 0) return out;
  restore_write(rec, game, world);
  out.opened = row === rec.land_n ? 1 : 0;
  land_open(rec, row, ask.slot);
  out.fresh = land_walked_now(rec, row) === 0 ? 1 : 0;
  out.missed = out.opened === 1 || rec.land_played[row] >= rec.turn ? 0 : rec.turn - rec.land_played[row];
  out.err = land_swap(rec, game, world, ask, row);
  if (out.err === SAVE_OK) land_arrive(rec, ask, far, out);
  return out;
}

// The places of the reach of a land that is away explored on this expedition, and the places its reach has: `rec` holds the land's fields,
// `world` is the land (the reach is the realm's, the walked flags the land's own marks: no place need be held).
function land_reach(rec, world, out) {
  const realm = world.realm;
  const at = realm_start_index(realm, rec.exp_start);
  if (at < 0) return;
  out.total += realm.reach_n[at];
  for (let k = 0; k < realm.reach_n[at]; k++) {
    const cell = realm.reach[at * REACH_MAX + k];
    if (rec.been[cell] !== 0 && rec.walked[cell] !== 0) out.found += 1;
  }
}

// What the lands he left on this expedition hold for the end (state/cross.mjs), from the save's list of open lands: `worlds` gives the world
// of a land by its slot in the atlas. A land whose text is damaged or whose world is not in hand counts what its row says of its places.
export function away_fill(rec, game, worlds) {
  let places = 0;
  let grounds = 0;
  const reach = { found: 0, total: 0 };
  for (let row = 0; row < rec.land_n; row++) {
    if (row === rec.land_now || rec.land_away[row] === '' || land_walked_now(rec, row) === 0) continue;
    places += rec.land_places[row];
    grounds |= rec.land_grounds[row];
    const world = worlds.get(rec.land_slot[row]);
    const text = save_new();
    if (world !== undefined && codec_unpack(rec.land_away[row], SAVE_LAND, text) === SAVE_OK) land_reach(text, world, reach);
  }
  away_set(game.away, places, grounds, reach.found, reach.total);
}
