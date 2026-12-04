// The land checker for the realm's cuts and features (docs/land-maker-port.md, rule 7; job rewrite-land-features-1).
// It runs the reference's planCuts and realmFeatures and the port's land_cuts and land_features on the very input the reference made,
// and compares every key of both results whole.
// The inputs are tapped: the reference copy at LAND_REF has one line at the head of planCuts and of realmFeatures in gen7/features.mjs,
//   if (globalThis.LAND_TAP) globalThis.LAND_TAP('<name>', J);
// and realm7(seed) is called on it. The tap clones J at once (the reference's caller changes the level after
// the call) and makes the byte a cell of J.seat.
// The port's records are put in the reference's shape here (the words of the kind codes are written only here and by the baker).
// usage: LAND_REF=<private copy> node tools/land/check-features.mjs [--all]
import { pathToFileURL } from 'node:url';
import { ref_root, seeds_of, run_module, diff_record, parts_line } from './ref.mjs';
import { land_cuts } from '../../src/land/features-cuts.mjs';
import { land_features } from '../../src/land/features.mjs';
import { KIND_WORDS, ID_WORDS, MOUTH_WORDS, MOUTH_STREAM, MOUTH_END, DROP_WORDS, DEST_WORDS, HEART_WORDS, AXIS_WORDS,
  SIZE } from '../../src/land/features-k.mjs';
import { FK_STREAM, FK_FALLS, FK_RAVINE, FK_GAP, FK_RANGE, FK_PASS, FK_ESC, KIND_POND } from '../../src/land/features-k.mjs';

const GEN7 = '/prototypes/exploration/src/gen7/';
const FEATURE_KEYS = ['level', 'list', 'bodies', 'streams', 'sid', 'falls', 'ravines', 'gaps', 'ranges', 'rid', 'passes', 'escarpments',
  'loops', 'dest', 'stats'];

async function open_gen7() {
  const root = ref_root().replace(/\/$/, '') + GEN7;
  const region = await import(pathToFileURL(root + 'region.mjs').href);
  const feats = await import(pathToFileURL(root + 'features.mjs').href);
  return { region, feats };
}

// A copy of what the reference handed over: every array cloned, the seat function as a byte a cell.
function clone_input(input) {
  const out = {};
  for (const k of Object.keys(input)) out[k] = ArrayBuffer.isView(input[k]) ? input[k].slice() : input[k];
  if (typeof input.seat === 'function') {
    out.seat = new Uint8Array(input.RW * input.RH);
    for (let cell = 0; cell < out.seat.length; cell++) out.seat[cell] = input.seat(cell) ? 1 : 0;
  }
  return out;
}

// The reference takes seat as a function again.
function ref_input(input) {
  const seat = input.seat;
  return { ...input, seat: (cell) => seat[cell] === 1 };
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
  globalThis.LAND_TAP = (name, input) => taps.push({ name, J: clone_input(input) });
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
  for (let i = 0; i < cw.ngap; i++) gaps.push({ cells: run_of(cw.gap_cells, cw.gap_start[i], cw.gap_count[i]), mid: cw.gap_mid[i],
    axis: AXIS_WORDS[cw.gap_axis[i]] });
  return { level: cw.level, ravines, gaps, stats: { ...cw.stats } };
}

function id_of(kind, number) {
  return ID_WORDS[kind] + '-' + number;
}

function view_mouth(water, stream) {
  const kind = water.st_mouth_kind[stream];
  if (kind === MOUTH_END) return { kind: MOUTH_WORDS[kind], c: -1 };
  const ref = kind === MOUTH_STREAM ? { stream: water.st_mouth_ref[stream] } : { body: water.st_mouth_ref[stream] };
  return { kind: MOUTH_WORDS[kind], c: water.st_mouth_c[stream], ...ref };
}

function view_water(features) {
  const water = features.w;
  const bodies = [];
  for (let body = 0; body < water.nbodies; body++) {
    const cells = run_of(water.body_cells, water.body_start[body], water.body_count[body]);
    bodies.push({ id: body, kind: KIND_WORDS[water.body_kind[body]], cells, fords: run_of(water.ford_cells, water.ford_start[body],
      water.ford_count[body]) });
  }
  const streams = [];
  for (let stream = 0; stream < water.nstreams; stream++) {
    const cells = run_of(water.st_cells, water.st_start[stream], water.st_count[stream]);
    const st = { id: stream, cells, source: cells[0], mouth: view_mouth(water, stream), seen: water.st_seen[stream] };
    if (water.st_drop[stream]) st.drop = DROP_WORDS[water.st_drop[stream]];
    streams.push(st);
  }
  return { bodies, streams, sid: water.sid };
}

