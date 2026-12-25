// A second pod from one pairing (owner 2026-12-14 "yes to both"): the rule (state.pairPod with two pods)
// and the Two pods button on the pairing screen.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { setFrames } from "../src/genome.mjs";
import * as S from "../src/state.mjs";
import { podsBuild } from "../src/views/pods-props.mjs";
import { partnersOf } from "../src/views/pairing-props.mjs";
import { pairIntent, openPair } from "../src/intents/pairing.mjs";

const here = import.meta.dirname, specs = path.resolve(here, "../../ui/specs/station");
const frames = path.resolve(here, "../../species/frames/language");
const kinds = readdirSync(frames).filter((file) => file.startsWith("species-"));
setFrames(kinds.map((file) => JSON.parse(readFileSync(path.join(frames, file), "utf8"))));
const pods = JSON.parse(readFileSync(path.join(specs, "pods.json"), "utf8"));
const settings = { ...S.DEFAULT_SETTINGS, economy: "decided", rooms: 3 };
const sv = { v: 8, seed: 7, wid: "w1", turn: 4, bay: [], mibis: [], trips: [], carried: [], carrySeen: 0, carryRefused: [], tier: 1,
  shield: 3 };
const metrics = JSON.parse(readFileSync(path.resolve(here, "../../../tools/station-face/metrics.json"), "utf8"));
const frameSpec = JSON.parse(readFileSync(path.join(specs, "frame.json"), "utf8"));
const NOW = 5_000_000, MINUTE = 60000;

function world(seed) {
  for (let at = 0; at < 200; at++) {
    const st = S.freshSt("w1", 3, 1000); S.normalize(st); st.e = 99; st.s = 99; st.firstMibi = false;
    const made = S.seedAdults(st, "S01", seed + at, 6, settings); if (!made.ok) continue;
    for (const first of made.mibis) {
      const partners = partnersOf(st, sv, first, settings);
      if (partners.length) return { st, first, second: S.mibiById(st, partners[0]), partners };
    }
  }
  throw new Error("no household");
}
const model = (st, ui) => ({ st, sv, settings, ui, now: NOW, metrics, frameSpec });
const host = (st, ui) => {
  const said = [];
  const goto = (screen) => { ui.screen = screen; };
  return { said, host: { st, sv, settings, ui, specs: { pods }, now: () => NOW, say: (text) => said.push(text), goto, save() {} } };
};
const shown = (st, ui) => podsBuild(model(st, ui), pods);
const wordsOf = (view) => view.page.scale.texts.map((entry) => entry.text);
const pairing = (view) => view.requests.find((request) => request.kind === "pairing");
const rest = (st, mibi, other, at = NOW) => S.restMinutesLeft(st, mibi, other, at);

test("the price: one pod 1 Essence, two pods 3 Essence, never any Energy (owner 2026-12-15)", () => {
  assert.deepEqual(S.crossCost(settings), { e: 0, s: 1, d: 0 });
  assert.deepEqual(S.crossCost(settings, 1), { e: 0, s: 1, d: 0 });
  assert.deepEqual(S.crossCost(settings, 2), { e: 0, s: 3, d: 0 });
  assert.equal(S.crossCost({ ...settings, economy: "free" }, 2).s, 0, "free stays free");
});

test("two pods: two fresh draws on the shelf, 3 Essence and no Energy, both parents rest 40 min as for two pairings", () => {
  const { st, first, second } = world(31), energy = st.e, essence = st.s;
  const made = S.pairPod(st, sv, first, second, settings, NOW, Math.random, 2);
  assert.ok(made.ok); assert.equal(made.pods.length, 2); assert.equal(st.tray.length, 2);
  assert.equal(energy - st.e, 0, "no Energy"); assert.equal(essence - st.s, 3);
  assert.notEqual(st.tray[0].id, st.tray[1].id);
  assert.ok(st.tray.every((pod) => pod.parents.length === 2 && pod.how === "cross"));
  for (const [mibi, other] of [[first, second], [second, first]]) {
    assert.equal(mibi.pairedAt.length, 2, "it counts as two pairings"); assert.equal(rest(st, mibi, other), 40);
  }
  assert.ok(S.restingLine(st, first, second, NOW + 39 * MINUTE)); assert.equal(S.restingLine(st, first, second, NOW + 40 * MINUTE), "");
});

