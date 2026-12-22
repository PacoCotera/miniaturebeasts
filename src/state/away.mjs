// What the lands he walked on this expedition and left hold for the end: the places entered, the grounds entered (one bit a ground) and
// the places of the reach explored and the reach has. The end counts these with the land in play's own. Run-time: main fills it from the
// save's list of open lands after a change of land, a load and a set-out (main-change.mjs away_fill); the rules only read it.
export function away_new() {
  return { places: 0, grounds: 0, found: 0, total: 0 };
}

export function away_set(away, places, grounds, found, total) {
  away.places = places;
  away.grounds = grounds;
  away.found = found;
  away.total = total;
}
