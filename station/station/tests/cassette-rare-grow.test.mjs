// Growing a young with the rare cassette (cassettes-rare-6): 4 Essence, asked twice, the far copy written; her hatch card, her page with the stretch past big,
// her picture when both copies are far, and the young of two carriers.
import "./fixtures/rooms.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setFrames, frameOf, cross } from "../src/genome.mjs";
import { withSeals } from "./fixtures/sealed.mjs";
import { rng } from "../../species/framework/draws.mjs";
import { copyValue, LOCI } from "../../species/framework/catalogue.mjs";
import * as S from "../src/state.mjs";
import * as U from "../src/cassette-use.mjs";
import * as N from "../src/nursery.mjs";
import { podIntent } from "../src/intents/nursery.mjs";
import { makeCassette } from "../../species/framework/cassette.mjs";
import { hatchcardBuild } from "../src/views/hatchcard-props.mjs";
import { pageView } from "../src/views/page-props.mjs";
import { podsBuild } from "../src/views/pods-props.mjs";
import { coatOf } from "../src/stands.mjs";
import { lookOf } from "../../species/framework/describe.mjs";

const here = path.dirname(fileURLToPath(import.meta.url)), fdir = path.resolve(here, "../../species/frames/language"), specs = path.resolve(here, "../../ui/specs/station");
setFrames(withSeals(readdirSync(fdir).filter((f) => f.startsWith("species-")).map((f) => JSON.parse(readFileSync(path.join(fdir, f), "utf8")))));
const J = (f) => JSON.parse(readFileSync(path.join(specs, f), "utf8")), pods = J("pods.json"), hatchSpec = J("hatchcard.json");
const SIZE = "signature.size", FAR = 0.363051, settings = { ...S.DEFAULT_SETTINGS, economy: "decided", rooms: 3 };
const fr = frameOf("S01"), made = (looks, extra = {}) => ({ ...makeCassette(fr, looks).cassette, ...extra });

function world(essence) {
  const st = S.newStation("w1", 0, 1000); S.normalize(st); st.s = essence;
  S.keepCassettes(st, { cassettes: [{ no: 1, seed: 7, owner: 4, name: "Rowan", words: [], cassette: made({ [SIZE]: FAR }, { reach: true }) }] });
  const pod = st.tray[0]; assert.ok(U.putIn(st, pod, "7:1").ok);
  return { st, pod, key: N.shelfRows(st)[0].key };
}
const host = (st, key) => { const h = { st, settings, specs: { pods }, said: [], saved: 0, ui: { screen: "pods", pods: { view: "pod", podKey: key, act: "grow" } }, now: () => 5_000_000, save() { h.saved++; }, goto() {}, say: (t) => h.said.push(t) }; return h; };
const foot = (st, key) => podsBuild({ st, settings, ui: { view: "pod", podKey: key, act: "grow", armGrow: true }, now: Date.now(), focus: null }, pods);

test("the rare cassette costs 4 Essence, the ordinary one 2", () => {
  assert.deepEqual([U.essenceOf({ cassette: { reach: true } }), U.essenceOf({ cassette: {} }), U.CASSETTE_ESSENCE, U.RARE_ESSENCE], [4, 2, 2, 4]);
});

test("Grow it with the rare cassette asks first with the price, then grows: 4 Essence spent, the cassette used up, the far copy written", () => {
  const { st, pod, key } = world(9), h = host(st, key);
  podIntent(h, "", "confirm");
  assert.equal(h.ui.pods.armGrow, true, "the first press asks");
  assert.equal(st.s, 9, "nothing spent by the ask");
  podIntent(h, "", "confirm");
  assert.equal(st.s, 5, "4 Essence");
  assert.ok(st.cassettesUsed.includes("7:1") && !pod.cassette);
  assert.ok(JSON.stringify(st.tray.concat(st.caps)).includes("Rowan"), "the capsule remembers whose cassette it was");
});

test("the ask's foot shows the price of 4", () => {
  const { st, key } = world(9), view = foot(st, key);
  assert.match(JSON.stringify(view.line), /4/);
});

