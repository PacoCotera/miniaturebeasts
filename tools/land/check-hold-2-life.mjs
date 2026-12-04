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
function kinds_diff(want, kinds, what) {
  if (want.length !== kinds.n) return fail(`kinds of ${what}: reference ${want.length}, port ${kinds.n}`);
  for (let j = 0; j < want.length; j++) {
    const k = want[j];
    const mask = k.hab.reduce((bits, habitat) => bits | (1 << habitat), 0);
    if (k.sp !== kinds.sp[j] || LIFE_KIND_WORDS[kinds.sp[j]] !== k.id || mask !== kinds.hab[j] || (k.nest ? 1 : 0) !== kinds.nest[j]) {
      return fail(`kind ${j} of ${what}`, j);
    }
  }
  return null;
}

function creatures_diff(cr, life, what) {
  if (life.over > 0) return fail(`creatures of ${what}: the list was full`, life.over);
  if (cr.length !== life.n) return fail(`creatures of ${what}: reference ${cr.length}, port ${life.n}`);
  for (let i = 0; i < cr.length; i++) {
    if (cr[i].sp !== life.sp[i] || cr[i].c !== life.c[i] || cr[i].cv !== life.cv[i]) return fail(`creature ${i} of ${what}`, i);
  }
  return null;
}

// The reference's counts of a region: its Map a cell by kind, against the port's table.
function counts_diff(by, LF, region_index, what) {
  for (let kind = 0; kind < NC; kind++) {
    for (let j = 0; j < LF.kn[region_index]; j++) {
      const want = by[kind].get(LF.ksp[region_index * KPB + j]) || 0;
      if (want !== LF.count[(region_index * NC + kind) * KPB + j]) return fail(`count of ${what} cell ${kind} kind ${j}`, kind);
    }
    if (by[kind].size > LF.kn[region_index]) return fail(`count of ${what} cell ${kind}: more kinds`, kind);
  }
  return null;
}

function region_diff(env, ref, seed, version, region_index) {
  const region = ref.region.realm7(seed).regions[region_index];
  const [ax, ay] = region.slot;
  const home = ax === 2 && ay === 2;
  const what = `${ax},${ay} version ${version}`;
  const want = ref.regions.regionKinds({ n: home ? 1 : 2, biome: region.biome }, version);
  const kinds = kinds_new();
  const life = env.life;
  land_life_kinds(BIOME_WORDS.indexOf(region.biome), home, version, kinds);
  const k = kinds_diff(want, kinds, what);
  if (k) return k;
  const base = ref.world.hash(seed, 'gen7', 'life', ax, ay);
  land_life(env.C.W.regions[region_index], base, kinds, life);
  const difference = creatures_diff(ref.world.genLife5(region, base, want).cr, life, what);
  if (difference) return difference;
  return counts_diff(ref.hold.lifeOf(seed, version).get(ay * ATLAS + ax).by, env.LF, region_index, what);
}

export function check_life(env, ref, seed) {
  for (const version of VERSIONS) {
    land_lifes(env.C.W, seed, version, env.LF);
    for (let region_index = 0; region_index < ATLAS * ATLAS; region_index++) {
      const difference = region_diff(env, ref, seed, version, region_index);
      if (difference) return difference;
    }
  }
  return null;
}
