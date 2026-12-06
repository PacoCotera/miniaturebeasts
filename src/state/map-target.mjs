// Where the map's target is (docs/map.md): a read-only query. The target is a place, or a Loika he is finding: she stands where she was
// last seen, so her target moves when he sees her again somewhere else, and is none when her sighting is gone.

// The realm cell the way leads to, or -1 for no target.
export function target_place(game) {
  return game.target_who >= 0 ? game.her.seen_cell[game.target_who] : game.target;
}
