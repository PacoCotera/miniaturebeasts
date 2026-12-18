// The top bar's cog is not entered from the Bring back step (Settings, mode "bring"): up and Tab do nothing there, so the held ✓ never runs with the ring elsewhere.
//   node --test station/station/tests/bar-bring.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { enterBar } from "../src/intents/bar.mjs";

const host = (screen, mode) => ({ ui: { screen, settings: { mode }, idle: false, panel: null, barOn: true, bar: null } });

test("on the Bring back step the ring never enters the bar; on the Settings list it does", () => {
  const bring = host("settings", "bring");
  assert.equal(enterBar(bring, "settings", "bring"), false);
  assert.equal(bring.ui.bar, null);
  const list = host("settings", "list");
  assert.equal(enterBar(list, "settings", "row"), true);
  assert.equal(list.ui.bar.focus, "row");
});

test("in an open care moment the ring never enters the bar; once it ends it does", () => {
  const h = host("habitat", "list"); h.ui.hab = { care: { moment: {}, heldSince: null } };
  assert.equal(enterBar(h, "habitat", "resident"), false);
  assert.equal(h.ui.bar, null);
  h.ui.hab.care.moment.done = true;   // the ring is full: the finished card, the moment has ended
  assert.equal(enterBar(h, "habitat", "resident"), true);
  h.ui.bar = null; h.ui.hab.care = null;
  assert.equal(enterBar(h, "habitat", "resident"), true);
});
