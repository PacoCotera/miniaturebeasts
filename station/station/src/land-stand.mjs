// Where figures stand in the close view (land-follow-4): the standing band of the painted place, the size of a figure by its depth, and
// the one rule that keeps them apart: two figures whose feet are within `gap.back` px of each other front to back stand at least
// `gap.side` of a figure's width apart sideways. Pure: `zone` is the pods spec's regions.page.land; a figure is
// { x, y (feet, stage pixels), w (its width) }.

// The standing band: figures stand only inside it (in the shallows only in the water: x from `shallows.x`, y from `shallows.y`).
export function bandOf(zone, cls) {
  const tag = zone.close, [width, height] = zone.rect.slice(2), top = zone.at[1], pic = height - top, wade = cls === "s";
  const left = Math.round(width * Math.max(tag.band.margin, wade ? tag.shallows.x : 0)), right = Math.round(width * (1 - tag.band.margin));
  const back = Math.round(top + pic * Math.max(tag.band.top, wade ? tag.shallows.y : 0)), front = Math.round(top + pic * tag.band.bottom);
  return { left, right, back, front };
}

// The feet of a tile (fractions allowed) in the place `follow` stands in, and its depth (0 back to 1 front).
export function placeAt(zone, follow, tx, ty) {
  const band = bandOf(zone, follow.cls), tag = zone.close;
  const depth = Math.max(0, Math.min(1, follow.depth + (ty - follow.oy) * tag.depthTile));
  const x = Math.max(band.left, Math.min(band.right, Math.round(follow.sx + (tx - follow.ox) * tag.tilePx)));
  return { x, y: Math.round(band.back + depth * (band.front - band.back)), depth };
}

// How she starts in the place at her tile: in the middle of the band, or, entering from a side, at that side.
// The caller then settles the others round her.
export function enterPlace(zone, follow, from = null, depth = 0.5) {
  const band = bandOf(zone, follow.cls);
  Object.assign(follow, {
    ox: follow.x, oy: follow.y, depth, off: { x: 0, y: 0 }, leg: null,
    sx: from === "left" ? band.left : from === "right" ? band.right : Math.round((band.left + band.right) / 2),
  });
}

// A figure at a foot point: its depth and its width by the size rule (`ratio`: ink box width over height).
export const figureAt = (zone, cls, x, y, ratio) => {
  const band = bandOf(zone, cls), { figure } = zone.close, depth = Math.max(0, Math.min(1, (y - band.back) / (band.front - band.back)));
  return { x, y, depth, w: ratio * (figure.back + (figure.front - figure.back) * depth) };
};

// Do two figures stand in each other: feet near in depth and nearer sideways than the gap.
const clash = (gap, a, b) => Math.abs(a.y - b.y) < gap.back && Math.abs(a.x - b.x) < gap.side * Math.max(a.w, b.w);

// The free spot nearest to `want` ({ x, y }) for a figure of `ratio` in the band of `cls`, among the figures `others`;
// `want` itself if it is free.
export function freeSpot(zone, cls, want, ratio, others) {
  const band = bandOf(zone, cls), gap = zone.close.gap, free = (at) => !others.some((other) => clash(gap, at, other));
  const first = figureAt(zone, cls, want.x, want.y, ratio);
  if (free(first)) return first;
  let best = null, bestFar = Infinity;
  for (let y = band.back; y <= band.front; y += 6) {
    for (let x = band.left; x <= band.right; x += 6) {
      const far = Math.hypot(x - want.x, (y - want.y) * 1.5);
      if (far >= bestFar) continue;
      const at = figureAt(zone, cls, x, y, ratio);
      if (free(at)) { best = at; bestFar = far; }
    }
  }
  return best ?? first;
}

// Her point now: where her tile lies in the place, moved by the small shift that eases her to a free resting spot.
export function herPoint(zone, follow, ratio) {
  const at = placeAt(zone, follow, follow.x, follow.y), band = bandOf(zone, follow.cls);
  const x = Math.max(band.left, Math.min(band.right, at.x + follow.off.x));
  const y = Math.max(band.back, Math.min(band.front, at.y + follow.off.y));
  return figureAt(zone, follow.cls, x, y, ratio);
}

// The others settle round her at the place's opening: each (nearest first) takes the spot its tile gives, or the nearest free one.
// `others` are { id, tx, ty, ratio }; the result is [{ id, x, y, depth, ratio }], none within the gap of another or of her entry point.
export function spreadOthers(zone, follow, her, others) {
  const taken = [her], out = [];
  for (const one of others) {
    const want = placeAt(zone, follow, one.tx, one.ty), spot = freeSpot(zone, follow.cls, want, one.ratio, taken);
    taken.push(spot);
    out.push({ id: one.id, x: spot.x, y: spot.y, depth: spot.depth, ratio: one.ratio });
  }
  return out;
}

// Her resting spot at the end of a walk to `tile`: the shift from the tile's own point to the nearest spot free of the others.
export function restShift(zone, follow, tile) {
  const own = placeAt(zone, follow, tile[0], tile[1]);
  const standing = follow.others.map((one) => figureAt(zone, follow.cls, one.x, one.y, one.ratio));
  const spot = freeSpot(zone, follow.cls, own, follow.ratio, standing);
  return { x: spot.x - own.x, y: spot.y - own.y };
}
