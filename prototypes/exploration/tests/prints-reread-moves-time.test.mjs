// loop-fix-prints-1 (break 1 of loop-playthrough-1b): at dusk beside prints already read, ✓ "Read her prints" only re-showed the line and
// never moved time, so the player was stuck on a dead key. Loaded from the owner's playthrough save (fixtures/prints-dusk-l1.save).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { makePage } from "./page-harness.mjs";

test("✓ on already-read prints (l1.save, dusk) shows the line and moves time like any press", () => {
  const raw = readFileSync(new URL("./fixtures/prints-dusk-l1.save", import.meta.url), "utf8");
  const p0 = makePage({ console: "silent", els: true, canvas: true, raf: "count" });
  const p = makePage({ store: { [p0.KEY]: raw, "mb-companion-A": p0.store["mb-companion-A"] }, console: "silent", els: true, canvas: true, raf: "count" });
  const st = () => JSON.parse(p.run("JSON.stringify({ spent: S.day.spent, label: patchAction().label, msg: FX.msg, reads: S.exp.stats.prints ? S.exp.stats.prints.length : 0 })"));
  const a = st(); assert.equal(a.label, "Read her prints");
  p.key("confirm"); const b = st();
  assert.match(b.msg, /Dunnock was here this afternoon/, "the line shows");
  assert.equal(b.spent, a.spent + 1, "time moved by one light: " + JSON.stringify([a, b]));
  assert.equal(b.reads, a.reads, "no new read is added");
  p.key("confirm"); assert.equal(st().spent, a.spent + 2, "and again");
});
