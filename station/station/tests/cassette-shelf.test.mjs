// The nursery's cassettes shelf and a cassette's page (cassettes-shelf-1): the rows after the pod rows, one list for the ring and the drag, the page's reading of what it carries.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setFrames } from "../src/genome.mjs";
import { withSeals } from "./fixtures/sealed.mjs";
import { oneStation } from "./fixtures/one-pod.mjs";
import * as S from "../src/state.mjs";
import { makeCassette } from "../../species/framework/cassette.mjs";
import { cassetteRows } from "../src/cassette-shelf.mjs";
import { dims, slots, firstFor, maxFirst } from "../src/shelf-layout.mjs";
import { podsBuild } from "../src/views/pods-props.mjs";
import { nurseryIntent, cassetteIntent, podIntent } from "../src/intents/nursery.mjs";

const here = path.dirname(fileURLToPath(import.meta.url)), fdir = path.resolve(here, "../../species/frames/language");
const frames = withSeals(readdirSync(fdir).filter((f) => f.startsWith("species-")).map((f) => JSON.parse(readFileSync(path.join(fdir, f), "utf8"))));
setFrames(frames);
const spec = JSON.parse(readFileSync(path.resolve(here, "../../ui/specs/station/pods.json"), "utf8")), Sh = spec.regions.page.nursery.shelf;
const frame = frames.find((f) => f.species.id === "S01");
const row = (no, name, looks, words) => ({ no, seed: 7, owner: 3 + no, name, words, cassette: makeCassette(frame, looks).cassette });

function world(n = 2) {
  const st = oneStation("w1", 0, 1000); S.normalize(st);
  S.keepCassettes(st, { cassettes: [row(0, "Hazel", { "appearance.marking-layout": "patches", "appearance.body-value": "light" }, ["markings: patches", "shade: light"]), row(1, "Rue", { "appearance.body-hue": "high" }, ["tint: yellower"])].slice(0, n) });
  return st;
}
const build = (st, ui) => podsBuild({ st, settings: S.DEFAULT_SETTINGS, ui: { view: "nursery", ...ui }, now: Date.now(), focus: null }, spec);

test("each waiting cassette is a row with its owner, what it carries in the kind's words, and no row with none", () => {
  const rows = cassetteRows(world());
  assert.deepEqual(rows.map((r) => [r.owner, r.carries]), [["Hazel", "markings: patches; shade: light"], ["Rue", "tint: yellower"]]);
  assert.deepEqual(cassetteRows(world(0)), []);
});

test("the list: the heading takes 36 above the first cassette row, rows stay 48 tall and 8 apart, and the drag keeps whole rows", () => {
  const d = dims(Sh, 4, 2), at = slots(d, 0);
  assert.deepEqual(at.map((s) => s.index), [0, 1, 2, 3, 4, 5]);
  assert.deepEqual(at.map((s) => s.y), [82, 138, 194, 250, 342, 398], "the rows on the pods' pitch; the heading's 36 above the first cassette");
  assert.deepEqual(at.filter((s) => s.head).map((s) => s.index), [4]);
  const many = dims(Sh, 10, 3), last = maxFirst(many);
  assert.equal(slots(many, last).at(-1).index, 12, "dragged to the end, the last cassette is in view");
  assert.ok(slots(many, 0).length <= 8 && slots(many, 7).some((s) => s.head), "the heading scrolls in with its first row");
  assert.equal(firstFor(many, { z: "shelf", i: 12 }, 0), last, "the ring on the last row brings it into view");
  assert.equal(firstFor(dims(Sh, 3, 0), { z: "shelf", i: 2 }, 0), 0, "with no cassette the shelf is as it was");
});

test("the shelf draws the block under the pods, with no block when none waits; the ring walks on into it", () => {
  const st = world(), withIt = build(st, { ring: { z: "shelf", i: 2 } }), none = build(world(0), {});
  const pic = withIt.requests.find((r) => r.kind === "nursery"), texts = withIt.page.scale.texts.map((t) => t.text);
  assert.equal(pic.cassettes.length, 2); assert.equal(pic.cassettes[1].ring, true);
  assert.ok(texts.includes("Cassettes") && texts.includes("carries: markings: patches; shade: light") && texts.includes("Rue's cassette"), texts.join("|"));
  assert.equal(none.requests.find((r) => r.kind === "nursery").cassettes.length, 0);
  assert.ok(!none.page.scale.texts.some((t) => t.text === "Cassettes"));
});

