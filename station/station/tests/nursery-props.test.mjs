// The nursery's props and its keys (station step 5; the accepted walk-4 pictures 9a, 9b and 10): the shelf in rows by origin, three capsules in their three states, the pod's page with Grow it, the way back, and the
// progress of a growing capsule (#18) the same whether the Companion is here or away.
//   node --test prototypes/station/tests/nursery-props.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setFrames } from "../src/genome.mjs";
import * as S from "../src/state.mjs";
import * as N from "../src/nursery.mjs";
import { podsProps } from "../src/views/pods-props.mjs";
import { intent } from "../src/intents/pods.mjs";
import { openNursery } from "../src/intents/nursery.mjs";
import { createFocus } from "../../ui/focus.mjs";
S.useNameList("en-short-1");

const here = path.dirname(fileURLToPath(import.meta.url)), ui = (f) => JSON.parse(readFileSync(path.resolve(here, "../../ui/specs/station", f), "utf8"));
import { newTag, rowGeometry } from "../src/views/nursery-props.mjs";
const spec = ui("pods.json"), frame = ui("frame.json"), Z = spec.regions.page.nursery, Sg = spec.strings.nursery;
setFrames(readdirSync(path.resolve(here, "../../species/frames")).filter((f) => f.startsWith("species-")).map((f) => JSON.parse(readFileSync(path.resolve(here, "../../species/frames", f), "utf8"))).filter((f) => !f.species.draft));
const settings = { ...S.DEFAULT_SETTINGS }, T0 = Date.UTC(2026, 10, 22, 12), MIN = 60000;
const crate = (n, pods) => ({ id: "x" + n, n, turn: n, at: 0, e: 0, d: 0, s: 0, pods, met: [], explored: 5, of: 20, lines: [] });
const podOf = (i, g, gs) => ({ id: "p" + i, sp: 0, g, how: "calm", gs, k: null });
function home(pods) { const st = S.freshSt("w1", 0, T0); S.normalize(st, T0); const sv = { v: 8, seed: 7, wid: "w1", turn: 1, bay: [crate(1, pods)], mibis: [], with: null, tier: 1, shield: 3 }; S.dockKey(st, sv, settings, T0); S.openBay(st, sv, settings, T0); return { st, sv }; }
const base = (over = {}) => ({ view: "nursery", focus: createFocus({}, null), ...over });
const props = (st, u, now = T0) => podsProps({ st, settings, ui: u, focus: null, now }, spec, frame);
const texts = (b) => b.props.regions.page.scale.texts.map((t) => t.text);
// a host stand-in for the intents: what they call and say
function host(st, sv, u) { const said = [], going = []; return { st, sv, settings, ui: { pods: u, screen: "pods", inc: {}, hab: {}, home: {}, viv: {} }, specs: { pods: spec }, now: () => T0, save() {}, say: (t) => said.push(t), play() {}, at() {}, goto: (s) => going.push(s), said, going, motion: () => false, holding: () => false }; }

test("the nursery is the page state: the stage is one picture and the words are a list over it", () => {
  const { st } = home([podOf(0, "pond", 1), podOf(1, "meadow", 2), podOf(2, "rock", 3)]);
  const b = props(st, base()); assert.equal(b.props.state, "page");
  assert.match(b.props.regions.page.stage, /^nursery:/); assert.ok(texts(b).includes(Sg.title)); assert.ok(texts(b).includes(Sg.onShelf));
  assert.ok(texts(b).some((t) => t === "3 on the shelf"), "the pill says how many pods wait: " + texts(b).join(" | "));
  assert.ok(texts(b).includes(Sg.keep), "pods keep for good, said");
});

