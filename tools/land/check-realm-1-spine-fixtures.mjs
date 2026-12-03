// Made grids for the range-spine code of realm-shape.mjs (the reference's spineRanges). No seed of the 48 has a belt of 12 cells or more over the
// raising height, so check-realm-1.mjs --part shape runs these instead: each is a grid E, the raising height e0 and an avoid mask, and the checker
// compares the port's shape_spine with the reference's spineRanges on them by bits.
// The reference has the spines for the ranges of its own earlier worlds: no seed the game can make reaches them (the 48 seeds' erosion never leaves 12
// connected cells 0.32 over the raising height), so a made grid is the only way the code runs.
const W = 40;
const H = 30;

function base() {
  const e0 = new Float64Array(W * H), E = new Float64Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const c = y * W + x;
      e0[c] = 0.3 + 0.01 * ((x * 7 + y * 3) % 11);
      E[c] = e0[c] + 0.05 * ((x + y) % 3);
    }
  }
  return { E, e0, avoid: new Uint8Array(W * H), W, H };
}

// the cells of an ellipse (centre cx, cy; radii rx, ry) get `lift` over e0, with a small slope so the crest is not flat
function raise(g, cx, cy, rx, ry, lift) {
  let n = 0;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
      if (d > 1) continue;
      const c = y * W + x;
      g.E[c] = g.e0[c] + lift + 0.05 * (1 - d);
      n++;
    }
  }
  return n;
}

// the cells of the rectangle x0..x1, y0..y1 get `lift` over e0
function raise_box(g, x0, y0, x1, y1, lift) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g.E[y * W + x] = g.e0[y * W + x] + lift;
}

export function spine_fixtures() {
  const out = [];
  const add = (name, g) => out.push({ name, args: [g.E, g.e0, g.avoid, g.W, g.H] });

  const belt = base();
  raise(belt, 20, 15, 9, 3, 0.4);
  add('an ellipse of about 80 cells raised 0.4', belt);

  const long = base();
  raise(long, 20, 15, 6, 2.5, 0.4);
  add('a tilted belt of about 30 cells (the half width at its floor of 1)', long);
  const tilt = base();
  raise_box(tilt, 8, 8, 19, 9, 0.4);
  raise_box(tilt, 18, 10, 29, 11, 0.45);
  add('a stepped belt, two rows of 12 joined at a corner', tilt);

  const edge = base();
  raise_box(edge, 6, 14, 17, 14, 0.36);
  add('a line of exactly 12 cells (SPINE_MIN)', edge);

  const short = base();
  raise_box(short, 6, 14, 16, 14, 0.4);
  add('a line of 11 cells (under SPINE_MIN)', short);

  const two = base();
  raise_box(two, 4, 4, 15, 6, 0.4);
  raise_box(two, 16, 7, 28, 9, 0.5);
  add('two belts touching at a corner (one group)', two);

  const apart = base();
  raise_box(apart, 3, 3, 16, 5, 0.4);
  raise_box(apart, 22, 20, 36, 23, 0.5);
  add('two belts apart (two groups)', apart);

  const avoided = base();
  raise(avoided, 20, 15, 9, 3, 0.4);
  for (let y = 0; y < H; y++) for (let x = 20; x < W; x++) avoided.avoid[y * W + x] = 1;
  add('a belt with half its cells avoided', avoided);

  const rim = base();
  raise_box(rim, 0, 0, 14, 1, 0.4);
  raise_box(rim, W - 14, H - 2, W - 1, H - 1, 0.4);
  add('belts on the rim rows (the lay skips the outer ring)', rim);

  add('a flat grid', base());
  return out;
}