function view_drops(features, cuts) {
  const falls = [];
  for (let i = 0; i < features.nfalls; i++)
    falls.push({ stream: features.fall_stream[i], lip: features.fall_lip[i], foot: features.fall_foot[i], id: id_of(FK_FALLS, i) });
  const ravines = [];
  for (let i = 0; i < features.nravines; i++) {
    const river = features.rv_cut[i];
    ravines.push({ stream: features.rv_stream[i], cells: run_of(cuts.rav_cells, cuts.rav_start[river], cuts.rav_count[river]),
      head: cuts.rav_head[river], mouth: cuts.rav_mouth[river], id: id_of(FK_RAVINE, i) });
  }
  const gaps = [];
  for (let i = 0; i < cuts.ngap; i++) {
    gaps.push({ cells: run_of(cuts.gap_cells, cuts.gap_start[i], cuts.gap_count[i]), mid: cuts.gap_mid[i],
      axis: AXIS_WORDS[cuts.gap_axis[i]], id: id_of(FK_GAP, i) });
  }
  return { falls, ravines, gaps };
}

function view_ranges(features) {
  const ranges = [];
  for (let range = 0; range < features.nranges; range++) {
    const box = features.rg_box.subarray(range * 4, range * 4 + 4);
    ranges.push({ id: range, cells: run_of(features.rg_cells, features.rg_start[range], features.rg_count[range]),
      crest: run_of(features.rg_crest, features.rg_crest_start[range], features.rg_crest_count[range]), box: Array.from(box),
      span: features.rg_span[range], fid: id_of(FK_RANGE, range) });
  }
  const passes = [];
  for (let pass = 0; pass < features.npasses; pass++)
    passes.push({ c: features.ps_c[pass], ranges: run_of(features.ps_ranges, features.ps_rstart[pass], features.ps_rcount[pass]),
    id: id_of(FK_PASS, pass) });
  return { ranges, passes, rid: features.rid };
}

function view_escarpments(features) {
  const out = [];
  for (let escarpment = 0; escarpment < features.nesc; escarpment++) {
    out.push({
      edges: run_of(features.es_edges, features.es_edge_start[escarpment], features.es_edge_count[escarpment]),
        south: features.es_south[escarpment], faces: run_of(features.es_faces, features.es_face_start[escarpment],
        features.es_south[escarpment]),
      stairs: run_of(features.es_stairs, features.es_stair_start[escarpment], features.es_stair_count[escarpment]),
        falls: run_of(features.es_falls, features.es_fall_start[escarpment], features.es_fall_count[escarpment]),
        id: id_of(FK_ESC, escarpment),
    });
  }
  return out;
}

function view_dests(features) {
  const out = [];
  for (let i = 0; i < features.ndest; i++) {
    const dest = { kind: DEST_WORDS[features.ds_kind[i]], c: features.ds_c[i],
      feature: id_of(features.ls_kind[features.ds_feat[i]], features.ls_n[features.ds_feat[i]]), index: features.ds_index[i],
      heart: HEART_WORDS[features.ds_heart[i]] };
    if (features.ds_foot[i]) dest.foot = true;
    out.push(dest);
  }
  return out;
}

// A feature's links, by its kind, as the reference writes them.
function view_links(features, cuts, kind, index) {
  const water = features.w;
  if (kind <= KIND_POND) return { fords: run_of(water.ford_cells, water.ford_start[index], water.ford_count[index]) };
  if (kind === FK_STREAM) return { mouth: view_mouth(water, index), drop: DROP_WORDS[water.st_drop[index]], seen: water.st_seen[index] };
  if (kind === FK_FALLS) return { stream: id_of(FK_STREAM, features.fall_stream[index]), lip: features.fall_lip[index], foot
    : features.fall_foot[index] };
  if (kind === FK_RAVINE) return { stream: id_of(FK_STREAM, features.rv_stream[index]), head: cuts.rav_head[features.rv_cut[index]],
    mouth: cuts.rav_mouth[features.rv_cut[index]], cut: 1 };
  if (kind === FK_GAP) return { mid: cuts.gap_mid[index], axis: AXIS_WORDS[cuts.gap_axis[index]], cut: 1 };
  if (kind === FK_RANGE) {
    const passes = run_of(features.rg_passes, features.rg_pass_start[index], features.rg_pass_count[index]).map((pass) => id_of(FK_PASS,
      pass));
    return { area: features.rg_count[index], box: Array.from(features.rg_box.subarray(index * 4, index * 4 + 4)), passes };
  }
  if (kind === FK_PASS) return { ranges: run_of(features.ps_ranges, features.ps_rstart[index],
    features.ps_rcount[index]).map((range) => id_of(FK_RANGE, range)) };
  return { south: features.es_south[index],
    stairs: run_of(features.es_stairs, features.es_stair_start[index], features.es_stair_count[index]),
    falls: run_of(features.es_falls, features.es_fall_start[index], features.es_fall_count[index]) };
}

