// What a Tuikis's burrow really is where a cassette lies by it (rules/sites.mjs draws her round's burrow, which falls back to any outcrop
// or grove when the place has no hole or hollow trunk): the cassette's words follow this, her round does not.
import { feature_nearest } from './feat-near.mjs';
import { stones_site, hollow_burrow } from './sites.mjs';
import { SITE_OUTCROP } from '../data/creatures.mjs';
import { FEAT_HOLE } from '../data/pieces.mjs';
import { PLACE_STONES, PLACE_HOLE_REACH } from '../data/round.mjs';

export const BURROW_NONE = 0;
export const BURROW_HOLE = 1;
export const BURROW_STONE = 2;
const BURROW_AT = { x: [0], y: [0] };   // sites_burrow_kind's scratch

// What Tuikis `id`'s burrow, as sites_burrow_own finds it, is: BURROW_HOLE (a hole or a hollow trunk), BURROW_STONE (a plain outcrop stands
// in for it) or BURROW_NONE (none, or a plain grove: no hole or hollow is there).
export function sites_burrow_kind(level, id) {
  const stones = stones_site(level, id, PLACE_STONES, 0);
  if (stones < 0) return BURROW_NONE;
  const sites = level.cw.sites;
  BURROW_AT.x[0] = sites.x[stones];
  BURROW_AT.y[0] = sites.y[stones];
  if (feature_nearest(level, FEAT_HOLE, BURROW_AT, PLACE_HOLE_REACH, BURROW_AT) === 1) return BURROW_HOLE;
  const site = hollow_burrow(level, id, stones, BURROW_AT);
  if (site < 0) return BURROW_NONE;
  if (sites.kind[site] === SITE_OUTCROP) return BURROW_STONE;
  return sites.hollow[site] > 0 ? BURROW_HOLE : BURROW_NONE;
}
