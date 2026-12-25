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
  const h = host("pods", "list"); h.ui.pods = { page: 1 }; h.ui.hab = { care: { moment: {}, heldSince: null } };   // the care moment runs on her page
  assert.equal(enterBar(h, "pods", "pic"), false);
  assert.equal(h.ui.bar, null);
  h.ui.hab.care.moment.done = true;   // the ring is full: the finished card, the moment has ended
  assert.equal(enterBar(h, "pods", "pic"), true);
  h.ui.bar = null; h.ui.hab.care = null;
  assert.equal(enterBar(h, "pods", "pic"), true);
});

test("on the finished care card with the ring on the cog, the check key is the cog's, not the hold's", async () => {
  const { hold } = await import("../src/intents/care.mjs");
  const h = host("pods", "list"); h.ui.pods = { page: 1 }; h.ui.hab = { care: { moment: { done: true }, heldSince: null } };
  assert.equal(hold(h, true), true);   // ring still on her: the finished card takes the key and does nothing
  enterBar(h, "pods", "pic");
  assert.equal(hold(h, true), false);  // ring on the cog: the key goes on to open Settings
  assert.equal(hold(h, false), false);
  const run = host("pods", "list"); run.ui.pods = { page: 1 }; run.now = () => 5; run.ui.hab = { care: { moment: {}, heldSince: null } };
  assert.equal(hold(run, true), true);  // while the ring fills nothing changes
  assert.equal(run.ui.hab.care.heldSince, 5);
});

test("Settings' back puts the room's ring on the mibi it was on when the cog was pressed, when it is still in the room", async () => {
  const { barMessage } = await import("../src/intents/bar.mjs");
  const { intent } = await import("../src/intents/settings.mjs");
  const mk = (bar, f) => {
    const h = { specs: { settings: { strings: { backFrom: { vivarium: "Vivarium" } } } }, st: { face: { room: 0 }, mibis: [{ id: "a", room: 0, slot: 0 }, { id: "b", room: 0, slot: 1 }] }, holding: () => false,
      ui: { screen: "vivarium", idle: false, panel: null, barOn: true, bar, home: {}, hab: {}, viv: { view: "room", f }, settings: { mode: "rows" } },
      goto(name) {
        this.ui.screen = name === "home" ? "vivarium" : name; this.ui.settings.ret = null;
        if (name === "home" || name === "vivarium") Object.assign(this.ui.viv, { f: "resident.a", pin: "a", last: "a" });
      } };
    return h;
  };
  for (const [bar, f] of [[{ screen: "vivarium", msgScreen: "vivarium", focus: "resident.b" }, "cog"], [null, "resident.b"]]) {
    const h = mk(bar, f);
    barMessage(h, { t: "intent", target: "frame", verb: "settings" }, () => {});
    assert.equal(h.ui.screen, "settings");
    intent(h, "realm", "back");
    assert.equal(h.ui.viv.f, "resident.b"); assert.equal(h.ui.viv.pin, "b");
  }
  const gone = mk(null, "resident.c");   // not in the room any more: the first one, as today
  barMessage(gone, { t: "intent", target: "frame", verb: "settings" }, () => {});
  intent(gone, "realm", "back");
  assert.equal(gone.ui.viv.f, "resident.a");
});
