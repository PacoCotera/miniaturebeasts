// The once-flag of a Probe tile's `met:` line: the reference's tiles follow ONCE_MET in the order of the tiles, the rewrite's own tiles
// (data/probe-tiles.mjs, after TILE_REF_COUNT) follow ONCE_MET_OWN. The one place that turns a tile into its code.
import { ONCE_MET, ONCE_MET_OWN } from './once.mjs';
import { TILE_REF_COUNT } from './probe-tiles.mjs';

export function once_met(tile) {
  return tile < TILE_REF_COUNT ? ONCE_MET + tile : ONCE_MET_OWN + tile - TILE_REF_COUNT;
}
