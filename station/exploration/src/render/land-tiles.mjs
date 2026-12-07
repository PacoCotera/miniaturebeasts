// The art desk's walk art as the painting reads it: each file's pixels (RGBA) turned into palette indices, and the map's terrain tiles (map-tex-<name>-<size>, src/data/walk-art.mjs)
// picked for a cell size. The page fills its walk art from walkReader; the land's inputs (land-state.mjs) take their tiles from landTiles. A page gives the files it fetched itself.
import { WALK_TEX, WALK_CS } from "../data/walk-art.mjs";

// A reader of walk art files against a page's colours: RGB (its colour array), ts (the game set, or null before it is in), coreN (the page's own colours: its first 48 and the sage three after them).
// The page's old core 51 is no art palette now. Its first 48 are the set's own core; its sage three (48-50) stay for the creatures' fog and wash (not art), and the one art exception is the split stone's found marks
// (mark-splitstone-*) and the partner marks of the sage kinds (look-partner-*), which still hold the three sage tones: the art desk repaints those on the set, and the exception goes with them.
// read(name, f, p): f { width, height, data (RGBA) } into p (palette indices, a pixel each; a clear pixel is left as it is). True when every pixel was read; false when the set is not in yet and a
// colour waits for it (the piece is read again when the set arrives). With the set in, a colour off it is an error.
export function walkReader(RGB, ts, coreN) {
  const setOk = !!ts, inSet = new Set(setOk ? ts.palette : []), at = new Map(), sage = new Map();   // read against the page's first 48 and the set's colours (the sage three and the atlas' own entries are not the set)
  RGB.forEach((c, i) => { const k = c[0] << 16 | c[1] << 8 | c[2]; if (i < 48 || inSet.has(k)) { if (!at.has(k)) at.set(k, i); } else if (i < coreN) sage.set(k, i); });
  return (name, f, p) => {
    const sageOk = name.startsWith('mark-splitstone-') || name.startsWith('look-partner-');
    for (let i = 0; i < f.width * f.height; i++) { const o = i * 4; if (f.data[o + 3] < 128) continue; const k = f.data[o] << 16 | f.data[o + 1] << 8 | f.data[o + 2], v = at.get(k) ?? (sageOk ? sage.get(k) : undefined);
      if (v == null) { if (!setOk) return false; throw new Error('walk art off the set palette: ' + name); } p[i] = v; }
    return true;
  };
}

// The ground of a painting at cell size cs: the desk's terrain set nearest the cell size (72, 48 or 26), each tile as { p, w, h } (null: not in yet, a named empty slot).
// get(name): the read piece of that name, or nothing.
export function landTiles(get, cs) {
  const tcs = WALK_CS.reduce((a, b) => Math.abs(b - cs) < Math.abs(a - cs) ? b : a), tiles = {};
  for (const n of WALK_TEX) { const t = get(`map-tex-${n}-${tcs}`) || null; tiles[n] = t ? { p: t.p, w: t.w, h: t.h } : null; }
  return { tcs, tiles };
}
