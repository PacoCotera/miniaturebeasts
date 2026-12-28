// The Caddy's mirror is kept at every dock, whichever way it arrives: the Station's own Dock key, the page's Dock control (`mb-dock`, which
// runs the same dock, or finds the Station already docked), and a lift writes none. Each path writes exactly one copy.
//   node --test station/station/tests/mirror-paths.test.mjs
import "./fixtures/rooms.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dock } from "../src/intents/frame.mjs";
import { oneStation } from "./fixtures/one-pod.mjs";
import * as S from "../src/state.mjs";

const frame = JSON.parse(readFileSync(fileURLToPath(new URL("../../ui/specs/station/frame.json", import.meta.url)), "utf8"));
function host() {
  const st = S.normalize(oneStation("wA", 0)), saves = [];   // normalized as the game does at every load (it adds st.pairTime, which a dock reads)   // normalized as the game does at every load (it adds st.pairTime, which a dock reads)
  st.devWorld = true;
  const h = { st, sv: { v: S.SAVE_V, wid: "wA", st, turn: 0 }, settings: { ...S.DEFAULT_SETTINGS }, ui: { screen: "home", cargo: {}, panel: {} }, specs: { frame, cargo: { strings: { ribbon: "" } } },
    now: () => Date.now(),   // a panel open: the arrival waits, so the dock is only its save
    play() {}, say() {}, goto() {}, later() {}, save: (d = false) => saves.push(d) };
  return { h, saves };
}
test("a dock by the Dock key (and by the page's control that runs it) saves once with the mirror flag; a lift never does", () => {
  const { h, saves } = host();
  const run = () => { try { return dock(h); } catch { return null; } };   // the arrival needs the face; the save call is what is read
  run(); assert.deepEqual(saves, [true]);
  run(); assert.deepEqual(saves, [true, false]);   // the lift
});
test("the page's control finding the Station already docked mirrors once, and runs no second dock", () => {
  const src = readFileSync(new URL("../src/main.mjs", import.meta.url), "utf8");
  const at = src.indexOf("function dockSaid(word)"), body = src.slice(at, src.indexOf("let dockWaits"));
  assert.equal((body.match(/act\("dock"\)/g) || []).length, 1);
  assert.equal((body.match(/mirrorDock\(\)/g) || []).length, 1);
  assert.match(body, /else \{ dockElsewhere = false; if \(word\.want === true\) mirrorDock\(\); \}/);
});
