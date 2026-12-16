// The morning find (W4, owner 2026-11-22 12:5x: "you may find footprints, or tufts next day... something related with the environment and the
// day cycle"): after a night at the camp, the tile an expedition ended on, the wild ones whose way passed within CAMP_RING tiles of it left
// prints there. Her way is the walk her routine takes between two haunts, by the walking distance the creatures step by (creatures.mjs
// field_for): from the haunt she keeps at dusk to her night haunt, and from it to the haunt she keeps at first light. Only the Loikas met and
// named leave a find. The print lies on the tile of her way nearest the camp that a print may lie on (prints.mjs mark_fits); a way that
// comes nowhere within the ring leaves none. It is read as her other prints are (rules/prints.mjs camp_prints lists it) until the morning
// ends. No tuft: the game keeps no record of a night's rain (the weather's band moves only with the expedition's own clock).
// Writes only through state/ (camp_*, game_note_add). The place's creatures and haunts are read as they are.
import { SLOT_N, NO_SITE, TILE_KEY, RT_DAWN, RT_DUSK, RT_NIGHT } from '../data/creatures.mjs';
import { PART_DAWN, PART_NIGHT, NOTE_PRI_DAY } from '../data/day.mjs';
import { CAMP_RING } from '../data/prints.mjs';
import { MSG_MORNING_FIND } from '../data/codes.mjs';
import { GROUND_CAVE } from '../data/hold.mjs';
import { DIR_DX, DIR_DY } from '../data/walk.mjs';
import { grid_holds } from '../state/grid.mjs';
import { camp_add, camp_found } from '../state/camp.mjs';
import { game_here, game_note_add } from '../state/game.mjs';
import { night_is_named } from '../state/night.mjs';
import { cheb } from './cheb.mjs';
import { doings_new, haunts_slot, haunts_stand } from './haunts.mjs';
import { field_for } from './creatures.mjs';
import { print_free, mark_fits } from './prints.mjs';

const DOINGS = doings_new();

// The tile of her way from tile `from` to tile `to` (both y * TILE_KEY + x) that lies nearest the camp, within CAMP_RING of it and fit for a
// print; -1 when the way comes no nearer. The way is the one the creatures step by: from each tile to the first neighbour (up, down, left,
// right) that is nearer the target by the walking distance.
function way_nearest(lv, from, to, cx, cy) {
  const field = field_for(lv.cw, lv, to % TILE_KEY, (to / TILE_KEY) | 0);
  const width = lv.grid.width;
  let x = from % TILE_KEY;
  let y = (from / TILE_KEY) | 0;
  let best = -1;
  let best_gap = CAMP_RING + 1;
  for (let steps = field[y * width + x]; steps >= 0; steps--) {
    const gap = cheb(x, y, cx, cy);
    if (gap < best_gap && mark_fits(lv, x, y) === 1) {
      best_gap = gap;
      best = y * TILE_KEY + x;
    }
    if (steps === 0) break;
    let next = -1;
    for (let dir = 0; dir < 4 && next < 0; dir++) {
      const nx = x + DIR_DX[dir];
      const ny = y + DIR_DY[dir];
      if (grid_holds(lv.grid, nx, ny) && field[ny * width + nx] >= 0 && field[ny * width + nx] < steps) next = ny * TILE_KEY + nx;
    }
    if (next < 0) break;
    x = next % TILE_KEY;
    y = (next / TILE_KEY) | 0;
  }
  return best;
}

// Her way from the haunt `a` to the haunt `b`: when it passes within the ring, the find is added (`part`, `yday`: when she was on it).
function way_add(game, lv, id, a, b, part, yday) {
  if (a === NO_SITE || b === NO_SITE || a === b) return;
  const sites = lv.cw.sites;
  if (sites.x[a] === sites.x[b] && sites.y[a] === sites.y[b]) return;
  const from = haunts_stand(sites, a, print_free, lv);
  const to = haunts_stand(sites, b, print_free, lv);
  if (from < 0 || to < 0 || from === to) return;
  const at = way_nearest(lv, from, to, game.camp.x, game.camp.y);
  if (at >= 0) camp_add(game.camp, id, b, part, yday, at % TILE_KEY, (at / TILE_KEY) | 0);
}

// The night that has just passed over the camp (called once, as the night passes before a set-out): what it left on the ground within the
// ring, and the morning's line when something lies. A camp in a place with no wild one's way, in a cave or in no place leaves none, and no
// line. Returns how many prints lie.
export function camp_find_make(game) {
  const camp = game.camp;
  camp.n = 0;
  if (game.world === null || game.slot < 0 || camp.cell !== game.cell || camp.cell < 0) return 0;
  const lv = game.world.lv[game.slot];
  if (lv === null || !lv.cw || lv.ground === GROUND_CAVE) return 0;
  const pl = game_here(game);
  for (let i = 0; i < pl.cr_n; i++) {
    if (night_is_named(game.night, pl.cr_id[i]) === 0) continue;
    DOINGS.wary = pl.cr_wary[i];
    DOINGS.drive = pl.cr_drive[i];
    DOINGS.late = pl.cr_late[i];
    const dusk = pl.cr_hs[i * SLOT_N + haunts_slot(DOINGS, RT_DUSK)];
    const night = pl.cr_hs[i * SLOT_N + haunts_slot(DOINGS, RT_NIGHT)];
    const dawn = pl.cr_hs[i * SLOT_N + haunts_slot(DOINGS, RT_DAWN)];
    way_add(game, lv, pl.cr_id[i], dusk, night, PART_NIGHT, 1);
    way_add(game, lv, pl.cr_id[i], night, dawn, PART_DAWN, 0);
  }
  return camp.n;
}

// The morning after a night at the camp: the find is made and lies on the day that has just turned, with its line.
export function camp_find_dawn(game) {
  if (camp_find_make(game) === 0) return;
  camp_found(game.camp, game.days);
  game_note_add(game, { kind: MSG_MORNING_FIND, first: 0, second: 0, pri: NOTE_PRI_DAY, age: 0 });
}
