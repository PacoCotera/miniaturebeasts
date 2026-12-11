import { world_open, game_start } from './world.mjs';
import { expedition } from './trip.mjs';
const seed = +process.argv[2] || 1;
const set = world_open(seed), g = game_start(set);
const ctx = { set, g, pol: { max_far: 2, avoid_storm: true, chase: false, warm_ok: true, fruit: true }, log: null };
const t = Date.now();
const log = expedition(ctx, 300);
console.log(JSON.stringify(log), 'ms', Date.now() - t, 'presses', ctx.presses, 'phase', g.phase, 'bay', g.bay.count);
