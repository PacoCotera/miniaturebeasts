// A crate of the Bay compared whole (step 9a): the reference's S.bay[i] (recorded by ref-end.mjs as end.bay_whole) and the rewrite's g.bay crate i, each brought to one plain shape holding every field the Station reads
// of a crate (step 9 section 2.1): the expedition's number, which end of the day, the world turn, the supplies, the places explored, each pod (its id as spelled, species, ground, how, genome seed, version, place,
// expedition, hers and her bed), each sample (kind, whose, id), the species met and the world's events. The same key order on both sides, so the two compare as text.
import { WORD_GROUND } from '../src/data/hold-words.mjs';
import { POD_DV, NO_CELL, POD_MAX, SAMPLE_MAX } from '../src/data/hold.mjs';
import { NO_LOIKA } from '../src/data/night.mjs';
import { WEV_NAME, WEV_MAX } from '../src/data/cargo.mjs';
import { KNOWN_MAX } from '../src/data/save-limits.mjs';
import { pod_id_text } from '../src/data/pod-id.mjs';
import { loika_name_of } from '../src/data/loika-names.mjs';

const ITEM_WORD = ['', 'tuft', 'whisker', 'claw'];
const HOW_WORD = ['ground', 'slab', 'night'];

const shape = (c) => ({ n: c.n, trip: c.trip, turn: c.turn, e: c.e, d: c.d, s: c.s, explored: c.explored, of: c.of, pods: c.pods, samples: c.samples, met: c.met, ev: c.ev });

// A Loika's pod is drawn at the turn she was met, the reference's at the turn it is taken: her pod's gs is left out on both sides (docs/differences.md).
// The reference's crate, from its record: the day's end is the suffix `c<trip>` of its id.
export function crate_of_reference(c) {
  const m = /-\d+c(\d+)$/.exec(c.id);
  return shape({
    n: c.n, trip: m ? Number(m[1]) : 0, turn: c.turn, e: c.e, d: c.d, s: c.s, explored: c.explored, of: c.of,
    pods: (c.pods || []).map((q) => ({ id: q.id, sp: q.sp, g: q.g, how: q.how, gs: q.loika ? null : q.gs, dv: q.dv, k: q.k, day: q.got ? q.got.d : null, loika: q.loika || null, nm: q.nm || null, bx: q.loika ? q.bx : null, by: q.loika ? q.by : null })),
    samples: (c.samples || []).map((q) => ({ item: q.item, lo: q.lo, id: q.id })),
    met: c.met.slice(),
    ev: c.world.ev.map((e) => e[0]),
  });
}

// The rewrite's crate at place `at` of the Bay, in the same shape.
export function crate_of_rewrite(g, at) {
  const b = g.bay;
  const pods = [];
  for (let i = 0; i < b.pod_n[at]; i++) {
    const k = at * POD_MAX + i;
    const loika = b.pod_loika[k];
    pods.push({ id: pod_id_text(b.pod_idk[k], b.pod_ida[k], b.pod_idb[k]), sp: b.pod_sp[k], g: WORD_GROUND[b.pod_ground[k]], how: HOW_WORD[b.pod_how[k]], gs: loika === NO_LOIKA ? b.pod_gs[k] : null, dv: POD_DV,
      k: b.pod_cell[k] === NO_CELL ? null : String(b.pod_cell[k]), day: b.pod_day[k], loika: loika === NO_LOIKA ? null : String(loika), nm: loika === NO_LOIKA ? null : loika_name_of(b.pod_name[k]),
      bx: loika === NO_LOIKA ? null : b.pod_bx[k], by: loika === NO_LOIKA ? null : b.pod_by[k] });
  }
  const samples = [];
  for (let i = 0; i < b.sample_n[at]; i++) {
    const k = at * SAMPLE_MAX + i;
    samples.push({ item: ITEM_WORD[b.sample_item[k]], lo: b.sample_from[k], id: 's' + b.sample_id[k].toString(36) });
  }
  const met = [];
  for (let i = 0; i < b.met_n[at]; i++) met.push(b.met[at * KNOWN_MAX + i]);
  const ev = [];
  for (let i = 0; i < b.ev_n[at] && i < WEV_MAX; i++) ev.push(WEV_NAME[b.ev_kind[at * WEV_MAX + i]]);
  return shape({ n: b.num[at], trip: b.trip[at], turn: b.turn[at], e: b.mat[at * 3], d: b.mat[at * 3 + 1], s: b.mat[at * 3 + 2], explored: b.explored[at], of: b.of[at], pods, samples, met, ev });
}
