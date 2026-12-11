import { world_open, place_ensure, game_start } from './world.mjs';
import { expedition_press } from '../../../src/rules/expedition.mjs';
import { finds_action } from '../../../src/rules/finds.mjs';
import { game_set_pos, game_set_facing } from '../../../src/state/game.mjs';
import { ACT_CONFIRM } from '../../../src/data/codes.mjs';
import { DIR_DX, DIR_DY } from '../../../src/data/walk.mjs';
import * as C from '../../../src/data/codes.mjs';
const name = {}; for (const [k, v] of Object.entries(C)) if (k.startsWith('CHECK_')) name[v] = k;
const set = world_open(1);
const g = game_start(set);
for (let c = 0; c < 640; c++) if (set.has[c] === 1 && Math.abs((c % 16) - (g.cursor % 16)) <= 2 && Math.abs(((c / 16) | 0) - ((g.cursor / 16) | 0)) <= 2) place_ensure(set, c);
expedition_press(g, set.world, ACT_CONFIRM); expedition_press(g, set.world, ACT_CONFIRM);
let shown = 0;
for (const cell of [196, 195, 197, 180, 212, 181, 211]) {
  const lv = set.world.lv[cell]; if (!lv) continue;
  const kinds = {}; for (let i = 0; i < lv.feat_n; i++) kinds[lv.feat_kind[i]] = (kinds[lv.feat_kind[i]] || 0) + 1;
  console.log('cell', cell, kinds, 'pieces?', lv.line ? 'line' : '');
}
import { game_set_cell } from '../../../src/state/game.mjs';
import { walk_arrive } from '../../../src/rules/walk.mjs';
import { walk_check } from '../../../src/state/edge.mjs';
for (const cell of [212, 195]) {
  const lv = set.world.lv[cell];
  game_set_cell(g, cell, cell); // slot==cell? 
  console.log('slot', g.slot, 'world_slot');
  for (let i = 0; i < lv.feat_n; i++) {
    const k = lv.feat_kind[i]; if (k === 1) continue;
    for (let d = 0; d < 4; d++) {
      const sx = lv.feat_x[i] - DIR_DX[d], sy = lv.feat_y[i] - DIR_DY[d];
      game_set_pos(g, sx, sy); game_set_facing(g, d);
      console.log('cell', cell, 'feat', i, 'kind', k, 'at', lv.feat_x[i], lv.feat_y[i], 'from', sx, sy, 'dir', d, name[finds_action(g, lv, set.world)], 'walk', lv.grid.reach[sy * lv.grid.width + sx]);
    }
  }
}
