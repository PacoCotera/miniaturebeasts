// Your land's seed and where the tucked-away stand (land.mjs; land-build-2a).   node --test station/station/tests/land.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as S from "../src/state.mjs";
import { failures_of, ponds_of } from "../../../tools/land-patches/rules.mjs";
import { landSeed, landPatchOf, spotOf, LAND_PATCHES, HOME_PATCHES, LIKES, JOIN_ORDER } from "../src/land.mjs";
import { patchesOf, patchFor, joinFor, joinPatch, waitingKind, freePlaces } from "../src/land.mjs";
import { LANDMARKS, landmarkOf, landmarkWaiting, setLandmark, standingPatch } from "../src/land.mjs";
import { createHash } from "node:crypto";

const here = path.dirname(fileURLToPath(import.meta.url)), dir = path.resolve(here, "../../ui/assets/land");
const patch = (id) => JSON.parse(readFileSync(path.join(dir, `land-${id}.json`), "utf8"));

test("the land's seed is made with the save, kept, and given to an older save once", () => {
  const st = S.freshSt("w1", 0, 1000);
  assert.equal(typeof st.landSeed, "number");
  assert.equal(landSeed(st), st.landSeed);
  const old = S.freshSt("w1", 0, 1000); delete old.landSeed;
  assert.equal(landSeed(old), st.landSeed, "the same formula, so a save made before gets what a new one would");
  assert.equal(landSeed(old), old.landSeed, "kept");
  assert.notEqual(landSeed(S.freshSt("w2", 0, 1000)), st.landSeed);
});

test("the seed picks one of the eight shipped patches, each with its picture and a 48 x 28 class grid", () => {
  assert.equal(LAND_PATCHES.length, 8);
  for (const id of LAND_PATCHES) {
    const p = patch(id);
    assert.deepEqual(p.tiles, [48, 28]); assert.equal(p.classes.length, 28);
    assert.ok(p.classes.every((r) => r.length === 48 && /^[gprxwesdh]+$/.test(r)));
    assert.ok(readFileSync(path.join(dir, `land-${id}.png`)).length > 1000);
  }
  assert.deepEqual([0, 1, 7, 8, 15].map((s) => landPatchOf(s)), ["7-26", "1-75", "6-199", "7-26", "6-199"]);
});

test("the patches keep the rules a count can say: the five chosen in land-build-2b pass them, two or more have a pond", () => {
  const kept = ["7-26", "3-289", "2-222"];   // kept by art and design's verdict, whatever the count says
  for (const id of LAND_PATCHES.filter((one) => !kept.includes(one))) assert.deepEqual(failures_of(patch(id).classes), [], id);
  assert.ok(LAND_PATCHES.filter((id) => ponds_of(patch(id).classes) > 0).length >= 2);
});

test("where she stands: stable, on a tile she can stand on, never two on one tile until crowded, Loika by her liking", () => {
  for (const id of LAND_PATCHES) {
    const p = patch(id), taken = new Set(), spots = [];
    for (let i = 0; i < 40; i++) {
      const sp = ["S01", "S02", "S03", "S07"][i % 4], gs = 1000 + i * 7919, a = spotOf(p, sp, gs, taken), b = spotOf(p, sp, gs, taken);
      assert.deepEqual(a, b, "stable");
      assert.ok(a && "gprestdh".includes(p.classes[a.y][a.x]) && a.c === p.classes[a.y][a.x], "never blocked, never deep water");
      assert.ok(a.x >= 2 && a.y >= 2 && a.x < 46 && a.y < 26, "two tiles clear of the patch's edge");
      if (a.c === "s") assert.ok([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => "gpreh".includes(p.classes[a.y + dy][a.x + dx])), "in the shallows only beside land");
      assert.equal(a.shared, false, "40 on a 48 x 28 patch: nobody has to share");
      assert.equal(taken.has(a.x + "," + a.y), false, "not on a taken tile");
      taken.add(a.x + "," + a.y); spots.push(a);
    }
    const loikas = spots.filter((_, i) => i % 4 === 0).map((s) => s.c);
    const liked = loikas.filter((c) => LIKES.S01.slice(0, 3).includes(c)).length;
    assert.ok(liked > loikas.length / 2, `${id}: most Loikas on reeds, water or shore (${loikas.join("")})`);
  }
  // a patch with one standing tile (two in from the edge) is crowded at once: she shares it
  const one = { classes: Array.from({ length: 28 }, (_, y) => (y === 5 ? "x".repeat(5) + "g" + "x".repeat(42) : "x".repeat(48))) };
  const first = spotOf(one, "S01", 5, new Set()), second = spotOf(one, "S01", 6, new Set([first.x + "," + first.y]));
  assert.equal(first.shared, false); assert.equal(second.shared, true); assert.deepEqual([second.x, second.y], [first.x, first.y]);
});

