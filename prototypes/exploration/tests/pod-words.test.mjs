// loop-fix-pod-words-1 (loop-playthrough-1b breaks 2 and 4): after "Take her up" the line names her ("Dunnock's pod"), the ✓ label never reads
// "Face the stone" with the pod in hand, and the tally says "1 pod" / "2 pods". Real Chromium, the real page, generator 7, presses only, on the
// save at her pod (r1.save of the play-through). PW_DIR names the folder holding node_modules/playwright, else the played cases are skipped.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { readFileSync, existsSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { WORDS } from "../src/data/words.mjs";

const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require(process.env.PW_DIR ? path.join(process.env.PW_DIR, "node_modules/playwright") : "playwright")); } catch { chromium = null; }
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const types = { ".html": "text/html", ".mjs": "text/javascript", ".js": "text/javascript", ".json": "application/json", ".png": "image/png" };
const skip = !chromium && "playwright is not installed (set PW_DIR)";
const save = readFileSync(new URL("./fixtures/pod-words-r1.save.json", import.meta.url), "utf8");

async function serve() {
  const server = createServer((req, res) => {
    let p = path.join(root, decodeURIComponent(req.url.split("?")[0]));
    if (existsSync(p) && statSync(p).isDirectory()) p = path.join(p, "index.html");
    if (!existsSync(p)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "content-type": types[path.extname(p)] ?? "application/octet-stream" }); res.end(readFileSync(p));
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  return { server, url: `http://127.0.0.1:${server.address().port}/prototypes/exploration/index.html` };
}
const ready = (page) => page.evaluate(() => { try { window.__mb.patchAction(); return window.__mb.S.phase === "patch"; } catch (e) { return false; } });

test("tally words: one is singular, the rest plural, for pods, finds and pages", () => {
  const t = WORDS.case.tally;
  assert.deepEqual([0, 1, 2].map((i) => t.word(i, 1)), ["pod", "find", "page"]);
  assert.deepEqual([0, 1, 2].map((i) => t.word(i, 2)), ["pods", "finds", "pages"]);
  assert.deepEqual([0, 1, 2].map((i) => t.word(i, 0)), ["pods", "finds", "pages"]);
});

test("taking Dunnock up (her sealed pod): the line names her and ✓ never reads 'Face the stone'", { skip }, async (t) => {
  let browser; try { browser = await chromium.launch(); } catch { t.skip("no Chromium"); return; }
  const { server, url } = await serve();
  try {
    const ctx = await browser.newContext({ viewport: { width: 522, height: 935 } });
    await ctx.addInitScript((s) => { localStorage.setItem("mb-save-v8", s); }, save);
    const page = await ctx.newPage(); const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(url);
    for (let i = 0; i < 90 && !(await ready(page)); i++) await page.waitForTimeout(1000);
    const read = () => page.evaluate(() => { const m = window.__mb, l = m.lineFor(); return { ok: l.ok, msg: m.FX.msg && (m.FX.msg.text || m.FX.msg), cargo: m.S.exp.cargo.pods.length }; });
    assert.equal((await read()).ok, "Take her up");
    for (let i = 0; i < 2; i++) { await page.evaluate(() => window.__mb.act("confirm")); await page.waitForTimeout(700); }
    const r = await read();
    assert.equal(r.cargo, 1, "she is in the Case");
    assert.equal(r.msg, "Dunnock's pod · it goes home in the crate", "her card names her: " + JSON.stringify(r));
    assert.notEqual(r.ok, "Face the stone", "with the pod in hand ✓ is not a stone's: " + JSON.stringify(r));
    assert.deepEqual(errors, []);
  } finally { await browser.close(); server.close(); }
});
