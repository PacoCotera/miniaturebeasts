// loop-fix-fruit-2: the break's own save (loop-playthrough-1a, seed 6, place 75, 86 light spent). Four Loikas stand 9+ tiles north of the start, beyond nameSeen's reach (awayFrom: 6 across, 7 down),
// so none is named and the fruit line (needs a named Loika) never shows. The place's line said "She comes here in the morning · wait where you can see": keeping still never brings her.
// Now the line says which way she is; walking that way names her and the fruit line shows.
//   node --test prototypes/exploration/tests/loop-fruit-stuck.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { makePage } from "./page-harness.mjs";

const raw = readFileSync(new URL("./fixtures/loop-fruit-stuck-no-food.save", import.meta.url), "utf8");
const load = () => makePage({ console: "silent", els: true, canvas: true, raf: "count", store: { "mb-save-v8": raw } });

test("his stuck save: no Loika is named, and the line points her way instead of asking him to wait", () => {
  const p = load();
  assert.equal(p.run("S.named === undefined || Object.keys(S.named).length === 0"), true, "nobody named at the start");
  assert.equal(p.run("curLive().cr.filter(c => c.sp === 0 && c.ind && !c.hide && awayFrom(c, S.exp.patch)).length"), 4, "four Loikas in the place, all out of nameSeen's reach");
  const line = p.run("teachStep()");
  assert.ok(!/wait where you can see/.test(line), "never 'wait' while she stands in the place: " + line);
  assert.match(line, /A Loika keeps to the meadow, north/);
});

test("by presses: following the line names a Loika and the fruit line shows", () => {
  const p = load(); let line = "";
  for (let i = 0; i < 20 && !/fruit/i.test(line); i++) { p.key("up"); line = p.run("teachStep()"); }
  assert.ok(p.run("Object.keys(S.named || {}).length") >= 1, "a Loika is named");
  assert.match(line, /fruit/i, "the fruit line shows: " + line);
});
