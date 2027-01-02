// Her pages in the Log's flip list (names-1): the named ones he knows, then one page for each kind that has named ones he does not. A
// named one is listed when the save keeps something he did with her for good: he fed her, she settled or he followed her (night.earned,
// save format 64), or he watched her (a habit noted), saw her at her bed, or her pod went home. The others are only counted, by kind.
// Read only: the list is made from the game each time it is asked for, the order of the met list.
import { night_has_her_page, night_rec_any } from './night.mjs';

// Is the named one `id` in the list: she has a page and he did something with her that the save keeps.
export function her_listed(game, id) {
  const night = game.night;
  if (night_has_her_page(night, id) === 0) return 0;
  return night.earned[id] !== 0 || night_rec_any(night, id) || game.her.bed_seen[id] !== 0 || night.home[id] !== 0 ? 1 : 0;
}

// The land most of a kind's counted ones were met in (the lower land code when two tie).
function meeting_land(her, ids) {
  const by = new Map();
  for (const id of ids) by.set(her.land[id], (by.get(her.land[id]) ?? 0) + 1);
  let best = -1;
  for (const [land, met] of by) if (best < 0 || met > by.get(best) || (met === by.get(best) && land < best)) best = land;
  return best;
}

// The flip list as the game stands: `ids`, the listed ones in the order met, and `kinds`, a row { sp, count, land } for each kind with
// named ones not listed (`count` of them, most met in `land`), in the order the first of each was met. Fills `out` and returns it.
export function her_pages(game, out) {
  const night = game.night;
  const rest = new Map();
  out.ids = [];
  for (let i = 0; i < night.met_n; i++) {
    const id = night.met_id[i];
    if (night_has_her_page(night, id) === 0) continue;
    if (her_listed(game, id) === 1) {
      out.ids.push(id);
    } else {
      const sp = night.name_no[id] >> 8;
      if (!rest.has(sp)) rest.set(sp, []);
      rest.get(sp).push(id);
    }
  }
  out.kinds = [];
  for (const [sp, ids] of rest) {
    const row = { sp, count: ids.length, land: meeting_land(game.her, ids) };
    out.kinds.push(row);
  }
  return out;
}

export function her_pages_new() {
  return { ids: [], kinds: [] };
}
