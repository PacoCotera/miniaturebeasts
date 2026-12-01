// Plays a recorded replay on the rewrite's own core (store/baked, state, rules/walk; no LVGL, no browser) and compares every press with what the reference did.
// usage: node parity/check-core.mjs <baked place json> <replay.json> [more replays]      exit code 1 on the first difference
import { readFileSync } from 'node:fs';
import { baked_place_load, baked_walk_load, BAKED_OK } from '../src/store/baked.mjs';
import { game_new, game_set_pos } from '../src/state/game.mjs';
import { walk_press } from '../src/rules/walk.mjs';
import { level_make } from '../src/store/level.mjs';
import { DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT, WHY_OPEN, WHY_EDGE, WHY_LINE, WHY_RIM, WHY_BLOCKED } from '../src/data/walk.mjs';

const DIRS = { up: DIR_UP, down: DIR_DOWN, left: DIR_LEFT, right: DIR_RIGHT };
// The reference's reason words (STEP_WHY) in the rewrite's codes.
function why_code(word) {
  if (word === 'open') return WHY_OPEN;
  if (word === 'edge') return WHY_EDGE;
  if (word === 'rim') return WHY_RIM;
  if (word.startsWith('line')) return WHY_LINE;
  if (word.startsWith('blocked')) return WHY_BLOCKED;
  throw new Error('a reason the rewrite has no code for: ' + word);
}

const [file, ...replays] = process.argv.slice(2);
const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
const loaded = baked_place_load(json(file));
const walk = baked_walk_load(json(new URL('../baked/walk.json', import.meta.url).pathname));
if (loaded.err !== BAKED_OK || walk.err !== BAKED_OK) { console.error('a baked file is not whole: ' + file); process.exit(2); }
// the 1b replays were recorded on a plain place: the finds taken out
const lv = level_make({ ...loaded.place.grid, feats: [] }, walk.blocked);

let failed = 0;
for (const path of replays) {
  const doc = json(path);
  const g = game_new();
  game_set_pos(g, doc.start.x, doc.start.y);   // a replay is a start and a list of keys
  let match = 0;
  doc.steps.forEach((s, i) => {
    walk_press(g, lv, DIRS[s.key]);
    const ok = g.x === s.x && g.y === s.y && g.last_why === why_code(s.why);
    if (ok) match += 1;
    else if (failed === 0) { failed = 1; console.error(`press ${i + 1} (${s.key}): reference (${s.x}, ${s.y}) ${s.why}; rewrite (${g.x}, ${g.y}) reason ${g.last_why}`); }
  });
  console.log(`${path}: ${match} of ${doc.steps.length} presses match the reference`);
}
process.exit(failed);
