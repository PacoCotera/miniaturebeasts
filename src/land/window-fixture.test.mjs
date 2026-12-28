// The shared fixture of the tests of the window's stages (window*.mjs): the context of seed 1 and one window record, and the reference's
// own window (the patched copy of tools/land/ref-open-two.mjs: the cell (28, 40) lies beside the Meadows, its sums are of the Hills' or the
// Tallwood's ground since lands-open-two) of three cells of seed 1 as
// checksums (FNV-1a over the bytes of an array) at each stage mark of gen7/place.mjs windowOf: the cells (28, 40) (streams, a trail), (1,
// 95) (the coast) and (63, 21) (three
// ways up). A stage's test runs the stages before it and compares its answer with the reference's checksum at its mark. The table was
// made by the reference's windowGaps with the
// tap lines of tools/land/check-terrain-2-taps.mjs; tools/land/check-terrain-2.mjs compares every byte on the 48 seeds, this is the unit
// tests' small copy of it.
import { readFileSync } from 'node:fs';
import { land_ctx_new, land_ctx } from './ctx.mjs';
import { land_pairs_build } from './terrain-k.mjs';
import { land_window_new, land_win_origin } from './window.mjs';

const RULES = new URL('../../baked/land-rules/', import.meta.url);
const json = (f) => JSON.parse(readFileSync(new URL(f, RULES), 'utf8'));

export const SEED = 1;
export const CELLS = [
  { X: 28, Y: 40, sums: {
    fields: { t: 1379978053, fo: 176541548, ro: 1797226916, we: 2562230179, sc: 2878582458, pu: 2176614949 },
    ground: { t: 530966871, sh: 2316073925 },
    'pools+bays': { t: 3810778697, sh: 2316073925 },
    shore: { t: 377717616 },
    'wide-water shore': { t: 1575315808 },
    'majority+minFeature': { t: 4286198200 },
    coast: { t: 2278501849 },
    raised: { t: 3847130076, ra: 799790266, re: 2278501849 },
    'cliff minFeature': { t: 1846349106, ra: 799790266 },
    streams: { t: 1522910484, ra: 799790266, ma: 2568948875, ho: 3867323637, wu: 0, fa: 0, ru: 8 },
    'trails+gates': { t: 538749232, gr: 1522910484, la: 410442675, pt: 2001219073, tf: 4152455543 },
    settle: { t: 3485369312, la: 410442675 },
    fade: { t: 689134614, la: 3567887717 },
    gates: { t: 3989640766, ga: 2426780947, la: 3567887717 },
    'gap rounds': { t: 3989640766, ga: 2426780947, la: 3567887717, gp: 2575807813 },
    spurs: { t: 3989640766, la: 3567887717, pt: 2001219073 },
    'gaps+spurs': { t: 1651189906, ma: 2568948875, pt: 2001219073 },
    final: { t: 851610515, gp: 2575807813, wu: 0, fa: 0, ba: 0 },
  } },
  { X: 1, Y: 95, sums: {
    fields: { t: 1379978053, fo: 261356443, ro: 4065280998, we: 162966766, sc: 537417122, pu: 1221525309 },
    ground: { t: 3552332500, sh: 2791537605 },
    'pools+bays': { t: 3226262449, sh: 2791537605 },
    shore: { t: 128057564 },
    'wide-water shore': { t: 7304285 },
    'majority+minFeature': { t: 4008266261 },
    coast: { t: 2981755171 },
    raised: { t: 534693710, ra: 731992102, re: 2981755171 },
    'cliff minFeature': { t: 2969039536, ra: 731992102 },
    streams: { t: 2969039536, ra: 731992102, ma: 2575807813, ho: 2575807813, wu: 0, fa: 0, ru: 0 },
    'trails+gates': { t: 3852019932, gr: 2969039536, la: 3754247043, pt: 2575807813, tf: 1206859703 },
    settle: { t: 932793931, la: 3754247043 },
    fade: { t: 1104247027, la: 2626786447 },
    gates: { t: 1104247027, ga: 2575807813, la: 2626786447 },
    'gap rounds': { t: 1104247027, ga: 2575807813, la: 2626786447, gp: 2575807813 },
    spurs: { t: 1104247027, la: 2626786447, pt: 2575807813 },
    'gaps+spurs': { t: 1104247027, ma: 2575807813, pt: 2575807813 },
    final: { t: 3367996525, gp: 2575807813, wu: 0, fa: 0, ba: 0 },
  } },
  { X: 63, Y: 21, sums: {
    fields: { t: 1379978053, fo: 2505102978, ro: 3559148997, we: 945480804, sc: 3512002303, pu: 1757523269 },
    ground: { t: 3603137054, sh: 2316073925 },
    'pools+bays': { t: 3423285194, sh: 2316073925 },
    shore: { t: 216126899 },
    'wide-water shore': { t: 2590044930 },
    'majority+minFeature': { t: 3977178635 },
    coast: { t: 1030853011 },
    raised: { t: 2379852987, ra: 2588365084, re: 1030853011 },
    'cliff minFeature': { t: 3221582828, ra: 2588365084 },
    streams: { t: 569154781, ra: 2588365084, ma: 1605843001, ho: 1273645749, wu: 3, fa: 0, ru: 11 },
    'trails+gates': { t: 3557697565, gr: 569154781, la: 3348044032, pt: 3123381305, tf: 3235447544 },
    settle: { t: 376971282, la: 3348044032 },
    fade: { t: 1410057646, la: 265954453 },
    gates: { t: 2705675174, ga: 3914382200, la: 1506743910 },
    'gap rounds': { t: 2705675174, ga: 3914382200, la: 1506743910, gp: 2575807813 },
    spurs: { t: 2705675174, la: 1506743910, pt: 3123381305 },
    'gaps+spurs': { t: 3240651698, ma: 1605843001, pt: 3123381305 },
    final: { t: 2688868283, gp: 2575807813, wu: 3, fa: 0, ba: 0 },
  } },
];

