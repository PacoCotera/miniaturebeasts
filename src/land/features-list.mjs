// The realm's feature list (reference gen7/features.mjs realmFeatures, "the features, named by id"): every body, stream, falls,
// ravine, gap, range, pass and escarpment
// in one list, in that order, each with its cells copied in order into one shared array. A feature is (kind, n): its kind code and
// its index among its own kind.
// The id the reference writes ('stream-3') is ID_WORDS[kind] + '-' + n, made only by the baker.
import { SIZE, KIND_POND, FK_STREAM, FK_FALLS, FK_RAVINE, FK_GAP, FK_RANGE, FK_PASS, FK_ESC } from './features-k.mjs';

function add_feature(F, kind, n, src, start, count) {
  const i = F.nlist;
  if (i >= SIZE.FEATURES || F.nlcells + count > SIZE.FEATURE_CELLS) {
    F.over++;
    return;
  }
  F.ls_kind[i] = kind;
  F.ls_n[i] = n;
  F.ls_start[i] = F.nlcells;
  F.ls_count[i] = count;
  for (let k = 0; k < count; k++) F.ls_cells[F.nlcells++] = src[start + k];
  F.nlist++;
}

// The list index of the n-th feature of a kind (a body's kind is one of the first three; bodies come first).
export function feature_at(F, kind, n) {
  return kind <= KIND_POND ? n : F.fbase[kind] + n;
}

function add_water(F) {
  const w = F.w;
  for (let b = 0; b < w.nbodies; b++) add_feature(F, w.body_kind[b], b, w.body_cells, w.body_start[b], w.body_count[b]);
  F.fbase[FK_STREAM] = F.nlist;
  for (let s = 0; s < w.nstreams; s++) add_feature(F, FK_STREAM, s, w.st_cells, w.st_start[s], w.st_count[s]);
}

function add_drops(F, cuts) {
  F.fbase[FK_FALLS] = F.nlist;
  for (let i = 0; i < F.nfalls; i++) {
    F.pair[0] = F.fall_lip[i];
    F.pair[1] = F.fall_foot[i];
    add_feature(F, FK_FALLS, i, F.pair, 0, 2);
  }
  F.fbase[FK_RAVINE] = F.nlist;
  for (let i = 0; i < F.nravines; i++) {
    const r = F.rv_cut[i];
    add_feature(F, FK_RAVINE, i, cuts.rav_cells, cuts.rav_start[r], cuts.rav_count[r]);
  }
  F.fbase[FK_GAP] = F.nlist;
  for (let i = 0; i < cuts.ngap; i++) add_feature(F, FK_GAP, i, cuts.gap_cells, cuts.gap_start[i], cuts.gap_count[i]);
}

function add_land(F) {
  F.fbase[FK_RANGE] = F.nlist;
  for (let r = 0; r < F.nranges; r++) add_feature(F, FK_RANGE, r, F.rg_crest, F.rg_crest_start[r], F.rg_crest_count[r]);
  F.fbase[FK_PASS] = F.nlist;
  for (let p = 0; p < F.npasses; p++) add_feature(F, FK_PASS, p, F.ps_c, p, 1);
  F.fbase[FK_ESC] = F.nlist;
  for (let e = 0; e < F.nesc; e++) add_feature(F, FK_ESC, e, F.es_faces, F.es_face_start[e], F.es_south[e]);
}

export function build_list(F, cuts) {
  F.nlist = 0;
  F.nlcells = 0;
  add_water(F);
  add_drops(F, cuts);
  add_land(F);
}

// Where cell c stands in feature f's cells (0 when it is not there).
export function index_in(F, f, c) {
  for (let i = 0; i < F.ls_count[f]; i++) if (F.ls_cells[F.ls_start[f] + i] === c) return i;
  return 0;
}
