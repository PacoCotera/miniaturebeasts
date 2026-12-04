// Where a bolted Loika goes (the reference's nextHaunt, wild-rules.mjs :16-20): her next haunt, the one her routine keeps at the next part
// of day that is not the one she keeps now; any other haunt of hers when every part keeps the same; the same one when she has no other.
// The tile she stands at is the stand of that haunt (rules/creatures.mjs bolt_spot). Reads only her haunts, her doings and the sites.
import { SLOT_N, NO_SITE, RT_DAWN, RT_MORNING, RT_MIDDAY, RT_AFTERNOON, RT_DUSK, RT_NIGHT } from '../data/creatures.mjs';
import { game_here } from '../state/game.mjs';
import { doings_new, haunts_slot } from './haunts.mjs';

// The parts of the day as the reference tells them: the dusk's last light is no part of its own.
const DAY_PARTS = [RT_DAWN, RT_MORNING, RT_MIDDAY, RT_AFTERNOON, RT_DUSK, RT_NIGHT];

const DOINGS = doings_new();

// The site her routine keeps at part `rt` (NO_SITE when she has none).
function site_at(game, i, rt) {
  const place = game_here(game);
  DOINGS.wary = place.cr_wary[i];
  DOINGS.drive = place.cr_drive[i];
  DOINGS.late = place.cr_late[i];
  return place.cr_hs[i * SLOT_N + haunts_slot(DOINGS, rt)];
}

// Are the two sites both held and on different tiles.
function apart(sites, one, other) {
  if (one === NO_SITE || other === NO_SITE) return 0;
  return sites.x[one] !== sites.x[other] || sites.y[one] !== sites.y[other] ? 1 : 0;
}

// The site of the haunt she runs to when she bolts at part `rt` (RT_DAWN to RT_NIGHT; never the dusk's last light), or NO_SITE.
export function bolt_next_site(game, sites, i, rt) {
  const place = game_here(game);
  const here = site_at(game, i, rt);
  const from = DAY_PARTS.indexOf(rt);
  for (let step = 1; step <= DAY_PARTS.length; step++) {
    const site = site_at(game, i, DAY_PARTS[(from + step) % DAY_PARTS.length]);
    if (apart(sites, site, here) === 1) return site;
  }
  for (let slot = 0; slot < SLOT_N; slot++) {
    if (apart(sites, place.cr_hs[i * SLOT_N + slot], here) === 1) return place.cr_hs[i * SLOT_N + slot];
  }
  return here;
}
