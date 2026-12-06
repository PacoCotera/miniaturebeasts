// Plays a stone replay (record-ref-stone.mjs) on the rewrite's own core: the pawn stands on the side of a charged stone and presses toward it; the tile and the reason are compared with the reference's.
// The place keeps all its finds (start_place 'full'). Each stone is charged through the state's own writer when the place has its piece state.
// usage: node parity/check-core-stone.mjs <baked place json> <replay.json> [more replays]      exit code 1 on the first difference
import { game_set_pos, game_set_facing } from '../src/state/game.mjs';
import { json, DIRS, start_place, start_game } from './start.mjs';
import { walk_press } from '../src/rules/walk.mjs';
import { WHY_OPEN, WHY_EDGE, WHY_RIM, WHY_BLOCKED } from '../src/data/walk.mjs';

const why_code = (word) => (word === 'open' ? WHY_OPEN : word === 'edge' ? WHY_EDGE : word === 'rim' ? WHY_RIM : word.startsWith('blocked') ? WHY_BLOCKED : -1);

const [file, ...replays] = process.argv.slice(2);
const { lv } = start_place(file, 'full');
let failed = 0;
for (const path of replays) {
  const doc = json(path);
  const g = start_game(doc);
  let match = 0;
  doc.steps.forEach((s, i) => {
    game_set_pos(g, s.from[0], s.from[1]);
    game_set_facing(g, DIRS[s.key]);
    walk_press(g, lv, DIRS[s.key]);
    const ok = g.x === s.x && g.y === s.y && g.last_why === why_code(s.why);
    if (ok) match += 1;
    else if (failed === 0) { failed = 1; console.error(`press ${i + 1} (${s.key} at the stone ${s.stone}): reference (${s.x}, ${s.y}) ${s.why}; rewrite (${g.x}, ${g.y}) reason ${g.last_why}`); }
  });
  console.log(`${path}: ${match} of ${doc.steps.length} presses match the reference`);
}
process.exit(failed);