test("three capsules, three states: ready to hatch, growing with its time left, free", () => {
  const { st, sv } = home([podOf(0, "pond", 1), podOf(1, "pond", 2), podOf(2, "pond", 3)]);
  S.growPod(st, st.tray[0], settings, T0 - 60 * MIN); S.growPod(st, st.tray[0], settings, T0 - 2 * MIN);
  const u = base(), h = host(st, sv, u);
  openNursery(h, { pod: st.tray[0].id });
  assert.deepEqual(u.ring, { z: "caps", i: 0 }, "with a pod on the shelf and another ready, the ring starts on the ready capsule");
  const t = texts(props(st, base(), T0));
  assert.ok(t.includes(Sg.readyToHatch), "ready to hatch: " + t.join(" | ")); assert.ok(t.some((x) => /^\d+ min$/.test(x)), "the time left: " + t.join(" | ")); assert.ok(t.includes(Sg.free));
});

test("the pill never runs into the title: with pods, a growing pod and a ready one it counts the pods in the short words", () => {
  const { st } = home([podOf(0, "pond", 1), podOf(1, "pond", 2), podOf(2, "pond", 3)]);
  S.growPod(st, st.tray[0], settings, T0 - 60 * MIN); S.growPod(st, st.tray[0], settings, T0 - 2 * MIN);
  const pill = texts(props(st, base(), T0)).find((x) => / ready$/.test(x));
  assert.equal(pill, "1 pod · 1 growing · 1 ready"); assert.ok(Math.round(pill.length * spec.regions.page.nursery.chars.M18) + 2 * spec.regions.page.nursery.chars.padX <= spec.regions.page.nursery.pill.rect[2]);
});

test("the same capsule says the same time whether the Companion is here or away: it reads the clock", () => {
  const { st, sv } = home([podOf(0, "pond", 1)]); S.growPod(st, st.tray[0], settings, T0);
  const a = texts(props(st, base(), T0 + 3 * MIN)); S.dockKey(st, sv, settings, T0 + 3 * MIN); S.dockKey(st, sv, settings, T0 + 3 * MIN);
  assert.deepEqual(texts(props(st, base(), T0 + 3 * MIN)), a);
  const later = texts(props(st, base(), T0 + 4 * MIN)).find((x) => /min$/.test(x)), now = a.find((x) => /min$/.test(x)); assert.notEqual(later, now, "and it moves with the clock");
});

test("three young in three capsules: the nursery says so in one line", () => {
  const { st } = home([podOf(0, "pond", 1)]); st.caps = [{ young: 1 }, { young: 2 }, { young: 3 }];
  assert.ok(texts(props(st, base())).includes(Sg.allYoung));
});

test("forty pods are a few rows with counts, six on screen at most; the shelf scrolls", () => {
  const places = ["meadow", "pond", "rock", "wood", "cave"], { st } = home(Array.from({ length: 40 }, (_, i) => podOf(i, places[i % 5], 100 + i)));
  const rows = N.shelfRows(st); assert.ok(rows.length <= 6, "rows " + rows.length); assert.ok(rows.every((r) => r.count >= 2));
  const b = props(st, base({ ring: { z: "shelf", i: rows.length - 1 } })); assert.equal(b.first, Math.max(0, rows.length - Z.shelf.visible), "the ring's row is in view");
});

test("a gold tag marks the rows that bring something new, and those rows come first", () => {
  const { st } = home([podOf(0, "pond", 1), podOf(1, "meadow", 2), podOf(2, "rock", 3)]); const rows = N.shelfRows(st);
  const t = texts(props(st, base())); 
  for (const row of rows.filter((r) => r.isNew)) assert.ok(t.includes(newTag(Sg, Z.shelf, row).text), "the tag of " + row.key);   // the tag names the look when the name fits (picture 9a)
  assert.ok(rows[0].isNew || rows.every((r) => !r.isNew));
});

