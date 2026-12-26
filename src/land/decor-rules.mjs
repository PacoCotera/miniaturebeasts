// The decor's rules record R, made once from the three records the baker hands in: the map rules (baked/land-rules/map-rules.json:
// biomes, props, meadow, ground, shrubs, water, reeds), the set's sprites
// (set.json: props and decals with their rect and anchor) and the piece table (pieces.json: the families' extents). No file is read
// here; a table that the reference holds as a keyed object is an array
// in the order of its keys (the order is the reference's: a biome's number is a salt of the hash).
// A kind is a code; R.words holds its word (written only by the baker), R.rank the place of its word in the alphabet (the reference
// sorts a list by the word).
import { num_sort } from './num.mjs';
import { FAM_N, FAM_WORDS, K_FIXED, SC_KINDS, SC_SLOTS, SC_STEPS, REGROW_DENSE } from './decor-k.mjs';
import { HEATHER_COVER, HEATHER_WORDS, HEATHER_SIZE, HEATHER_FOOT } from './decor-k.mjs';

const GROUND_WORDS = ['litter', 'drygrass', 'turf', 'scree'];
const ENTRY_KINDS = 8;   // most kinds an entry of the ground table lists

function code_of(words, w) {
  let i = words.indexOf(w);
  if (i < 0) {
    i = words.length;
    words.push(w);
  }
  return i;
}

function num_or_nan(v) {
  return v === undefined ? NaN : v;
}

// The shares of a keyed table, in key order: { names, shares } (the reference's pickOf skips what is not a number).
function table_of(obj, names) {
  const t = { n: 0, kind: new Int32Array(16), share: new Float64Array(16) };
  for (const k of Object.keys(obj)) {
    if (typeof obj[k] !== 'number') continue;
    t.kind[t.n] = names.indexOf(k);
    t.share[t.n] = obj[k];
    t.n++;
  }
  return t;
}

function rules_biomes(R, mr) {
  const ids = Object.keys(mr.biomes), n = ids.length, gv = mr.props.groves;
  R.biomeN = n;
  R.biomeWords = ids;
  R.mixed = ids.indexOf('mixed');
  R.has = new Uint8Array(n * FAM_N);
  R.B = new Int32Array(n * FAM_N);
  R.used = new Float64Array(n * FAM_N);
  R.lo = new Int32Array(n * FAM_N);
  R.hi = new Int32Array(n * FAM_N);
  R.keep = new Int32Array(n * FAM_N);
  R.minD2 = new Float64Array(n * FAM_N);
  R.dense = new Uint8Array(n);
  R.woods = new Uint8Array(n);
  R.broad = new Float64Array(n);
  R.reeds = new Float64Array(n);
  R.pads = new Float64Array(n);
  R.pebbles = new Float64Array(n);
  for (let b = 0; b < n; b++) rules_biome(R, b, ids[b], mr.biomes[ids[b]], gv);
}

// One biome's row: its shares, and its families.
function rules_biome(R, b, id, row, gv) {
  R.woods[b] = id === 'woods' || id === 'tallwood' ? 1 : 0;
  R.broad[b] = row.broad === undefined || row.broad === null ? 0.5 : row.broad;
  R.reeds[b] = num_or_nan(row.reeds);
  R.pads[b] = num_or_nan(row.pads);
  R.pebbles[b] = num_or_nan(row.pebbles);
  for (let f = 0; f < FAM_N; f++) rules_family(R, b * FAM_N + f, row[FAM_WORDS[f]], gv);
  const P = row.trees, m = P && P.size ? (P.size[0] + P.size[1]) / 2 : 1;
  R.dense[b] = P && 100 * P.used * m / (P.B * P.B) >= REGROW_DENSE ? 1 : 0;
}

function rules_family(R, i, P, gv) {
  if (!P) return;
  R.has[i] = 1;
  R.B[i] = P.B;
  R.used[i] = P.used;
  R.lo[i] = P.size ? P.size[0] : 1;
  R.hi[i] = P.size ? P.size[1] : 1;
  R.keep[i] = P.keep || 1;
  R.minD2[i] = P.minD2 || gv.minD2;
}

