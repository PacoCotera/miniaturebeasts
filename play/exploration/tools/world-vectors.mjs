// The literal cases and the synthetic catalogue for src/render/view.mjs and src/render/atlas.mjs, stored in tests/world-vectors.json: the view's cases
// (the place camera and coordinates), each input with its output, and the atlas on a fixed synthetic catalogue (stored in the file, so the vectors test the
// logic, not the art). Not a suite: CI runs tests/world.test.mjs, which checks the modules against the stored file.
//   node prototypes/exploration/tools/world-vectors.mjs     the file's content from ../src/render, JSON to stdout
import { fileURLToPath } from "node:url";

// src/render/view.mjs's cases: a `view` argument is viewOf's five arguments, a `box` is the module's named box; the output is captured.
export const VIEW_CASES = [
  { name: "viewOf", fn: "viewOf", args: [48, 0, 32, 450, 532] },
  { name: "camAt at spawn", fn: "camAt", args: [{ view: [48, 0, 32, 450, 532] }, 672, 1392] },
  { name: "visTiles at spawn", fn: "visTiles", args: [{ view: [48, 0, 32, 450, 532] }, { x: 471, y: 1004 }] },
  { name: "camAt one step right", fn: "camAt", args: [{ view: [48, 0, 32, 450, 532] }, 720, 1392] },
  { name: "camAt two steps right", fn: "camAt", args: [{ view: [48, 0, 32, 450, 532] }, 768, 1392] },
  { name: "camAt mid-place", fn: "camAt", args: [{ view: [48, 0, 32, 450, 532] }, 624, 720] },
  { name: "camAt top-left corner", fn: "camAt", args: [{ view: [48, 0, 32, 450, 532] }, 0, 0] },
  { name: "camAt bottom-right corner", fn: "camAt", args: [{ view: [48, 0, 32, 450, 532] }, 1296, 1488] },
  { name: "camAt at 32 (today's value)", fn: "camAt", args: [{ view: [32, 0, 32, 450, 532] }, 448, 928] },
  { name: "tileScr", fn: "tileScr", args: [{ view: [48, 0, 32, 450, 532] }, { x: 471, y: 1004 }, 14, 29] },
  { name: "scrTile", fn: "scrTile", args: [{ view: [48, 0, 32, 450, 532] }, { x: 471, y: 1004 }, 201, 420] },
  { name: "sprOff 48", fn: "sprOff", args: [48] },
  { name: "sprOff 32", fn: "sprOff", args: [32] },
  ...[[609, 298], [513, 586], [225, -134], [417, 538], [-111, 394], [465, 154]].map(([bx, by]) =>
    ({ name: "edgePoint to " + bx + "," + by, fn: "edgePoint", args: [{ box: "ON_SCREEN" }, 225, 298, bx, by] })),
  ...[[4, 5], [5, 0], [0, -6]].map(([dx, dy]) =>   // the pawn on tile (13, 15) with the camera at (423, 478): its centre at (225, 298)
    ({ name: "tileOnScreen " + dx + "," + dy, fn: "tileOnScreen", args: [{ view: [48, 0, 32, 450, 532] }, { x: 423, y: 478 }, 13 + dx, 15 + dy, { box: "ON_SCREEN" }] })),
  // the 48 px edge rules: a tile's quarters from its own bit and its 8-neighbour mask (nw 1, ne 2, sw 4, se 8), the dither of an eighth by its 9-bit mask (the FNV of
  // its 144 bytes, and of all 512 tables in order), the eighth grid of a tile shape (the FNV of its bytes), the 6 px storm step over the 4 × 4 Bayer cell for each
  // distance, the band's columns
  { name: "quarterFar", fn: "quarterFar", each: [[0, 0x00], [0, 0x01], [0, 0x05], [0, 0x15], [0, 0x55], [0, 0x41], [0, 0x11], [0, 0xff], [1, 0x00], [1, 0xff]] },
  ...[0x000, 0x100, 0x1ff, 0x0e0, 0x0c1, 0x002, 0x1fe].map(m => ({ name: "coverE " + m.toString(16), fn: "coverE", args: [m], digest: true })),
  { name: "coverE all 512", fn: "coverE", each: Array.from({ length: 512 }, (_, m) => [m]), digest: true },
  ...[["sight 4 at 14,16", { disc: [14, 16, 4] }], ["sight 6 at 14,16", { disc: [14, 16, 6] }], ["sight 4 at 1,1", { disc: [1, 1, 4] }], ["sight 6 at 1,1", { disc: [1, 1, 6] }],
    ["a Call of 11 at 3,3", { disc: [3, 3, 11] }], ["a corridor 1 wide", { band: [12, 1] }], ["a corridor 5 wide", { band: [12, 5] }], ["a lone tile", { band: [12, 1], rows: [10, 1] }]]
    .map(([n, shape]) => ({ name: "eighthGrid " + n, fn: "eighthGrid", shape, digest: true })),
  ...[0, 1, 2, 3, 4, 5, 6].map(d => ({ name: "stormStep d=" + d, fn: "stormStep", each: Array.from({ length: 16 }, (_, i) => [d, i & 3, i >> 2]) })),
  { name: "stormCols48 over the gap 2.75 to 0", fn: "stormCols48", each: Array.from({ length: 12 }, (_, i) => [20 * (3 - (11 - i) / 4)]) },
];
export function viewArgs(V, args) { return args.map(a => a && a.view ? V.viewOf(...a.view) : a && a.box ? V[a.box] : a); }
// A case's output: the call's value; `each` is a list of argument lists (booleans as 0 and 1); `digest` is the FNV of a byte array.
// A tile shape for eighthGrid on the 28 × 32 place: `disc` [cx, cy, r] is the near tiles with 4·d² ≤ (2r + 1)² (the sight rule); `band` [x, n] is n near columns from x,
// optionally only `rows` [y, m] rows from y; the rest is far.
export function shapeFar(shape, w = 28, h = 32) { const far = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let near;
    if (shape.disc) { const [cx, cy, r] = shape.disc; near = 4 * ((x - cx) ** 2 + (y - cy) ** 2) <= (2 * r + 1) ** 2; }
    else near = x >= shape.band[0] && x < shape.band[0] + shape.band[1] && (!shape.rows || (y >= shape.rows[0] && y < shape.rows[0] + shape.rows[1]));
    far[y * w + x] = near ? 0 : 1; }
  return far; }
