// The reference game (pinned commit, unpacked by ref-unpack.sh) set up as a plain walk: one place of a seed, the explorer alone on it.
// "Plain" means what step 1b walks: no creatures, no partner, no pods, and the place's finds (feats: bushes, cups, stones, strike marks) taken out,
// because those are step 1c's. The land, its props, the rim lines and the place's edges are the reference's own.
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
export const REF_TREE = process.env.REF_TREE || join(HERE, '..', '.scratch', 'refx');
const harness = await import(pathToFileURL(join(REF_TREE, 'prototypes/exploration/tests/page-harness.mjs')).href);
export const { makePage, PROP_ART } = harness;

export const DIR_NAME = ['up', 'down', 'left', 'right'];

// What the page does to take a place's finds out and keep creatures and pods away; run again after the page re-enters a place.
export const CLEAR = 'curLay().feats.length = 0; S.pods.length = 0; curLive().cr.length = 0; S.cr.length = 0; indexCreatures(); if (RT.view) endView();';

export function plain_page(seed, cell) {
  const p = makePage({ console: 'silent' });
  p.run(`newWorld(${seed}); startExpedition('weather', ${cell === undefined ? 'G.spawns[0]' : cell}); S.exp.storm = null; S.exp.hadStorm = false; enterPatch(); S.exp.fog = null; S.exp.storm = null; ${'CLEAR_HERE'}`
    .replace('CLEAR_HERE', CLEAR));
  return p;
}

// Where the explorer stands, as the replay records it: the place, the tile, and the reason the page gave the last press.
export function where(p) {
  return JSON.parse(p.run('JSON.stringify({ key: S.exp.patch.key, x: S.exp.patch.x, y: S.exp.patch.y, dir: S.exp.patch.dir, why: STEP_WHY, phase: S.phase })'));
}
