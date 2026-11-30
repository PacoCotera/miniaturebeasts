// loop-fix-header-3 (loop-playthrough-5 break 1): Kestrel in view and named, the header still named Cinder ("last seen east").
// The header picks its Loika in headLoika(): her pod in sight, else the named Loika in sight, else the one followed (metBest).
//   node --test prototypes/exploration/tests/header-names-loika-in-sight.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { makePage } from "./page-harness.mjs";

test("a named Loika in sight is the one the header names, not the one he followed before", () => {
  const p = makePage({ console: "collect", els: true, canvas: true, raf: "count" });
  p.store[p.KEY] = readFileSync(new URL("./fixtures/loop-header-kestrel.save", import.meta.url), "utf8");
  assert.equal(p.run("load()"), true);
  p.run("HUD.ok = true; NOW = 5000; render(5);");
  const sight = p.run("(() => { const c = indInSight(true); return c ? S.named[c.id] : null; })()");
  assert.equal(sight, "Kestrel", "Kestrel is the named Loika in sight: " + sight);
  const g = p.run("goalLine()"), t = p.run("(() => { const l = targetLine(); return l ? l.text : null; })()");
  assert.ok(!/Cinder/.test(g || ""), "goal names " + g);
  assert.ok(!t || !/Cinder/.test(t), "target names " + t);
  assert.match(g, /Kestrel/);
});