export function viewOut(V, c) { if (c.shape) return fnv(Array.from(V.eighthGrid(shapeFar(c.shape), 28, 32)).join(","));
  const call = a => V[c.fn](...viewArgs(V, a));
  if (c.each && c.digest) return fnv(c.each.map(a => Array.from(call(a)).join(",")).join(";"));
  if (c.each) return c.each.map(a => { const r = call(a); return r === true ? 1 : r === false ? 0 : r; });
  const r = call(c.args); return c.digest ? fnv(Array.from(r).join(",")) : r; }
export function viewVectors(V) { return VIEW_CASES.map(c => ({ ...c, out: viewOut(V, c) })); }

// The synthetic catalogue: every list the layers read, with no corner-in and no shadow piece so the fallbacks run.
const SP = (name, kind, w, h, more = {}) => ({ name, status: "signed", kind, w, h, offset: [0, 0], ...more });
export function syntheticPieces() {
  const out = [];
  for (let i = 0; i < 4; i++) out.push(SP("t/lawn/" + i, "ground", 48, 48, { set: "lawn", variant: String(i) }));
  out.push(SP("t/sand/0", "ground", 48, 48, { set: "sand" }));
  for (let i = 0; i < 2; i++) out.push(SP("t/deep/" + i, "ground", 48, 48, { set: "deep", variant: String(i) }));
  for (const q of ["nw", "ne", "se", "sw"]) for (const st of ["fill", "edgeh", "edgev", "outer", "inner"]) for (const f of [1, 2]) out.push(SP("t/water/" + q + "-" + st + "-f" + f, "shore", 24, 24, { set: "water", quad: q, state: st, frame: f }));
  for (const q of ["nw", "ne", "se", "sw"]) for (const st of ["fill", "edgeh", "edgev", "edgev0", "outer", "outer0", "inner"]) out.push(SP("t/lip/" + q + "-" + st, "lip", 24, 24, { quad: q, state: st }));
  for (let i = 0; i < 3; i++) out.push(SP("t/face/w3/" + i, "face", 144, 96, { cells: [3, 2], variant: String(i) }));
  for (let i = 0; i < 2; i++) out.push(SP("t/face/w2/" + i, "face", 96, 96, { cells: [2, 2], variant: String(i) }));
  for (let i = 0; i < 2; i++) out.push(SP("t/face/w1/" + i, "face", 48, 96, { cells: [1, 2], variant: String(i) }));
  for (const sd of ["w", "e"]) for (let i = 0; i < 2; i++) out.push(SP("t/cap/" + sd + i, "cap", 48, 96, { cells: [1, 2], side: sd, variant: String(i) }));
  for (const [sd, w, ox] of [["e", 36, 0], ["w", 44, 4]]) {
    for (let i = 0; i < 3; i++) out.push(SP("t/side/" + sd + "/mid" + i, "side", w, 48, { side: sd, end: "none", offset: [ox, 0], variant: String(i) }));
    out.push(SP("t/side/" + sd + "/top", "side", w, 24, { side: sd, end: "top", offset: [ox, 0] }));
    out.push(SP("t/side/" + sd + "/foot", "side", w, 24, { side: sd, end: "foot", offset: [ox, 24] }));
    out.push(SP("t/side/" + sd + "/tail", "side", w, 96, { side: sd, end: "tail", offset: [ox, 0] }));
  }
  for (let i = 0; i < 2; i++) out.push(SP("t/stair/S" + i, "stair", 96, 96, { cells: [2, 2], facing: "S", variant: String(i) }));
  out.push(SP("t/stair/N", "stair", 96, 48, { cells: [2, 1], facing: "N" }), SP("t/stair/E", "stair", 96, 96, { cells: [2, 2], facing: "E" }), SP("t/stair/W", "stair", 96, 96, { cells: [2, 2], facing: "W" }));
  for (const [k, kind] of [["landing", "landing"], ["foot", "foot"], ["apron", "apron-top"]]) for (const part of [0, 1]) out.push(SP("t/" + k + "/" + "lr"[part], kind, 48, 48, { cells: [1, 1], part }));
  out.push(SP("t/prop/boulder-1", "prop", 33, 30, { type: "boulder" }), SP("t/prop/boulder-2", "prop", 43, 38, { type: "boulder" }));
  out.push(SP("t/prop/reeds-1", "prop", 54, 76, { type: "reeds" }), SP("t/prop/reeds-2", "prop", 56, 76, { type: "reeds" }));
  out.push(SP("t/prop/flowers-1", "prop", 43, 35, { type: "flowers" }), SP("t/prop/flowers-2", "prop", 46, 48, { type: "flowers" }));
  for (let i = 0; i < 2; i++) out.push(SP("t/decal/tall" + i, "decal", 12, 14, { set: "tall", variant: String(i) }));
  for (const [i, w, h] of [[0, 28, 35], [1, 19, 14], [2, 9, 7]]) out.push(SP("t/decal/grass/" + i, "decal", w, h, { set: "grass", variant: String(i) }));
  for (let i = 0; i < 2; i++) out.push(SP("t/rock/" + i, "material", 48, 48, { set: "rock", variant: String(i) }));
  for (const q of ["nw", "ne", "se", "sw"]) for (const r of [42, 60]) for (const f of [1, 2]) out.push(SP("t/macro/" + q + "-r" + r + "-f" + f, "shore-macro", 96, 96, { cells: [2, 2], quad: q, radius: r, frame: f }));
  for (const st of ["e", "s", "es", "c"]) out.push(SP("t/shadow/" + st, "shadow", 48, 48, { set: "cast", state: st }));
  for (const q of ["nw", "ne", "se", "sw"]) for (const st of ["fill", "edgeh", "edgev", "outer", "inner"]) out.push(SP("t/sandshore/" + q + "-" + st, "shore", 24, 24, { set: "sand", quad: q, state: st }));
  for (const q of ["nw", "ne", "se", "sw"]) for (const st of ["fill", "edgeh", "edgev", "outer", "inner"]) for (const f of [1, 2]) out.push(SP("t/watersand/" + q + "-" + st + "-f" + f, "shore", 24, 24, { set: "water-sand", quad: q, state: st, frame: f }));
  for (const q of ["nw", "ne", "se", "sw"]) for (const r of [42, 60]) for (const f of [1, 2]) out.push(SP("t/macrosand/" + q + "-r" + r + "-f" + f, "shore-macro", 96, 96, { cells: [2, 2], quad: q, radius: r, frame: f, set: "sand-margin" }));
  return out;
}
export const SYNTH_TONE = ["dark", "none", "light"];
// The digests captured before the shore macros, the face and water tones, the cast shadow, the reeds' stagger, generator 1's runs
// and the sand shore, kept checkable under the conditions they were
// captured with: the catalogue without its macro pieces, the old tone table, and those rules off.
export const NO_MACRO = { levelTone: ["none", "none", "light"], rules: { macros: false, faceTone: false, waterTone: false, shadow: false, reedStagger: false, g1Runs: false, sandShore: false, waterSand: false, darkShadow: false, grassDecals: false, sideShadow: false }, without: "shore-macro" };
export const fnv = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16).padStart(8, "0"); };
// The literal cases: quarter states by mask, the lawn variants' top-left 4 × 3, the FACE run split for lengths 1–9 with both caps,
// and the exact decode.
export const ATLAS_CASES = [
  ...[[1, false], [0x41, false], [0x80, false], [0x14, false], [0x14, true]].flatMap(([m, z]) => ["nw", "ne", "se", "sw"].map(q => ({ name: "lipState " + m + " " + q + (z ? " zero" : ""), fn: "lipState", args: [m, q, z] }))),
  ...[1, 0x41, 0x80, 0x14].flatMap(m => ["nw", "ne", "se", "sw"].map(q => ({ name: "shoreState " + m + " " + q, fn: "shoreState", args: [m, q] }))),
  ...[4, 3, 2].map(n => ({ name: "lawnVariants top-left 4×3, n " + n, fn: "lawnVariants", args: [{ key: "hand" }, 1, n], crop: [4, 3] })),
  ...[
    ["a 4×4 water square in a 6×6 lawn grid", 6, 6, [[1, 1, 4, 4, 5]]],
    ["a 2×2 pond", 4, 4, [[1, 1, 2, 2, 5]]],
    ["a 4×4 square touching the grid's border", 6, 6, [[0, 0, 4, 4, 5]]],
    ["a block with a stepping stone", 4, 4, [[1, 1, 2, 2, 5], [2, 2, 1, 1, 12]]],
    ["a block with deep water", 4, 4, [[1, 1, 2, 2, 5], [1, 1, 1, 1, 13]]],
  ].map(([name, w, h, rects]) => ({ name: "shoreMacros " + name, fn: "shoreMacros", args: [{ grid: [w, h, rects] }, w, h] })),
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map(len => ({ name: "faceRunSplit length " + len + " with both caps", fn: "faceRunSplit", args: [{ cat: true }, 7, "run", 0, len - 1, 2, 4] })),
  { name: "decodeExact one off-palette pixel", fn: "decodeExact", args: [[0, 0, 0, 255, 9, 9, 9, 255, 255, 0, 0, 255, 0, 0, 0, 0], 2, 2, [[0, 0, 0], [255, 0, 0]]] },
  { name: "decodeExact alpha 128", fn: "decodeExact", args: [[0, 0, 0, 128, 0, 0, 0, 255, 255, 0, 0, 255, 0, 0, 0, 0], 2, 2, [[0, 0, 0], [255, 0, 0]]] },
  { name: "decodeExact all exact", fn: "decodeExact", args: [[0, 0, 0, 255, 255, 0, 0, 255, 255, 0, 0, 255, 0, 0, 0, 0], 2, 2, [[0, 0, 0], [255, 0, 0]]] },
];
// A hand grid for the macro cases: lawn (0), with rects [x, y, w, h, code] laid over it in order.
const gridAt = ([w, h, rects]) => { const g = new Array(w * h).fill(0); for (const [x0, y0, rw, rh, code] of rects) for (let y = y0; y < y0 + rh; y++) for (let x = x0; x < x0 + rw; x++) g[y * w + x] = code; return (x, y) => g[y * w + x]; };
// A case's output, as the vectors store it: plain data, piece objects by name.
export function atlasCaseOut(A, cat, c) {
  const args = c.args.map(a => a && a.cat ? cat : a && a.grid ? gridAt(a.grid) : a), r = A[c.fn](...(c.fn === "decodeExact" ? [Uint8Array.from(args[0]), ...args.slice(1)] : args));
  if (c.fn === "lawnVariants") { const [w, h] = c.crop; return Array.from({ length: h }, (_, y) => r.slice(y * 28, y * 28 + w)); }
  if (c.fn === "faceRunSplit") return r.map(o => [o.x, o.piece.name, o.j]);
  if (c.fn === "decodeExact") return { px: [...r.px], bad: r.bad };
  return r;
}
// The art director's proof place (the drop's meadow-drop-place.py): its layout ('1' plateau, 'F' face, '.' lawn,
// 'w' water) and, for every '.' cell, the shadow state the script picks (its lines 50–57: raised is '1' or 'F'; s when the north cell
// is 'F'; c when only the north-west is raised), transcribed here.
export const PROOF_GRID = ["..................", "...1111111........", "..111111111....11.", "..111111111...111.", "..FF1111111...FFF.", "..FF1111111...FFF.",
  "....11111FF.......", "....FFFFF.........", "....FFFFF.....www.", "..........wwwwwww.", ".....ssss.wwwwwww.", ".....ssssswwwwwww."];
