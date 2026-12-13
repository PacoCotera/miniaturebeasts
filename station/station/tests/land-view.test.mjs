// Your land's view (land-build-2c): the page state `land`, its picture and its keys.   node --test station/station/tests/land-view.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { setFrames } from "../src/genome.mjs";
import * as S from "../src/state.mjs";
import { podsBuild } from "../src/views/pods-props.mjs";
import { landPicture } from "../src/land-picture.mjs";
import { setLandPatch, setLandCreatures, landPatch, LandPending } from "../src/land-files.mjs";
import { LAND_PATCHES, landPatchOf, landSeed, spotOf } from "../src/land.mjs";
import { ringStep, ringTap, mibisOf } from "../src/views/yourland-props.mjs";
import { bandOf, spreadOthers, figureAt, placeAt, overlaps } from "../src/land-stand.mjs";
import { landGain, landLight } from "../src/light-grade.mjs";
import { decodePNG } from "../../ui/png.mjs";
import { walkart_load } from "../../../src/store/walkart.mjs";
import { creatureart_load } from "../../../src/store/creatureart.mjs";
import { openLand, landIntent, followTick, closeHolds } from "../src/intents/land.mjs";
import { openLandNamer, intent as namerIntent } from "../src/intents/namer.mjs";
import { landWord, landNameOf } from "../src/land.mjs";
import { namerBuild, namerOf } from "../src/views/namer-props.mjs";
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
const build = (st, more = {}) => { const requests = []; const view = podsBuild({ st, ui: { view: "land", page: null, focus: { cur: null }, ...more }, settings, focus: null }, spec); return { view, requests: view.requests }; };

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

test("the whole view takes the clock's light (the field's grades); the ring and the label do not", () => {
  assert.equal(landLight("day"), null);
  assert.deepEqual(landLight("night"), { night: 1 });
  assert.deepEqual(landLight("dusk"), { dusk: 1 });
  assert.deepEqual(landLight("dawn"), { dawn: 1 });
  const { view } = build(world(11, ["S01", "S02"])), r = view.requests[0], art = { palette: walk.art.palette, frames: wild.art.frames };
  const ring = { x: 500, y: 300, rx: 30, ry: 10, colour: "white" }, at = (y) => (y * 1024 + 530) * 4;   // a ring pixel: (530, 300)
  const draw = (light) => landPicture({ ...r, ring, light }, landPatch(r.patch), art).rgba();
  const day = draw(null), night = draw({ night: 1 });
  const sum = (px) => { let total = 0; for (let i = 0; i < px.length; i += 4) total += px[i] + px[i + 1] + px[i + 2]; return total; };
  assert.ok(sum(night) < sum(day) * 0.6, "night is darker than day: " + sum(night) + " against " + sum(day));
  assert.deepEqual([...night.subarray(at(300), at(300) + 4)], [...day.subarray(at(300), at(300) + 4)], "the ring keeps its colour");
});

test("forty of two kinds open in well under a second", () => {
  const st = world(40, ["S01", "S02"]), t0 = performance.now(), { view } = build(st), r = view.requests[0];
  landPicture(r, landPatch(r.patch), { palette: walk.art.palette, frames: wild.art.frames }).rgba();
  const ms = performance.now() - t0; console.log(`# the land with forty mibis: ${ms.toFixed(0)} ms`); assert.ok(ms < 1000);
});

test("a patch not loaded is LandPending", () => { assert.throws(() => landPatch("0-0"), LandPending); });

test("the keys: ← returns to the Vivarium as it was", () => {
  const went = [], viv = { f: "rail.tucked", filter: "tucked", view: "wall", row0: 3, pick: null, prev: null };
  const h = { st: { mibis: [], landmark: "reeds" }, ui: { pods: { view: "nursery", page: 4 }, viv: { ...viv } }, goto: (s) => { went.push(s); if (s === "vivarium") Object.assign(h.ui.viv, { filter: "all", f: null, row0: 0 }); } };
  openLand(h); assert.deepEqual([h.ui.pods.view, h.ui.pods.page, went.at(-1)], ["land", null, "pods"]);
  landIntent(h, null, "back"); assert.deepEqual(went, ["pods", "vivarium"]); assert.deepEqual(h.ui.viv, viv, "the wall as it was left, the ring on the row"); assert.equal(h.ui.pods.view, "nursery");
});

