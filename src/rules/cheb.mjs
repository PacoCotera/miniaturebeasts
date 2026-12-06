// The distance in tiles the rules measure by: the larger of the two differences, so a diagonal step is one tile (the reference's cheb).

export function cheb(ax, ay, bx, by) {
  const dx = ax > bx ? ax - bx : bx - ax;
  const dy = ay > by ? ay - by : by - ay;
  return dx > dy ? dx : dy;
}