test("one pod stays as it was: one pod, 1 Essence, a rest of 20 min; the forecast says both", () => {
  const { st, first, second } = world(31), essence = st.s;
  assert.equal(S.restAfterPairing(st, first, second, 1, NOW), 20); assert.equal(S.restAfterPairing(st, first, second, 2, NOW), 40);
  assert.ok(S.pairPod(st, sv, first, second, settings, NOW).ok);
  assert.equal(st.tray.length, 1); assert.equal(essence - st.s, 1); assert.equal(rest(st, first, second), 20);
});

test("two pods refused when short of Essence: nothing taken, no pod, no rest; one pod is still within reach", () => {
  const { st, first, second } = world(31); st.s = 2;
  const kept = [st.e, st.s, st.d], refused = S.pairPod(st, sv, first, second, settings, NOW, Math.random, 2);
  assert.equal(refused.ok, false); assert.match(refused.msg, /needs/);
  assert.deepEqual([st.e, st.s, st.d], kept); assert.equal(st.tray.length, 0); assert.equal(first.pairedAt?.length ?? 0, 0);
  assert.ok(S.pairPod(st, sv, first, second, settings, NOW).ok);
});

test("a pairing with 0 Energy held: paid in Essence alone; short of Essence it is refused with Essence named, never Energy", () => {
  const { st, first, second } = world(31); st.e = 0; st.s = 1;
  const refused = S.pairPod(st, sv, first, second, settings, NOW, Math.random, 2);
  assert.equal(refused.ok, false); assert.ok(/❀/.test(refused.msg) && !/⚡/.test(refused.msg), refused.msg); assert.equal(st.s, 1);
  st.s = 0;
  const none = S.pairPod(st, sv, first, second, settings, NOW);
  assert.equal(none.ok, false);
  assert.ok(/❀/.test(none.msg) && !/⚡/.test(none.msg), none.msg)
  st.s = 1;
  assert.ok(S.pairPod(st, sv, first, second, settings, NOW).ok);
  assert.deepEqual([st.e, st.s], [0, 0], "one Essence paid, no Energy")
});

test("an old save loads and pairs two pods: no new saved field", () => {
  const { st, first, second } = world(31); first.pairedAt = [NOW - 30 * 60 * MINUTE];
  const back = JSON.parse(JSON.stringify(st)); S.normalize(back);
  const fields = new Set([...Object.keys(back), "pairN"]);
  assert.ok(S.pairPod(back, sv, S.mibiById(back, first.id), S.mibiById(back, second.id), settings, NOW, Math.random, 2).ok);
  assert.deepEqual(new Set(Object.keys(back)), fields); assert.equal(back.tray.length, 2);
});

test("the screen: the button, the foot, the takes line and the rest line once chosen; the short words when short", () => {
  const { st, first, second } = world(41), ui = { view: "pair", pair: { aId: first.id, bId: second.id } };
  const plain = shown(st, ui);
  assert.ok(wordsOf(plain).includes("Two pods ❀ 2 more")); assert.equal(plain.line.ok, "Pair them");
  assert.ok(plain.areas.some((area) => area.id === "two")); assert.ok(!wordsOf(plain).some((text) => /They rest/.test(text)));
  assert.equal(pairing(plain).twoRing, false);
  ui.pair.two = true;
  const chosen = shown(st, ui), words = wordsOf(chosen);
  assert.equal(chosen.line.ok, "Pair them · two pods"); assert.equal(pairing(chosen).twoRing, true);
  assert.ok(words.some((text) => /^❀ 3 · Two pods, each in about \d+ minutes\.$/.test(text)), words.join(" | "));
  assert.ok(words.some((text) => /^They rest (40|60) min, as for two pairings$/.test(text)));
  st.s = 2;
  const short = wordsOf(shown(st, ui));
  assert.equal(short.filter((text) => text === "Needs 1 Essence more").length, 1, "the takes line"); assert.ok(short.includes("Two pods · needs 1 more"), "the button keeps its name (#1140)");
  assert.ok(!short.some((text) => /^Two pods ❀/.test(text)));
});

test("no button where Pair them is not offered", () => {
  const { st, first } = world(41), alone = shown(st, { view: "pair", pair: { aId: first.id, bId: null } });
  assert.ok(!alone.areas.some((area) => area.id === "two")); assert.ok(!wordsOf(alone).some((text) => /^Two pods/.test(text)));
});