function rules_groves(R, pr) {
  const gv = pr.groves, wz = pr.wayZone, ho = pr.hollow, cl = ho.clearing, kt = ho.keepOff.tree, ko = ho.keepOff.other;
  R.clear = pr.clear;
  R.gv = { scale: gv.noise.scale, octaves: gv.noise.octaves, swing: gv.usedSwing, base: gv.reach.base, per: gv.reach.perSize,
      minD2: gv.minD2, bisector: gv.bisector, otherShare: gv.otherKindShare };
  R.touchD2 = new Float64Array(FAM_N);
  for (let f = 0; f < FAM_N; f++) R.touchD2[f] = gv.touchD2[FAM_WORDS[f]];
  R.shapeShare = Float64Array.from(Object.keys(gv.rockShapes).map((k) => gv.rockShapes[k]));
  R.shapeN = R.shapeShare.length;
  R.way = { left: wz.left, right: wz.right, up: wz.up, down: wz.down };
  R.clearing = { left: cl.left, right: cl.right, up: cl.up, down: cl.down };
  R.keepTree = { left: kt.left, right: kt.right, up: kt.up, down: kt.down };
  R.keepOther = { left: ko.left, right: ko.right, up: ko.up, down: ko.down };
  R.keepMax = Math.max(kt.left, kt.right, kt.up, kt.down, ko.left, ko.right, ko.up, ko.down);
}

// The extents of the families (pieces.json propExtents), by family: left, right, up, down; a family not listed has its own cell only.
function rules_extents(R, pj) {
  R.faceRows = pj.faceRows;
  R.ext = new Int32Array(FAM_N * 4);
  for (let f = 0; f < FAM_N; f++) {
    const e = pj.propExtents[FAM_WORDS[f]];
    if (!e || typeof e !== 'object') continue;
    R.ext[f * 4] = e.left;
    R.ext[f * 4 + 1] = e.right;
    R.ext[f * 4 + 2] = e.up;
    R.ext[f * 4 + 3] = e.down;
  }
}

function rules_ground(R, mr, words) {
  const gd = mr.ground || {};
  R.gStart = new Int32Array(4);
  R.gN = new Int32Array(4);
  const total = GROUND_WORDS.reduce((a, g) => a + (gd[g] ? gd[g].entries.length : 0), 0);
  R.eRate = new Float64Array(total);
  R.eProp = new Uint8Array(total);
  R.eRock = new Uint8Array(total);
  R.eKindN = new Int32Array(total);
  R.eKind = new Int32Array(total * ENTRY_KINDS);
  let e = 0;
  for (let g = 0; g < 4; g++) {
    const GR = gd[GROUND_WORDS[g]];
    R.gStart[g] = e;
    R.gN[g] = GR ? GR.entries.length : 0;
    for (let i = 0; i < R.gN[g]; i++, e++) {
      const en = GR.entries[i];
      R.eRate[e] = en.per100 / 100 * (en.scale || GR.drawScale);
      R.eProp[e] = en.prop ? 1 : 0;
      R.eRock[e] = /^rock-turf/.test(en.kinds[0]) ? 1 : 0;
      R.eKindN[e] = en.kinds.length;
      for (let k = 0; k < en.kinds.length; k++) R.eKind[e * ENTRY_KINDS + k] = code_of(words, en.kinds[k]);
    }
  }
}

function rules_scatter(R, mr, words) {
  const sc = mr.meadow.scatter, pd = sc.patchDensity, st = sc.steps;
  R.md = { noOverlap: mr.meadow.noOverlap ? 1 : 0, noiseScale: sc.noiseScale, octaves: sc.noiseOctaves, patchShare: sc.patchShare,
      peak: pd.peak, edge: pd.edge, open: sc.openDensity, openTuft: sc.openKinds.tuft,
    dominantShare: sc.dominantShare, jitterAmount: sc.standJitter.amountTiles, grownAbove: st.grownAbove, youngBelow: st.youngBelow,
        stepJitter: st.jitter };
  R.dominants = table_of(sc.dominants, SC_KINDS);
  R.mixedKinds = table_of(sc.mixed, SC_KINDS);
  R.kindKeep = Float64Array.from(SC_KINDS.map((k) => num_or_nan(sc.kindKeep[k])));
  R.standJitter = Uint8Array.from(SC_KINDS.map((k) => (sc.standJitter.kinds.includes(k) ? 1 : 0)));
  R.fleckBase = words.length;
  for (let f = 0; f < 6; f++) {
    code_of(words, `fleck-${f}`);
    code_of(words, `fleck-${f}m`);
  }
  R.scBase = new Int32Array(SC_KINDS.length);
  for (let k = 0; k < SC_KINDS.length; k++) {
    R.scBase[k] = words.length;
    for (const slot of SC_SLOTS[k]) for (const step of SC_STEPS) for (const m of ['', '-m']) code_of(words, `sc-${slot}${step}${m}`);
  }
}

