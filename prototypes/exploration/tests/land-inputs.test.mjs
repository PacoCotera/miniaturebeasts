// The land painting's inputs as modules (src/render/land-palette.mjs, land-tiles.mjs, land-state.mjs): a page that builds them itself, with no page script, gets the Companion's own arrays and
// the Companion's own painting. The second test is the Station's proof that it paints the land the Companion paints.
//   node --test prototypes/exploration/tests/land-inputs.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { makePage, PLACES, WALK_ART, PROP_ART } from "./page-harness.mjs";
import { basePalette, extendWithSet } from "../src/render/land-palette.mjs";
import { walkReader } from "../src/render/land-tiles.mjs";
import { landState, landInputs } from "../src/render/land-state.mjs";
import { paintLand } from "../src/render/landpaint.mjs";
import { fogEdgeRead } from "../src/render/fogedge.mjs";
import { BAYER4 } from "../src/render/view.mjs";
import { fogState } from "../src/logic/seen.mjs";
import { MW, MH, L, passableIn } from "../src/logic/world.mjs";
import { sectorNow } from "../src/gen7/world7.mjs";
import { FOG_NOT_BEEN, FOG_BEEN } from "../src/data/walk-data.mjs";
import { OPEN_TILE } from "../src/data/screens.mjs";

const SAVE = readFileSync(new URL("./played/saves/166.save", import.meta.url), "utf8");
const ARRAYS = ["HEX", "RGB", "DARK", "LIGHT", "LEVEL_LIGHT", "DARK2", "LIGHT_GRASS", "DARK_GRASS", "TINT", "WOOD_DARK", "FOGLUT", "FADE", "PLACE_STORM", "PLACE_FOG", "PLACE_FADE"];
// the palette as a page with no script builds it: the screen's colours, then the game set's
const setPalette = () => { const P = basePalette(); assert.equal(extendWithSet(P, PLACES.ts), true, "the set brings colours the screen's 51 do not hold"); return P; };

test("the palette built from the module on the ninja-test set is the page's, entry for entry", () => {
  const p = makePage({ console: "silent" }), P = setPalette();
  assert.ok(P.RGB.length > 51, "the set's colours joined");
  for (const n of ARRAYS) assert.deepEqual(P[n], JSON.parse(p.run(`JSON.stringify(${n})`)), n);
  assert.deepEqual(P.C, JSON.parse(p.run("JSON.stringify(C)")), "C");
  assert.equal(extendWithSet(P, PLACES.ts), false, "a second joining adds nothing");
  assert.notEqual(basePalette().RGB, basePalette().RGB, "each page holds its own arrays");
});

test("his #166 save's region painted from the modules alone equals the page's painting, pixel for pixel", () => {
  const p = makePage({ console: "silent" }); p.store[p.KEY] = SAVE; assert.equal(p.run("load()"), true);
  const S = p.run("S"), G = p.run("G");
  // what the Station holds: the save, the region's land, and the files it fetched (the walk art, the fog edge, the set)
  const P = setPalette(), read = walkReader(P.RGB, PLACES.ts, 51), pieces = new Map();
  for (const [name, f] of Object.entries(WALK_ART)) { if (!name.startsWith("map-tex-")) continue; const t = { p: new Int16Array(f.width * f.height).fill(-1), w: f.width, h: f.height }; assert.equal(read(name, f, t.p), true, name); pieces.set(name, t); }
  assert.ok(pieces.size >= 21, "the map's terrain tiles were read: " + pieces.size);
  const R = S.regions.find(r => r.id === S.here), passable = c => passableIn(G, c);
  const world = () => ({ rev: S.seen.rev, seed: S.seed, storm: S.exp && S.exp.storm, stormCovers: col => { const st = S.exp && S.exp.storm; return !!st && col + 1 > st.x && col < st.x + st.w; },
    land: G.land, ford: G.ford, passable, cellFog: c => fogState(S.seen, c, passable(c) && G.land[c] !== L.WATER && !!G.comp[c]), sec: sectorNow(S.regions[0].seed, R.slot),
    shore: () => ({ seed: S.regions[0].seed, slot: R.slot }), FOGV: { n: FOG_NOT_BEEN, b: FOG_BEEN }, fogEdge: fogEdgeRead(PROP_ART), mist: null, mistTile: OPEN_TILE, tile: n => pieces.get(n), pal: P, BAYER: BAYER4 });
  const pos = S.exp.pos, specs = { "the whole map": { X0: 0, Y0: 0, w: MW * 26, h: MH * 26, cs: 26 }, "the reach": { X0: (pos % MW) - 2, Y0: Math.floor(pos / MW) - 2, w: 360, h: 360, cs: 72 } };
  for (const [name, spec] of Object.entries(specs)) {
    const W = world(), L0 = landState(spec, W), mine = paintLand(landInputs(L0, W));
    const page = p.run(`(() => { const W = landWorld(), L0 = landState(${JSON.stringify(spec)}, W); return { key: L0.key, sec: !!L0.sec, u: paintLand(landInputs(L0, W)) }; })()`);
    assert.equal(page.sec, true, name + ": the page paints from the region's sector");
    assert.equal(L0.key, page.key, name + ": the same key");
    assert.equal(mine.length, page.u.length, name + ": the same size");
    let diff = 0; for (let i = 0; i < mine.length; i++) if (mine[i] !== page.u[i]) diff++;
    assert.equal(diff, 0, name + ": pixels that differ");
    assert.ok(new Set(mine).size > 8, name + ": a painting of land, not one flat colour (" + new Set(mine).size + " colours)");
  }
});
