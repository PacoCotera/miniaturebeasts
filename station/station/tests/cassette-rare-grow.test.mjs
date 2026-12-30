// Growing a young with the rare cassette (cassettes-rare-6): 4 Essence, asked twice, the far copy written; her hatch card,
// her page with the stretch past big, her picture when both copies are far, and the young of two carriers.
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
import { oneStation } from "./fixtures/one-pod.mjs";
import * as S from "../src/state.mjs";
import * as U from "../src/cassette-use.mjs";
import * as N from "../src/nursery.mjs";
import { podIntent } from "../src/intents/nursery.mjs";
import { makeCassette } from "../../species/framework/cassette.mjs";
import { hatchcardBuild } from "../src/views/hatchcard-props.mjs";
import { pageView } from "../src/views/page-props.mjs";
import { podsBuild } from "../src/views/pods-props.mjs";
import { coatOf, coatMaster, MARKED_PICTURE } from "../src/stands.mjs";
import { closeOf } from "../src/page.mjs";
import { placeMaster } from "../../ui/assets.mjs";
import { readIndex } from "../../ui/tools/index-io.mjs";
import { lookOf } from "../../species/framework/describe.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const fdir = path.resolve(here, "../../species/frames/language"), specs = path.resolve(here, "../../ui/specs/station");
const frameFiles = readdirSync(fdir).filter((file) => file.startsWith("species-"));
setFrames(withSeals(frameFiles.map((file) => JSON.parse(readFileSync(path.join(fdir, file), "utf8")))));
const load = (file) => JSON.parse(readFileSync(path.join(specs, file), "utf8"));
const pods = load("pods.json"), hatchSpec = load("hatchcard.json"), frameSpec = load("frame.json");
const metrics = JSON.parse(readFileSync(path.resolve(here, "../../../tools/station-face/metrics.json"), "utf8"));
const SIZE = "signature.size", FAR = 0.363051, settings = { ...S.DEFAULT_SETTINGS, economy: "decided", rooms: 3 };
const frame = frameOf("S01"), made = (looks, extra = {}) => ({ ...makeCassette(frame, looks).cassette, ...extra });
const isFar = (copy) => (typeof copy === "number" ? copy : copyValue(LOCI.get(SIZE), copy)) > 0.33 + 1e-9;

function world(essence) {
  const st = oneStation("w1", 0, 1000); S.normalize(st); st.s = essence;
  const row = { no: 1, seed: 7, owner: 4, name: "Rowan", words: [], cassette: made({ [SIZE]: FAR }, { reach: true }) };
  S.keepCassettes(st, { cassettes: [row] });
  const pod = st.tray[0]; assert.ok(U.putIn(st, pod, "7:1").ok);
  return { st, pod, key: N.shelfRows(st)[0].key };
}
function host(st, key) {
  const ui = { screen: "pods", pods: { view: "pod", podKey: key, act: "grow" } };
  const made = { st, settings, specs: { pods }, said: [], saved: 0, ui, now: () => 5_000_000, goto() {} };
  made.save = () => { made.saved++; }; made.say = (text) => made.said.push(text);
  return made;
}
const foot = (st, key) => {
  const ui = { view: "pod", podKey: key, act: "grow", armGrow: true };
  return podsBuild({ st, settings, ui, now: Date.now(), focus: null }, pods);
};

test("the rare cassette costs 4 Essence, the ordinary one 2", () => {
  assert.deepEqual([U.essenceOf({ cassette: { reach: true } }), U.essenceOf({ cassette: {} })], [4, 2]);
});

test("Grow it with the rare cassette asks first, then grows: 4 Essence spent, the cassette used up", () => {
  const { st, pod, key } = world(9), env = host(st, key);
  podIntent(env, "", "confirm");
  assert.equal(env.ui.pods.armGrow, true, "the first press asks");
  assert.equal(st.s, 9, "nothing spent by the ask");
  podIntent(env, "", "confirm");
  assert.equal(st.s, 5, "4 Essence");
  assert.ok(st.cassettesUsed.includes("7:1") && !pod.cassette);
  assert.ok(JSON.stringify(st.caps).includes("Rowan"), "the capsule remembers whose cassette it was");
});

