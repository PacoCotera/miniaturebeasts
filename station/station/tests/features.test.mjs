// Features of a room (S5 step 2): the wading pool in the Reeds room. The price is taken once, the clock runs on real time across a reload, the doing is written once and pays once, an old save loads.   node --test station/station/tests/features.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setFrames } from "../src/genome.mjs";
import * as S from "../src/state.mjs";
import * as F from "../src/features.mjs";
import { callOf, callersOf, lineFor, subjectOf } from "../src/call.mjs";
S.useNameList("en-short-1");

const here = path.dirname(fileURLToPath(import.meta.url)), fdir = path.resolve(here, "../../species/frames/language");
setFrames(readdirSync(fdir).filter((f) => f.startsWith("species-")).map((f) => JSON.parse(readFileSync(path.join(fdir, f), "utf8"))));
const settings = { ...S.DEFAULT_SETTINGS, economy: "decided" };
const T0 = Date.UTC(2026, 11, 13, 12, 0, 0), REEDS = 1;
function world({ e = 9 } = {}) {
  const st = S.freshSt("w1", 5, 1000); S.normalize(st); st.rooms = 2; st.e = e; st.firstMibi = false;
  S.seedAdults(st, "S01", 7, 2, settings); for (const m of st.mibis) m.born = 1;
  return st;
}
const reload = (st) => { const c = JSON.parse(JSON.stringify(st)); S.normalize(c); return c; };