test("a cassette's page says where it was found, what it carries on the kind's bar and cards, and goes back when it has left", () => {
  const st = world(), page = build(st, { view: "cassette", cassetteKey: "cassette:7:0" }), req = page.requests.find((r) => r.kind === "cassettepage");
  const texts = page.page.scale.texts.map((t) => t.text);
  assert.ok(texts.includes("A cassette") && texts.includes("What it carries") && texts.includes("Shade") && texts.includes("Markings"), texts.join("|"));
  assert.equal(req.bars.length, 1); assert.ok(req.bars[0].mark.cx > req.bars[0].x + req.bars[0].w * 0.8, "light shade: the mark is at the light end");
  assert.equal(req.cards.length, 6); assert.deepEqual(req.cards.filter((c) => c.carried).length, 1);
  assert.equal(page.line.ok, "Choose a pod"); assert.equal(page.line.back, "Nursery");
  const gone = build(st, { view: "cassette", cassetteKey: "cassette:7:9" });
  assert.ok(gone.requests.some((r) => r.kind === "nursery"), "a cassette that left the shelf shows the shelf");
});

// The intents' host, as the arrival tests make it: the save, the Pods UI, what the game says.
const host = (st) => { const h = { st, settings: S.DEFAULT_SETTINGS, specs: { pods: spec }, said: [], ui: { screen: "pods", pods: { view: "nursery", ring: { z: "shelf", i: 1 } } }, now: () => 1000, save() {}, goto() {}, say: (t) => h.said.push(t) }; return h; };
const intents = (h) => ({ nursery: (verb) => nurseryIntent(h, "", verb), cassette: (verb) => cassetteIntent(h, "", verb), pod: (verb, target = "") => podIntent(h, target, verb) });

test("✓ Choose a pod takes the cassette in hand: the pods that take it are marked, the others dimmed, the foot says so; ← puts it down on its row", () => {
  const st = world(1), pair = structuredClone(st.tray[0]); pair.id = "pair1"; pair.parents = [{ id: 1, name: "Dot" }, { id: 2, name: "Ada" }]; st.tray.push(pair);
  const h = host(st), k = intents(h);
  h.ui.pods.ring = { z: "shelf", i: 2 };   // the pods' rows (the pair's, the found one's), then the cassette
  k.nursery("confirm"); assert.equal(h.ui.pods.view, "cassette");
  k.cassette("confirm"); assert.deepEqual([h.ui.pods.view, h.ui.pods.hand], ["nursery", "7:0"]);
  const built = build(st, h.ui.pods), pic = built.requests.find((r) => r.kind === "nursery"), texts = built.page.scale.texts.map((t) => t.text);
  const rows = built.nursery ? built.nursery.rows : null; assert.ok(rows);
  assert.deepEqual(pic.rows.map((r) => r.mark).sort(), ["dim", "take"], "the found pod is marked, the pod of two parents that is no cross dimmed");
  assert.ok(pic.rows.find((r) => r.mark === "dim").dim > 0 && pic.cassettes.every((c) => c.dim > 0), "dimmed rows and the Cassettes rows carry a veil");
  assert.ok(texts.includes("in hand") && !texts.includes("from the meadow"), texts.join("|"));
  assert.deepEqual([built.line.ok, built.line.subject, built.line.back], ["Put it in this pod", "Hazel's cassette in hand", "Put back"]);
  assert.equal(h.ui.pods.ring.i, rows.findIndex((r) => r.kind !== "pair"), "the ring starts on a pod that takes it");
  k.nursery("back"); assert.deepEqual([h.ui.pods.hand, h.ui.pods.ring], [null, { z: "shelf", i: 2 }], "put down: the ring on its row again");
  assert.equal(st.cassettes.length, 1, "nothing was spent or moved");
});

