// The map's edge veil (art desk, places/veil/map-edge-veil-*.png): a cool blue-grey veil along the map's sides that face a region not yet opened. A baked strip, laid by rows with no blending;
// nothing is drawn by code but its placement. It stands still. (A place has no veil kit of its own: where its ground ends is the light pass's one soft mask, exploration/src/render/edge.mjs.)

// base (X, Y) of the strip to map pixels, as a canvas matrix [a, b, c, d, e, f]: u across from the side, v along it.
function sideMatrix(side, W, H) {
  const at = (u, v) => side === 'W' ? [u, v] : side === 'E' ? [W - u, v] : side === 'N' ? [v, u] : [v, H - u];
  const o = at(0, 0), x = at(1, 0), y = at(0, 1);
  return [x[0] - o[0], x[1] - o[1], y[0] - o[0], y[1] - o[1], o[0], o[1]];
}

// The strip at 26 px a cell (78 px across, 130 along). sides: { N, E, S, W } veiled; the map is W x H px at (ox, oy) on g. West and east run the full height.
export function paintMapVeil(g, img, ox, oy, W, H, sides, band = 78, period = 130) {
  g.save(); g.imageSmoothingEnabled = false; g.beginPath(); g.rect(ox, oy, W, H); g.clip();
  for (const side of 'EW') {   // no signed map-scale corner pieces: north and south bands would end square, so the map shows the west and east bands only
    if (!sides[side]) continue;
    const m = sideMatrix(side, W, H);
    g.setTransform(m[0], m[1], m[2], m[3], m[4] + ox, m[5] + oy);
    for (let a = 0; a < H;) { const r = a % period, len = Math.min(period - r, H - a); g.drawImage(img, 0, r, band, len, 0, a, band, len); a += len; }
  }
  g.restore();
}