test("a row's new-look pill never covers its pods: only the pods left of the pill are drawn, one at least", () => {
  const { st } = home([podOf(0, "pond", 1), podOf(1, "meadow", 2)]), row = N.shelfRows(st)[0];
  const req = (r) => r.id, geo = (r) => rowGeometry(req, spec, Z, { ...r, count: 3 }, 0, 0, { z: "caps", i: 0 }, { st }, undefined);
  const plain = geo({ ...row, isNew: false }), pilled = geo({ ...row, isNew: true });
  assert.equal(plain.pods.length, 3, "no pill: three pods as before"); assert.equal(plain.tag, null);
  assert.ok(pilled.pods.length >= 1 && pilled.pods.length < 3, "pill: fewer pods, " + pilled.pods.length);
  for (const pod of pilled.pods) assert.ok(pod.x + pod.w <= pilled.tag[0], "pod " + pod.x + " clears the pill at " + pilled.tag[0]);
});

test("the way back is named on every page: where she is and how she came", () => {
  const { st } = home([podOf(0, "pond", 1)]);
  const wide = props(st, base({ from: "home" }));
  assert.equal(wide.line.back, frame.strings.titles.vivarium, "the nursery's foot names the screen ← returns to"); assert.ok(!texts(wide).some((x) => x.startsWith("Back goes to")), "the Nursery no longer says it twice");
  const row = N.shelfRows(st)[0], page = props(st, base({ view: "pod", podKey: row.key })), t = texts(page);
  assert.equal(page.line.back, Sg.crumb, "the pod's foot names the nursery"); assert.ok(!t.some((x) => x.startsWith("Back goes to")), "the pod's page no longer says it twice");
  assert.ok(t.includes(spec.strings.podpage.title) && page.line.ok === spec.strings.podpage.grow, "the pod's page names itself and its one act is the foot's ✓ word: " + t.join(" | "));
  const Zp = spec.regions.page.podpage, [, top, , height] = Zp.letgo.rect; assert.ok(height >= 48 && page.touch.areas.some((area) => area.id === "letgo" && area.rect[3] >= 48), "Let it go is a button 48 tall");
  assert.ok(top - (Zp.say.baseline + Zp.say.pitch + 4) >= 8, "the price lines clear the button by 8");
});

test("a pod's page: Grow it spends nothing, takes a capsule and goes back to the nursery with the ring on the capsule", () => {
  const { st, sv } = home([podOf(0, "pond", 1), podOf(1, "pond", 2)]), u = base(), h = host(st, sv, u), before = { e: st.e, d: st.d, s: st.s };
  intent(h, "rail.0", "confirm");   // the ring starts on the shelf's first row: ✓ looks closer
  assert.equal(u.view, "pod"); const row = N.shelfRows(st)[0]; assert.equal(u.podKey, row.key);
  intent(h, "rail.0", "confirm");   // Grow it
  assert.equal(u.view, "nursery"); assert.deepEqual({ e: st.e, d: st.d, s: st.s }, before); assert.equal(st.tray.length, 1); assert.deepEqual(u.ring, { z: "caps", i: 0 }); assert.ok(S.capsuleBuds(st).length === 1);
  assert.ok(h.said.some((x) => /ready/i.test(x)), "the plate says when it is ready");
});

test("letting a pod go takes two presses of ✓ on its page; ← goes back to the shelf on the same row", () => {
  const { st, sv } = home([podOf(0, "pond", 1), podOf(1, "meadow", 2)]), u = base(), h = host(st, sv, u);
  intent(h, "rail.0", "step:down"); intent(h, "rail.0", "confirm"); assert.equal(u.view, "pod");
  intent(h, "rail.0", "step:down"); assert.equal(u.act, "letgo"); intent(h, "rail.0", "confirm"); assert.equal(st.tray.length, 2, "the first ✓ only asks"); intent(h, "rail.0", "confirm"); assert.equal(st.tray.length, 1);
  assert.equal(u.view, "nursery", "its row is gone: back to the shelf");
  intent(h, "rail.0", "confirm"); intent(h, "rail.0", "back"); assert.equal(u.view, "nursery"); assert.deepEqual(u.ring, { z: "shelf", i: 0 });
});