test("✓ on a pod that cannot take it says why in the game's held message; on one that can, the cassette goes in and the pod's page opens", () => {
  const st = world(1), pair = structuredClone(st.tray[0]); pair.id = "pair1"; pair.parents = [{ id: 1, name: "Dot" }, { id: 2, name: "Ada" }]; st.tray.push(pair);
  const h = host(st), k = intents(h), podRow = () => build(st, {}).nursery.rows;
  h.ui.pods.hand = "7:0";
  const at = (kind) => podRow().findIndex((r) => (r.kind === "pair") === (kind === "pair"));
  h.ui.pods.ring = { z: "shelf", i: at("pair") }; k.nursery("confirm");
  assert.deepEqual([h.said.at(-1), st.cassettes.length, h.ui.pods.hand], ["That pod has no two parents to lean to.", 1, "7:0"], "refused, still in hand");
  h.ui.pods.ring = { z: "shelf", i: podRow().length }; k.nursery("confirm");
  assert.equal(h.said.at(-1), "Choose a pod to put it in.", "✓ on a Cassettes row while one is in hand");
  h.ui.pods.ring = { z: "shelf", i: at("found") }; k.nursery("confirm");
  assert.deepEqual([st.cassettes.length, st.tray.filter((p) => p.cassette).length, h.ui.pods.view, h.ui.pods.hand], [0, 1, "pod", null]);
});

test("a found pod's page shows the cassette in the slot with what it makes certain; ✓ on the slot takes it out, nothing spent; Grow it with one in does not grow", () => {
  const st = world(1), h = host(st), k = intents(h), before = JSON.stringify([st.e, st.d, st.s]);
  h.ui.pods.hand = "7:0"; h.ui.pods.ring = { z: "shelf", i: 0 }; k.nursery("confirm");
  const page = build(st, h.ui.pods), texts = page.page.scale.texts.map((t) => t.text), pic = page.requests.find((r) => r.kind === "podpage");
  for (const want of ["With Hazel's cassette", "Markings: patches", "Shade: light", "Hazel's cassette", "in the slot", "The cassette's copies use 2 Essence."]) assert.ok(texts.includes(want), want + " | " + texts.join("|"));
  assert.equal(texts.filter((t) => t === "one copy, certain").length, 2);
  assert.ok(pic.cassette && page.areas.some((a) => a.id === "slot"), "the slot is a target for a finger");
  k.pod("confirm"); assert.deepEqual([st.caps.filter(Boolean).length, st.tray.length, h.ui.pods.armGrow], [0, 1, true], "the first ✓ only asks");
  k.pod("step:right"); k.pod("step:right"); assert.equal(h.ui.pods.act, "slot");
  assert.equal(build(st, h.ui.pods).line.ok, "Take it out");
  k.pod("confirm"); assert.deepEqual([st.cassettes.map((r) => r.key), st.tray.some((p) => p.cassette), JSON.stringify([st.e, st.d, st.s])], [["7:0"], false, before]);
  assert.equal(build(st, h.ui.pods).requests.find((r) => r.kind === "podpage").cassette, null, "the slot is gone from the page");
  k.pod("confirm"); assert.deepEqual([st.caps.filter(Boolean).length, st.tray.length], [0, 1], "a ✓ straight after taking it out does not grow the pod");
  k.pod("confirm"); assert.deepEqual([st.caps.filter(Boolean).length, st.tray.length], [1, 0], "the next ✓ grows it, as a pod without a cassette does");
});

