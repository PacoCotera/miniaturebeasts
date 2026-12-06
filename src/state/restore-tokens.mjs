// The creatures an old save lists (the converter's record, play_on 0) taken up into the places they stand in. A record the page wrote
// holds each place's creatures in its own rows and goes through restore.mjs's load_place instead.
import { MAP_CELLS } from '../data/expedition.mjs';
import { SLOT_N } from '../data/creatures.mjs';
import { creature_spec_new, game_cr_token, game_cr_token_hs, game_cr_listed } from './creature.mjs';

const TOKEN = creature_spec_new();   // the creature of an old save's list being taken up

// The spec of the creature the record lists at `entry`.
function token_fill(rec, entry) {
  TOKEN.bold = rec.lc_bold[entry];
  TOKEN.ready = rec.lc_ready[entry];
  TOKEN.go = rec.lc_go[entry];
  TOKEN.fl = rec.lc_fl[entry];
  TOKEN.fid = rec.lc_fid[entry];
  TOKEN.wet = rec.lc_wet[entry];
  TOKEN.visitor = rec.lc_visitor[entry];
  TOKEN.visit_id = rec.lc_visit_id[entry];
  TOKEN.visit_until = rec.lc_visit_until[entry];
  TOKEN.edge_in = rec.lc_edge_in[entry];
  TOKEN.id = rec.lc_id[entry];
  TOKEN.sp = rec.lc_sp[entry];
  TOKEN.x = rec.lc_x[entry];
  TOKEN.y = rec.lc_y[entry];
  TOKEN.face = rec.lc_face[entry];
  TOKEN.st = rec.lc_st[entry];
  TOKEN.timer = rec.lc_t[entry];
  TOKEN.hide = rec.lc_hide[entry];
  TOKEN.gone = rec.lc_gone[entry];
  TOKEN.hab = rec.lc_hab[entry];
  TOKEN.hab_n = rec.lc_hab_n[entry];
  TOKEN.hab_tell = rec.lc_hab_tell[entry];
  TOKEN.hab_notes = rec.lc_hab_notes[entry];
  TOKEN.ease = rec.lc_ease[entry];
  TOKEN.quiet = rec.lc_quiet[entry];
  TOKEN.crowd = rec.lc_crowd[entry];
  TOKEN.gone_key = rec.lc_gone_key[entry];
  TOKEN.gone_rest = rec.lc_gone_rest[entry];
  TOKEN.gone_tile = rec.lc_gone_tile[entry];
}

// An old save holds, for each place it has a live entry for, the creatures that stand there: the place holds exactly those, of every kind
// (a place entered with none has none), each as the save has it. The doings and haunts of one that keeps a routine are drawn when the place
// is first entered (rules/spawn.mjs spawn_arrive). Returns how many were set.
export function restore_tokens(rec, game) {
  let count = 0;
  for (let cell = 0; cell < MAP_CELLS; cell++) if (rec.lc_live[cell]) game_cr_listed(game, cell);
  for (let entry = 0; entry < rec.lc_count; entry++) {
    if (rec.lc_x[entry] < 0 || rec.lc_y[entry] < 0) continue;
    token_fill(rec, entry);
    const at = game_cr_token(game, rec.lc_cell[entry], TOKEN);
    if (at < 0) continue;
    for (let slot = 0; slot < SLOT_N; slot++) game_cr_token_hs(game, rec.lc_cell[entry], at, slot, rec.lc_hs_at[entry * SLOT_N + slot]);
    count += 1;
  }
  return count;
}
