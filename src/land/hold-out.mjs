// What a cell holds that depends on which ground its finds lie on: the record F of one pick of the main ground (reference gen7/hold.mjs
// holdOn: ground, finds, spawns, landmarks, signs, traces, strikes). The hold makes two of them and keeps the one with more finds.
//   hold_out_new()     the record, made once; hold_out_clear(F) empties it
// F, key by key (every list has its count first):
//   has_ground, ground_x, ground_y   a tile of the ground the finds lie on (the page starts a walk there); grounds the parts there were
//   nfind: find_x, find_y (IR tiles), find_kind (FIND_*), find_herd (the kind a pod was set by, -1), find_hollow (the moss hollow it
//     belongs to: an index of the signs, -1), find_what (1: a pearl), find_forced
//     (1: a start's guarantee), find_spot (the plan's spot whose slot it is, -1)
//   nspawn: sp_x, sp_y, sp_w, sp_h (the area), sp_kind (the kind's place in the list of life-k.mjs), sp_count (its creatures in the cell)
//   nlm (0 or 1): lm_kind (LM_*), lm_name, lm_x, lm_y
//   nsign: sg_kind (SIGN_*); a moss hollow has sg_x, sg_y, and its finds in sg_nf, sg_f (SIGN_FIND_CAP a sign);
//     a reed line has sg_pearl (the find that is the pearl, -1) and the cell's reed banks, which are the input's;
//     tracks have sg_sp (the kind), sg_tx, sg_ty (where the herd beds down) and sg_p0, sg_pn (their points in path_x, path_y,
//     npath of them)
//   ntrace: tr_kind (TRACE_*), tr_x, tr_y
//   nstrike: st_x, st_y, st_age (turns since the strike), st_glass (storm glass lies in it)
import {
  FIND_CAP, SPAWN_CAP, SIGN_CAP, SIGN_FIND_CAP, PATH_CAP, STRIKE_CAP, TRACE_CAP,
} from './hold-k.mjs';

export function hold_out_new() {
  return {
    has_ground: 0, ground_x: 0, ground_y: 0, grounds: 0,
    nfind: 0, find_x: new Int32Array(FIND_CAP), find_y: new Int32Array(FIND_CAP), find_kind: new Uint8Array(FIND_CAP),
    find_herd: new Int8Array(FIND_CAP), find_hollow: new Int8Array(FIND_CAP), find_what: new Uint8Array(FIND_CAP),
    find_forced: new Uint8Array(FIND_CAP), find_spot: new Int16Array(FIND_CAP),
    nspawn: 0, sp_x: new Int32Array(SPAWN_CAP), sp_y: new Int32Array(SPAWN_CAP), sp_w: new Int32Array(SPAWN_CAP),
    sp_h: new Int32Array(SPAWN_CAP), sp_kind: new Uint8Array(SPAWN_CAP), sp_count: new Uint8Array(SPAWN_CAP),
    nlm: 0, lm_kind: 0, lm_name: 0, lm_x: 0, lm_y: 0,
    nsign: 0, sg_kind: new Uint8Array(SIGN_CAP), sg_x: new Int32Array(SIGN_CAP), sg_y: new Int32Array(SIGN_CAP),
    sg_nf: new Uint8Array(SIGN_CAP), sg_f: new Int32Array(SIGN_CAP * SIGN_FIND_CAP), sg_pearl: new Int32Array(SIGN_CAP),
    sg_sp: new Uint8Array(SIGN_CAP), sg_tx: new Int32Array(SIGN_CAP), sg_ty: new Int32Array(SIGN_CAP),
    sg_p0: new Int32Array(SIGN_CAP), sg_pn: new Int32Array(SIGN_CAP),
    npath: 0, path_x: new Int32Array(PATH_CAP), path_y: new Int32Array(PATH_CAP),
    ntrace: 0, tr_kind: new Uint8Array(TRACE_CAP), tr_x: new Int32Array(TRACE_CAP), tr_y: new Int32Array(TRACE_CAP),
    nstrike: 0, st_x: new Int32Array(STRIKE_CAP), st_y: new Int32Array(STRIKE_CAP), st_age: new Int32Array(STRIKE_CAP),
    st_glass: new Uint8Array(STRIKE_CAP),
  };
}

export function hold_out_clear(F) {
  F.has_ground = 0;
  F.grounds = 0;
  F.nfind = F.nspawn = F.nlm = F.nsign = F.npath = F.ntrace = F.nstrike = 0;
}