test("the pad: ◀ from a row to the capsules (the one last on), ▶ on the last capsule back to its row; ▲ from the top row to the order chip, whose ◀ ▶ change the order; ✓ on a free capsule chooses it", () => {
  const { st, sv } = home([podOf(0, "pond", 1), podOf(1, "meadow", 2)]), u = base({ ring: { z: "shelf", i: 1 } }), h = host(st, sv, u);
  intent(h, "rail.0", "step:left"); assert.deepEqual(u.ring, { z: "caps", i: 0 }); assert.equal(u.order ?? "newest", "newest", "◀ on a row no longer sorts");
  intent(h, "rail.0", "step:right"); intent(h, "rail.0", "step:right"); assert.equal(u.ring.i, 2); intent(h, "rail.0", "step:right"); assert.deepEqual(u.ring, { z: "shelf", i: 1 }, "the row he left");
  intent(h, "rail.0", "step:left"); intent(h, "rail.0", "step:down"); assert.deepEqual(u.ring, { z: "shelf", i: 1 });
  intent(h, "rail.0", "step:up"); intent(h, "rail.0", "step:up"); assert.deepEqual(u.ring, { z: "chip", i: 0 });
  intent(h, "rail.0", "step:right"); assert.equal(u.order, "parents"); assert.equal(u.ring.z, "chip"); intent(h, "rail.0", "step:left"); assert.equal(u.order, "newest");
  intent(h, "rail.0", "confirm"); assert.equal(u.order, "parents", "✓ on the chip changes the order"); intent(h, "rail.0", "step:down"); assert.deepEqual(u.ring, { z: "shelf", i: 0 });
  u.ring = { z: "caps", i: 1 }; intent(h, "rail.0", "confirm");
  assert.deepEqual([u.ring, u.chosenCap], [{ z: "shelf", i: 0 }, 1], "the row last on (the top row, from the chip), that capsule kept");
});

test("▶ on a pod row reaches the order chip; a tap on it sorts; ▼ returns to the row he left; the place is kept", () => {
  const { st, sv } = home(["pond", "meadow", "rock"].map((origin, at) => podOf(at, origin, at + 1)));
  const u = base({ ring: { z: "shelf", i: 2 } }), h = host(st, sv, u);
  intent(h, "rail.0", "step:right"); assert.deepEqual(u.ring, { z: "chip", i: 0 }, "one press from the last row");
  intent(h, "rail.0", "step:right"); assert.deepEqual([u.order, u.ring.z], ["parents", "chip"], "the second sorts, the ring stays");
  intent(h, "rail.0", "step:down"); assert.deepEqual(u.ring, { z: "shelf", i: 2 }, "the row he left, not the top row");
  u.ring = { z: "shelf", i: 1 }; intent(h, "order", "confirm");
  assert.deepEqual([u.order, u.ring.z], ["newest", "chip"], "a tap on the chip sorts with the ring on a row");
  u.ring = { z: "shelf", i: 1 }; intent(h, "rail.0", "back"); openNursery(h);
  assert.deepEqual(u.ring, { z: "shelf", i: 1 }, "the row he left, after leaving and coming back");
});

test("the blue key's hint shows with any row, also on the shelf 'Show the pods' left; the order is at the head's right", () => {
  const two = home([podOf(0, "pond", 1), podOf(1, "meadow", 2)]), one = home([podOf(0, "pond", 1)]), none = home([]);
  const pic = (bag) => bag.props.regions.page.scale.texts;
  const cue = (b) => (b.line.keys ?? []).map((k) => k.word);   // the blue key's word is a cue in the foot line, with its key's room mark
  assert.deepEqual(cue(props(two.st, base())), [Sg.holds.title], "the hint with rows");
  assert.deepEqual(cue(props(one.st, base())), [Sg.holds.title], "the hint with one row");
  const only = { keys: [N.shelfRows(two.st, "newest")[0].key], name: "Coat" };
  assert.deepEqual(cue(props(two.st, base({ only }))), [Sg.holds.title], "the hint on the shelf Show the pods left");
  assert.deepEqual(cue(props(none.st, base())), [], "no hint on an empty shelf");
  const bag = props(two.st, base()), word = pic(bag).find((tx) => tx.text === Sg.orderNewest), O = Z.shelf.head.order;
  assert.equal(word.align, "l"); assert.equal(word.base, Z.shelf.head.baseline);
  const chip = bag.touch.areas.find((a) => a.id === "order").rect; assert.equal(chip[3], 48, "the order chip is 48 tall"); assert.equal(chip[0] + chip[2], O.right, "it ends at the shelf's right edge"); assert.ok(word.x > chip[0] && word.x < chip[0] + chip[2], "its word is in it");
  assert.ok(pic(props(two.st, base({ order: "parents" }))).some((tx) => tx.text === Sg.orderParents), "the word follows the order");
  assert.ok(!texts(props(one.st, base())).includes(Sg.orderNewest), "no order with one row");
});