test("a second patch joins for a kind that comes home: one patch a kind, the first never offered, an older save has one patch", () => {
  const st = S.freshSt("w1", 0, 1000), first = landPatchOf(landSeed(st));
  assert.deepEqual(patchesOf(st).map((one) => one.id), [first], "an older save: the one patch");
  assert.equal(joinFor(st, "S01"), null, "the first patch's own kind never brings one");
  assert.equal(waitingKind(st, ["S01"]), null); assert.equal(waitingKind(st, ["S01", "S03", "S02"]), "S03");
  for (const kind of Object.keys(JOIN_ORDER)) {
    const id = joinFor(st, kind);
    const shipped = [...LAND_PATCHES, ...HOME_PATCHES];
    assert.ok(id && id !== first && shipped.includes(id), kind + " joins a shipped patch that is not on the land");
  }
  const id = joinPatch(st, "S03", [0, -1]);
  assert.equal(patchFor(st, "S03"), id); assert.equal(patchFor(st, "S01"), first); assert.equal(patchFor(st, "S02"), first);
  assert.equal(joinFor(st, "S03"), null, "joined for good: nothing more to offer for it"); assert.equal(joinPatch(st, "S03"), null);
  assert.ok(joinFor(st, "S07") !== id, "a patch already on the land does not join again");
});

test("a joining patch picks one of three places: east, north, west of the first, then beside the others; its place is kept", () => {
  const st = S.freshSt("w1", 0, 1000), first = landPatchOf(landSeed(st));
  assert.deepEqual(freePlaces(st).map((one) => [one.cell, one.side, one.by]),
    [[[1, 0], "east", first], [[0, -1], "north", first], [[-1, 0], "west", first]]);
  const id = joinPatch(st, "S03", [0, -1]);
  assert.deepEqual(patchesOf(st).map((one) => one.cell), [[0, 0], [0, -1]]);
  assert.deepEqual(freePlaces(st).map((one) => one.cell), [[1, 0], [-1, 0], [0, 1]], "the first patch's free sides first, in order");
  joinPatch(st, "S02", [1, 0]);
  const places = freePlaces(st);
  assert.deepEqual(places.map((one) => [one.cell, one.by]), [[[-1, 0], first], [[0, 1], first], [[1, -1], id]],
    "then the free places beside the others, nearest first");
  assert.deepEqual(places.map((one) => one.side), ["west", "south", "east"]);
  const old = S.freshSt("w1", 0, 1000); old.patches = [{ id: "4-7", kind: "S02" }, { id: "3-190", kind: "S03" }];
  assert.deepEqual(patchesOf(old).map((one) => one.cell), [[0, 0], [1, 0], [2, 0]],
    "a patch joined before places sits in the row to the east");
});

