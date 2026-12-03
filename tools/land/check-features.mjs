// The land checker for the realm's cuts and features (docs/land-maker-port.md, rule 7; job rewrite-land-features-1).
// It runs the reference's planCuts and realmFeatures and the port's land_cuts and land_features on the very input the reference made, and compares every key of both results whole.
// The inputs are tapped: the reference copy at LAND_REF has one line at the head of planCuts and of realmFeatures in gen7/features.mjs,
//   if (globalThis.LAND_TAP) globalThis.LAND_TAP('<name>', J);
// and realm7(seed) is called on it. The tap clones J at once (the reference's caller changes the level after the call) and makes the byte a cell of J.seat.
// The port's records are put in the reference's shape here (the words of the kind codes are written only here and by the baker).
// usage: LAND_REF=<private copy> node tools/land/check-features.mjs [--all]
import { pathToFileURL } from 'node:url';
import { ref_root, seeds_of, run_module, diff_record, parts_line } from './ref.mjs';
import { land_cuts } from '../../src/land/features-cuts.mjs';
import { land_features } from '../../src/land/features.mjs';
import { KIND_WORDS, ID_WORDS, MOUTH_WORDS, MOUTH_STREAM, MOUTH_END, DROP_WORDS, DEST_WORDS, HEART_WORDS, AXIS_WORDS, SIZE } from '../../src/land/features-k.mjs';
import { FK_STREAM, FK_FALLS, FK_RAVINE, FK_GAP, FK_RANGE, FK_PASS, FK_ESC, KIND_POND } from '../../src/land/features-k.mjs';

const GEN7 = '/prototypes/exploration/src/gen7/';
const FEATURE_KEYS = ['level', 'list', 'bodies', 'streams', 'sid', 'falls', 'ravines', 'gaps', 'ranges', 'rid', 'passes', 'escarpments', 'loops', 'dest', 'stats'];

async function open_gen7() {
  const root = ref_root().replace(/\/$/, '') + GEN7;
  const region = await import(pathToFileURL(root + 'region.mjs').href);
  const feats = await import(pathToFileURL(root + 'features.mjs').href);
  return { region, feats };
}

// A copy of what the reference handed over: every array cloned, the seat function as a byte a cell.
function clone_input(J) {
  const out = {};
  for (const k of Object.keys(J)) out[k] = ArrayBuffer.isView(J[k]) ? J[k].slice() : J[k];
  if (typeof J.seat === 'function') {
    out.seat = new Uint8Array(J.RW * J.RH);
    for (let c = 0; c < out.seat.length; c++) out.seat[c] = J.seat(c) ? 1 : 0;
  }
  return out;
}

// The reference takes seat as a function again.
function ref_input(J) {
  const seat = J.seat;
  return { ...J, seat: (c) => seat[c] === 1 };
}

function plain(x) {
  if (ArrayBuffer.isView(x)) return Array.from(x);
  if (Array.isArray(x)) return x.map(plain);
  if (x && typeof x === 'object') return Object.fromEntries(Object.keys(x).map((k) => [k, plain(x[k])]));
  return x;
}

// Every realm7 call of a seed hands the reference's planCuts its input (one a round) and realmFeatures its input (once).
function tap_realm(gen, seed) {
  const taps = [];
  globalThis.LAND_TAP = (name, J) => taps.push({ name, J: clone_input(J) });
  gen.region.realm7(seed);
  globalThis.LAND_TAP = null;
  return taps;
}

// ---- the port's records in the reference's shape ----

const run_of = (arr, start, count) => Array.from(arr.subarray(start, start + count));

function view_cuts(cw) {
  const ravines = [];
  for (let i = 0; i < cw.nrav; i++) {
    const cells = run_of(cw.rav_cells, cw.rav_start[i], cw.rav_count[i]);
    ravines.push({ cells, head: cw.rav_head[i], mouth: cw.rav_mouth[i], flow: cw.rav_flow[i] });
  }
  const gaps = [];
  for (let i = 0; i < cw.ngap; i++) gaps.push({ cells: run_of(cw.gap_cells, cw.gap_start[i], cw.gap_count[i]), mid: cw.gap_mid[i], axis: AXIS_WORDS[cw.gap_axis[i]] });
  return { level: cw.level, ravines, gaps, stats: { ...cw.stats } };
}

function id_of(kind, n) {
  return ID_WORDS[kind] + '-' + n;
}

function view_mouth(w, s) {
  const kind = w.st_mouth_kind[s];
  if (kind === MOUTH_END) return { kind: MOUTH_WORDS[kind], c: -1 };
  const ref = kind === MOUTH_STREAM ? { stream: w.st_mouth_ref[s] } : { body: w.st_mouth_ref[s] };
  return { kind: MOUTH_WORDS[kind], c: w.st_mouth_c[s], ...ref };
}

