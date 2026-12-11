// Your land's view (land-build-2c): the page state `land`, its picture and its keys.   node --test station/station/tests/land-view.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setFrames } from "../src/genome.mjs";
import * as S from "../src/state.mjs";
import { podsBuild } from "../src/views/pods-props.mjs";
import { landPicture } from "../src/land-picture.mjs";
import { setLandPatch, setLandCreatures, landPatch, LandPending } from "../src/land-files.mjs";
import { LAND_PATCHES, landPatchOf, landSeed, spotOf } from "../src/land.mjs";
import { ringStep, ringTap } from "../src/views/yourland-props.mjs";
import { decodePNG } from "../../ui/png.mjs";
import { walkart_load } from "../../../src/store/walkart.mjs";
import { creatureart_load } from "../../../src/store/creatureart.mjs";
import { openLand, landIntent } from "../src/intents/land.mjs";
S.useNameList("en-short-1");

const here = path.dirname(fileURLToPath(import.meta.url)), ui = path.resolve(here, "../../ui"), root = path.resolve(here, "../../..");
setFrames(readdirSync(path.join(ui, "../species/frames/language")).filter((f) => f.startsWith("species-")).map((f) => JSON.parse(readFileSync(path.join(ui, "../species/frames/language", f), "utf8"))));
const spec = JSON.parse(readFileSync(path.join(ui, "specs/station/pods.json"), "utf8")), settings = { ...S.DEFAULT_SETTINGS, economy: "decided" };
const walk = walkart_load(new Uint8Array(readFileSync(path.join(root, "baked/pack/walk.pack"))));
const wild = creatureart_load(new Uint8Array(readFileSync(path.join(root, "baked/pack/creature.pack"))), walk.art.palette);
setLandCreatures({ palette: walk.art.palette, frames: wild.art.frames, rows: wild.art.rows });
for (const id of LAND_PATCHES) {
  const png = decodePNG(readFileSync(path.join(ui, `assets/land/land-${id}.png`)));
  setLandPatch(id, { ...JSON.parse(readFileSync(path.join(ui, `assets/land/land-${id}.json`), "utf8")), w: png.width, h: png.height, rgba: png.data });
}

// a Station with n mibis tucked away, the kinds in turn
function world(n, kinds = ["S01"]) {
  const st = S.freshSt("w1", 5, 1000); S.normalize(st); st.rooms = 8; st.firstMibi = false;
  kinds.forEach((k, i) => S.seedAdults(st, k, 7 + i, Math.ceil((n + 1) / kinds.length), settings));
  st.mibis.slice(0, n).forEach((m) => { m.born = 1; S.tuckAway(st, { carried: [] }, m, Date.UTC(2026, 9, 29)); });
  return st;
}
const build = (st) => { const requests = []; const view = podsBuild({ st, ui: { view: "land", page: null, focus: { cur: null } }, settings, focus: null }, spec); return { view, requests: view.requests }; };

test("the page state land: the stage is the landview picture, the foot names the ringed one", () => {
  const { view } = build(world(11, ["S01", "S02"])), req = view.requests.find((r) => r.kind === "landview");
  assert.equal(view.page.stage, req.id); assert.deepEqual(req.size, [1024, 552]); assert.equal(req.figures.length, 11); assert.equal(req.plate, null);
  assert.equal(view.line.back, "Vivarium"); assert.match(view.line.ok, /^See /); assert.ok(view.page.scale.texts.length >= 1);
});

test("nobody tucked away: the bare patch and the one line", () => {
  const { view } = build(world(0)), req = view.requests.find((r) => r.kind === "landview");
  assert.equal(req.figures.length, 0); assert.ok(req.plate);
  assert.deepEqual(view.page.scale.texts.map((t) => t.text), ["Nobody lives here yet."]); assert.equal(view.line.ok, null);
});

test("every figure stands inside the patch, one frame of her kind, the same every time", () => {
  const st = world(40, ["S01", "S02"]), a = build(st).view.requests[0], b = build(st).view.requests[0];
  assert.deepEqual(a.figures, b.figures); assert.equal(a.id, b.id); assert.equal(a.figures.length, 40);
  for (const f of a.figures) { assert.ok(f.x > 0 && f.x < 1024 && f.y > 40 && f.y < 552, JSON.stringify(f)); assert.ok(Number.isInteger(f.frame)); }
});

