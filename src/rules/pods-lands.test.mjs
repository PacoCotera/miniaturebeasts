// A pod's id, its genome seed and a sample's number take the land's slot for a land other than the Meadows; for the Meadows every one
// is what it was before the slot existed. Run: node --test src/rules/pods-lands.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { codec_read } from '../store/save/codec.mjs';
import { pod_id_text } from '../data/pod-id.mjs';
import { IDK_SLAB, IDK_NIGHT, IDK_MEAL, IDK_RETURNED, LAND_MEADOWS } from '../data/hold.mjs';
import { pods_gs } from './pods.mjs';
import { hold_sample_id } from './hold.mjs';

// The id, genome seed and sample number of every pod and sample row of the frozen record 50 (the last format before the slot) and of four
// samples, as the code of main at f675ee850 made them (run there, with the same script of this test). They must not change by a byte.
const BEFORE = 'hold:0:b7:2318140784 hold:1:n94:3190750763 bay:0:s:0:s0:1867550251 bay:1:s:0:s0:1867550251 bay:2:s:0:s0:1867550251 '
  + 'bay:3:b8:1336088800 bay:4:n93:1559358574 bay:5:s:0:s0:1867550251 bay:6:s:0:s0:1867550251 bay:7:s:0:s0:1867550251 '
  + 'smp:7:94:1:2893955698 '
  + 'smp:7:93:2:2960960847 smp:1:5:3:1602437314 smp:4242:600:1:68422257';

test('an old save\'s pod ids, genome seeds and sample numbers are the same to the byte', () => {
  const rec = codec_read(readFileSync(new URL('../../parity/fixtures/saves/50.bin', import.meta.url), 'utf8')).record;
  const out = [];
  for (let i = 0; i < rec.hold_pod_n; i++) {
    const pod = { sp: rec.hold_pod_sp[i], idk: rec.hold_pod_idk[i], ida: rec.hold_pod_ida[i], idb: rec.hold_pod_idb[i] };
    assert.equal(rec.hold_pod_atlas[i], LAND_MEADOWS, 'an old row is the Meadows');
    const atlas = rec.hold_pod_atlas[i];
    const gs = pods_gs(rec.seed || 1, 5, pod, rec.hold_pod_loika[i], atlas);
    out.push(['hold', i, pod_id_text(pod.idk, pod.ida, pod.idb, atlas), gs].join(':'));
  }
  for (let at = 0; at < rec.bay_n * 4; at++) {
    const pod = { sp: rec.bay_pod_sp[at], idk: rec.bay_pod_idk[at], ida: rec.bay_pod_ida[at], idb: rec.bay_pod_idb[at] };
    const atlas = rec.bay_pod_atlas[at];
    const gs = pods_gs(rec.seed || 1, 5, pod, rec.bay_pod_loika[at], atlas);
    out.push(['bay', at, pod_id_text(pod.idk, pod.ida, pod.idb, atlas), gs].join(':'));
  }
  const SAMPLES = [[7, 94, 1], [7, 93, 2], [1, 5, 3], [4242, 600, 1]];
  for (const [seed, from, item] of SAMPLES) out.push(['smp', seed, from, item, hold_sample_id(seed, from, item)].join(':'));
  assert.equal(out.join(' '), BEFORE);
});

test('the Meadows spell an id as they always did, another land puts its slot and a colon before it', () => {
  assert.equal(pod_id_text(IDK_SLAB, 211, 4), 's:211:s4');
  assert.equal(pod_id_text(IDK_SLAB, 211, 4, LAND_MEADOWS), 's:211:s4');
  assert.equal(pod_id_text(IDK_NIGHT, 12, 0), 'n12');
  assert.equal(pod_id_text(IDK_NIGHT, 12, 0, 8), '8:n12');
  assert.equal(pod_id_text(IDK_MEAL, 12, 3, 24), '24:m12:3');
  assert.equal(pod_id_text(IDK_SLAB, 211, 4, 7), '7:s:211:s4');
  assert.equal(pod_id_text(IDK_RETURNED, 0, 9, 7), '7:r9');
});

test('the same creature or slab in two lands is two ids, two genome seeds and two sample numbers', () => {
  const night = { sp: 0, idk: IDK_NIGHT, ida: 12, idb: 0 };
  const slab = { sp: 0, idk: IDK_SLAB, ida: 211, idb: 4 };
  for (const pod of [night, slab]) {
    const seeds = [LAND_MEADOWS, 8, 9, 0].map((atlas) => pods_gs(1, 3, pod, 12, atlas));
    assert.equal(new Set(seeds).size, 4);
    assert.equal(seeds[0], pods_gs(1, 3, pod, 12), 'the Meadows are the default');
  }
  const numbers = [LAND_MEADOWS, 8, 9].map((atlas) => hold_sample_id(1, 94, 1, atlas));
  assert.equal(new Set(numbers).size, 3);
  assert.equal(numbers[0], hold_sample_id(1, 94, 1));
});