test("a landmark for each joined home ground: pieces as signed, asked for the oldest patch without one, saved on it, its tiles blocked", () => {
  const signed = {
    "willow-big": "1a816efa5694", "drowned-snag": "b8dfee0372a3", "river-rock-islet": "6de406322a27", "standing-stone-tall": "5e0677ffe009",
    "cairn-tall": "b44538d2797d", "pine-great": "0f774b180de3", "rock-arch-big": "bd62b6aa208e",
    "hollow-tree": "c74d01bd8f6c", "reed-bank": "e73f8d479cf6",
  };
  assert.deepEqual(Object.keys(LANDMARKS), ["4-7", "3-190", "2-11", ...LAND_PATCHES.slice().sort()], "the home grounds and the eight meadow patches have pieces");
  for (const ones of Object.values(LANDMARKS)) for (const one of ones) {
    const file = readFileSync(path.join(dir, "landmarks", one.file + ".png"));
    assert.equal(createHash("sha256").update(file).digest("hex").slice(0, 12), signed[one.file], one.id + " is the signed file, byte for byte");
  }
  assert.deepEqual(LANDMARKS["3-190"].map((one) => one.tile), [[12, 5], [12, 5], [12, 5]], "the rock field's three stand at one tile");
  assert.deepEqual(LANDMARKS["2-11"].map((one) => one.tile), [[44, 18], [44, 18], [44, 18]], "the fells' three stand at one tile");
  assert.deepEqual(LANDMARKS["4-7"][2].tile, [5, 14], "the islet stands in open water");
  for (const id of LAND_PATCHES) assert.deepEqual(LANDMARKS[id].map((one) => one.id), ["hollow", "reeds", "waystone"], id + ": a hollow tree, a reed bank, a waystone");
  const st = S.freshSt("w1", 0, 1000);
  const first = landPatchOf(landSeed(st));
  assert.equal(landmarkWaiting(st), first, "the first patch asks (it never joins: its pick is kept on the land)");
  setLandmark(st, first, LANDMARKS[first][1]);
  assert.equal(landmarkWaiting(st), null); assert.equal(landmarkOf(st, first).id, "reeds"); assert.equal(st.landmark, "reeds");
  joinPatch(st, "S03", [0, -1]); assert.equal(landmarkWaiting(st), "3-190", "the rock field asks once it joins");
  setLandmark(st, "3-190", LANDMARKS["3-190"][0]); assert.equal(landmarkWaiting(st), null);
  st.patches = [{ id: "4-7", kind: "S02" }, ...st.patches];   // a riverbank that joined before landmarks, the oldest
  assert.equal(landmarkWaiting(st), "4-7");
  const snag = LANDMARKS["4-7"][1];
  setLandmark(st, "4-7", snag);
  assert.equal(landmarkWaiting(st), null); assert.equal(landmarkOf(st, "4-7").id, "snag");
  assert.deepEqual(patchesOf(st)[1].cell, [1, 0], "the patch keeps its place beside it");
  for (const [id, ones] of Object.entries(LANDMARKS)) for (const mark of ones) {
    const grid = patch(id).classes, [column, row] = mark.tile, tiles = Array.from({ length: 2 * mark.foot + 1 }, (_, at) => column - mark.foot + at);
    const own = LAND_PATCHES.includes(id) ? { ...st, landSeed: LAND_PATCHES.indexOf(id), landmark: mark.id, patches: [] }
      : { ...st, patches: [{ id, kind: "S02", landmark: mark.id }] }, blocked = standingPatch(own, id, { classes: grid }).classes;
    assert.deepEqual([...blocked[row]].flatMap((letter, at) => (letter === "x" && grid[row][at] !== "x" ? [at] : [])).filter((at) => tiles.includes(at)),
      tiles.filter((at) => grid[row][at] !== "x"), id + " " + mark.id + ": its tile and the tiles its foot covers are blocked");
    for (const species of ["S01", "S02", "S03"]) for (let seed = 0; seed < 60; seed++) {
      const taken = new Set(), spot = spotOf({ classes: blocked }, species, seed * 7919, taken);
      assert.ok(!(spot.y === row && tiles.includes(spot.x)), id + " " + mark.id + ": nobody stands inside it");
    }
  }
});

test("the Wickle and the Tuliko have their own likes, in the editor's order (no fall through to the Loika)", () => {
  assert.deepEqual(LIKES.S17, ["e", "p", "g", "h"], "Wickle: reeds, path, grass, shore");
  assert.deepEqual(LIKES.S20, ["p", "h", "r", "g"], "Tuliko: path, shore, rock, grass");
});
