// loop-fix-morningline-1 (loop-playthrough-4 break 7): "She comes here in the morning · wait where you can see" shows only while her pod lies in this place and it is not yet her morning.
// The break's own save (412x915-fed178, seed 20, Loika 91 fed): in her place, nobody in sight, the line lingered with no pod and past morning.
//   node --test prototypes/exploration/tests/morning-line.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { makePage } from "./page-harness.mjs";

const raw = readFileSync(new URL("./fixtures/morningline-fed178.save.json", import.meta.url), "utf8");
const HERE = /wait where you can see/;
// her place, with no Loika standing in it (she has come and gone, or never stood in sight), the clock at `spent`, and her pod on the ground there or not
function line(spent, pod) {
  const p = makePage({ console: "silent", els: true, canvas: true, raf: "count", store: { "mb-save-v8": raw } });
  return p.run(`(() => { const q = S.cr.find(q => String(q.id) === '91'); enterPatch(String(q.c)); S.day.spent = ${spent}; curLive().cr = curLive().cr.filter(c => !c.ind);
    S.pods = ${pod ? `[{ id: 'n91', k: String(q.c), x: 3, y: 3, sp: 0, h: 0, g: 'grass', how: 'night', loika: '91', nm: S.named['91'], bx: 3, by: 3 }]` : "[]"};
    return teachStep(); })()`);
}

test("her pod lies here and it is not yet morning: the line shows", () => {
  assert.match(line(560, true), HERE, "night, pod here");
  assert.match(line(10, true), HERE, "dawn, pod here");
});
test("the pod is gone (it opened at first light and she went): midday, the line goes", () => {
  assert.doesNotMatch(line(250, false), HERE);
  assert.doesNotMatch(line(378, false), HERE, "the save's own time");
});
test("it is past morning with her pod still on the ground: the line goes", () => {
  assert.doesNotMatch(line(250, true), HERE);
});