test("the ask's foot shows the price of 4", () => {
  const { st, key } = world(9);
  assert.match(JSON.stringify(foot(st, key).line), /4/);
});

test("short of Essence nothing is spent and the cassette stays in the slot", () => {
  const { st, pod, key } = world(3), env = host(st, key);
  podIntent(env, "", "confirm"); podIntent(env, "", "confirm");
  assert.equal(st.s, 3); assert.ok(pod.cassette, "stays in the slot"); assert.equal(env.ui.pods.armGrow ?? false, false);
  assert.ok(env.said.length > 0, "it says it is short");
  assert.equal(U.growPod(st, pod, settings, 5_000_000).why, "short");
});

function hatch(essence) {
  const { st, pod } = world(essence), grown = U.growPod(st, pod, settings, 1000);
  assert.ok(grown.ok, grown.why); S.skipBud(st, settings);
  const opened = S.openBud(st, null, settings, 1000 + 60 * 60000); assert.ok(opened.ok);
  return { st, young: opened.mibi };
}

test("her hatch card names the cassette's copy: Signature size, past big, one copy; her record keeps a far copy", () => {
  const { st, young } = hatch(9);
  const line = hatchcardBuild({ st, settings, mibi: young }, hatchSpec).overlay.regions.cassette;
  assert.equal(line, "From Rowan's cassette: one copy of signature size, past big");
  assert.ok(young.genome.loci[SIZE].some(isFar), JSON.stringify(young.genome.loci[SIZE]));
});

function page(st, mibi) {
  let out; const ui = { page: mibi.id, lane: 2, at: "scale", trait: 0 };
  pageView({}, { st, ui, metrics, frameSpec }, pods, (picture) => { out = picture; return 1; });
  return out;
}

test("her page: the stretch past big with the notch, her mark by her two copies; a wild Loika's bar is as before", () => {
  const { st, young } = hatch(9), mine = page(st, young).sc, kept = young.genome.loci[SIZE];
  young.genome.loci[SIZE] = ["low", "high"];
  const plain = page(st, young).sc; young.genome.loci[SIZE] = kept;
  assert.ok(mine.bar.reach > mine.bar.x0 && mine.bar.reach < mine.bar.x1, "the notch lies inside the bar");
  assert.equal(plain.bar.reach, null, "no stretch for a Loika with no far copy");
  assert.ok(mine.she.x >= mine.bar.x0 && mine.she.x <= mine.bar.x1);
  assert.equal(mine.ends.length, 4, "the far end's picture stands at the bar's end"); assert.equal(plain.ends.length, 3);
  assert.equal(mine.ends.at(-1).cx, mine.bar.x1);
});

test("a young of two carriers can have both copies far; only she wears the signed crown", () => {
  const first = { id: 1, genome: structuredClone(hatch(9).young.genome) }, second = { id: 2, genome: structuredClone(first.genome) };
  const draw = rng("two-carriers"), trait = frame.chapters[2].traits[0]; let both = 0, one = 0;
  for (let i = 0; i < 200; i++) {
    const kid = cross(frame, first, second, { rng: draw }), far = kid.loci[SIZE].filter(isFar).length;
    if (far === 2) { both++; assert.equal(lookOf(frame, trait, kid), "past big"); } else if (far === 1) one++;
  }
  assert.ok(both > 20 && one > 20, `both ${both}, one ${one}`);
  const looks = { "body-hue": "between", "body-value": "dark", "signature-size": "past big" };
  assert.equal(coatOf("S01", looks), "between-dark+reach");
  assert.equal(coatOf("S01", { ...looks, "signature-size": "big" }), "between-dark");
  assert.equal(coatOf("S01", { ...looks, "body-hue": "redder" }), "redder-dark+reach", "every coat has its crown");
  assert.equal(coatOf("S01", { ...looks, "body-hue": "redder", markings: "spotted" }), "redder-dark+lay-spots+reach");
  assert.equal(coatOf("S01", { ...looks, "body-hue": "redder", "signature-size": "big" }), "redder-dark");
  assert.equal(coatOf("S01", { "signature-size": "big" }), null);
  assert.equal(coatOf("S04", { "signature-size": "past big" }), null, "a kind with no such master");
});