const ARRAYS = {
  t: (w) => w.t, fo: (w) => w.forest, ro: (w) => w.rock, we: (w) => w.wet, sc: (w) => w.scrub, pu: (w) => w.push,
  sh: (w) => w.shore, ra: (w) => w.raised, re: (w) => w.recipe, ma: (w) => w.mask, ho: (w) => w.hold, gr: (w) => w.ground,
  la: (w) => w.lane, pt: (w) => w.pathtop, tf: (w) => w.topfree, ga: (w) => w.K.gate, gp: (w) => w.K.gaps,
};

export function fnv(a) {
  const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
  let h = 2166136261;
  for (let i = 0; i < b.length; i++) h = Math.imul(h ^ b[i], 16777619);
  return h >>> 0;
}

// The context of seed 1 and a window record, made once for a test file.
export function kit() {
  land_pairs_build(json('set.json'), json('terrain.json'));
  const C = land_ctx_new(json('land-rule.json'), json('map-rules.json').tone.noise);
  land_ctx(SEED, C);
  return { C, win: land_window_new(json('pieces.json').faceRows) };
}

// The window of the cell (X, Y) with every tile grass and every mask and list empty: a stage's own behaviour on a ground made by hand.
export function blank(win, X, Y) {
  land_win_origin(win, X, Y);
  for (const k of Object.keys(win)) if (ArrayBuffer.isView(win[k]) && k !== 't' && k !== 'rec' && k !== 'edges' && k !== 'sv') win[k].fill(0);
  win.wayups.n = 0;
  win.banks.n = 0;
  win.falls.n = 0;
  win.runs.n = 0;
  win.runs.ntiles = 0;
  win.K.gate.fill(0);
  win.K.gaps.fill(0);
  win.over = 0;
}

// The first array of the window that differs from the reference's checksum at the mark; null when all agree. A list (wu, fa, ru, ba) is
// compared by its count.
export function mark_diff(win, cell, label) {
  const want = cell.sums[label];
  const lists = { wu: win.wayups, fa: win.falls, ru: win.runs, ba: win.banks };
  for (const [k, v] of Object.entries(want)) {
    const got = lists[k] ? lists[k].n : fnv(ARRAYS[k](win));
    if (got !== v) return `${label} ${k} at the cell ${cell.X},${cell.Y}: reference ${v}, port ${got}`;
  }
  return null;
}
