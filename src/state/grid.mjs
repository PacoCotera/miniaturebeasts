// The queries the rules ask of a place's baked grid (a level's `grid`, store/place.mjs reads it): where the place ends, and the ground
// the explorer can reach. Pure.

// Whether tile (x, y) lies in the place. The one place that says where a place ends.
export function grid_holds(grid, x, y) {
  return x >= 0 && y >= 0 && x < grid.width && y < grid.height;
}

// Whether tile (x, y) lies in the place and is ground the explorer can reach (the grid's own reach): 1 or 0.
export function grid_reached(grid, x, y) {
  return grid_holds(grid, x, y) && grid.reach[y * grid.width + x] ? 1 : 0;
}
