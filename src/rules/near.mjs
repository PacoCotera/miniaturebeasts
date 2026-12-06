// The reference's reachableTile: the tile, or one beside it, is ground the explorer can reach. A pure read of the level; the finds and the
// check button's lead both ask it.

export function near_reachable(lv, x, y) {
  const grid = lv.grid;
  const open = (px, py) => (px >= 0 && py >= 0 && px < grid.width && py < grid.height && grid.reach[py * grid.width + px] ? 1 : 0);
  return open(x, y) | open(x + 1, y) | open(x - 1, y) | open(x, y + 1) | open(x, y - 1);
}