const BOULDERS = 2;
const roomOf = (st, theme) => st.roomMeta.findIndex((_, i) => S.roomMeta(st, i).theme === theme);
// a spot's piece width at its size: the widest piece a room can have there
const widest = (st, room, spot) => Math.max(...F.kindsOf(st, room).map((kind) => F.pieceOf(kind, spot.size).w));
test("Reeds and Boulders have five spots each, the two sizes; every tap box is 48 tall and none overlaps another (the two Boulders spots moved for the worn path touch their neighbour, 0 clear); Roots and Ferns have none yet", () => {
  const st = world(); st.rooms = 4; S.normalize(st);
  for (const room of [REEDS, BOULDERS]) {
    const spots = F.spotsOf(st, room); assert.equal(spots.length, 5);
    const boxes = spots.map((s) => { const w = F.SPEC.sizes[s.size].ring[0], h = Math.max(48, F.SPEC.sizes[s.size].ring[1]); return [s.x - w / 2, s.foot - h, s.x + w / 2, s.foot]; });
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) { const a = boxes[i], b = boxes[j]; assert.ok(a[2] <= b[0] || b[2] <= a[0] || a[3] <= b[1] || b[3] <= a[1], `room ${room} spots ${i} and ${j} do not overlap`); }
    assert.ok(spots.every((s) => s.x - widest(st, room, s) / 2 >= 176 && s.x + widest(st, room, s) / 2 <= 866), "every picture stands whole in the window (painting x 176 to 866)");
    assert.equal(spots.filter((s) => s.size === "front").length, 1, "one front spot and four back ones");
  }
  assert.equal(F.spotsOf(st, 0).length, 0, "Roots has none yet"); assert.equal(F.spotsOf(st, 3).length, 0, "Ferns has none yet");
  assert.ok(F.SPEC.sizes.back.scale > 0.69 && F.SPEC.sizes.back.scale < 0.71, "back ones about 0.7");
  for (const kind of F.KINDS) { const f = F.pieceOf(kind, "front"), k = F.pieceOf(kind, "back"); assert.ok(Math.abs(k.w / f.w - F.SPEC.sizes.back.scale) < 0.03, kind + " back piece about 0.7 of the front"); }
});
test("a room lists only the features painted for its light: Reeds the wading pool and the reed bed, Boulders turf, worn path, rock shelf, shingle bank and dew cup, Roots and Ferns none", () => {
  const st = world(); st.rooms = 4; S.normalize(st);
  assert.deepEqual(F.kindsOf(st, REEDS), ["pool", "reedbed"]); assert.deepEqual(F.kindsOf(st, BOULDERS), ["turf", "path", "shelf", "shingle", "cup"]);
  assert.deepEqual(F.kindsOf(st, 0), []); assert.deepEqual(F.kindsOf(st, 3), []);
  assert.equal(F.buildFeature(st, settings, { room: BOULDERS, spot: 0, kind: "pool", now: T0 }).key, "kind", "no pool in Boulders");
  assert.equal(F.buildFeature(st, settings, { room: REEDS, spot: 0, kind: "turf", now: T0 }).key, "kind", "no turf in Reeds");
  assert.equal(F.buildFeature(st, settings, { room: BOULDERS, spot: 0, kind: "reedbed", now: T0 }).key, "kind", "no reed bed in Boulders");
  assert.deepEqual(F.pictureIds("roots", "day"), []);
  assert.ok(F.pictureIds("boulders", "dusk").every((id) => /^room-boulders-(turf|path|shelf|shingle|cup)-(front|back)-dusk-\d+x\d+$/.test(id)));
});
test("prices and times: 1 Energy and 15 min for the reed bed, turf and worn path and 2 Energy and 15 min for the pool, 2 Energy and 30 min for the rock shelf and the shingle bank", () => {
  const st = world(); st.rooms = 4; S.normalize(st); st.featBuilt = 1;
  assert.deepEqual(["pool", "reedbed", "turf", "path", "shelf", "shingle"].map((kind) => [F.kindOf(kind).e, F.minutesFor(st, kind)]), [[2, 15], [1, 15], [1, 15], [1, 15], [2, 30], [2, 30]]);
});
test("building takes the price once, starts the clock, fills the spot; the first feature ever takes 3 minutes, the next by its own row", () => {
  const st = world(), r = F.buildFeature(st, settings, { room: REEDS, spot: 0, kind: "pool", now: T0 });
  assert.equal(r.ok, true); assert.equal(st.e, 7, "2 Energy, once"); assert.equal(r.feature.minutes, 3);
  assert.equal(F.spotFree(st, REEDS, 0), false);
  const again = F.buildFeature(st, settings, { room: REEDS, spot: 0, kind: "pool", now: T0 + 1 }); assert.equal(again.ok, false); assert.equal(again.key, "taken"); assert.equal(st.e, 7, "a refused build takes nothing");
  const second = F.buildFeature(st, settings, { room: REEDS, spot: 1, kind: "reedbed", now: T0 }); assert.equal(second.feature.minutes, 15); assert.equal(st.e, 6);
});
test("not enough Energy: refused with the short key and nothing is taken", () => {
  const st = world({ e: 1 }), r = F.buildFeature(st, settings, { room: REEDS, spot: 0, kind: "pool", now: T0 });
  assert.equal(r.ok, false); assert.equal(r.key, "short"); assert.equal(st.e, 1); assert.equal(F.featuresOf(st).length, 0); assert.equal(st.featBuilt, 0);
});
test("the clock is the real time, across a reload; nothing waits on the game being open", () => {
  const st = world(); F.buildFeature(st, settings, { room: REEDS, spot: 1, kind: "pool", now: T0 }); F.buildFeature(st, settings, { room: REEDS, spot: 2, kind: "reedbed", now: T0 });   // the first takes 3, the second 15
  let c = reload(st); const [a, b] = F.featuresOf(c);
  assert.equal(F.minLeft(a, T0), 3); assert.equal(F.minLeft(a, T0 + 60000), 2); assert.equal(F.isDone(a, T0 + 179999), false); assert.equal(F.isDone(a, T0 + 180000), true);
  assert.equal(F.minLeft(b, T0 + 14 * 60000 + 1), 1); assert.equal(F.isDone(b, T0 + 15 * 60000), true);
  c = reload(c); assert.equal(F.featuresOf(c).length, 2, "a second reload keeps both"); assert.equal(c.e, st.e, "reloading takes nothing");
  assert.equal(F.minLeft(F.featuresOf(c)[0], T0 + 10 * 60000), 0, "done while the game was closed");
  assert.equal(F.isDone(a, 5), false, "an unset device clock reads as not done");
});
test("her doing is written once and pays once: the Loika's Efficiency, at its true place, with what was seen", () => {
  const st = world(), m = st.mibis[0], other = st.mibis[1], d0 = st.d;
  const first = F.seeAtFeature(st, m, "pool", 0, T0);
  assert.equal(first.ok, true); assert.equal(first.msg, m.name + "'s page has a new line."); assert.equal(st.d, d0 + 1, "1 Data, as a first habit");
  const pg = S.pageOf(m), t = first.trait; assert.equal(t.id, "efficiency"); assert.equal(S.pageKnown(m, t), 1, "pinned: at its true place");
  assert.ok(S.pageRead(m).includes("stamina")); assert.equal(F.writtenOf(m, "efficiency"), "written: seen wading in the pool"); assert.equal(pg.written.efficiency, "seen wading in the pool");
  const again = F.seeAtFeature(st, m, "pool", 0, T0 + 1000); assert.equal(again.ok, false); assert.equal(again.again, true); assert.equal(st.d, d0 + 1, "no second pay");
  const o = F.seeAtFeature(st, other, "pool", 0, T0); assert.equal(o.ok, true, "another Loika learns her own"); assert.equal(st.d, d0 + 2);
  const c = reload(st); assert.equal(F.seeAtFeature(c, c.mibis[0], "pool", 0, T0).ok, false, "who has been seen is in the save");
});
test("a kind with no doing at the pool does nothing yet", () => {
  const st = world(); S.seedAdults(st, "S03", 7, 1, settings); const m = st.mibis.find((x) => S.speciesOf(x) !== "S01"); if (!m) return;
  assert.equal(F.seeAtFeature(st, m, "pool", 0, T0).ok, false);
});
test("who may wade: a Loika, at a done pool of her room, and nobody else; unseen, nothing is written", () => {
  const st = world(), m = st.mibis[0]; S.seedAdults(st, "S03", 7, 1, settings); const o = st.mibis.find((x) => S.speciesOf(x) !== "S01");
  assert.equal(F.canWade(st, m, REEDS, T0), false, "no pool");
  F.buildFeature(st, settings, { room: REEDS, spot: 0, kind: "pool", now: T0 });
  assert.equal(F.canWade(st, m, REEDS, T0), false, "still building");
  assert.equal(F.canWade(st, m, REEDS, T0 + 4 * 60000), true, "done");
  assert.equal(F.canWade(st, m, 0, T0 + 4 * 60000), false, "another room's pool");
  if (o) assert.equal(F.canWade(st, o, REEDS, T0 + 4 * 60000), false, "a kind with no row there ignores it (the Tuikis)");
  assert.equal(F.footOf(m, "pool"), m.name + " \u00b7 wading in the pool"); if (o) assert.equal(F.footOf(o, "pool"), "");
  assert.equal(m.page?.written?.efficiency, undefined, "not seen: nothing written"); assert.deepEqual(m.featSeen ?? [], []);
});
test("an old save loads with no features and nothing else changed", () => {
  const st = world(); delete st.features; delete st.featBuilt; const c = JSON.parse(JSON.stringify(st)); S.normalize(c);
  assert.deepEqual(c.features, []); assert.equal(c.featBuilt, 0); assert.equal(c.e, st.e);
  assert.equal(F.buildFeature(c, settings, { room: REEDS, spot: 0, kind: "pool", now: T0 }).ok, true);
});