function view_water(F) {
  const w = F.w;
  const bodies = [];
  for (let b = 0; b < w.nbodies; b++) {
    const cells = run_of(w.body_cells, w.body_start[b], w.body_count[b]);
    bodies.push({ id: b, kind: KIND_WORDS[w.body_kind[b]], cells, fords: run_of(w.ford_cells, w.ford_start[b], w.ford_count[b]) });
  }
  const streams = [];
  for (let s = 0; s < w.nstreams; s++) {
    const cells = run_of(w.st_cells, w.st_start[s], w.st_count[s]);
    const st = { id: s, cells, source: cells[0], mouth: view_mouth(w, s), seen: w.st_seen[s] };
    if (w.st_drop[s]) st.drop = DROP_WORDS[w.st_drop[s]];
    streams.push(st);
  }
  return { bodies, streams, sid: w.sid };
}

function view_drops(F, cuts) {
  const falls = [];
  for (let i = 0; i < F.nfalls; i++) falls.push({ stream: F.fall_stream[i], lip: F.fall_lip[i], foot: F.fall_foot[i], id: id_of(FK_FALLS, i) });
  const ravines = [];
  for (let i = 0; i < F.nravines; i++) {
    const r = F.rv_cut[i];
    ravines.push({ stream: F.rv_stream[i], cells: run_of(cuts.rav_cells, cuts.rav_start[r], cuts.rav_count[r]), head: cuts.rav_head[r], mouth: cuts.rav_mouth[r], id: id_of(FK_RAVINE, i) });
  }
  const gaps = [];
  for (let i = 0; i < cuts.ngap; i++) {
    gaps.push({ cells: run_of(cuts.gap_cells, cuts.gap_start[i], cuts.gap_count[i]), mid: cuts.gap_mid[i], axis: AXIS_WORDS[cuts.gap_axis[i]], id: id_of(FK_GAP, i) });
  }
  return { falls, ravines, gaps };
}

function view_ranges(F) {
  const ranges = [];
  for (let r = 0; r < F.nranges; r++) {
    const b = F.rg_box.subarray(r * 4, r * 4 + 4);
    ranges.push({ id: r, cells: run_of(F.rg_cells, F.rg_start[r], F.rg_count[r]), crest: run_of(F.rg_crest, F.rg_crest_start[r], F.rg_crest_count[r]), box: Array.from(b), span: F.rg_span[r], fid: id_of(FK_RANGE, r) });
  }
  const passes = [];
  for (let p = 0; p < F.npasses; p++) passes.push({ c: F.ps_c[p], ranges: run_of(F.ps_ranges, F.ps_rstart[p], F.ps_rcount[p]), id: id_of(FK_PASS, p) });
  return { ranges, passes, rid: F.rid };
}

function view_escarpments(F) {
  const out = [];
  for (let e = 0; e < F.nesc; e++) {
    out.push({
      edges: run_of(F.es_edges, F.es_edge_start[e], F.es_edge_count[e]), south: F.es_south[e], faces: run_of(F.es_faces, F.es_face_start[e], F.es_south[e]),
      stairs: run_of(F.es_stairs, F.es_stair_start[e], F.es_stair_count[e]), falls: run_of(F.es_falls, F.es_fall_start[e], F.es_fall_count[e]), id: id_of(FK_ESC, e),
    });
  }
  return out;
}

function view_dests(F) {
  const out = [];
  for (let i = 0; i < F.ndest; i++) {
    const d = { kind: DEST_WORDS[F.ds_kind[i]], c: F.ds_c[i], feature: id_of(F.ls_kind[F.ds_feat[i]], F.ls_n[F.ds_feat[i]]), index: F.ds_index[i], heart: HEART_WORDS[F.ds_heart[i]] };
    if (F.ds_foot[i]) d.foot = true;
    out.push(d);
  }
  return out;
}

// A feature's links, by its kind, as the reference writes them.
function view_links(F, cuts, kind, n) {
  const w = F.w;
  if (kind <= KIND_POND) return { fords: run_of(w.ford_cells, w.ford_start[n], w.ford_count[n]) };
  if (kind === FK_STREAM) return { mouth: view_mouth(w, n), drop: DROP_WORDS[w.st_drop[n]], seen: w.st_seen[n] };
  if (kind === FK_FALLS) return { stream: id_of(FK_STREAM, F.fall_stream[n]), lip: F.fall_lip[n], foot: F.fall_foot[n] };
  if (kind === FK_RAVINE) return { stream: id_of(FK_STREAM, F.rv_stream[n]), head: cuts.rav_head[F.rv_cut[n]], mouth: cuts.rav_mouth[F.rv_cut[n]], cut: 1 };
  if (kind === FK_GAP) return { mid: cuts.gap_mid[n], axis: AXIS_WORDS[cuts.gap_axis[n]], cut: 1 };
  if (kind === FK_RANGE) {
    const passes = run_of(F.rg_passes, F.rg_pass_start[n], F.rg_pass_count[n]).map((p) => id_of(FK_PASS, p));
    return { area: F.rg_count[n], box: Array.from(F.rg_box.subarray(n * 4, n * 4 + 4)), passes };
  }
  if (kind === FK_PASS) return { ranges: run_of(F.ps_ranges, F.ps_rstart[n], F.ps_rcount[n]).map((r) => id_of(FK_RANGE, r)) };
  return { south: F.es_south[n], stairs: run_of(F.es_stairs, F.es_stair_start[n], F.es_stair_count[n]), falls: run_of(F.es_falls, F.es_fall_start[n], F.es_fall_count[n]) };
}

