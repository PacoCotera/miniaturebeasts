// The Station keeps a pod by the id the crate gives it (state.mjs openCrates: crate id + ':' + the pod's id) and reads the id as text only: a
// pod of another land, spelled with its land's slot, is a pod of its own, beside the Meadows' pod of the same creature. Without the pin: the
// repo's own Station. Run: node --test src/platform/station-pod-id.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { setFrames } from '../../station/station/src/genome.mjs';
import * as S from '../../station/station/src/state.mjs';
import { pod_id_text } from '../data/pod-id.mjs';
import { IDK_NIGHT } from '../data/hold.mjs';
import { LAND_MEADOWS } from '../data/save-limits.mjs';

const FRAMES = new URL('../../station/species/frames/', import.meta.url);
setFrames(readdirSync(FRAMES).filter((f) => f.startsWith('species-')).map((f) => JSON.parse(readFileSync(new URL(f, FRAMES), 'utf8'))).filter((f) => !f.species.draft));
S.useNameList('en-short-1');

const pod = (id, gs) => ({ id, sp: 0, g: 'pond', how: 'calm', gs, k: null });

test('the Station stores a pod of another land beside the Meadows\' pod of the same creature, each by its own id', () => {
  const meadows = pod_id_text(IDK_NIGHT, 12, 0, LAND_MEADOWS);
  const cliffs = pod_id_text(IDK_NIGHT, 12, 0, 8);
  assert.notEqual(meadows, cliffs);
  const settings = { ...S.DEFAULT_SETTINGS, economy: 'decided' };
  const crate = { id: 'x1', n: 1, turn: 1, at: 0, e: 3, d: 3, s: 4, pods: [pod(meadows, 40), pod(cliffs, 41)], met: [], explored: 5, of: 20, lines: [] };
  const sv = { v: 8, seed: 7, wid: 'w7', turn: 1, bay: [crate], mibis: [], with: null, tier: 1, shield: 3 };
  const st = S.freshSt('w7', 1, 1000);
  S.normalize(st);
  S.dockKey(st, sv, settings, 1000);
  S.openBay(st, sv, settings, 1000);
  assert.deepEqual(st.tray.map((p) => p.id), ['x1:n12', 'x1:8:n12']);
  assert.equal(S.podById(st, 'x1:8:n12').gs, 41);
  assert.equal(S.podById(st, 'x1:n12').gs, 40);
});