test("← from the nursery goes back the way the player came", () => {
  const { st, sv } = home([podOf(0, "pond", 1)]), u = base({ from: "library" }), h = host(st, sv, u); intent(h, "rail.0", "back"); assert.deepEqual(h.going, ["library"]);
});

test("a ready capsule opens her hatch card on ✓; a growing or free one says what it is", () => {
  const { st, sv } = home([podOf(0, "pond", 1)]); S.growPod(st, st.tray[0], settings, T0 - 60 * MIN);
  const u = base({ ring: { z: "caps", i: 0 } }), h = host(st, sv, u); h.ui.inc = {}; h.ui.arrival = null; h.specs.incubator = ui("incubator.json");
  intent(h, "rail.0", "confirm"); assert.deepEqual(h.going, ["habitat"]); assert.ok(h.ui.hab.hatchcard);
  const h2 = host(st, sv, base({ ring: { z: "caps", i: 2 } })); intent(h2, "rail.0", "confirm"); assert.deepEqual(h2.said, [Sg.plateFree]);
  // pairing time: nothing on the shelf and the two adults rest, so the free capsule says when the next pairing time is
  const bare = home([]);
  bare.st.mibis.push({ id: 1, name: "Tita", sp: "S01", rests: true }, { id: 2, name: "Kenya", sp: "S01", rests: true });
  const L = S.pairTimeAway(bare.st), line = (n, word) => `Nothing grows in this capsule. The next pairing time is ${n} ${word} away.`;
  const freeSays = () => {
    const h3 = host(bare.st, bare.sv, base({ ring: { z: "caps", i: 2 } })); intent(h3, "rail.0", "confirm");
    return h3.said;
  };
  bare.st.pairTime = { walks: L - 2 }; assert.deepEqual(freeSays(), [line(2, "expeditions")]);
  bare.st.pairTime = { walks: L - 1 }; assert.deepEqual(freeSays(), [line(1, "expedition")]);
  for (const m of bare.st.mibis) m.rests = false;
  const h4 = host(bare.st, bare.sv, base({ ring: { z: "caps", i: 2 } })); intent(h4, "rail.0", "confirm");
  assert.deepEqual(h4.said, [Sg.plateFree]);
});

test("her page leaves a word in the ring: the Nursery drops it, draws its own ring, and ✓ answers", () => {
  for (const word of ["pic", "rail"]) {
    const { st, sv } = home([podOf(0, "pond", 1), podOf(1, "pond", 2), podOf(2, "meadow", 3)]);
    for (let i = 0; i < 3; i++) S.growPod(st, st.tray[0], settings, T0);   // all capsules growing, none ready; a pod stays
    const h = host(st, sv, { ring: word, view: "pod", focus: createFocus({}, null) });
    h.ui.arrival = null; h.specs.incubator = ui("incubator.json");
    openNursery(h, { from: "home" });
    assert.equal(typeof h.ui.pods.ring, "undefined", "the word is not kept: the Nursery draws its own first ring, not " + word);
    intent(h, "rail.0", "confirm");   // no throw, as on a first opening
  }
});
