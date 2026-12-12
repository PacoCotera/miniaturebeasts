// The close view with a picture not loaded yet (MasterPending): it never stops the view, the others come in when it is.   node --test station/station/tests/land-pending.test.mjs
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
import { ringAround, mibisOf } from "../src/views/yourland-props.mjs";
import { bandOf, spreadOthers, figureAt, placeAt, overlaps } from "../src/land-stand.mjs";
import { landGain } from "../src/light-grade.mjs";
import { decodePNG } from "../../ui/png.mjs";
import { walkart_load } from "../../../src/store/walkart.mjs";
import { creatureart_load } from "../../../src/store/creatureart.mjs";
import { landIntent, followTick } from "../src/intents/land.mjs";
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
import { registerPending, placeMaster, MasterPending } from "../../ui/assets.mjs";

function world(n, kinds, seed = 5) {
  const st = S.freshSt("w1", seed, 1000); S.normalize(st); st.rooms = 8; st.firstMibi = false;
  kinds.forEach((k, i) => S.seedAdults(st, k, 7 + i, Math.ceil((n + 1) / kinds.length), settings));
  st.mibis.slice(0, n).forEach((m) => { m.born = 1; S.tuckAway(st, { carried: [] }, m, Date.UTC(2026, 9, 29)); });
  return st;
}
const station = (st) => ({ st, settings, specs: { pods: spec }, ui: { pods: { view: "land", page: null, follow: null, landRing: null }, viv: {}, screen: "pods" }, goto: () => {}, play: () => {} });
const zone = spec.regions.page.land;

test("ringAround: ▶ alone reaches every mibi of the land and comes back to the first, ◀ alone the same the other way", () => {
  const all = mibisOf(world(7, ["S01", "S03", "S02"]), landPatchOf(landSeed(world(7, ["S01", "S03", "S02"]))), zone);
  assert.equal(all.length, 7);
  for (const dir of ["right", "left"]) {
    const seen = new Set([all[0].id]); let at = all[0].id;
    for (let i = 0; i < all.length; i++) { at = ringAround(all, at, dir); seen.add(at); }
    assert.equal(seen.size, all.length, dir + " reaches all"); assert.equal(at, all[0].id, dir + " comes round to where it began");
  }
  const left = [...all].sort((a, b) => a.x - b.x || a.y - b.y || a.id - b.id);
  assert.equal(ringAround(all, left[left.length - 1].id, "right"), left[0].id, "after the last, the first");
  assert.equal(ringAround(all, left[0].id, "left"), left[left.length - 1].id, "before the first, the last");
});

test("a mibi whose picture is not loaded yet is left out of the close view, the throw reaches the loop, and she comes in when it is", () => {
  // a land where a mibi of one kind has another kind of mibi near her on the same ground
  let st, first, all; const near = (a, b) => a.where === b.where && a.species !== b.species && Math.hypot(...a.tile.split(",").map((v, i) => v - b.tile.split(",")[i])) <= zone.close.near;
  for (let seed = 1; seed < 300 && !first; seed++) { st = world(10, ["S01", "S03", "S02"], seed); all = mibisOf(st, landPatchOf(landSeed(st)), zone); first = all.find((a) => all.some((b) => near(a, b))); }
  assert.ok(first, "a land with company was found");
  const h = station(st), pods = h.ui.pods, mine = first.species, pending = [...new Set(all.filter((b) => near(first, b)).map((b) => b.species))];
  const ids = [];
  for (const k of pending) for (const ms of ["adult", "juvenile"]) { const id = `mibi-${ms}-${k}-304x312`; ids.push([id, ms, k]); registerPending({ id, w: 304, h: 312, file: `${id}.png`, hash: "x" }); }
  pods.landRing = first.id; landIntent(h, null, "confirm");
  assert.equal(pods.follow.id, first.id, "the close view opened on her");
  assert.ok(pods.follow.waiting instanceof MasterPending, "the others wait for their pictures");
  assert.deepEqual(pods.follow.others, [], "none is drawn yet");
  assert.throws(() => followTick(h, 40), MasterPending);   // what core.mjs tick hands to holdMaster, which fetches the file; it does not kill the frame
  assert.throws(() => followTick(h, 40), MasterPending, "and is asked again next frame");
  const pic = { w: 304, h: 312, rgba: () => { const a = new Uint8Array(304 * 312 * 4); for (let y = 100; y < 300; y++) for (let x = 100; x < 200; x++) a[(y * 304 + x) * 4 + 3] = 255; return a; } };
  for (const [id] of ids) placeMaster({ id, w: 304, h: 312, file: `${id}.png`, hash: "x" }, pic);
  followTick(h, 40);
  assert.equal(pods.follow.waiting, null, "the pictures are in: no wait");
  assert.ok(pods.follow.others.length > 0, "the other mibi come into view");
});