test("the intents: ↓ ↑ move the ring, ✓ pairs with what is chosen, a first tap chooses and a second pairs, ◀ ▶ drop the choice", () => {
  const { st, first } = world(41), ui = { pods: { focus: { set() {} } }, hab: { id: null }, screen: "habitat" }, { host: pad, said } = host(st, ui);
  openPair(pad, first); const pair = ui.pods.pair;
  pairIntent(pad, "rail.0", "step:down"); assert.equal(pair.two, true);
  pairIntent(pad, "rail.0", "step:up"); assert.equal(pair.two, false);
  pairIntent(pad, "two", "confirm"); assert.equal(pair.two, true); assert.equal(st.tray.length, 0, "the first tap only chooses");
  if (partnersOf(st, sv, first, settings).length > 1) { pairIntent(pad, "rail.0", "step:right"); assert.equal(pair.two, undefined, "another partner: back to one pod"); pairIntent(pad, "rail.0", "step:down"); }
  const essence = st.s; pairIntent(pad, "two", "confirm");
  assert.equal(st.tray.length, 2); assert.equal(essence - st.s, 3); assert.equal(ui.pods.view, "nursery"); assert.equal(said.length, 0);
});

test("one pod by Enter stays one pod; two chosen but short is refused on the screen's line", () => {
  const single = world(41), singleUi = { pods: {}, hab: { id: null }, screen: "habitat" }, one = host(single.st, singleUi);
  openPair(one.host, single.first); pairIntent(one.host, "rail.0", "confirm"); assert.equal(single.st.tray.length, 1);
  const lacking = world(41), lackingUi = { pods: {}, hab: { id: null }, screen: "habitat" }, none = host(lacking.st, lackingUi);
  openPair(none.host, lacking.first); pairIntent(none.host, "rail.0", "step:down"); lacking.st.s = 2;
  pairIntent(none.host, "rail.0", "confirm");
  assert.equal(lacking.st.tray.length, 0); assert.match(lackingUi.pods.pair.refused, /[Nn]eeds/);
});

test("↓ does nothing where the button is not drawn: no partner, or a blocked one; leaving drops the choice", () => {
  const { st, first } = world(41), ui = { pods: { focus: { set() {} } }, hab: { id: null }, screen: "habitat" }, { host: pad } = host(st, ui);
  openPair(pad, first); ui.pods.pair.bId = null; pairIntent(pad, "rail.0", "step:down"); assert.ok(!ui.pods.pair.two, "no partner");
  openPair(pad, first); const second = S.mibiById(st, ui.pods.pair.bId), kept = second.parents;
  second.parents = [{ id: first.id, name: first.name, code: first.code, sha: first.sha, genome: first.genome }, null];
  assert.ok(S.pairBlock(st, sv, first, second, settings), "family: blocked"); pairIntent(pad, "rail.0", "step:down");
  assert.ok(!ui.pods.pair.two, "a blocked pair: Pair them is not offered");
  second.parents = kept; pairIntent(pad, "rail.0", "step:down"); assert.equal(ui.pods.pair.two, true);
  pairIntent(pad, "rail.0", "back"); openPair(pad, first); assert.ok(!ui.pods.pair.two, "leaving dropped it");
});

test("a kin pair rests what two real pairings would: 80 min, said under the button", () => {
  const { st, first, second } = world(31);
  const dad = { id: 9001, name: "Dad", code: "d", sha: "d", genome: structuredClone(first.genome) };
  first.parents = [dad, { ...dad, id: 9002 }]; second.parents = [dad, { ...dad, id: 9003 }];
  assert.ok(S.kinshipOf(st, first, second) > 0, "kin"); assert.equal(S.pairBlock(st, sv, first, second, settings), "");
  assert.equal(S.restAfterPairing(st, first, second, 1, NOW), 40); assert.equal(S.restAfterPairing(st, first, second, 2, NOW), 80);
  const words = wordsOf(shown(st, { view: "pair", pair: { aId: first.id, bId: second.id, two: true } }));
  assert.ok(words.some((text) => /^They rest 80 min, as for two pairings$/.test(text)), words.join(" | "));
  assert.ok(S.pairPod(st, sv, first, second, settings, NOW, Math.random, 2).ok);
  assert.equal(rest(st, first, second), 80); assert.equal(first.pairedAt[1] - first.pairedAt[0], 40 * MINUTE);
});
