// station-first-session-4: in a fresh game the young who hatched is the only mibi, and she is in no room yet. Her hatch card stays up until he presses (it was sent back to the room on the next frame).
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
import { G, UI, SPECS } from "../src/game.mjs";
import { createHost, screenProps } from "../src/host.mjs";
import { openHatchCard } from "../src/intents/hatchcard.mjs";

const here = path.dirname(fileURLToPath(import.meta.url)), fdir = path.resolve(here, "../../species/frames/language"), sdir = path.resolve(here, "../../ui/specs/station");
setFrames(withSeals(readdirSync(fdir).filter((f) => f.startsWith("species-")).map((f) => JSON.parse(readFileSync(path.join(fdir, f), "utf8")))));
for (const f of readdirSync(sdir).filter((n) => n.endsWith(".json") && !n.endsWith(".props.json"))) SPECS[f.slice(0, -5)] = JSON.parse(readFileSync(path.join(sdir, f), "utf8"));

test("the first young, alone in her capsule, keeps her hatch card over the frames that follow", () => {
  const T0 = 1_000_000;
  G.st = oneStation("w1", 0, T0); S.normalize(G.st); G.sv = { v: 10, wid: "w1", turn: 0, carried: [], carryReqs: [], st: G.st };
  assert.ok(S.growPod(G.st, G.st.tray[0], S.DEFAULT_SETTINGS, T0).ok); S.skipBud(G.st, S.DEFAULT_SETTINGS);
  const o = S.openBud(G.st, G.sv, S.DEFAULT_SETTINGS, T0 + 60 * 60000); assert.ok(o.ok);
  createHost({ send: () => {}, nowMs: () => 0, light: () => "day", motion: () => false });
  UI.idle = false; UI.screen = "habitat"; UI.hab.id = o.mibi.id; openHatchCard({ ui: UI }, o.mibi);
  for (let i = 0; i < 3; i++) screenProps();
  assert.equal(UI.screen, "habitat", "she is still up close");
  assert.deepEqual(UI.hab.hatchcard, { id: o.mibi.id }, "the card waits for his press");
});
