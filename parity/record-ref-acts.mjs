// Records a replay of the check button's idle acts on the reference (rewrite-acts-1): step 3's recorder (a fresh game on a seed, set out from one start cell, the keys pressed through the page's own act(), the
// places of a chain) with the check button pressed anywhere, so "Keep still", "Face the pod", "Turn <way>" and "Way back" are pressed as well as shown. The fixture is step 3's (no creatures, only the bushes of
// each place's finds, the day put back to the start of the morning before each press) and the warm stones of the reach are taken out too: the rewrite holds no stone to be warm. A pod is laid on a tile by the
// key pod:<dx>:<dy> (a tile of the place he stands in, that many tiles from him), recorded on the next step as `inject`, for the rewrite to lay the same pod. After each press it records what the page holds,
// as step 3 does, and the way he faces (`dir`), the label (`ok`), the light the press cost and the message.
// The keys: up, down, left, right, call, confirm; pick walks to the nearest bush that bears and picks it; night lets the night pass at the next press; edge:<dir> walks to the nearest tile that crosses toward <dir> and presses <dir>; pod:<dx>:<dy>; random:<n>:<rng> is n presses of walks, Calls, check buttons and now and then an edge walk.
// usage: node parity/record-ref-acts.mjs <seed> <start cell> <keys: comma separated> <chain: comma separated cells the rewrite has> <out.json>
import { record_places } from './record-places-lib.mjs';

// A pod laid on a tile of the place (dx, dy) from him, as a slab's pod lies: a tile that walks, is reachable and has nothing on it. Returns the tile and the pod's ground, or null.
let inject_next = [];
const lay_pod = (p, dx, dy) => {
  const at = JSON.parse(p.run(`JSON.stringify((() => {
    const P = S.exp.patch; if (!P) return null;
    const lay = layout(P.key), x = P.x + (${dx}), y = P.y + (${dy});
    if (x < 0 || y < 0 || x >= lay.w || y >= lay.h || (${dx} === 0 && ${dy} === 0) || !lay.reach[y * lay.w + x] || T_BLOCK[lay.tiles[y * lay.w + x]] || occupant(P.key, x, y)) return null;
    S.pods.push({ id: 'z' + (S.nextId++), k: P.key, x, y, sp: 0, h: 0, g: groundName(lay.land, lay.cave), how: 'slab' });
    return { cell: Number(P.key), x, y, g: groundName(lay.land, lay.cave) };
  })())`));
  if (at) inject_next.push(at);
};

record_places({
  about: 'an acts replay (the check button pressed anywhere) recorded on the reference game (commit f901589fb) through its own act()',
  argv: process.argv.slice(2),
  warm: true,
  look_extra: `,
    pods: P ? S.pods.filter((q) => q.k === P.key).map((q) => [q.x, q.y]) : [], held: ex.cargo.pods.length`,
  draw: (r, next) => {
    if (r < 0.04) return 'call';
    if (r < 0.08) return 'edge:' + ['up', 'down', 'left', 'right'][Math.floor(next() * 4)];
    if (r < 0.2) return 'confirm';
    if (r < 0.23) return 'pod:' + (Math.floor(next() * 9) - 4) + ':' + (Math.floor(next() * 9) - 4);
    return null;
  },
  key_of: (key, api) => {
    if (!key.startsWith('pod:')) return false;
    if (api.phase() === 'patch') { const [, dx, dy] = key.split(':'); lay_pod(api.p, Number(dx), Number(dy)); }
    return true;
  },
  step_extra: () => { const inject = inject_next; inject_next = []; return inject.length ? { inject } : {}; },
});