function view_list(features, cuts) {
  const out = [];
  for (let i = 0; i < features.nlist; i++) {
    const kind = features.ls_kind[i];
    const number = features.ls_n[i];
    out.push({ id: id_of(kind, number), kind: KIND_WORDS[kind],
      cells: run_of(features.ls_cells, features.ls_start[i], features.ls_count[i]), links: view_links(features, cuts, kind, number) });
  }
  return out;
}

function view_features(features, cuts) {
  return { level: features.level, list: view_list(features, cuts), ...view_water(features), ...view_drops(features, cuts),
    ...view_ranges(features), escarpments: view_escarpments(features), loops: features.nloops, dest: view_dests(features),
    stats: { ...features.stats } };
}

// ---- the comparison ----

function check_cuts(gen, input) {
  const want = gen.feats.planCuts(ref_input(input));
  const got = land_cuts(input);
  return { d: diff_record(plain(want), plain(view_cuts(got))), want, got };
}

function check_features(gen, input, cuts) {
  const want = plain(gen.feats.realmFeatures({ ...input, cuts: cuts.want }));
  const features = land_features({ ...input, cuts: cuts.got });
  const got = plain(view_features(features, cuts.got));
  for (const k of FEATURE_KEYS) {
    const difference = diff_record(want[k], got[k], k);
    if (difference) return { d: difference, F: features };
  }
  return { d: null, F: features };
}

const HIGH = {};
function note_size(name, bytes) {
  HIGH[name] = Math.max(HIGH[name] || 0, bytes);
}

// The cut lists of every planCuts call (a realm is made again in rounds), not only the last.
function note_cuts(cw) {
  note_size('RAVINES', cw.nrav);
  note_size('RAVINE_CELLS', cw.nrcells);
  note_size('GAPS', cw.ngap);
  note_size('NECKS', cw.necks);
  note_size('over', cw.over);
}

function note_sizes(features, cw) {
  const water = features.w;
  const sizes = {
    BODIES: water.nbodies, STREAMS: water.nstreams, FALLS: features.nfalls, RAVINES: Math.max(cw.nrav, features.nravines),
      RAVINE_CELLS: cw.nrcells, GAPS: cw.ngap, NECKS: cw.necks,
    RANGES: features.nranges, CREST: features.ncrest, PASS_CANDS: features.ncand, PASSES: features.npasses, PASS_RANGES: features.npr,
      EDGES: features.nedges, LOOPS: features.nloops, ESCARPMENTS: features.nesc,
    ESC_EDGES: features.nesedges, ESC_FACES: features.nesfaces, ESC_STAIRS: features.nesstairs, ESC_FALLS: features.nesfalls,
      STAIRS: features.nstair, EMERGE: features.nemerge, DESTS: Math.max(features.nraw, features.ndest),
    FEATURES: features.nlist, FEATURE_CELLS: features.nlcells,
  };
  for (const k of Object.keys(sizes)) note_size(k, sizes[k]);
  note_size('over', features.over + cw.over);
}

function check_seed(gen, seed, seen) {
  const taps = tap_realm(gen, seed);
  let cuts = null;
  for (const tap_entry of taps) {
    if (tap_entry.name === 'planCuts') {
      seen.cuts++;
      cuts = check_cuts(gen, tap_entry.J);
      if (cuts.d) return { key: 'cuts.' + cuts.d.key, index: cuts.d.index };
      note_cuts(cuts.got);
      continue;
    }
    if (tap_entry.name !== 'realmFeatures') continue;   // the copy carries every checker's taps (tools/land/ref-make.sh)
    seen.features++;
    const result = check_features(gen, tap_entry.J, cuts);
    if (result.d) return result.d;
    note_sizes(result.F, cuts.got);
  }
  return null;
}

async function main() {
  const gen = await open_gen7();
  const seen = { cuts: 0, features: 0 };
  const lines = [];
  const log = console.log;
  console.log = (line) => lines.push(line);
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