test("Grow it with a cassette asks first (the foot says Again: grow it, 2 Essence); the second ✓ grows it and spends 2 Essence; the cassette is used up; any other key disarms; short of Essence spends nothing", () => {
  const st = world(1), h = host(st), k = intents(h);
  h.ui.pods.hand = "7:0"; h.ui.pods.ring = { z: "shelf", i: 0 }; k.nursery("confirm");
  assert.equal(build(st, h.ui.pods).line.ok, "Grow it"); assert.equal(build(st, h.ui.pods).line.price, undefined);
  k.pod("confirm"); const asking = build(st, h.ui.pods).line; assert.deepEqual([asking.ok, asking.price], ["Again: grow it", S.priceText(0, 0, 2)]);
  k.pod("step:right"); assert.deepEqual([h.ui.pods.armGrow, build(st, h.ui.pods).line.ok], [false, "Let it go"], "a step disarms");
  k.pod("step:left"); k.pod("confirm"); assert.equal(st.caps.filter(Boolean).length, 0, "armed again, not grown");
  k.pod("back"); assert.deepEqual([h.ui.pods.armGrow, st.caps.filter(Boolean).length, st.tray.length], [false, 0, 1], "Back disarms; nothing spent");
  st.s = 1; h.ui.pods.view = "pod"; k.pod("confirm");
  assert.deepEqual([h.said.at(-1), h.ui.pods.armGrow, st.s, st.tray[0].cassette?.key], ["Needs ❀2 · you have 1", false, 1, "7:0"], "short: the held message, the cassette stays in the slot");
  st.s = 5; const genome = JSON.stringify(st.tray[0].genome); k.pod("confirm"); assert.equal(st.caps.filter(Boolean).length, 0); k.pod("confirm");
  assert.deepEqual([st.s, st.tray.length, st.caps.filter(Boolean).length, st.cassettes.length, st.cassettesUsed, st.caps.find(Boolean).cassette.name], [3, 0, 1, 0, ["7:0"], "Hazel"]);
  assert.notEqual(JSON.stringify(st.caps.find(Boolean).genome), genome, "the cassette's copies are written");
  S.keepCassettes(st, { cassettes: [row(0, "Hazel", { "appearance.marking-layout": "patches" }, ["markings: patches"])] }); assert.equal(st.cassettes.length, 0, "not kept again at the next dock");
  const nur = build(st, { view: "nursery" }), cap = nur.requests.find((r) => r.kind === "nursery").caps.find((c) => c.mark);
  assert.ok(cap && cap.mark.rect[1] > cap.badge[1], "the mark sits under the minutes"); assert.ok(nur.page.scale.texts.some((t) => t.text === "Hazel"));
});

test("a pod without a cassette grows at once as before, at no price; the place words read right for the four places", () => {
  const st = world(1), h = host(st), k = intents(h), pod = st.tray[0], e = JSON.stringify([st.e, st.d, st.s]); h.ui.pods.view = "pod"; h.ui.pods.podKey = podRowKey(st);
  k.pod("confirm"); assert.deepEqual([st.caps.filter(Boolean).length, JSON.stringify([st.e, st.d, st.s]), st.cassettes.length], [1, e, 1]);
  assert.deepEqual(["meadow", "pond", "rock", "wood"].map(S.placeAt), ["in the meadow", "at the pond edge", "in the rock field", "in the wood"]);
});
function podRowKey(st) { return build(st, { view: "nursery" }).nursery.rows[0].key; }

test("an Untuva's cassette says her kind: the row's small second word, the editor's place and sentence, her marking", () => {
  const untuva = frames.find((f) => f.species.id === "S02"), mark = "appearance.marking-layout";
  const mine = (no, spot, copy) => ({
    no, seed: 8, owner: 20 + no, name: "Apricot", words: ["markings: spotted"], spot, place: "meadow",
    cassette: makeCassette(untuva, { [mark]: copy }).cassette,
  });
  const cases = [[0, "by Apricot's bush", "naps by her bush there."], [1, "where Apricot naps", "naps where she stops."]];
  for (const [spot, place, does] of cases) {
    const st = oneStation("w1", 0, 1000); S.normalize(st);
    S.keepCassettes(st, { cassettes: [mine(spot, spot, "back-spots")] });
    const rows = cassetteRows(st);
    assert.deepEqual([rows[0].owner, rows[0].kind_name, rows[0].spot, rows[0].carries], ["Apricot", "Untuva", spot, "markings: spotted"]);
    const page = build(st, { view: "cassette", cassetteKey: "cassette:8:" + spot }), texts = page.page.scale.texts.map((t) => t.text);
    assert.ok(texts.some((t) => t.includes("Untuva") && t.includes("found " + place)), texts.join("|"));
    assert.ok(texts.includes("Apricot, a wild Untuva you know, " + does), texts.join("|"));
    const shelf = build(st, {}).page.scale.texts.map((t) => t.text);
    assert.ok(shelf.includes("Untuva \u00b7 from the meadow") && shelf.includes("Apricot's cassette"), shelf.join("|"));
  }
});
