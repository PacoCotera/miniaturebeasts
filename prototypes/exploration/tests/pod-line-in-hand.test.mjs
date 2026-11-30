// loop-fix-podline-1 (loop-playthrough-3 break 4): with a pod in hand the teaching line never promises her morning visit
// ("She comes here in the morning · wait where you can see"); it is the carry-home line. Real Chromium, the real page, on the save
// after "Take her up" (522x935, loop-playthrough-2). PW_DIR names the folder holding node_modules/playwright, else the case is skipped.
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
const save = readFileSync(new URL("./fixtures/podline-took-her-up.save.json", import.meta.url), "utf8");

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

test("pod in hand: the line does not say she comes in the morning", { skip }, async (t) => {
  let browser; try { browser = await chromium.launch(); } catch { t.skip("no Chromium"); return; }
  const { server, url } = await serve();
  try {
    const ctx = await browser.newContext({ viewport: { width: 522, height: 935 } });
    await ctx.addInitScript((s) => { localStorage.setItem("mb-save-v8", s); }, save);
    const page = await ctx.newPage(); const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(url);
    for (let i = 0; i < 90 && !(await ready(page)); i++) await page.waitForTimeout(1000);
    const r = await page.evaluate(() => ({ pods: window.__mb.S.exp.cargo.pods.length, line: window.__mb.teachStep() }));
    assert.equal(r.pods, 1, "the pod is in hand: " + JSON.stringify(r));
    assert.doesNotMatch(r.line, /morning|wait where you can see/, "no promise of her visit with the pod in hand: " + JSON.stringify(r));
    assert.deepEqual(errors, []);
  } finally { await browser.close(); server.close(); }
});
