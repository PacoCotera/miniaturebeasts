// The nursery's cassettes shelf and a cassette's page (cassettes-shelf-1): the rows after the pod rows, one list for the ring and the drag, the page's reading of what it carries.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setFrames } from "../src/genome.mjs";
import { withSeals } from "./fixtures/sealed.mjs";
import * as S from "../src/state.mjs";
import { makeCassette } from "../../species/framework/cassette.mjs";
import { cassetteRows } from "../src/cassette-shelf.mjs";
import { dims, slots, firstFor, maxFirst } from "../src/shelf-layout.mjs";
import { podsBuild } from "../src/views/pods-props.mjs";

const here = path.dirname(fileURLToPath(import.meta.url)), fdir = path.resolve(here, "../../species/frames/language");
const frames = withSeals(readdirSync(fdir).filter((f) => f.startsWith("species-")).map((f) => JSON.parse(readFileSync(path.join(fdir, f), "utf8"))));
setFrames(frames);
const spec = JSON.parse(readFileSync(path.resolve(here, "../../ui/specs/station/pods.json"), "utf8")), Sh = spec.regions.page.nursery.shelf;
const frame = frames.find((f) => f.species.id === "S01");
const row = (no, name, looks, words) => ({ no, seed: 7, owner: 3 + no, name, words, cassette: makeCassette(frame, looks).cassette });

function world(n = 2) {
  const st = S.newStation("w1", 0, 1000); S.normalize(st);
  S.keepCassettes(st, { cassettes: [row(0, "Hazel", { "appearance.marking-layout": "patches", "appearance.body-value": "light" }, ["markings: patches", "shade: light"]), row(1, "Rue", { "appearance.body-hue": "high" }, ["tint: yellower"])].slice(0, n) });
  return st;
}
const build = (st, ui) => podsBuild({ st, settings: S.DEFAULT_SETTINGS, ui: { view: "nursery", ...ui }, now: Date.now(), focus: null }, spec);

test("each waiting cassette is a row with its owner, what it carries in the kind's words, and no row with none", () => {
  const rows = cassetteRows(world());
  assert.deepEqual(rows.map((r) => [r.owner, r.carries]), [["Hazel", "patches, light shade"], ["Rue", "yellower tint"]]);
  assert.deepEqual(cassetteRows(world(0)), []);
});

test("the list: the heading takes 36 above the first cassette row, rows stay 48 tall and 8 apart, and the drag keeps whole rows", () => {
  const d = dims(Sh, 4, 2), at = slots(d, 0);
  assert.deepEqual(at.map((s) => s.i), [0, 1, 2, 3, 4, 5]);
  assert.deepEqual(at.map((s) => s.y), [82, 138, 194, 250, 342, 398], "the rows on the pods' pitch; the heading's 36 above the first cassette");
  assert.deepEqual(at.filter((s) => s.head).map((s) => s.i), [4]);
  const many = dims(Sh, 10, 3), last = maxFirst(many);
  assert.equal(slots(many, last).at(-1).i, 12, "dragged to the end, the last cassette is in view");
  assert.ok(slots(many, 0).length <= 8 && slots(many, 7).some((s) => s.head), "the heading scrolls in with its first row");
  assert.equal(firstFor(many, { z: "shelf", i: 12 }, 0), last, "the ring on the last row brings it into view");
  assert.equal(firstFor(dims(Sh, 3, 0), { z: "shelf", i: 2 }, 0), 0, "with no cassette the shelf is as it was");
});

test("the shelf draws the block under the pods, with no block when none waits; the ring walks on into it", () => {
  const st = world(), withIt = build(st, { ring: { z: "shelf", i: 2 } }), none = build(world(0), {});
  const pic = withIt.requests.find((r) => r.kind === "nursery"), texts = withIt.page.scale.texts.map((t) => t.text);
  assert.equal(pic.cassettes.length, 2); assert.equal(pic.cassettes[1].ring, true);
  assert.ok(texts.includes("Cassettes") && texts.includes("carries: patches, light shade") && texts.includes("Rue's cassette"), texts.join("|"));
  assert.equal(none.requests.find((r) => r.kind === "nursery").cassettes.length, 0);
  assert.ok(!none.page.scale.texts.some((t) => t.text === "Cassettes"));
});

test("a cassette's page says where it was found, what it carries on the kind's bar and cards, and goes back when it has left", () => {
  const st = world(), page = build(st, { view: "cassette", cassetteKey: "cassette:7:0" }), req = page.requests.find((r) => r.kind === "cassettepage");
  const texts = page.page.scale.texts.map((t) => t.text);
  assert.ok(texts.includes("A cassette") && texts.includes("WHAT IT CARRIES") && texts.includes("Shade") && texts.includes("Markings"), texts.join("|"));
  assert.equal(req.bars.length, 1); assert.ok(req.bars[0].mark.cx > req.bars[0].x + req.bars[0].w * 0.8, "light shade: the mark is at the light end");
  assert.equal(req.cards.length, 6); assert.deepEqual(req.cards.filter((c) => c.carried).length, 1);
  assert.equal(page.line.ok, "Choose a pod"); assert.equal(page.line.back, "Nursery");
  const gone = build(st, { view: "cassette", cassetteKey: "cassette:7:9" });
  assert.ok(gone.requests.some((r) => r.kind === "nursery"), "a cassette that left the shelf shows the shelf");
});
