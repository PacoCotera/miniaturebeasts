// Where figures stand in the close view (land-follow-4): the standing band of the painted place, the size of a figure by its depth, and
// the one rule that keeps them apart: no two drawn boxes overlap by more than `gap.overlap` of the smaller one's width (hers not at
// all). Pure: `zone` is the pods spec's regions.page.land; a figure is { x, y (feet, stage pixels), w (its width), h (its height) }.

// The standing band: figures stand only inside it (in the shallows only in the water: x from `shallows.x`, y from `shallows.y`). It is
// brought in so her whole figure and her ring, at the widest kind's width and the front's size, stand `inset.side` clear of the view's
// sides and her ring `inset.plate` clear of the line plate (all in the spec).
export function bandOf(zone, cls) {
  const tag = zone.close, [width, height] = zone.rect.slice(2), top = zone.at[1], pic = height - top, wade = cls === "s";
  const ringW = tag.ring.k * tag.figure.widest * tag.figure.front, ringH = Math.max(3, Math.round(ringW * tag.ring.ratio)) + tag.ring.dy;
  const side = Math.ceil(tag.band.inset.side + ringW), plate = tag.line.plate.rect[1] - tag.band.inset.plate - ringH;
  const left = Math.max(side, wade ? Math.round(width * tag.shallows.x) : 0), right = width - side;
  const back = Math.round(top + pic * Math.max(tag.band.top, wade ? tag.shallows.y : 0));
  const front = Math.min(Math.round(top + pic * tag.band.bottom), Math.floor(plate));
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

// A figure at a foot point: its depth, its drawn height and its width by the size rule (`ratio`: ink box width over height).
export const figureAt = (zone, cls, x, y, ratio) => {
  const band = bandOf(zone, cls), { figure } = zone.close, depth = Math.max(0, Math.min(1, (y - band.back) / (band.front - band.back)));
  const h = figure.back + (figure.front - figure.back) * depth;
  return { x, y, depth, h, w: ratio * h };
};

// Do two figures overlap as DRAWN (their ink boxes at their shown size): the boxes meet in height and their overlap sideways is more
// than `gap.overlap` of the smaller one's width, whatever their depths. Hers (`her`) may not be overlapped at all.
export function overlaps(gap, one, two) {
  if (Math.min(one.y, two.y) <= Math.max(one.y - one.h, two.y - two.h)) return false;
  const across = Math.min(one.x + one.w / 2, two.x + two.w / 2) - Math.max(one.x - one.w / 2, two.x - two.w / 2);
  return across > (one.her || two.her ? 0 : gap.overlap * Math.min(one.w, two.w));
}

// The free spot nearest to `want` ({ x, y }) for a figure of `ratio` in the band of `cls`, among the figures `others`; `want` itself if
// it is free; null when the band has none. `mine`: the figure is hers (nobody may overlap her at all).
export function freeSpot(zone, cls, want, ratio, others, mine = false) {
  const band = bandOf(zone, cls), gap = zone.close.gap, free = (at) => !others.some((other) => overlaps(gap, at, other));
  const make = (along, down) => ({ ...figureAt(zone, cls, along, down, ratio), her: mine });
  const first = make(want.x, want.y);
  if (free(first)) return first;
  let best = null, bestFar = Infinity;
  for (let y = band.back; y <= band.front; y += 6) {
    for (let x = band.left; x <= band.right; x += 6) {
      const far = Math.hypot(x - want.x, (y - want.y) * 1.5);
      if (far >= bestFar) continue;
      const at = make(x, y);
      if (free(at)) { best = at; bestFar = far; }
    }
  }
  return best;
}

// Her point now: where her tile lies in the place, moved by the small shift that eases her to a free resting spot.
export function herPoint(zone, follow, ratio) {
  const at = placeAt(zone, follow, follow.x, follow.y), band = bandOf(zone, follow.cls);
  const x = Math.max(band.left, Math.min(band.right, at.x + follow.off.x));
  const y = Math.max(band.back, Math.min(band.front, at.y + follow.off.y));
  return figureAt(zone, follow.cls, x, y, ratio);
}

// The others spread over the whole band (the water of the shallows) at the place's opening, in the left-to-right order their tiles lie
// from her; each takes the free spot nearest its own slot, none overlapping another as drawn or her at all; one that finds no room is
// left out (nearest first, so the far ones go). `others` are { id, tx, ty, ratio }; the result is [{ id, x, y, depth, ratio }].
export function spreadOthers(zone, follow, her, others) {
  const band = bandOf(zone, follow.cls), taken = [{ ...her, her: true }], out = [];
  const side = (one) => one.tx - follow.x + 0.001 * (one.ty - follow.y);
  const order = [...others].sort((near, far) => side(near) - side(far) || near.id - far.id), slot = new Map(order.map((one, at) => [one.id, at]));
  for (const one of others) {
    const at = slot.get(one.id), across = (at + 0.5) / others.length, row = (at * 0.618034) % 1;
    const want = {
      x: Math.round(band.left + across * (band.right - band.left)),
      y: Math.round(band.back + (0.15 + 0.7 * row) * (band.front - band.back)),
    };
    const spot = freeSpot(zone, follow.cls, want, one.ratio, taken);
    if (!spot) continue;
    taken.push(spot);
    out.push({ id: one.id, x: spot.x, y: spot.y, depth: spot.depth, ratio: one.ratio });
  }
  return out;
}

// Her resting spot at the end of a walk to `tile`: the shift from the tile's own point to the nearest spot nobody overlaps.
export function restShift(zone, follow, tile) {
  const own = placeAt(zone, follow, tile[0], tile[1]);
  const standing = follow.others.map((one) => figureAt(zone, follow.cls, one.x, one.y, one.ratio));
  const spot = freeSpot(zone, follow.cls, own, follow.ratio, standing, true);
  return spot ? { x: spot.x - own.x, y: spot.y - own.y } : { x: 0, y: 0 };
}