// ---- every behaviour of the built features (the words file): written once, paid once, per mibi per behaviour ----
const ROWS = [["reedbed", "S01", 0, "drive", "threading the reeds"], ["pool", "S01", 0, "efficiency", "wading in the pool"], ["pool", "S02", 0, "nerve", "dipping a paw in the pool"], ["pool", "S07", 0, "nerve", "stepping into the pool"],
  ["turf", "S02", 0, "pace", "trundling over the turf"], ["turf", "S03", 0, "weave", "weaving through the turf"], ["turf", "S03", 1, "turning", "turning about in the turf"], ["turf", "S07", 0, "reserve", "pushing on through the turf"],
  ["shelf", "S03", 0, "strength", "climbing the rock shelf"], ["shelf", "S03", 1, "nerve", "hopping down from the rock shelf"], ["shelf", "S07", 0, "thrift", "settled on the rock"], ["shelf", "S07", 1, "curiosity", "sniffing round the rock"],
  ["shingle", "S02", 0, "curiosity", "nosing along the shingle"], ["shingle", "S03", 0, "curiosity", "poking about in the shingle"], ["shingle", "S03", 1, "thrift", "picking her way over the shingle"], ["shingle", "S07", 0, "stride", "lumbering along the shingle"],
  ["path", "S02", 0, "waddle", "waddling down the path"], ["path", "S02", 1, "turning", "turning round at the end of the path"], ["path", "S03", 0, "reserve", "digging by the path"], ["path", "S03", 1, "pace", "trotting along the path"], ["path", "S03", 2, "stride", "taking the path in long steps"], ["path", "S07", 0, "strength", "tramping down the path"]];
