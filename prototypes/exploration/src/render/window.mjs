// The one drawer for a window of world tiles (render-window-1b-2 and 1c-2; STRUCTURE.md step 5; owner 2026-11-27 23:3x / 23:4x, his #178, #141).
// Given the cells a window covers and the tile size the window is laid at (48 px walking, the look-around's own), it draws each cell the same way, a neighbour like any other: the baked ground
// (land or sea, with its mud and scree baked in: BakedView.drawGround's rim), through the one light pass (BakedView.lightFor -> places/src/ground.mjs applyLight, which holds the one shaper,
// render/edge.mjs: the veil's eighths and their soft edge), then the props and the crowns. What is seen is only what the caller's `veiled` reads say (logic/seen.mjs levelAt); this module
// never touches the seen record and never bakes: a cell with no baked view is the caller's to leave under the fog.
// Pure drawing: a canvas context and views in, pixels out. A cell is drawn at its baked 48 px to a scratch canvas first (putImageData ignores the clip and writes transparent over what is
// under it), then one drawImage to its place in the window, scaled to the window's tile (nearest pixel).
//
// cells: [{ bk: BakedView, lay: the cell's layout, at: { x, y } where the cell's own tiles start on the canvas, rim: the cell's mud and scree (or null),
//           veiled(px, py): true where the seen record shows the tile veiled (page cells), level(px, py): the light level of a tile,
//           extras: [{ y, d(tg) }] more things to draw with the props (the reeds on the rim's shore) at the cell's own pixels }]
// o: { T: the window's tile size in px (48 walking), clockMs, mk(w, h): a scratch canvas }
const SCRATCH = new Map();
export function drawWindow(g, cells, o) {
  const T = o.T || 48;
  for (const c of cells) {
    const { bk, lay, at } = c, win = { x: -bk.ox * 48, y: -bk.oy * 48, w: lay.w * 48, h: lay.h * 48 };
    const veiled = c.veiled, level = c.level || (() => 0), clear = (px, py) => !veiled(px, py);
    const light = bk.lightFor({ veiled, foggedFar: () => false, level }, 'w' + lay.key);
    const sk = lay.key + '|' + win.w + 'x' + win.h; let tmp = SCRATCH.get(sk);
    if (!tmp) { tmp = o.mk(win.w, win.h); SCRATCH.set(sk, tmp); while (SCRATCH.size > 10) SCRATCH.delete(SCRATCH.keys().next().value); }   // one scratch per cell, the last ten kept
    const m = tmp.mbMemo, same = !o.clockMs && m && m.clock === o.clockMs && m.light === light && m.rim === (c.rim ? c.rim.id + c.rim.key(0) : '') && m.extras === (c.extras || []).length;   // a still window (clock 0): a cell whose light is the same object is the same picture
    if (!same) {
      const tg = tmp.getContext('2d');
      tg.setTransform(1, 0, 0, 1, 0, 0); tg.clearRect(0, 0, win.w, win.h); tg.imageSmoothingEnabled = false;
      bk.drawGround(tg, 0, 0, win, o.clockMs, light, c.rim || null);
      const org = { x: -win.x, y: -win.y };
      for (const it of [...bk.propItems(tg, org, o.clockMs, clear, level), ...(c.extras || []).map(e => ({ y: e.y, d: () => e.d(tg) }))].sort((a, b) => a.y - b.y)) it.d();
      bk.drawCanopy(tg, org, o.clockMs, [], clear, level);
      tmp.mbMemo = { clock: o.clockMs, light, rim: c.rim ? c.rim.id + c.rim.key(0) : '', extras: (c.extras || []).length };
    }
    g.imageSmoothingEnabled = false; g.drawImage(tmp, at.x, at.y, lay.w * T, lay.h * T);
  }
}
