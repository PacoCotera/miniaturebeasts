// The one drawer for a window of world tiles (STRUCTURE.md step 5; owner 2026-11-27 23:3x / 23:4x, 2026-11-28 11:5x; his #178, #141).
// A window is a place and the cells round it at one tile size: 48 px in the walking view, 8 or 12 px in the look-around. Every cell is drawn the same way, land or sea, the place or a neighbour:
// its baked ground with its mud and scree, through the one light pass at the size it is shown (BakedView -> places/src/ground.mjs; where seen ground ends is the window's one soft mask,
// render/edge.mjs, each cell's `edge`), then its props and crowns. What is seen is only what the caller's `veiled` reads say (logic/seen.mjs): this module never touches the seen record and
// never bakes; a cell with no baked view is not in the list, and the window's dark (o.dark) shows there.
//
// cells: [{ bk: BakedView, lay: the cell's layout, at: { x, y } where the cell's own tile (0, 0) goes on the canvas,
//           veiled(px, py), fogged(px, py), level(px, py): the reads of a tile (page cells), edge: { mask, x0, y0 } (ground.mjs lightState), storm, fogEdge, lamp: the light's bands in the picture's pixels,
//           rim: the cell's mud and scree (BakedView.drawGround), extras: [{ sortY, cv, x, y }] pictures drawn with the props, at the cell's 48 px pixels,
//           view: { x, y, w, h } only on the place he stands in at 48: its ground goes straight onto that view at the camera (at), and its props and crowns are the caller's to sort with the creatures }]
// o: { T: the tile size, clockMs, mk(w, h): a scratch canvas, dark(): draws the window's dark under the cells, make: how many small pictures one call may build (the rest wait a frame) }
// Returns whether every cell was drawn.
const SCRATCH = new Map(), NONE = () => false;
const lightOf = (c, slot) => {
  const l = c.bk.lightFor({ veiled: c.veiled, foggedFar: c.fogged || NONE, level: c.level, edge: c.edge }, slot + c.lay.key);
  l.storm = c.storm || null; l.fogEdge = c.fogEdge || null; l.lamp = c.lamp || null; return l;
};
export function drawWindow(g, cells, o) {
  const T = o.T, here = cells.find(c => c.view);
  let left = o.make ?? Infinity, all = true;
  g.imageSmoothingEnabled = false;
  if (here) {   // putImageData writes transparent over what is under it and ignores the clip: the place goes first, the rest is clipped to outside its picture
    const { bk, view, at } = here;
    bk.drawGround(g, view.x, view.y, { x: view.x - at.x - bk.ox * T, y: view.y - at.y - bk.oy * T, w: view.w, h: view.h }, o.clockMs, lightOf(here, ''), here.rim || null);
    g.save(); g.beginPath(); g.rect(view.x, view.y, view.w, view.h); g.rect(at.x + bk.ox * T, at.y + bk.oy * T, bk.place.w * T, bk.place.h * T); g.clip('evenodd');
  }
  try {
    o.dark();
    for (const c of cells) {
      if (c === here) continue;
      const { bk, lay, at } = c, w = lay.w * T, h = lay.h * T, k = T / 48;
      if (T < 48) {   // the look-around's size: one small picture a cell, kept while its light stands
        const light = lightOf(c, 's');
        if (!bk.hasSmall(T, light, c.rim || null)) { if (left < 1) { all = false; continue; } left--; }
        g.drawImage(bk.small(T, light, c.rim || null), -bk.ox * T, -bk.oy * T, w, h, at.x, at.y, w, h);
        for (const e of c.extras || []) g.drawImage(e.cv, Math.round(at.x + e.x * k), Math.round(at.y + e.y * k), Math.round(e.cv.width * k), Math.round(e.cv.height * k));
        continue;
      }
      const win = { x: -bk.ox * T, y: -bk.oy * T, w, h }, clear = (px, py) => !c.veiled(px, py), sk = lay.key + '|' + w + 'x' + h;
      let tmp = SCRATCH.get(sk);
      if (!tmp) { tmp = o.mk(w, h); SCRATCH.set(sk, tmp); while (SCRATCH.size > 10) SCRATCH.delete(SCRATCH.keys().next().value); }   // one scratch per cell, the last ten kept
      const tg = tmp.getContext('2d'), org = { x: -win.x, y: -win.y };
      tg.setTransform(1, 0, 0, 1, 0, 0); tg.clearRect(0, 0, w, h); tg.imageSmoothingEnabled = false;
      bk.drawGround(tg, 0, 0, win, o.clockMs, lightOf(c, 'w'), c.rim || null);
      const items = bk.propItems(tg, org, o.clockMs, clear, c.level);
      for (const e of c.extras || []) items.push({ y: e.sortY, d: () => tg.drawImage(e.cv, e.x, e.y) });
      for (const it of items.sort((a, b) => a.y - b.y)) it.d();
      bk.drawCanopy(tg, org, o.clockMs, [], clear, c.level);
      g.drawImage(tmp, at.x, at.y);
    }
  } finally { if (here) g.restore(); }
  return all;
}