test("the ring: the first mibi at first, the foot names her, ✓ words her, a finger area for every place, a count where places are shared", () => {
  const { view } = build(world(11, ["S01", "S02"])), req = view.requests[0];
  assert.ok(req.ring && req.label); assert.equal(view.areas.length, new Set(req.figures.map((f) => f.id)).size);
  assert.match(view.line.subject, /^\S+ · /, "the foot names her while no 'Not yet' was said");
  assert.equal(build(world(11, ["S01", "S02"]), { waits: true }).view.line.subject, "A patch waits to join", "after Not yet, with a patch waiting: the foot says so");
  assert.match(view.line.ok, /^See /); assert.deepEqual(view.areas[0].rect.slice(2), [44, 44]);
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

test("following her: ✓ opens the close view, she walks on standing ground, each place in its own painting, ← and a tap", () => {
  const st = world(11, ["S01", "S02"]), went = [], plays = [], pods = { view: "land", page: null, follow: null, landRing: null };
  const h = { st, specs: { pods: spec }, ui: { pods, viv: {} }, goto: (s) => went.push(s), play: (e) => plays.push(e) };
  landIntent(h, "rail.0", "confirm"); assert.ok(pods.follow, "✓ on the whole view opens the close view"); assert.deepEqual(went, []);
  const first = pods.follow.id, shot = () => { const v = podsBuild({ st, ui: pods, settings, focus: null }, spec);
  return { v, r: v.requests.find((q) => q.kind === "landview") }; };
  let { v, r } = shot(); assert.equal(r.place, pods.follow.cls);
  assert.match(v.page.scale.texts.at(-1).text, /^\S+, an? \w+, with you .*, (resting|wading)/); assert.equal(v.line.back, "Your land");
  const patch = landPatch(r.patch), tiles = new Set(), zone = spec.regions.page.land;
  let moved = false, changes = 0, was = r.place, seen = null;
  for (let i = 0; i < 400; i++) {
    followTick(h, 100); const f = pods.follow; if (f.moving) moved = true;
    const [x, y] = [Math.round(f.x), Math.round(f.y)]; tiles.add(patch.classes[y][x]);
    assert.ok("gprehs".includes(patch.classes[y][x]), "she stays on standing ground: " + patch.classes[y][x]);
    ({ v, r } = shot()); assert.equal(r.place, patch.classes[y][x], "the painting of the ground under her");
    if (r.place !== was) { changes++; was = r.place; } if (v.areas.length) seen = v.areas[0].id;
    const band = bandOf(zone, pods.follow.cls);
    for (const fig of r.figures) {
      const inside = fig.x >= band.left && fig.x <= band.right && fig.y >= band.back - zone.close.bob.px && fig.y <= band.front;
      assert.ok(inside, "every figure stands on the band");
      const half = ((fig.box[2] * fig.height) / fig.box[3]) / 2, { inset } = zone.close.band;
      assert.ok(fig.x - half >= inset.side, "the whole figure keeps clear of the left side");
      assert.ok(zone.rect[2] - (fig.x + half) >= inset.side, "the whole figure keeps clear of the right side");
    }
    for (const cls of "gprehs") {
      const b = bandOf(zone, cls), ringW = zone.close.ring.k * zone.close.figure.widest * zone.close.figure.front;
      const side = zone.close.band.inset.side;
      assert.ok(b.left - ringW >= side && zone.rect[2] - b.right - ringW >= side, "the band keeps the side inset");
      assert.ok(zone.close.line.plate.rect[1] - b.front >= zone.close.band.inset.plate, "the band keeps clear of the line plate");
    }
    const moving = pods.follow.moving, gap = zone.close.gap;
    const drawn = (fig) => ({ x: fig.x, y: fig.y, h: fig.height, w: (fig.box[2] * fig.height) / fig.box[3], her: fig.mibi === first });
    for (const [i, a] of r.figures.entries()) for (const b of r.figures.slice(i + 1)) {
      if (moving && (a.mibi === first || b.mibi === first)) continue;
      assert.ok(!overlaps(gap, drawn(a), drawn(b)), "drawn boxes overlap by no more than the share (she not at all, at rest)");
    }
  }
  assert.ok(moved, "she walked");
  assert.ok(changes === plays.filter((p) => p.kind === "dither").length, "a dither at each change of place");
  assert.match(v.page.scale.texts.at(-1).text, /(walking|resting|wading)/);
  assert.ok(seen, "another mibi stood in her place at some time"); landIntent(h, seen, "confirm");
  assert.equal(pods.follow.id, +seen.slice(5), "a tap follows that one");
  landIntent(h, null, "back"); assert.equal(pods.follow, null); assert.equal(pods.view, "land", "← is the whole view");
  const wholeRing = pods.landRing; landIntent(h, "rail.0", "confirm"); assert.equal(pods.follow.id, wholeRing);
});

test("the six painted places: each shipped file is the signed one shown at 1024 x 512 (places.json), one for each standing ground", () => {
  const list = JSON.parse(readFileSync(path.join(ui, "assets/land/places.json"), "utf8")).places;
  for (const letter of "gprehs") assert.ok(list[letter], "a painting for " + letter);
  for (const [letter, one] of Object.entries(list)) {
    const file = readFileSync(path.join(ui, `assets/land/place-${letter}.png`)), png = decodePNG(file);
    assert.equal(createHash("sha256").update(file).digest("hex"), one.shown, letter + " is the shown file as built");
    assert.deepEqual([png.width, png.height], [1024, 512]);
    const zone = spec.regions.page.land, bare = { size: zone.rect.slice(2), at: zone.at, ground: zone.ground, place: letter, figures: [] };
    const made = landPicture(bare, landPatch("7-26"), null, { placeOf: () => ({ w: 1024, h: 512, rgba: png.data }) }).rgba();
    const drawn = Buffer.from(made.subarray(zone.at[1] * 4096, (zone.at[1] + 512) * 4096));
    assert.ok(drawn.equals(Buffer.from(png.data)), letter + ": the picture drawn is the shown file, pixel for pixel");
  }
});

test("a place opens with no drawn box over another or over hers: 200 random places, up to five others; the label is the name only", () => {
  const zone = spec.regions.page.land, gap = zone.close.gap;
  let seed = 7; const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
  let pairs = 0, covering = 0, shown = 0;
  for (let round = 0; round < 200; round++) {
    const cls = "hgpsre"[round % 6], sx = 200 + Math.round(rand() * 600);
    const follow = { cls, depth: 0.2 + rand() * 0.6, ox: 10, oy: 10, sx, x: 10, y: 10 };
    const at = placeAt(zone, follow, 10, 10), her = figureAt(zone, cls, at.x, at.y, 0.8 + rand() * 0.6), count = 1 + Math.floor(rand() * 5);
    const asked = Array.from({ length: count }, (_, id) => ({
      id, tx: Math.round(rand() * 20), ty: Math.round(rand() * 20), ratio: 0.8 + rand() * 0.6,
    }));
    const found = spreadOthers(zone, follow, her, asked);
    shown += found.length;
    const all = [{ ...her, her: true }, ...found.map((one) => figureAt(zone, cls, one.x, one.y, one.ratio))];
    for (const [i, a] of all.entries()) for (const b of all.slice(i + 1)) {
      if (overlaps(gap, a, b)) pairs++;
      if ((a.her || b.her) && overlaps({ overlap: 0 }, a, b)) covering++;
    }
  }
  assert.equal(pairs, 0, "pairs over the share"); assert.equal(covering, 0, "figures covering her");
  assert.ok(shown > 500, "most are shown: " + shown);
});

test("the light on the close view: night deep blue 62 per cent and a quarter greyer, dusk warm 30 per cent, day none", () => {
  const grade = spec.regions.page.land.close.grade, night = landGain("night", grade), dusk = landGain("dusk", grade);
  assert.ok(Math.abs(night.mul[2] - (1 - 0.62 * (1 - 92 / 255))) < 1e-9 && night.mul[0] < night.mul[2], "night is bluer than it is red");
  assert.equal(night.desat, 0.25); assert.equal(dusk.desat, 0); assert.ok(dusk.mul[0] > dusk.mul[2], "dusk is warm");
  assert.equal(landGain("day", grade), null);
});

test("the close view: ▶ and ◀ follow the next and the previous mibi of the whole land, and the view holds the Station from rest", () => {
  const st = world(5), pods = { view: "land", page: null, follow: null, landRing: null };
  const h = { st, specs: { pods: spec }, ui: { pods, viv: {}, screen: "pods" }, goto: () => {}, play: () => {} };
  assert.equal(closeHolds(h), false, "the whole view does not hold");
  landIntent(h, "rail.0", "confirm"); assert.equal(closeHolds(h), true, "the close view holds");
  const patch = landPatchOf(landSeed(st)), all = mibisOf(st, patch, spec.regions.page.land);
  const start = pods.follow.id, right = ringStep(all, start, "right");
  if (right != null) { landIntent(h, null, "step:right"); assert.equal(pods.follow.id, right, "▶ follows the next one"); assert.equal(pods.landRing, right); landIntent(h, null, "step:left"); assert.equal(pods.follow.id, start, "◀ returns"); }
  else { const left = ringStep(all, start, "left"); assert.notEqual(left, null); landIntent(h, null, "step:left"); assert.equal(pods.follow.id, left); }
  h.ui.screen = "vivarium"; assert.equal(closeHolds(h), false);
});

// Naming your land (land-name-1)
const namerSpec = JSON.parse(readFileSync(path.join(ui, "specs/station/namer.json"), "utf8"));
const landHost = (st) => ({
  st, ui: { screen: "pods", pods: { view: "nursery" }, viv: {}, hab: {} },
  specs: { namer: namerSpec, frame: { regions: { plate: { showMs: 1 } } } },
  goto() {}, save() {}, at() {}, play() {}, motion: () => false,
});
test("the first opening with someone living there asks the name once; a land with nobody asks nothing", () => {
  const empty = landHost(S.freshSt("w1", 5, 1000));
  openLand(empty);
  assert.equal(empty.ui.pods.namer ?? null, null);
  assert.ok(!empty.st.landAsked);
  const h = landHost(world(2)); h.ui.viv = {}; openLand(h);
  assert.equal(h.ui.pods.namer.mode, "land"); assert.equal(h.ui.pods.namer.text, "Your land"); assert.ok(h.st.landAsked);
  h.ui.pods.namer = null; openLand(h); assert.equal(h.ui.pods.namer ?? null, null, "asked once, never again by itself");
});
test("✓ with a name keeps it; ✓ on the unchanged words keeps Your land; the name stands where the words do", () => {
  const h = landHost(world(2)); openLandNamer(h);
  namerIntent(h, "act.done", "confirm"); assert.equal(namerOf(h), null); assert.equal(landNameOf(h.st), null, "unchanged: still Your land");
  openLandNamer(h); const n = h.ui.pods.namer; n.text = "Hollow"; n.fs = "typed"; namerIntent(h, "act.done", "confirm");
  assert.equal(landNameOf(h.st), "Hollow"); assert.equal(namerOf(h), null);
  assert.equal(landWord(h.st, "She is on your land"), "She is on Hollow"); assert.equal(landWord(h.st, "Your land"), "Hollow");
  openLandNamer(h);
  assert.equal(h.ui.pods.namer.text, "Hollow", "a rename starts from the name");
  h.ui.pods.namer.text = "Your land";
  h.ui.pods.namer.fs = "typed";
  namerIntent(h, "act.done", "confirm");
  assert.equal(landNameOf(h.st), null, "Your land again");
  assert.equal(landWord(h.st, "She is on your land"), "She is on your land");
});
test("a refused name is not saved; the namer asks the land's name in its own line", () => {
  const st = world(2), h = landHost(st); openLandNamer(h); const n = h.ui.pods.namer; n.text = st.mibis[0].name; n.fs = "typed";
  namerIntent(h, "act.done", "confirm"); assert.ok(namerOf(h)); assert.equal(landNameOf(st), null);
  const nb = namerBuild({ st, mibi: null, ui: n }, namerSpec); assert.equal(nb.line.subject, namerSpec.strings.landContext);
});
test("new diary lines carry the name; old ones keep their words", () => {
  const st = world(1);
  S.seedAdults(st, "S01", 9, 2, settings);
  st.landName = "Hollow";
  const m = st.mibis.find((x) => !x.tucked);
  m.born = 1;
  S.tuckAway(st, { carried: [] }, m, Date.UTC(2026, 9, 30));
  const kinds = (x) => x.diary.filter((d) => d.kind === "tucked").map((d) => d.landName ?? null);
  assert.deepEqual(kinds(st.mibis[0]), [null]); assert.deepEqual(kinds(m), ["Hollow"]);
});
