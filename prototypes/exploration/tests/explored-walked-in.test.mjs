// loop-fix-explored-1 (loop-playthrough-5 break 5): a place walked in counts as explored. On the 412x915 save after a day in a meadow
// (a Loika fed, her pod in hand) the map read "not explored yet" and the menu "Explored 0 of N in reach"; the end tally said "1 place".
// Real Chromium, the real page. PW_DIR names the folder holding node_modules/playwright, else the case is skipped.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { readFileSync, existsSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require(process.env.PW_DIR ? path.join(process.env.PW_DIR, "node_modules/playwright") : "playwright")); } catch { chromium = null; }
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const types = { ".html": "text/html", ".mjs": "text/javascript", ".js": "text/javascript", ".json": "application/json", ".png": "image/png" };
const skip = !chromium && "playwright is not installed (set PW_DIR)";
const save = readFileSync(new URL("./fixtures/explored-walked-in.save", import.meta.url), "utf8");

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

test("walked in: the place counts as explored in the reach count", { skip }, async (t) => {
  let browser; try { browser = await chromium.launch(); } catch { t.skip("no Chromium"); return; }
  const { server, url } = await serve();
  try {
    const ctx = await browser.newContext({ viewport: { width: 412, height: 915 } });
    await ctx.addInitScript((s) => { localStorage.setItem("mb-save-v8", s); }, save);
    const page = await ctx.newPage(); const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(url);
    for (let i = 0; i < 90 && !(await ready(page)); i++) await page.waitForTimeout(1000);
    await page.waitForTimeout(2000);
    // one step in the place, by the key
    for (const d of ["left", "right", "up", "down"]) { await page.evaluate((k) => { window.__mb.press(k); window.__mb.release(k); }, d); await page.waitForTimeout(500); }
    const r = await page.evaluate(() => { const m = window.__mb, ex = m.S.exp; return { at: ex.patch && [ex.patch.x, ex.patch.y], entered: ex.entered.length, found: m.reachCounts().found, walked: !!m.S.seen.walked[ex.patch ? ex.patch.key : ex.pos] }; });
    assert.equal(r.entered, 2, "the save has been in two places: " + JSON.stringify(r));
    assert.ok(r.walked && r.found >= 1, "the place he walked in counts as explored: " + JSON.stringify(r));
    assert.deepEqual(errors, []);
  } finally { await browser.close(); server.close(); }
});
