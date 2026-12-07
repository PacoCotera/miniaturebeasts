// What a painting of the land is made from (the inputs of src/render/landpaint.mjs paintLand), gathered from what a page knows. Nothing here reads a page: the Companion's page hands in its own
// state, and the Station hands in the same from the save it holds, so both paint the same land.
// w, what the page knows:
//   rev        the seen record's seen cells (S.seen.rev)
//   seed       the save's seed
//   storm      the expedition's storm, or nothing
//   stormCovers(col)   whether the storm covers a column
//   land, ford the mounted region's land and fords, a cell each (G.land, G.ford)
//   passable(c), cellFog(c)   the page's own: a cell can be entered; a seen cell's fog state (src/logic/seen.mjs fogState: 0 none, 1 been, 2 dark)
//   sec        the region's sector, or null until it is made
//   shore()    { seed (the realm's), slot } of the mounted region, or null
//   FOGV       the fog's dot levels { n, b }
//   fogEdge    the unexplored dark's soft edge (src/render/fogedge.mjs), or null
//   mist, mistTile   the opening's night mist (its variants' frames) or null, and its tile's size
//   tile(name) a read piece of walk art (land-tiles.mjs)
//   pal        the palette arrays (land-palette.mjs): C, RGB, DARK, LIGHT, WOOD_DARK
//   BAYER      the dither matrix
import { MW, MH, L } from "../logic/world.mjs";
import { landTiles } from "./land-tiles.mjs";

// spec: { X0, Y0 (the top-left cell), w, h (pixels), cs (the cell's size) }
// What a painting is made from: the cells it shows (seen, in fog, under a storm) and its key (a change in any of them is a new painting).
export function landState(spec, w) {
  const { X0, Y0, w: N, h: NH, cs } = spec;
  // spec.glimpse: cells drawn as seen and never been in (the opening's five lights before the first walk); drawn only, the seen record is never touched
  const glimpse = spec.glimpse ? new Set(spec.glimpse) : null, seen = c => !!w.rev[c] || (glimpse !== null && glimpse.has(c)), fogOf = c => w.rev[c] ? w.cellFog(c) : glimpse !== null && glimpse.has(c) && w.passable(c) && w.land[c] !== L.WATER ? 2 : 0;
  const nx = Math.ceil(N / cs), ny = Math.ceil(NH / cs); let st = '';
  for (let j = -1; j <= ny; j++) for (let i = -1; i <= nx; i++) { const X = X0 + i, Y = Y0 + j; if (X < 0 || Y < 0 || X >= MW || Y >= MH) { st += 'x'; continue; } const c = Y * MW + X; st += !seen(c) ? 'n' : (fogOf(c) + (w.storm && w.stormCovers(X) ? 4 : 0)); }
  const mist = spec.mist != null && w.mist ? w.mist : null;   // the opening's night mist: unseen pixels take the desk's tiles (frame 0, 1 or 2 = still), a variant per 96 px block of world pixels
  let sec = w.sec; if (sec && sec.have) for (let c = 0; c < MW * MH; c++) if (seen(c) && !sec.have[c]) { sec = null; break; }   // the glimpse's cells too
  const key = [X0, Y0, N, NH, cs, w.FOGV.n, w.FOGV.b, w.seed, st, glimpse ? 'g' : '', mist ? 'm' + spec.mist : '', sec ? 's' : '', w.fogEdge ? 'f' : ''].join('|');
  return { key, spec, seen, fogOf, mist, sec };
}
// Plain data for paintLand, from a landState and the same w.
// The ground is the art desk's seamless tiles (art/walk/, map-tex-*), each pixel taking its tile at (wx mod w, wy mod h) in world pixels, from the set for the cell size (72, 48, 26).
export function landInputs(L0, w) {
  const { X0, Y0, w: N, h: NH, cs } = L0.spec, NC = MW * MH, seen = new Uint8Array(NC), fog = new Uint8Array(NC), stormCol = new Uint8Array(MW);
  for (let c = 0; c < NC; c++) { if (L0.seen(c)) { seen[c] = 1; fog[c] = L0.fogOf(c); } }
  for (let x = 0; x < MW; x++) stormCol[x] = w.storm && w.stormCovers(x) ? 1 : 0;
  const { tcs, tiles } = landTiles(w.tile, cs), { C, RGB, DARK, LIGHT, WOOD_DARK } = w.pal, sh = L0.sec ? w.shore() : null;
  return { X0, Y0, N, NH, cs, fogEdge: w.fogEdge, sec: L0.sec ? { cls: L0.sec.cls, lv: L0.sec.lv } : null, land: Uint8Array.from(w.land), seen, fog, stormCol, stormOn: !!w.storm, mist: L0.mist ? L0.mist[0][L0.spec.mist] : null, mistTile: w.mistTile,
    tiles, tcs, pal: Uint32Array.from(RGB, q => (255 << 24) | (q[2] << 16) | (q[1] << 8) | q[0]),
    DARK, LIGHT, WOOD_DARK, K: { ink: C.ink, night: C.night, void: C.void, deep: C.deep, stone: C.stone, slate: C.slate }, FOGV: { n: w.FOGV.n, b: w.FOGV.b }, BAYER: w.BAYER,
    shore: sh ? { seed: sh.seed, slot: sh.slot, ford: Uint8Array.from(w.ford) } : null };
}
