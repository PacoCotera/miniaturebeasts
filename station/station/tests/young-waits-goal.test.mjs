// station-first-session-4: while a young waits unplaced in her capsule the goal and the bottom line are about her ("<name> waits", the words her capsule uses), never "Find a first pod";
// the room's plate opens the Nursery with the ring on her capsule.
import "./fixtures/rooms.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setFrames } from "../src/genome.mjs";
import { withSeals } from "./fixtures/sealed.mjs";
import { oneStation } from "./fixtures/one-pod.mjs";
import * as S from "../src/state.mjs";
import { goalWords } from "../src/views/goal-words.mjs";
import { G, UI, SPECS } from "../src/game.mjs";
import { createHost, onFaceMessage } from "../src/host.mjs";

const here = path.dirname(fileURLToPath(import.meta.url)), fdir = path.resolve(here, "../../species/frames/language"), sdir = path.resolve(here, "../../ui/specs/station");
setFrames(withSeals(readdirSync(fdir).filter((f) => f.startsWith("species-")).map((f) => JSON.parse(readFileSync(path.join(fdir, f), "utf8")))));
const J = (f) => JSON.parse(readFileSync(path.join(sdir, f), "utf8")), frame = J("frame.json");
const T0 = 1_000_000;

function hatched() {   // a fresh game: the first pod grown and opened; the young waits in her capsule
  const st = oneStation("w1", 0, T0); S.normalize(st);
  assert.ok(S.growPod(st, st.tray[0], S.DEFAULT_SETTINGS, T0).ok); S.skipBud(st, S.DEFAULT_SETTINGS);
  const o = S.openBud(st, { v: 10, carried: [], carryReqs: [] }, S.DEFAULT_SETTINGS, T0 + 3_600_000); assert.ok(o.ok);
  return { st, young: o.mibi };
}

test("a young waits in her capsule: before she is named the goal and the line say 'She waits', after it her name", () => {
  const { st, young } = hatched(), sv = { v: 10, carried: [], carryReqs: [] };
  assert.equal(S.mibiById(st, young.id)?.id, young.id);
  const g = S.goalKey(st, sv, S.DEFAULT_SETTINGS), words = goalWords(g, true, frame);
  assert.equal(words.text, "She waits");
  assert.equal(S.need(st, sv, S.DEFAULT_SETTINGS).text, "She waits");
  assert.ok(S.renameMibi(st, S.mibiById(st, young.id), young.name).ok);   // keeping her name names her
  const named = goalWords(S.goalKey(st, sv, S.DEFAULT_SETTINGS), true, frame);
  assert.equal(named.text, S.cap(young.name) + " waits");
  assert.equal(S.need(st, sv, S.DEFAULT_SETTINGS).text, S.cap(young.name) + " waits");
});

test("once she is placed the ladder is the goal again", () => {
  const { st, young } = hatched(), sv = { v: 10, carried: [], carryReqs: [] };
  assert.ok(S.placeYoung(st, young.id, 0, S.DEFAULT_SETTINGS, T0 + 3_700_000).ok);
  assert.notEqual(S.goalKey(st, sv, S.DEFAULT_SETTINGS).key, "youngWaits");
});

test("the empty room's plate opens the Nursery with the ring on her capsule", () => {
  const { st } = hatched(); G.st = st; G.sv = { v: 10, wid: "w1", turn: 0, carried: [], carryReqs: [], st };
  for (const f of readdirSync(sdir).filter((n) => n.endsWith(".json") && !n.endsWith(".props.json"))) SPECS[f.slice(0, -5)] = J(f);
  const h = createHost({ send: () => {}, nowMs: () => 0, light: () => "day", motion: () => false }); h.save = () => {};
  UI.screen = "vivarium"; UI.idle = false; UI.viv.view = "room"; UI.viv.f = "plate.nursery";
  onFaceMessage(h, { t: "intent", seq: 1, screen: "vivarium", target: "plate.nursery", verb: "confirm" });
  assert.equal(UI.screen, "pods"); assert.deepEqual(UI.pods.ring, { z: "caps", i: S.waitingYoung(st).capsule });
});
