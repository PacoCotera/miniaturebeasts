import { world_open, game_start, place_ensure } from './world.mjs';
import { press } from './field.mjs';
import { map_in_range } from '../../../src/rules/map.mjs';
import { realm_neighbour } from '../../../src/state/realm.mjs';
import { ACT_CONFIRM } from '../../../src/data/codes.mjs';
const set = world_open(1), g = game_start(set);
const ctx = { set, g, log: { gain: [{}, {}, {}], lost: [0, 0, 0] }, presses: 0 };
for (let c = 0; c < 640; c++) if (set.has[c] === 1 && Math.abs((c % 16) - 4) <= 2 && Math.abs(((c / 16) | 0) - 12) <= 2) place_ensure(set, c);
press(ctx, ACT_CONFIRM); press(ctx, ACT_CONFIRM);
const r = set.world.realm;
for (let d = 0; d < 4; d++) { const to = realm_neighbour(g.cell, d); console.log(d, to, 'pass', r.pass[to], 'island', r.island[to], 'water', r.water[to], 'has', set.has[to], 'range', map_in_range(g, to)); }
import { walk_check } from '../../../src/state/edge.mjs';
import { level_walks } from '../../../src/state/level.mjs';
const lv = set.world.lv[g.slot]; let n = 0, e = 0;
for (let y = 0; y < lv.grid.height; y++) for (let x = 0; x < lv.grid.width; x++) { if (walk_check(lv, x, y, 2) === 1) { e++; if (level_walks(lv, y * lv.grid.width + x)) n++; } }
console.log('edge tiles left', e, 'walkable', n, 'pos', g.x, g.y, 'w', lv.grid.width, 'h', lv.grid.height, 'reach@pos', lv.grid.reach[g.y * lv.grid.width + g.x]);
let c = 0; for (let i = 0; i < lv.grid.width * lv.grid.height; i++) if (lv.grid.reach[i]) c++; console.log('reach tiles', c);
import { leave_toward } from './field.mjs';
ctx.bad = new Set(); ctx.called = new Set(); ctx.log = { gain: [{}, {}, {}], lost: [0, 0, 0] };
console.log('cell before', g.cell, 'phase', g.phase);
const ok = leave_toward(ctx, 2);
console.log('ok', ok, 'cell', g.cell, 'pos', g.x, g.y, 'spent', g.spent, 'presses', ctx.presses, 'bad', ctx.bad.size);
