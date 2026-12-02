// The beat of a buried pod (the reference's beatWay and nextThing, index.html f901589): a pod that lies hidden is told by its slow beat. On the first walk the check button turns him toward the nearest hidden pod
// of all the places, this one or another ("Turn <way>"); after it, where the place's map sign is the beat, it faces the nearest hidden pod of this place ("Face the beat"). Pure reads; nothing is written.
// The cell's map sign: the rewrite keeps no signs, so the beat is read as the reference would have recorded it, from the pods themselves: the place holds a hidden pod. A save's `signs` are not carried.
import { MAP_W } from '../data/expedition.mjs';
import { game_place, game_here } from '../state/game.mjs';
import { idle_way_of } from './idle-way.mjs';

// The first walk lasts until a pod is home (the reference's firstHome: a mibi of the Companion, or a Station that has had a pod).
export function beat_first_walk(g) {
  return g.dock.mibi_n === 0 && g.dock.ret_seen === 0 && g.dock.pend_n === 0 && g.bay.n === 0;
}

// The nearest hidden pod of this place (Manhattan, the first of the nearest wins a tie) when the place's sign is the beat: its tile into `out`, or 0.
export function beat_here(g, out) {
  const pl = game_here(g);
  let best = -1;
  let best_d = 0;
  for (let i = 0; i < pl.pod.n; i++) {
    if (pl.pod.hid[i] === 0) continue;
    const d = Math.abs(pl.pod.x[i] - g.x) + Math.abs(pl.pod.y[i] - g.y);
    if (best < 0 || d < best_d) { best = i; best_d = d; }
  }
  if (best < 0) return 0;
  out.x = pl.pod.x[best];
  out.y = pl.pod.y[best];
  return 1;
}

const best = { d2: 0, dx: 0, dy: 0, any: 0 };

// A hidden pod at (dx, dy) from him (in tiles, or in cells for another place) offered to the nearest so far; the squared distance orders as the length does, none at 0 (his own tile or place).
function beat_offer(dx, dy) {
  const d2 = dx * dx + dy * dy;
  if (d2 === 0) return;
  if (best.any === 0 || d2 < best.d2) { best.any = 1; best.d2 = d2; best.dx = dx; best.dy = dy; }
}

// The way (a WAY_ code, 0 for none) toward the nearest hidden pod anywhere: in this place by its tile, in another by its cell; the returned pods that wait for their first visit count by their cell. w is the
// places the game holds (null: none). The way is the compass word of that one pod: where it leans no way there is none.
export function beat_way(g, w) {
  if (w === null) return 0;
  best.any = 0;
  const here_x = g.cell % MAP_W;
  const here_y = (g.cell / MAP_W) | 0;
  for (let k = 0; k < w.n; k++) {
    const cell = w.cell[k];
    const p = game_place(g, cell).pod;
    for (let i = 0; i < p.n; i++) {
      if (p.hid[i] === 0) continue;
      if (cell === g.cell) beat_offer(p.x[i] - g.x, p.y[i] - g.y);
      else beat_offer((cell % MAP_W) - here_x, ((cell / MAP_W) | 0) - here_y);
    }
  }
  for (let i = 0; i < g.dock.pend_n; i++) {
    const cell = g.dock.pend_cell[i];
    beat_offer((cell % MAP_W) - here_x, ((cell / MAP_W) | 0) - here_y);
  }
  return best.any === 0 ? 0 : idle_way_of(best.dx, best.dy);
}
