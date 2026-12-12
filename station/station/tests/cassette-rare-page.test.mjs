// The rare cassette on the Station's shelf and page (cassettes-rare-5): its row and page use the rare case, and the Signature size bar
// reaches past big with a notch, the faces and the blue mark at the far end.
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
import { podsBuild } from "../src/views/pods-props.mjs";

const here = path.dirname(fileURLToPath(import.meta.url)), fdir = path.resolve(here, "../../species/frames/language");
const frames = withSeals(readdirSync(fdir).filter((f) => f.startsWith("species-")).map((f) => JSON.parse(readFileSync(path.join(fdir, f), "utf8"))));
setFrames(frames);
const spec = JSON.parse(readFileSync(path.resolve(here, "../../ui/specs/station/pods.json"), "utf8"));
const frame = frames.find((f) => f.species.id === "S01");
const made = (looks, extra = {}) => ({ ...makeCassette(frame, looks).cassette, ...extra });
function world() {
  const st = S.newStation("w1", 0, 1000); S.normalize(st);
  S.keepCassettes(st, { cassettes: [
    { no: 0, seed: 7, owner: 3, name: "Hazel", words: [], cassette: made({ "appearance.body-value": "light" }) },
    { no: 1, seed: 7, owner: 4, name: "Rowan", words: [], cassette: made({ "signature.size": 0.363051 }, { reach: true }) },
  ] });
  return st;
}
const build = (st, ui) => podsBuild({ st, settings: S.DEFAULT_SETTINGS, ui: { view: "nursery", ...ui }, now: Date.now(), focus: null }, spec);

test("the rare cassette's row says what it carries, past big, and is the only rare one", () => {
  const rows = cassetteRows(world());
  assert.deepEqual(rows.map((r) => r.rare), [false, true]);
  assert.equal(rows[1].carries, "signature size, past big");
});

test("the shelf row uses the rare case's painting, the ordinary one the ordinary", () => {
  const request = build(world(), {}).requests.find((r) => r.kind === "nursery"), ids = JSON.stringify(request);
  assert.ok(ids.includes("cassette-case-rare-on-shelf-2048") && ids.includes("cassette-case-on-shelf-2048"));
});

test("the rare cassette's page: its own title and painting, the bar reaches past big with a notch, four faces and the mark at the far end", () => {
  const page = build(world(), { view: "cassette", cassetteKey: "cassette:7:1" }), req = page.requests.find((r) => r.kind === "cassettepage");
  const texts = page.page.scale.texts.map((t) => t.text);
  assert.ok(texts.includes("A rare cassette") && texts.includes("Signature size: past big") && texts.includes("past big"), texts.join("|"));
  assert.equal(req.art.id, "cassette-case-rare-on-shelf-2048");
  assert.equal(req.bars.length, 1);
  const bar = req.bars[0], end = bar.x + bar.w;
  assert.ok(bar.reach.notch > bar.x && bar.reach.notch < end, "the notch stands inside the bar");
  assert.ok(Math.abs((bar.reach.notch - bar.x) / bar.w - 1 / 1.25) < 0.01, "the notch is where big ends: four fifths of a bar a quarter longer");
  assert.equal(bar.mark.cx, end, "the blue mark is at the far end");
  assert.deepEqual(bar.reach.faces.map((f) => f.id.replace("trait-S01-signature-size-", "").replace("-128x160", "")), ["small", "stand", "large", "reach"]);
});

test("an ordinary cassette's page is as before: its own title, no reach", () => {
  const page = build(world(), { view: "cassette", cassetteKey: "cassette:7:0" }), req = page.requests.find((r) => r.kind === "cassettepage");
  assert.ok(page.page.scale.texts.some((t) => t.text === "A cassette"));
  assert.equal(req.art.id, "cassette-case-on-shelf-2048");
  assert.ok(req.bars.every((b) => !b.reach));
});

// ---- in hand, in a slot, and growing held back (step 4) ----
import * as U from "../src/cassette-use.mjs";
import { podIntent } from "../src/intents/nursery.mjs";
import * as N from "../src/nursery.mjs";
const settings = { ...S.DEFAULT_SETTINGS, economy: "decided", rooms: 3 };

function foundWorld() {
  const st = S.newStation("w1", 0, 1000); S.normalize(st);
  S.keepCassettes(st, { cassettes: [{ no: 1, seed: 7, owner: 4, name: "Rowan", words: [], cassette: made({ "signature.size": 0.363051 }, { reach: true }) }] });
  return { st, pod: st.tray[0] };
}
const host = (st, key) => { const h = { st, settings, specs: { pods: spec }, said: [], saved: 0, ui: { screen: "pods", pods: { view: "pod", podKey: key, act: "grow" } }, now: () => 5_000_000, save() { h.saved++; }, goto() {}, say: (t) => h.said.push(t) }; return h; };

test("the rare cassette goes in a found pod's slot like any other, and one tap takes it out; the page names it", () => {
  const { st, pod } = foundWorld(), essence = st.s;
  assert.equal(U.takeRefusal(st, pod, st.cassettes[0]), null);
  assert.equal(U.putIn(st, pod, "7:1").ok, true);
  const key = N.shelfRows(st)[0].key, page = build(st, { view: "pod", podKey: key }), words = page.page.scale.texts.map((t) => t.text);
  assert.ok(words.some((w) => /signature size: past big/i.test(w)), words.join(" | "));
  assert.equal(U.takeOut(st, pod).ok, true);
  assert.equal(st.s, essence, "nothing spent");
});

test("Grow it with the rare cassette in the slot does not grow yet: the held message, no capsule, nothing spent", () => {
  const { st, pod } = foundWorld(); U.putIn(st, pod, "7:1");
  const key = N.shelfRows(st)[0].key, h = host(st, key), essence = st.s, pods = st.tray.length;
  podIntent(h, "", "confirm"); podIntent(h, "", "confirm");
  assert.deepEqual(h.said, ["Growing with a rare cassette comes next.", "Growing with a rare cassette comes next."]);
  assert.deepEqual([st.s, st.tray.length, !!pod.cassette], [essence, pods, true], "the cassette stays in the slot, nothing spent");
  assert.deepEqual(U.growPod(st, pod, settings, 5_000_000), { ok: false, why: "held" });
});