test("short of Essence nothing is spent and the cassette stays in the slot", () => {
  const { st, pod, key } = world(3), h = host(st, key);
  podIntent(h, "", "confirm"); podIntent(h, "", "confirm");
  assert.equal(st.s, 3); assert.ok(pod.cassette, "stays in the slot"); assert.equal(h.ui.pods.armGrow ?? false, false);
  assert.ok(h.said.length > 0, "it says it is short");
  assert.deepEqual(U.growPod(st, pod, settings, 5_000_000).why, "short");
});

function hatch(essence) {
  const { st, pod } = world(essence), grown = U.growPod(st, pod, settings, 1000); assert.ok(grown.ok, grown.why); S.skipBud(st, settings);
  const o = S.openBud(st, null, settings, 1000 + 60 * 60000); assert.ok(o.ok); return { st, young: o.mibi };
}

test("her hatch card names the cassette's copy: Signature size, past big, one copy; her record keeps a far copy", () => {
  const { st, young } = hatch(9);
  const line = hatchcardBuild({ st, settings, mibi: young }, hatchSpec).overlay.regions.cassette;
  assert.equal(line, "From Rowan's cassette: one copy of signature size, past big");
  const copies = young.genome.loci[SIZE].map((c) => copyValue(LOCI.get(SIZE), c) ?? c);
  assert.ok(young.genome.loci[SIZE].some((c) => (typeof c === "number" ? c : copyValue(LOCI.get(SIZE), c)) > 0.33 + 1e-9), JSON.stringify(copies));
});

const page = (st, mibi, trait = 0) => { let out; pageView({}, { st, ui: { page: mibi.id, lane: 2, at: "scale", trait } }, pods, (r) => { out = r; return 1; }); return out; };

test("her page: the bar shows the stretch past big with the notch, her mark where her two copies put her; a wild Loika's bar is as before", () => {
  const { st, young } = hatch(9), mine = page(st, young).sc, kept = young.genome.loci[SIZE];
  young.genome.loci[SIZE] = ["low", "high"];
  const plain = page(st, young).sc; young.genome.loci[SIZE] = kept;
  assert.ok(mine.bar.reach != null && mine.bar.reach > mine.bar.x0 && mine.bar.reach < mine.bar.x1, "the notch lies inside the bar");
  assert.equal(plain.bar.reach, null, "no stretch for a Loika with no far copy");
  assert.ok(mine.she.x >= mine.bar.x0 && mine.she.x <= mine.bar.x1);
  assert.equal(mine.ends.length, 4, "the far end's picture stands at the bar's end"); assert.equal(plain.ends.length, 3);
  assert.equal(mine.ends.at(-1).cx, mine.bar.x1);
});

test("a young of two who carry a far copy can have both; she wears the signed crown, and only she (one far copy or none keeps the big one)", () => {
  const a = { id: 1, genome: structuredClone(hatch(9).young.genome) }, b = { id: 2, genome: structuredClone(a.genome) };
  const r = rng("two-carriers"); let both = 0, one = 0;
  for (let i = 0; i < 200; i++) {
    const kid = cross(fr, a, b, { rng: r }), far = kid.loci[SIZE].filter((c) => (typeof c === "number" ? c : copyValue(LOCI.get(SIZE), c)) > 0.33 + 1e-9).length;
    if (far === 2) { both++; assert.equal(lookOf(fr, fr.chapters[2].traits[0], kid), "past big"); } else if (far === 1) one++;
  }
  assert.ok(both > 20 && one > 20, `both ${both}, one ${one}`);
  const looks = { "body-hue": "between", "body-value": "dark", "signature-size": "past big" };
  assert.equal(coatOf("S01", looks), "between-dark+reach");
  assert.equal(coatOf("S01", { ...looks, "signature-size": "big" }), "between-dark");
  assert.equal(coatOf("S01", { ...looks, "body-hue": "redder" }), "redder-dark", "another coat has no crown master yet: the big one");
  assert.equal(coatOf("S01", { "signature-size": "big" }), null);
  assert.equal(coatOf("S03", { "signature-size": "past big" }), null, "a kind with no such master");
});