const withKind = (species) => { const st = world(); st.rooms = 4; S.normalize(st); S.seedAdults(st, species, 7, 1, settings); const m = st.mibis.find((x) => S.speciesOf(x) === species); m.born = 1; return { st, m }; };
test("each row of the words file: the foot line says it, her page writes it once with 'written: seen ...', the message shows and 1 Data is paid once", () => {
  for (const [kind, species, idx, trait, words] of ROWS) {
    const { st, m } = withKind(species), d0 = st.d;
    assert.equal(F.footOf(m, kind, idx), m.name + " \u00b7 " + words, `${kind} ${species} ${idx}: the foot`);
    const first = F.seeAtFeature(st, m, kind, idx, T0);
    assert.equal(first.ok, true, `${kind} ${species} ${idx}`); assert.equal(first.trait.id, trait); assert.equal(first.msg, m.name + "'s page has a new line."); assert.equal(st.d, d0 + 1);
    assert.equal(F.writtenOf(m, trait), "written: seen " + words);
    assert.equal(F.seeAtFeature(st, m, kind, idx, T0 + 1).again, true, "once"); assert.equal(st.d, d0 + 1, "paid once");
    assert.equal(F.seeAtFeature(reloadSt(st), reloadSt(st).mibis.find((x) => x.id === m.id), kind, idx, T0).again, true, "in the save");
  }
  assert.equal(ROWS.length, 22, "the words file's rows for the six built features");
});
const reloadSt = (st) => { const c = JSON.parse(JSON.stringify(st)); S.normalize(c); return c; };
test("two behaviours on one feature are each written once: the Tuikis' two at the rock shelf pay 2 Data in all, in either order", () => {
  const { st, m } = withKind("S03"), d0 = st.d;
  assert.equal(F.seeAtFeature(st, m, "shelf", 1, T0).ok, true); assert.equal(F.seeAtFeature(st, m, "shelf", 0, T0).ok, true); assert.equal(st.d, d0 + 2);
  assert.deepEqual(m.featSeen.slice().sort(), ["shelf", "shelf#1"]);
});
test("a kind without a row never uses a feature: no entry in her list, no foot line, nothing written", () => {
  const sets = { S01: ["pool", "reedbed"], S02: ["pool", "turf", "path", "shingle"], S03: ["turf", "path", "shelf", "shingle", "cup"], S07: ["pool", "turf", "path", "shelf", "shingle"] };
  for (const [species, kinds] of Object.entries(sets)) {
    const { st, m } = withKind(species);
    for (const kind of F.KINDS) {
      assert.equal(F.doingsOf(kind, m).length > 0, kinds.includes(kind), `${species} at ${kind}`);
      if (!kinds.includes(kind)) { assert.equal(F.seeAtFeature(st, m, kind, 0, T0).ok, false); assert.equal(F.footOf(m, kind, 0), ""); }
    }
  }
});
test("what she may do in a room: only the done features of that room, each behaviour with its mode", () => {
  const { st, m } = withKind("S03"); F.buildFeature(st, settings, { room: BOULDERS, spot: 0, kind: "shelf", now: T0 }); F.buildFeature(st, settings, { room: BOULDERS, spot: 1, kind: "turf", now: T0 });
  assert.deepEqual(F.doesAt(st, m, BOULDERS, T0), [], "nothing is done while building");
  const later = T0 + 40 * 60000;
  assert.deepEqual(F.doesAt(st, m, BOULDERS, later).map((one) => `${one.kind}:${one.idx}:${one.mode}`).sort(), ["shelf:0:on", "shelf:1:on", "turf:0:along", "turf:1:along"]);
  assert.deepEqual(F.doesAt(st, m, REEDS, later), [], "another room's features are not hers here");
});
test("the worn path: Untuva walks it and turns at its end, the Tuikis digs beside it and trots and strides along it, the Azkon tramps down it; its modes are along, turn and on", () => {
  const { st: s2, m: untuva } = withKind("S02"), { st: s3, m: tuikis } = withKind("S03"), { st: s7, m: azkon } = withKind("S07");
  assert.deepEqual(F.doingsOf("path", untuva).map((one) => one.mode), ["along", "turn"]);
  assert.deepEqual(F.doingsOf("path", tuikis).map((one) => one.mode), ["on", "along", "along"]);
  assert.deepEqual(F.doingsOf("path", azkon).map((one) => one.mode), ["along"]);
  assert.equal(F.doingsOf("path", withKind("S01").m).length, 0, "the Loika has no row at the path");
  assert.ok(s2 && s3 && s7);
});
test("the worn path is flat and flush: no raised body, a hold round the strip that is thin, a sort row at the top, a span with its own feet", () => {
  for (const size of ["front", "back"]) {
    const p = F.pieceOf("path", size);
    assert.equal(p.sortRow, 0, "every mibi in front of it"); assert.ok(p.hold[1] <= 6 && p.hold[2] <= 10, "a thin hold");
    assert.equal(p.spanFeet.length, 2); assert.ok(p.span[1] > p.span[0] + 60, "a run to walk along");
    assert.ok(p.stand[0][0] >= p.span[0] && p.stand[0][0] <= p.span[1], "her stand point is on the run");
  }
});
test("a mibi leaves a feature when her stay ends and may come back: the second and third visit write nothing and pay nothing", () => {
  const { st, m } = withKind("S01"), d0 = st.d;
  const visits = [1, 2, 3].map((n) => F.seeAtFeature(st, m, "pool", 0, T0 + n));   // in, out, in again, out, in again
  assert.deepEqual(visits.map((v) => !!v.ok), [true, false, false]); assert.deepEqual(visits.map((v) => !!v.again), [false, true, true]);
  assert.equal(st.d, d0 + 1, "paid once"); assert.deepEqual(m.featSeen, ["pool"]); assert.equal(F.writtenOf(m, "efficiency"), "written: seen wading in the pool");
});
test("a room holds three features: the fourth is refused and costs nothing; an old save with five loads and keeps five", () => {
  const st = world({ e: 20 }); assert.equal(F.SPEC.maxPerRoom, 3);
  st.features = [0, 1, 2].map((spot) => ({ room: REEDS, spot, kind: "reedbed", start: T0, minutes: 15 })); st.featBuilt = 3;   // doubles, as an old save holds
  assert.equal(F.roomFull(st, REEDS), true);
  const e = st.e, n = st.featBuilt, fourth = F.buildFeature(st, settings, { room: REEDS, spot: 3, kind: "reedbed", now: T0 });
  assert.equal(fourth.ok, false); assert.equal(fourth.key, "full"); assert.equal(st.e, e, "a refused build takes nothing");
  assert.equal(st.featBuilt, n); assert.equal(F.featuresOf(st).length, 3);
  assert.equal(F.ringsOf(st, REEDS, 3).items[3].state, "taken", "a full room's other spots offer nothing");
  assert.match(F.SPEC.strings.full, /full: three features/);
  const old = world({ e: 20 }); old.featBuilt = 5;
  old.features = [0, 1, 2, 3, 4].map((spot) => ({ room: REEDS, spot, kind: "reedbed", start: T0, minutes: 15 }));
  const c = reload(old); assert.equal(F.featuresOf(c).length, 5, "an old save keeps all five"); assert.equal(F.roomFull(c, REEDS), true);
  assert.equal(F.buildFeature(c, settings, { room: REEDS, spot: 0, kind: "pool", now: T0 }).ok, false);
});