export function proofStates(grid) {
  const at = (r, c) => (r >= 0 && r < grid.length && c >= 0 && c < grid[0].length ? grid[r][c] : null), raised = (r, c) => at(r, c) === "1" || at(r, c) === "F", out = [];
  for (let r = 0; r < grid.length; r++) { let row = ""; for (let c = 0; c < grid[0].length; c++) {
    if (grid[r][c] !== ".") { row += " "; continue; } const e = raised(r, c - 1), s = at(r - 1, c) === "F";
    const st = e && s ? "es" : e ? "e" : s ? "s" : raised(r - 1, c - 1) ? "c" : null; row += st === null ? "-" : st === "es" ? "B" : st; } out.push(row); }
  return out;   // per cell: e, s, B (es), c, - (none), space (not a lawn cell)
}
export function atlasVectors(A) {
  const catalogue = syntheticPieces(), cat = A.catalogue(catalogue, SYNTH_TONE);
  const cases = ATLAS_CASES.map(c => ({ ...c, out: atlasCaseOut(A, cat, c) }));
  return { levelTone: SYNTH_TONE, catalogue, cases, noMacro: NO_MACRO, shadowGrid: { grid: PROOF_GRID, states: proofStates(PROOF_GRID) } };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const V = { ...(await import(new URL("../src/render/view.mjs", import.meta.url))), ...(await import(new URL("../src/render/edge.mjs", import.meta.url))) }, A = await import(new URL("../src/render/atlas.mjs", import.meta.url));
  const line = c => "  " + JSON.stringify(c), atlas = atlasVectors(A);
  process.stdout.write("{ \"format\": 1,\n  \"view\": [\n" + viewVectors(V).map(line).join(",\n") + "\n],\n  \"atlas\": { \"levelTone\": " + JSON.stringify(atlas.levelTone) + ",\n  \"catalogue\": [\n" +
    atlas.catalogue.map(line).join(",\n") + "\n],\n  \"cases\": [\n" + atlas.cases.map(line).join(",\n") + "\n],\n  \"shadowGrid\": " + JSON.stringify(atlas.shadowGrid) + ",\n  \"noMacro\": " + JSON.stringify(atlas.noMacro) + " } }\n");
}