test("the ring of her Shape chapter stands on the signed larger crown only for the stand that has it", () => {
  assert.notDeepEqual(closeOf("S01", "shape", null, "between-dark+reach"), closeOf("S01", "shape"));
  assert.deepEqual(closeOf("S01", "shape", null, "between-dark"), closeOf("S01", "shape"));
  const [cx, cy] = closeOf("S01", "coat");
  assert.deepEqual(closeOf("S01", "coat", null, "between-dark+reach"), [1 - cx, cy],
    "the bare larger crown faces left: the coat ring stands on the same flank, mirrored");
});

test("all 54 coats wear their own larger crown, and the ring has a place on each", () => {
  const masters = readIndex(path.resolve(here, "../../ui/assets/masters")).masters;
  const pixels = { w: 304, h: 312, rgba: () => new Uint8ClampedArray(0) };
  for (const id of Object.keys(masters).filter((k) => k.includes("signature-reach"))) {
    placeMaster({ id, w: 304, h: 312, file: masters[id].file, hash: masters[id].sha256, signed: "test", status: "master" }, pixels);
  }
  const lays = [null, ...Object.values(MARKED_PICTURE)]; let n = 0;
  for (const t of ["redder", "between", "yellower"]) for (const sh of ["dark", "between", "light"]) for (const lay of lays) {
    const coat = `${t}-${sh}${lay ? "+" + lay : ""}+reach`, m = coatMaster("mibi-adult-S01-304x312", "S01", coat);
    assert.equal(m, `mibi-adult-S01-${t}-${sh}${lay ? "-" + lay : ""}-signature-reach-304x312`); n++;
    const [x, y] = closeOf("S01", "shape", null, coat);
    assert.ok(x > 0.3 && x < 0.7 && y > 0.1 && y < 0.25, `${coat} ring ${x},${y}`);
    assert.notEqual(coatMaster("mibi-adult-S01-calm-304x312", "S01", coat), m, "a room pose keeps the usual crown");
  }
  assert.equal(n, 54);
  const place = (lay) => closeOf("S01", "shape", null, `between-dark+${lay}+reach`);
  assert.notDeepEqual(place("lay-spots"), place("lay-saddle"), "each picture keeps its own pose");
});

for (const [kind, tint] of [["S02", "bluer"], ["S07", "redder"], ["S08", "redder"], ["S12", "redder"], ["S17", "redder"], ["S03", "redder"], ["S20", "greener"]]) test(`${kind}'s rare look: every coat and marking with a picture wears its own; the painted coat takes the plain one; a pose keeps the usual`, () => {
  const masters = readIndex(path.resolve(here, "../../ui/assets/masters")).masters, own = `mibi-adult-${kind}-rare-`;
  for (const id of Object.keys(masters).filter((k) => k.startsWith(own) && k.endsWith("-304x312"))) {
    placeMaster({ id, w: 304, h: 312, file: masters[id].file, hash: masters[id].sha256, signed: "test", status: "master" }, { w: 304, h: 312, rgba: () => new Uint8ClampedArray(0) });
  }
  const at = (coat, id = `mibi-adult-${kind}-304x312`) => coatMaster(id, kind, coat);
  assert.equal(at(`${tint}-dark+lay-bands+reach`), `${own}${tint}-dark-lay-bands-304x312`);
  assert.equal(at(`${tint}-dark+reach`), `${own}${tint}-dark-304x312`);
  assert.equal(at("between-between+reach"), `${own}304x312`, "the painted coat");
  const plainOwn = `${own}between-between-lay-plain-304x312`;
  assert.equal(at("between-between+lay-plain+reach"), masters[plainOwn] ? plainOwn : `${own}304x312`, "no plain-look picture: the stand's");
  if (kind === "S08") assert.equal(at("between-between+lay-spots+reach"), `${own}304x312`, "her spots are painted on every stand");
  assert.notEqual(at(`${tint}-dark+lay-bands+reach`, `mibi-adult-${kind}-curl-304x312`), `${own}${tint}-dark-lay-bands-304x312`, "a pose keeps the usual picture");
  assert.equal(at("between-dark+reach", "mibi-adult-S01-304x312"), "mibi-adult-S01-304x312", "a kind with no reach picture of the coat is as before");
});