test("the picture: opaque, the patch under it, a nearer figure over a farther one", () => {
  const { view } = build(world(11, ["S01", "S02"])), r = view.requests[0], p = landPicture(r, landPatch(r.patch), { palette: walk.art.palette, frames: wild.art.frames }), px = p.rgba();
  assert.deepEqual([p.w, p.h], [1024, 552]); for (let i = 3; i < px.length; i += 4 * 1009) assert.equal(px[i], 255);
  const bare = landPicture({ ...r, figures: [] }, landPatch(r.patch), { palette: walk.art.palette, frames: wild.art.frames }).rgba();
  let changed = 0; for (let i = 0; i < px.length; i += 4) if (px[i] !== bare[i] || px[i + 1] !== bare[i + 1]) changed++;
  assert.ok(changed > 11 * 100, "eleven figures drew " + changed + " pixels");
  const two = [{ frame: r.figures[0].frame, x: 300, y: 300, flip: false }, { frame: r.figures[1].frame, x: 300, y: 310, flip: false }];
  const order = (list) => landPicture({ ...r, figures: list }, landPatch(r.patch), { palette: walk.art.palette, frames: wild.art.frames }).rgba();
  assert.deepEqual(order(two), order([two[1], two[0]]), "drawn back to front whatever the order given");
});

test("forty of two kinds open in well under a second", () => {
  const st = world(40, ["S01", "S02"]), t0 = performance.now(), { view } = build(st), r = view.requests[0];
  landPicture(r, landPatch(r.patch), { palette: walk.art.palette, frames: wild.art.frames }).rgba();
  const ms = performance.now() - t0; console.log(`# the land with forty mibis: ${ms.toFixed(0)} ms`); assert.ok(ms < 1000);
});

test("a patch not loaded is LandPending", () => { assert.throws(() => landPatch("0-0"), LandPending); });

test("the keys: ← returns to the Vivarium as it was", () => {
  const went = [], viv = { f: "rail.tucked", filter: "tucked", view: "wall", row0: 3, pick: null, prev: null };
  const h = { ui: { pods: { view: "nursery", page: 4 }, viv: { ...viv } }, goto: (s) => { went.push(s); if (s === "vivarium") Object.assign(h.ui.viv, { filter: "all", f: null, row0: 0 }); } };
  openLand(h); assert.deepEqual([h.ui.pods.view, h.ui.pods.page, went.at(-1)], ["land", null, "pods"]);
  landIntent(h, null, "back"); assert.deepEqual(went, ["pods", "vivarium"]); assert.deepEqual(h.ui.viv, viv, "the wall as it was left, the ring on the row"); assert.equal(h.ui.pods.view, "nursery");
});

test("the ring: the first mibi at first, the foot names her, ✓ words her, a finger area for every place, a count where places are shared", () => {
  const { view } = build(world(11, ["S01", "S02"])), req = view.requests[0];
  assert.ok(req.ring && req.label); assert.equal(view.areas.length, new Set(req.figures.map((f) => f.id)).size);
  assert.match(view.line.subject, /^\S+ · /); assert.match(view.line.ok, /^See /); assert.deepEqual(view.areas[0].rect.slice(2), [44, 44]);
  const crowd = build(world(40, ["S01", "S02"])).view.requests[0], places = new Set(crowd.figures.map((f) => f.x + "," + f.y));
  assert.equal(places.size, crowd.figures.length, "one figure a place");
});

test("no two mibis on one tile while a standing tile is free, and a place in water is on its first tile from the bank", () => {
  for (const id of LAND_PATCHES) {
    const patch = landPatch(id), taken = new Set(), shape = patch.classes;
    for (let i = 0; i < 200; i++) {
      const spot = spotOf(patch, ["S01", "S02", "S03", "S07"][i % 4], (Math.imul(i + 1, 2654435761) >>> 0), taken);
      assert.ok(!spot.shared, id + " " + i + " shared while tiles were free"); taken.add(spot.x + "," + spot.y);
      if (spot.c === "s") assert.ok([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => "gprh".includes(shape[spot.y + dy][spot.x + dx])), id + " mid-water");
    }
  }
});

test("the pad moves the ring to the nearest mibi that way; a tap on a shared place rings the next one there", () => {
  const mibis = [{ id: 1, tile: "a", x: 100, y: 100 }, { id: 2, tile: "b", x: 200, y: 100 }, { id: 3, tile: "c", x: 100, y: 200 }, { id: 4, tile: "c", x: 100, y: 200 }];
  assert.equal(ringStep(mibis, 1, "right"), 2); assert.equal(ringStep(mibis, 1, "down"), 3); assert.equal(ringStep(mibis, 1, "left"), null);
  assert.equal(ringTap(mibis, 3, 3), 4); assert.equal(ringTap(mibis, 4, 3), 3); assert.equal(ringTap(mibis, 1, 4), 3);
});