function rules_reeds(R, mr, words) {
  const re = mr.reeds, sh = re.shore, wa = re.water;
  R.re = { stretch: re.stretch, side: re.reach.side, above: re.reach.above, below: re.reach.below, startSteps: sh.startSteps,
      spMin: sh.spacing.min, spSpread: sh.spacing.spread, jitter: sh.jitter, rag: sh.rag,
    within: wa.within, countMin: wa.count.min, countMax: wa.count.max, looksN: sh.looks.length };
  R.lookUpTo = new Float64Array(sh.looks.length);
  let acc = 0;
  for (let i = 0; i < sh.looks.length; i++) {
    acc += sh.looks[i].share;
    R.lookUpTo[i] = acc;
  }
  R.reedBase = words.length;
  for (const s of sh.looks.map((l) => l.sprite).concat(['water-1', 'water-2'])) {
    code_of(words, 'reed-' + s);
    code_of(words, 'reed-' + s + 'm');
  }
  R.waterSprite = sh.looks.length;
}

// The heather of a biome's open turf: the share of open turf under drifts by biome, and the codes of the decal and its mirror.
function rules_heather(rs, words) {
  rs.heather = Float64Array.from(rs.biomeWords, (wn) => HEATHER_COVER[wn] || 0);
  rs.heatherKinds = HEATHER_WORDS.map((word) => code_of(words, word));
}

// The six heather pieces (the art desk's signed clumps and their mirrors), all one size and foot: the port's own, as set.json (the reference's
// bytes) holds only two of them.
function heather_sprites(rules) {
  for (const code of rules.heatherKinds) {
    rules.decals.has[code] = 1;
    rules.decals.w[code] = HEATHER_SIZE[0];
    rules.decals.h[code] = HEATHER_SIZE[1];
    rules.decals.ax[code] = HEATHER_FOOT[0];
    rules.decals.ay[code] = HEATHER_FOOT[1];
  }
}

function sprites_of(table, words) {
  const n = words.length, S = { has: new Uint8Array(n), w: new Int32Array(n), h: new Int32Array(n), ax: new Int32Array(n),
      ay: new Int32Array(n) };
  for (let c = 0; c < n; c++) {
    const s = table[words[c]];
    if (!s) continue;
    S.has[c] = 1;
    S.w[c] = s.rect[2];
    S.h[c] = s.rect[3];
    S.ax[c] = s.anchor[0];
    S.ay[c] = s.anchor[1];
  }
  return S;
}

function cmp_words(a, b, R) {
  const x = R.words[a], y = R.words[b];
  return x < y ? -1 : x > y ? 1 : 0;
}

function rules_rank(R) {
  const n = R.words.length, idx = new Int32Array(n), tmp = new Int32Array(n);
  for (let i = 0; i < n; i++) idx[i] = i;
  num_sort(idx, n, cmp_words, R, tmp);
  R.rank = new Int32Array(n);
  for (let i = 0; i < n; i++) R.rank[idx[i]] = i;
}

// The rules record of the decor: mr the map rules, set the set's record (props and decals by word), pj the piece table.
export function decor_rules(mr, set, pj) {
  const R = { words: K_FIXED.slice() };
  rules_biomes(R, mr);
  rules_groves(R, mr.props);
  rules_extents(R, pj);
  R.rockBase = R.words.length;
  for (const s of Object.keys(mr.props.groves.rockShapes)) {
    code_of(R.words, s);
    code_of(R.words, s + '-m');
  }
  rules_ground(R, mr, R.words);
  rules_scatter(R, mr, R.words);
  rules_reeds(R, mr, R.words);
  rules_heather(R, R.words);
  R.smallPatchMax = mr.shrubs.smallPatchMax;
  R.padClear = mr.water.padClear;
  R.props = sprites_of(set.props, R.words);
  R.decals = sprites_of(set.decals, R.words);
  heather_sprites(R);
  R.decalRock = Uint8Array.from(R.words.map((w) => (/^rock-turf/.test(w) ? 1 : 0)));
  rules_rank(R);
  return R;
}