function view_list(F, cuts) {
  const out = [];
  for (let i = 0; i < F.nlist; i++) {
    const kind = F.ls_kind[i];
    const n = F.ls_n[i];
    out.push({ id: id_of(kind, n), kind: KIND_WORDS[kind], cells: run_of(F.ls_cells, F.ls_start[i], F.ls_count[i]), links: view_links(F, cuts, kind, n) });
  }
  return out;
}

function view_features(F, cuts) {
  return { level: F.level, list: view_list(F, cuts), ...view_water(F), ...view_drops(F, cuts), ...view_ranges(F), escarpments: view_escarpments(F), loops: F.nloops, dest: view_dests(F), stats: { ...F.stats } };
}

// ---- the comparison ----

function check_cuts(gen, J) {
  const want = gen.feats.planCuts(ref_input(J));
  const got = land_cuts(J);
  return { d: diff_record(plain(want), plain(view_cuts(got))), want, got };
}

function check_features(gen, J, cuts) {
  const want = plain(gen.feats.realmFeatures({ ...J, cuts: cuts.want }));
  const F = land_features({ ...J, cuts: cuts.got });
  const got = plain(view_features(F, cuts.got));
  for (const k of FEATURE_KEYS) {
    const d = diff_record(want[k], got[k], k);
    if (d) return { d, F };
  }
  return { d: null, F };
}

const HIGH = {};
function note_size(name, n) {
  HIGH[name] = Math.max(HIGH[name] || 0, n);
}

// The cut lists of every planCuts call (a realm is made again in rounds), not only the last.
function note_cuts(cw) {
  note_size('RAVINES', cw.nrav);
  note_size('RAVINE_CELLS', cw.nrcells);
  note_size('GAPS', cw.ngap);
  note_size('NECKS', cw.necks);
  note_size('over', cw.over);
}

function note_sizes(F, cw) {
  const w = F.w;
  const sizes = {
    BODIES: w.nbodies, STREAMS: w.nstreams, FALLS: F.nfalls, RAVINES: Math.max(cw.nrav, F.nravines), RAVINE_CELLS: cw.nrcells, GAPS: cw.ngap, NECKS: cw.necks,
    RANGES: F.nranges, CREST: F.ncrest, PASS_CANDS: F.ncand, PASSES: F.npasses, PASS_RANGES: F.npr, EDGES: F.nedges, LOOPS: F.nloops, ESCARPMENTS: F.nesc,
    ESC_EDGES: F.nesedges, ESC_FACES: F.nesfaces, ESC_STAIRS: F.nesstairs, ESC_FALLS: F.nesfalls, STAIRS: F.nstair, EMERGE: F.nemerge, DESTS: Math.max(F.nraw, F.ndest),
    FEATURES: F.nlist, FEATURE_CELLS: F.nlcells,
  };
  for (const k of Object.keys(sizes)) note_size(k, sizes[k]);
  note_size('over', F.over + cw.over);
}

function check_seed(gen, seed, seen) {
  const taps = tap_realm(gen, seed);
  let cuts = null;
  for (const t of taps) {
    if (t.name === 'planCuts') {
      seen.cuts++;
      cuts = check_cuts(gen, t.J);
      if (cuts.d) return { key: 'cuts.' + cuts.d.key, index: cuts.d.index };
      note_cuts(cuts.got);
      continue;
    }
    if (t.name !== 'realmFeatures') continue;   // the copy carries every checker's taps (tools/land/ref-make.sh)
    seen.features++;
    const r = check_features(gen, t.J, cuts);
    if (r.d) return r.d;
    note_sizes(r.F, cuts.got);
  }
  return null;
}

async function main() {
  const gen = await open_gen7();
  const seen = { cuts: 0, features: 0 };
  const lines = [];
  const log = console.log;
  console.log = (s) => lines.push(s);
  const code = await run_module('features', seeds_of(process.argv.includes('--all')), (seed) => check_seed(gen, seed, seen));
  console.log = log;
  if (seen.cuts === 0 || seen.features === 0) {
    console.log('no tap fired: LAND_REF must be a private copy with the two tap lines (' + ref_root() + ')');
    process.exit(2);
  }
  console.log(`planCuts calls compared: ${seen.cuts}; realmFeatures calls compared: ${seen.features}`);
  console.log('list sizes, the largest count reached beside its fixed size (features-k.mjs SIZE):');
  console.log(Object.keys(SIZE).map((k) => `${k} ${HIGH[k] || 0}/${SIZE[k]}`).join(', '));
  console.log('lists that passed their size (never grown): ' + (HIGH.over || 0));
  console.log(lines[0]);
  parts_line('features', ['planCuts', 'realmFeatures']);
  process.exit(code);
}

main();
