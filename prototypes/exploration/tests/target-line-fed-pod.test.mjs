// loop-playthrough-4 break 2: (a) "Nut · feed her" stayed in the header after she was fed; (b) with her pod in front of him the header read
// "Gale · last seen south" (another Loika) or "Bracken · last seen east".
//   node --test prototypes/exploration/tests/target-line-fed-pod.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { makePage } from "./page-harness.mjs";

const open = f => {
  const p = makePage({ console: "collect", els: true, canvas: true, raf: "count" });
  p.store[p.KEY] = readFileSync(new URL(`./fixtures/${f}`, import.meta.url), "utf8");
  assert.equal(p.run("load()"), true);
  p.run("HUD.ok = true; NOW = 5000; render(5);");
  return p;
};
const header = p => p.run("(() => { const l = targetLine(); return JSON.stringify({ goal: goalLine(), target: l && l.text }); })()");

for (const [f, name] of [["loop-header2-a-fed.save", "Nut"], ["loop-header2-a-fed-b.save", "Bracken"]]) test(`(a) ${f}: fed today, the header no longer asks to feed her`, () => {
  const h = JSON.parse(header(open(f)));
  assert.ok(!/feed her/.test(h.goal), "goal is " + h.goal);
  assert.equal(h.goal, name);
});

for (const [f, name] of [["loop-header2-c-at-pod-a.save", "Nut"], ["loop-header2-c-at-pod-b.save", "Bracken"]]) test(`(b) ${f}: her pod in sight, the header names her and not "last seen"`, () => {
  const h = JSON.parse(header(open(f)));
  assert.equal(h.target, null, "target line is " + h.target);
  assert.ok(h.goal.startsWith(name), "goal is " + h.goal);
  assert.ok(!/feed her/.test(h.goal), "goal is " + h.goal);
});
