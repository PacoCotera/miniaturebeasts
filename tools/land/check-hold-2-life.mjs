// The life part of the hold-2 checker (rewrite-land-hold-2-3): the port's kinds, creatures and counts against the reference's
// regionKinds, genLife5 (logic/world.mjs:629) and lifeOf (gen7/hold.mjs:37), for the 25 regions of the seed at the kind versions 1 and 3.
// The creatures are compared by kind and cell in the reference's order, and whether they are the cave's; the counts by cell and kind.
import { land_life_kinds, land_life, land_lifes } from '../../src/land/life.mjs';
import { LIFE_KIND_WORDS, LIFE_KINDS_PER_BIOME } from '../../src/land/life-k.mjs';
import { BIOME_WORDS } from '../../src/land/biome.mjs';
import { NC } from '../../src/land/edge.mjs';
import { ATLAS } from '../../src/land/realm-k.mjs';
import { fail } from './check-terrain-1-util.mjs';

const KPB = LIFE_KINDS_PER_BIOME;
const VERSIONS = [1, 3];

function kinds_new() {
  return { n: 0, sp: new Int8Array(KPB), hab: new Uint8Array(KPB), nest: new Uint8Array(KPB) };
}

// null, or the first difference of the port's kinds K with the reference's list.
function kinds_diff(want, K, what) {
  if (want.length !== K.n) return fail(`kinds of ${what}: reference ${want.length}, port ${K.n}`);
  for (let j = 0; j < want.length; j++) {
    const k = want[j];
    const mask = k.hab.reduce((m, l) => m | (1 << l), 0);
    if (k.sp !== K.sp[j] || LIFE_KIND_WORDS[K.sp[j]] !== k.id || mask !== K.hab[j] || (k.nest ? 1 : 0) !== K.nest[j]) {
      return fail(`kind ${j} of ${what}`, j);
    }
  }
  return null;
}

function creatures_diff(cr, L, what) {
  if (L.over > 0) return fail(`creatures of ${what}: the list was full`, L.over);
  if (cr.length !== L.n) return fail(`creatures of ${what}: reference ${cr.length}, port ${L.n}`);
  for (let i = 0; i < cr.length; i++) {
    if (cr[i].sp !== L.sp[i] || cr[i].c !== L.c[i] || cr[i].cv !== L.cv[i]) return fail(`creature ${i} of ${what}`, i);
  }
  return null;
}

// The reference's counts of a region: its Map a cell by kind, against the port's table.
function counts_diff(by, LF, r, what) {
  for (let c = 0; c < NC; c++) {
    for (let j = 0; j < LF.kn[r]; j++) {
      const want = by[c].get(LF.ksp[r * KPB + j]) || 0;
      if (want !== LF.count[(r * NC + c) * KPB + j]) return fail(`count of ${what} cell ${c} kind ${j}`, c);
    }
    if (by[c].size > LF.kn[r]) return fail(`count of ${what} cell ${c}: more kinds`, c);
  }
  return null;
}

function region_diff(E, ref, seed, v, r) {
  const G = ref.region.realm7(seed).regions[r];
  const [ax, ay] = G.slot;
  const home = ax === 2 && ay === 2;
  const what = `${ax},${ay} version ${v}`;
  const want = ref.regions.regionKinds({ n: home ? 1 : 2, biome: G.biome }, v);
  const K = kinds_new();
  const L = E.life;
  land_life_kinds(BIOME_WORDS.indexOf(G.biome), home, v, K);
  const k = kinds_diff(want, K, what);
  if (k) return k;
  const base = ref.world.hash(seed, 'gen7', 'life', ax, ay);
  land_life(E.C.W.regions[r], base, K, L);
  const c = creatures_diff(ref.world.genLife5(G, base, want).cr, L, what);
  if (c) return c;
  return counts_diff(ref.hold.lifeOf(seed, v).get(ay * ATLAS + ax).by, E.LF, r, what);
}

export function check_life(E, ref, seed) {
  for (const v of VERSIONS) {
    land_lifes(E.C.W, seed, v, E.LF);
    for (let r = 0; r < ATLAS * ATLAS; r++) {
      const d = region_diff(E, ref, seed, v, r);
      if (d) return d;
    }
  }
  return null;
}