// ---- a room's ground, what a kind likes, and at home (S5 step 4) ----
test("a room's ground is its painting's own plus the ground of each feature built there and done, never one still building", () => {
  const st = world({ e: 20 }); st.rooms = 4; S.normalize(st);
  assert.deepEqual([...F.roomGround(st, REEDS, T0)].sort(), ["path", "reeds"]); assert.deepEqual([...F.roomGround(st, BOULDERS, T0)].sort(), ["grass", "rock"]);
  assert.deepEqual([...F.roomGround(st, 0, T0)], [], "a room with no ground of its own and nothing built");
  F.buildFeature(st, settings, { room: REEDS, spot: 0, kind: "pool", now: T0 });
  assert.deepEqual([...F.roomGround(st, REEDS, T0 + 60000)].sort(), ["path", "reeds"], "still building");
  assert.deepEqual([...F.roomGround(st, REEDS, T0 + 4 * 60000)].sort(), ["path", "reeds", "shallow water"], "done");
  F.buildFeature(st, settings, { room: BOULDERS, spot: 0, kind: "shingle", now: T0 });
  assert.equal(F.roomGround(st, BOULDERS, T0 + 31 * 60000).has("shore"), true);
  assert.equal(F.roomGround(st, REEDS, T0 + 31 * 60000).has("shore"), false, "only the room it is built in");
});
const HOMES = { S01: ["reeds", "shallow water", "shore", "grass"], S02: ["grass", "shore", "path", "shallow water"], S03: ["rock", "path", "grass", "shore"], S07: ["rock", "shore", "path", "grass", "shallow water"] };
test("the card's likes are the walkthrough's list for each kind, most liked first, ticked where the room has it", () => {
  for (const [species, words] of Object.entries(HOMES)) {
    const { st, m } = withKind(species); m.room = BOULDERS;
    assert.deepEqual(F.likesOf(st, m, T0).map((like) => like.word), words, species);
    assert.deepEqual(F.likesOf(st, m, T0).filter((like) => like.has).map((like) => like.word), words.filter((word) => word === "rock" || word === "grass"), species + " in Boulders");
  }
});
// [species, room, the features that make her at home]: Reeds can be given only the pool and the reed bed, Boulders only turf, path,
// shelf and shingle, so a kind whose first two likes need ground the room cannot be given is never at home there (the list is empty).
const AT_HOME = [["S01", REEDS, ["pool"]], ["S01", BOULDERS, []], ["S02", REEDS, []], ["S02", BOULDERS, ["shingle"]],
  ["S03", REEDS, []], ["S03", BOULDERS, ["path"]], ["S07", REEDS, []], ["S07", BOULDERS, ["shingle"]]];
