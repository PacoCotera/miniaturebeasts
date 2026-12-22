// The save's parts of a land: put the land in play away and bring another in, on the record (no game state). A land put away is its
// fields (data/save-lands.mjs SAVE_LAND) packed by the codec into one text, land_away[its row]; the land in play is the record's own
// fields and its land_away is ''. A land never walked comes in from the start values. The crossing calls these two at the
// edge; nothing here knows the world, so the grounds entered are the caller's to say.
import { SAVE_OK, SAVE_ERR_FIELD, MAP_CELLS } from '../../data/save-limits.mjs';
import { SAVE_LAND, SAVE_LAND_DAY, SAVE_LAND_EXP } from '../../data/save-lands.mjs';
import { trail_clear_this, trail_clear_day, trail_set_this } from './record-pieces.mjs';
import { save_new } from './record.mjs';
import { codec_pack, codec_unpack } from './codec.mjs';

// The fields `keys` of `rec` back to their start values.
function fields_start(rec, keys) {
  const start = save_new();
  for (const key of keys) {
    if (ArrayBuffer.isView(rec[key]) || Array.isArray(rec[key])) for (let i = 0; i < rec[key].length; i++) rec[key][i] = start[key][i];
    else rec[key] = start[key];
  }
}

// A set-out begins an expedition: no land has been walked on it but the land in play.
export function land_set_out(rec) {
  rec.land_walked.fill(0);
  rec.land_walked[rec.land_now] = 1;
  rec.land_exp[rec.land_now] = rec.exp_n;
}

// The land in play is put away: its fields into its row's text, what the end reads of it (the places entered on this expedition and
// `grounds`, one bit a ground entered, which the world knows and this does not) beside it, and the turn it was last played. Its fields
// in the record go back to their start values. Returns the code (a land already away is SAVE_ERR_FIELD).
export function land_put_away(rec, grounds) {
  const row = rec.land_now;
  if (rec.land_away[row] !== '') return SAVE_ERR_FIELD;
  let places = 0;
  for (let cell = 0; cell < rec.pl_exp_in.length; cell++) if (rec.pl_exp_in[cell] !== 0) places += 1;
  rec.land_away[row] = codec_pack(rec, SAVE_LAND);
  rec.land_places[row] = places;
  rec.land_grounds[row] = grounds;
  rec.land_played[row] = rec.turn;
  rec.land_walked[row] = 1;   // it was walked on this expedition: coming back on the same one keeps its fields
  rec.land_exp[row] = rec.exp_n;
  fields_start(rec, SAVE_LAND);
  return SAVE_OK;
}

// The night passed while the land was away: the day's fields are made new (what the turn does to the land in play).
function land_new_day(rec) {
  fields_start(rec, SAVE_LAND_DAY);
  trail_clear_day(rec.wx_trail);
}

// The land was not walked on this expedition: the expedition's fields are made new, as a set-out does for the land it starts in, but
// for the place he came in by, `by`, which his start is and his trail begins with.
function land_new_exp(rec, by) {
  const entered = rec.pl_exp_in.slice();
  const trail = rec.wx_trail.slice();
  fields_start(rec, SAVE_LAND_EXP);
  rec.pl_last_in.set(entered);   // what he had entered becomes what he had entered when the last walk ended
  rec.wx_trail.set(trail);
  trail_clear_this(rec.wx_trail);   // this expedition's bit is cleared, the day's stays
  trail_set_this(rec.wx_trail, by);
  rec.exp_start = by;
}

// Was the land of `row` walked on this expedition? The mark is its row's, and the expedition it was set on is this one (the expedition's
// number moves on at its end, so a mark of an earlier expedition says no and no set-out has to clear it).
export function land_walked_now(rec, row) {
  return rec.land_walked[row] === 1 && rec.land_exp[row] === rec.exp_n ? 1 : 0;
}

// The land of row `row` of the list comes in, `by` the place he came in by. The land in play must be away already (put away first). Nothing
// changes when a code comes back. The land comes in as it was kept, and then: not walked on this expedition, its expedition's fields are
// new; the turn moved on since it was last played, its day's fields are new. It is now the land in play, walked on this expedition.
export function land_bring_in(rec, row, by) {
  if (row < 0 || row >= rec.land_n || row === rec.land_now || rec.land_away[rec.land_now] === '') return SAVE_ERR_FIELD;
  if (by < 0 || by >= MAP_CELLS) return SAVE_ERR_FIELD;
  const err = codec_unpack(rec.land_away[row], SAVE_LAND, rec);
  if (err !== SAVE_OK) return err;
  rec.land_away[row] = '';
  rec.land_now = row;
  if (land_walked_now(rec, row) === 0) land_new_exp(rec, by);
  if (rec.land_played[row] < rec.turn) land_new_day(rec);
  rec.land_walked[row] = 1;
  rec.land_exp[row] = rec.exp_n;
  rec.land_played[row] = rec.turn;
  return SAVE_OK;
}
