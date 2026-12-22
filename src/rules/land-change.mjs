// The change of land at the map's edge, the one path for a step in a place and a step on the reach view. The rules ask for it (game.cross,
// state/game.mjs); main holds the record and the worlds, so main calls this, swaps what it holds for what comes back, and the rule finishes
// the step (rules/expedition.mjs expedition_cross_finish). Order, as the reference's crossRegion: the game goes into the record, the land
// in play is put away and the land beyond brought in (store/save/lands.mjs), the game is made again from the record over the far world.
import { SAVE_OK, SAVE_ERR_FIELD, LANDS_MAX } from '../data/save-limits.mjs';
import { SAVE_LAND } from '../data/save-lands.mjs';
import { MAP_CELLS } from '../data/expedition.mjs';
import { restore_write } from '../state/restore.mjs';
import { game_new } from '../state/game.mjs';
import { save_new } from '../store/save/record.mjs';
import { codec_unpack } from '../store/save/codec.mjs';
import { land_put_away, land_bring_in, land_walked_now } from '../store/save/lands.mjs';
import { resume_open } from './resume.mjs';
import { fit_enter } from './fit.mjs';
import { lines_apply } from './lines.mjs';
import { PHASE_PLACE } from '../data/expedition.mjs';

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

// The land in play (`game` over `world`, kept in `rec`) is put away and the land of `ask.slot` brought in, standing in the cell across,
// `far` its world. Returns { err, game, fresh, opened }: the game made again over `far` (null when err is not SAVE_OK, and nothing has changed in
// the record), fresh 1 when the land was not walked on this expedition and opened 1 when it is new to the realm.
export function land_change(rec, game, world, ask, far) {
  const out = { err: SAVE_ERR_FIELD, game: null, fresh: 0, opened: 0 };
  const row = land_ready(rec, ask.slot);
  if (row < 0) return out;
  restore_write(rec, game, world);
  out.opened = row === rec.land_n ? 1 : 0;
  if (row === rec.land_n) {   // a land new to the realm: it joins the list of open lands, with the world turn
    rec.land_n += 1;
    rec.land_slot[row] = ask.slot;
    rec.land_opened[row] = rec.turn;
  }
  out.fresh = land_walked_now(rec, row) === 0 ? 1 : 0;
  out.err = land_put_away(rec, land_grounds(game, world));
  if (out.err === SAVE_OK) out.err = land_bring_in(rec, row, ask.cell);
  if (out.err !== SAVE_OK) return out;
  // he stands in the cell across, on the tile he lands on (the reach view's step stands on no tile: the cell is the screen's)
  rec.exp_cell = ask.cell;
  if (ask.tile >= 0) { rec.exp_x = ask.tile & 255; rec.exp_y = ask.tile >> 8; }
  rec.exp_facing = ask.dir;
  const next = game_new();
  out.err = resume_open(rec, next, far);
  out.game = out.err === SAVE_OK ? next : null;
  return out;
}

// A land came into hand beside the land in play (world.beside was set): the place he stands in is laid again for the sides that are
// open now.
export function land_linked(game, world) {
  if (game.phase !== PHASE_PLACE || game.slot < 0) return;
  fit_enter(game, world, game.slot);
  lines_apply(game, world, game.slot);
}