test("at home: the room has her kind's first two likes; every kind in Reeds and Boulders, bare and with features", () => {
  for (const [species, room, kinds] of AT_HOME) {
    const { st, m } = withKind(species); m.room = room; st.e = 99;
    assert.equal(F.atHome(st, m, T0), false, `${species} in room ${room}, bare`);
    // every feature the room can have (up to the room's limit), done: she is at home only where the list says so
    F.kindsOf(st, room).forEach((kind, i) => { F.buildFeature(st, settings, { room, spot: i, kind, now: T0 }); });
    if (!kinds.length) assert.equal(F.atHome(st, m, T0 + 31 * 60000), false, `${species} in room ${room} with all it can have`);
    else {   // just the features that make her at home: not while building, at home once done
      const one = withKind(species); one.m.room = room; one.st.e = 99;
      kinds.forEach((kind, i) => { F.buildFeature(one.st, settings, { room, spot: i, kind, now: T0 }); });
      assert.equal(F.atHome(one.st, one.m, T0 + 1000), false, `${species} in room ${room}: building is not built`);
      assert.equal(F.atHome(one.st, one.m, T0 + 31 * 60000), true, `${species} in room ${room} with ${kinds}`);
    }
  }
});
test("a kind is built once in a room; doubles of an old save load and stay", () => {
  const st = world();
  assert.equal(F.buildFeature(st, settings, { room: REEDS, spot: 0, kind: "pool", now: T0 }).ok, true);
  const e = st.e, again = F.buildFeature(st, settings, { room: REEDS, spot: 1, kind: "pool", now: T0 + 1 });
  assert.equal(again.ok, false); assert.equal(again.key, "once"); assert.equal(st.e, e, "nothing taken");
  assert.equal(F.featuresOf(st).length, 1);
  assert.equal(F.buildBlock(st, settings, REEDS, 1, "reedbed"), null, "another kind still builds");
  assert.equal(F.buildFeature(st, settings, { room: REEDS, spot: 1, kind: "reedbed", now: T0 }).ok, true);
  const old = world(); old.features = [0, 1].map((spot) => ({ room: REEDS, spot, kind: "pool", start: T0, minutes: 3 }));
  const back = reload(old); assert.equal(F.featuresOf(back).length, 2, "doubles kept");
  assert.equal(F.buildBlock(back, settings, REEDS, 2, "pool").key, "once", "only refused another");
  const full = world(); full.features = [0, 1, 2].map((spot) => ({ room: REEDS, spot, kind: "pool", start: T0, minutes: 3 }));
  assert.equal(F.buildBlock(full, settings, REEDS, 3, "pool").key, "full", "the full room's rule comes first");
});
test("a room with every kind it offers built has nothing to add: Reeds with pool and reed bed says so; one kind left, or three features, is as before", () => {
  const st = world();
  assert.equal(F.roomClosed(st, REEDS), null);
  F.buildFeature(st, settings, { room: REEDS, spot: 0, kind: "pool", now: T0 });
  assert.equal(F.roomClosed(st, REEDS), null, "one kind left: Add a feature stays");
  F.buildFeature(st, settings, { room: REEDS, spot: 1, kind: "reedbed", now: T0 });
  assert.equal(F.roomClosed(st, REEDS), "all");
  assert.match(F.SPEC.strings.all, /has all its features/);
  const full = world(); full.features = [0, 1, 2].map((spot) => ({ room: REEDS, spot, kind: "pool", start: T0, minutes: 3 }));
  assert.equal(F.roomClosed(full, REEDS), "full", "full comes first");
});
test("a call: a second call has a higher number than the first, and one in the pool is not offered for the reed bed, so the line and the check name the same mibi", () => {
  const st = world(); st.face = { room: REEDS };
  st.features = [{ room: REEDS, spot: 0, kind: "pool", start: T0 - 1e6, minutes: 3 }, { room: REEDS, spot: 1, kind: "reedbed", start: T0 - 1e6, minutes: 15 }];
  const [a, b] = st.mibis, host = { st, now: () => T0 }, residents = st.mibis.map((m) => ({ id: String(m.id), does: [{ kind: "pool" }, { kind: "reedbed" }] }));
  const items = (wading) => [{ spot: 0, kind: "pool", state: "built", callers: callersOf(st, residents, "pool", wading) }, { spot: 1, kind: "reedbed", state: "built", callers: callersOf(st, residents, "reedbed", wading) }];
  // 1: the number comes from the counter, which a finished call does not reset
  const state = { who: { spot: 0, id: String(a.id) }, call: null, wading: [], callSeq: 0 };
  const first = callOf(host, state, 0, items([])); assert.equal(first.seq, 1); state.callSeq = first.seq; state.call = null;   // she came, did it and left
  assert.equal(callOf(host, state, 0, items([])).seq, 2, "the second call is a new number");
  // 2: a is in the pool; the reed bed offers b, and the check calls b; the pool itself is refused while she is in it
  state.wading = [{ id: String(a.id), kind: "pool", idx: 0 }]; state.who = { spot: 1, id: String(b.id) };
  const ring = (spot) => ({ items: items(state.wading), call: state.call, who: state.who, cant: null, wading: state.wading, now: T0 });
  assert.equal(callOf(host, state, 1, items(state.wading)).id, String(b.id)); assert.match(lineFor({}, st, 1, ring(1)).ok, new RegExp(b.name));
  state.who = { spot: 1, id: String(a.id) };
  assert.equal(callOf(host, state, 1, items(state.wading)), null, "the one in the pool is not called"); assert.equal(lineFor({}, st, 1, ring(1)).ok, undefined, "and the line shows no check");
  state.who = { spot: 0, id: String(b.id) }; assert.equal(callOf(host, state, 0, items(state.wading)), null, "the pool in use is refused"); assert.equal(lineFor({}, st, 0, ring(0)).ok, undefined);
});
test("the card follows the line: with the ring on a built feature the mibi the line speaks of (who does it, who is coming, who is offered), else nobody", () => {
  const st = world(); st.face = { room: REEDS };
  st.features = [{ room: REEDS, spot: 0, kind: "pool", start: T0 - 1e6, minutes: 3 }];
  const [a, b] = st.mibis, residents = st.mibis.map((m) => ({ id: String(m.id), does: [{ kind: "pool" }] }));
  const ring = (o) => ({ items: [{ spot: 0, kind: "pool", state: "built", callers: callersOf(st, residents, "pool", o.wading ?? []) }], call: o.call ?? null, who: o.who ?? null, cant: null, wading: o.wading ?? [], now: T0 });
  assert.equal(subjectOf(st, 0, ring({})), null, "nobody to speak of: the card stays as it is");
  assert.equal(subjectOf(st, 0, ring({ who: { spot: 0, id: String(a.id) } })).id, a.id, "the one offered");
  assert.equal(subjectOf(st, 0, ring({ who: { spot: 0, id: String(a.id) }, call: { id: String(b.id), spot: 0, seq: 1, at: T0 } })).id, b.id, "the one who is coming comes before the one offered");
  assert.equal(subjectOf(st, 0, ring({ wading: [{ id: String(a.id), kind: "pool", idx: 0 }], who: { spot: 0, id: String(b.id) } })).id, a.id, "the one who does it comes first");
  assert.equal(subjectOf(st, 5, ring({ who: { spot: 0, id: String(a.id) } })), null, "no feature there");
});

test("the face says she is gone (it started the room anew, or she left it): she goes from the list at a feature and from the call, with or without the screen up", async () => {
  const { wade, newViv } = await import("../src/intents/vivarium.mjs");
  const [a, b] = world().mibis, state = { ...newViv(), wading: [{ id: String(a.id), kind: "pool", idx: 0 }, { id: String(b.id), kind: "reedbed", idx: 1 }], call: { id: String(b.id), spot: 0, seq: 3 } };
  const host = { st: world(), ui: { screen: "library", viv: state } };
  wade(host, a.id, false, { gone: 1 }); assert.deepEqual(state.wading.map((o) => o.id), [String(b.id)], "gone from the list, the Library up");
  wade(host, b.id, false, { gone: 1 }); assert.deepEqual(state.wading, []); assert.equal(state.call, null, "and the call she was called by");
});
