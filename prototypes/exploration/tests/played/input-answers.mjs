// THE KEY-PRESS CHECK (owner 2026-11-29 01:16, "none of the keys work", issue #181; lead's order: input is never dropped because of a missing package).
// His phone: touch only, the tab backgrounded and resumed, the land's package late or failing. The page is opened at 522x935 with touch on, his save (saves/181.save) is loaded as the
// live page loads it, and the game is pressed: the on-screen ← (the menu), ↓ (the cursor), ✓, and the arrow keys. The menu must answer and the cursor must move, or the screen must say
// what is missing and ✓ must retry. Run: PW_DIR=<dir with node_modules/playwright> node --test prototypes/exploration/tests/played/input-answers.mjs
import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import path from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW_DIR ? path.join(process.env.PW_DIR, "node_modules/playwright") : "playwright");
const repo = path.resolve(import.meta.dirname, "../../../..");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const types = { ".html": "text/html", ".mjs": "text/javascript", ".js": "text/javascript", ".json": "application/json", ".png": "image/png", ".css": "text/css", ".wasm": "application/wasm", ".webp": "image/webp", ".svg": "image/svg+xml" };

function assemble() {
  const site = mkdtempSync(path.join(process.env.TMPDIR || tmpdir(), "mb-input-site-"));
  const drop = () => rmSync(site, { recursive: true, force: true });
  process.on("exit", drop);
  for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => process.exit(1));
  cpSync(path.join(repo, "website"), site, { recursive: true, dereference: true });
  mkdirSync(path.join(site, "play"), { recursive: true });
  for (const n of readdirSync(path.join(repo, "prototypes"))) {
    const p = path.join(repo, "prototypes", n);
    if (!statSync(p).isDirectory() || n === "node_modules") continue;
    cpSync(p, path.join(site, "play", n), { recursive: true, dereference: true, filter: (s) => !/[\\/]node_modules([\\/]|$)|catalogue-out/.test(s) && !/tests[\\/]played/.test(s) });
  }
  const art = (rel, files) => { mkdirSync(path.join(site, rel), { recursive: true }); for (const f of files) cpSync(path.join(repo, rel, f), path.join(site, rel, f), { recursive: true }); };
  art("art/companion-48/terrain", ["meadow"]);
  art("art/companion-48/care", ["c-heart-24.png", "c-heart-16.png"]);
  art("art/day-dial/frames", readdirSync(path.join(repo, "art/day-dial/frames")).filter((f) => /^day-.*\.png$/.test(f)));
  const r = spawnSync("sh", [path.join(repo, "ops/sandbox/bundle-pages.sh"), site], { encoding: "utf8" });
  if (r.status !== 0) throw new Error("bundle-pages failed: " + r.stderr + r.stdout);
  return site;
}
async function serve(site) {
  const server = createServer((req, res) => {
    let p = path.join(site, decodeURIComponent(req.url.split("?")[0]));
    if (existsSync(p) && statSync(p).isDirectory()) p = path.join(p, "index.html");
    if (!existsSync(p)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "content-type": types[path.extname(p)] ?? "application/octet-stream", "cache-control": "no-cache" });
    res.end(readFileSync(p));
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  return { url: `http://127.0.0.1:${server.address().port}/play/`, close: () => { server.closeAllConnections(); server.close(); rmSync(site, { recursive: true, force: true }); } };
}

let site, browser;
before(async () => { site = await serve(assemble()); browser = await chromium.launch(); });
after(async () => { if (browser) await browser.close(); if (site) site.close(); });

const mb = (page) => page.evaluate(() => { const m = window.__play.frames.companion.contentWindow.__mb, e = m.S.exp; return { phase: m.S.phase, sel: m.S.ui && m.S.ui.menuSel, y: e && e.patch && e.patch.y, key: e && e.patch && e.patch.key }; }).catch(() => null);
const sel = (l) => (["up", "down", "left", "right"].includes(l) ? "button.cpad." + l + ":visible" : '.fkz[data-zone="' + l + '"]:visible');
const tap = async (page, l) => { const b = await page.locator(sel(l)).first().boundingBox({ timeout: 5000 }); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await wait(450); };

// A phone at 522x935, touch on, his save loaded as the live page loads it; `before` runs on the page before it loads (the case's own arrangement).
async function open(before = null) {
  const ctx = await browser.newContext({ viewport: { width: 522, height: 935 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  const first = await ctx.newPage();
  await first.goto(site.url);
  await first.waitForFunction(() => { try { return !!window.__play.frames.companion.contentWindow.__mb.S; } catch { return false; } }, null, { timeout: 90000 });
  await wait(1500);
  const id = await first.evaluate(() => JSON.parse(localStorage.getItem("mb-companion-A")).id);
  await first.close();
  await ctx.addInitScript(([i, s]) => { localStorage.setItem("mb-save-v8@" + i, s); }, [id, readFileSync(path.join(import.meta.dirname, "saves/181.save"), "utf8")]);
  const page = await ctx.newPage();
  if (before) await page.addInitScript(before);
  await page.goto(site.url);
  await page.waitForFunction(() => { try { return !!window.__play.frames.companion.contentWindow.__mb.S; } catch { return false; } }, null, { timeout: 90000 });
  try { await page.getByRole("tab", { name: "Companion" }).click({ timeout: 5000 }); } catch { /* the Companion tab is the one shown */ }
  return { ctx, page };
}

// The menu answers and the cursor moves: ← opens it, ↓ moves its cursor, ← closes it, an arrow key walks the explorer a tile. Pressed again until the page answers (the land may still be coming in).
async function answers(page, budgetMs) {
  const t0 = Date.now(); let s;
  for (;;) {
    await tap(page, "back"); s = await mb(page);
    if (s && s.phase === "menu") break;
    if (Date.now() - t0 > budgetMs) assert.fail("the menu never opened by ← in " + budgetMs + " ms: the page drops the presses (" + JSON.stringify(s) + ")");
    await wait(1000);
  }
  const at = s.sel; await tap(page, "down"); s = await mb(page);
  assert.notEqual(s.sel, at, "↓ moves the menu's cursor");
  await tap(page, "back"); s = await mb(page);
  assert.equal(s.phase, "patch", "← closes the menu");
  const y = s.y; await page.keyboard.press("ArrowDown"); await wait(500); s = await mb(page);
  assert.equal(s.y, y + 1, "the arrow key walks the explorer a tile");
}

describe("input answers while the land's package is late, failing or its bake is held (issue #181, 522x935, touch)", { concurrency: false }, () => {
  it("the places worker cannot start: the page makes the package itself and the menu answers", { timeout: 240000 }, async () => {
    const { ctx, page } = await open(() => { window.Worker = function () { throw new Error("no worker on this phone"); }; });
    await answers(page, 150000);
    await ctx.close();
  });

  it("the tab is backgrounded and resumed while the land comes in: the menu answers after it", { timeout: 240000 }, async () => {
    const { ctx, page } = await open(() => { window.Worker = function () { throw new Error("no worker on this phone"); }; });
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("Page.enable");
    await tap(page, "back");   // pressed while the wait screen is up: nothing is lost, nothing throws
    await cdp.send("Page.setWebLifecycleState", { state: "frozen" }); await wait(5000);
    await cdp.send("Page.setWebLifecycleState", { state: "active" });
    await answers(page, 150000);
    await ctx.close();
  });

  it("another page holds the package's bake for good: the wait says so and ✓ retries, it is never dead", { timeout: 120000 }, async () => {
    const { ctx, page } = await open(() => { const r = navigator.locks.request.bind(navigator.locks); navigator.locks.request = (n, ...a) => (/^mb-package:/.test(n) ? new Promise(() => {}) : r(n, ...a)); });
    await page.evaluate(() => { window.__play.frames.companion.contentWindow.__mark = 1; });   // the Companion's own frame: a reload of it drops the mark
    await wait(12000);   // the wait has gone on a while
    await tap(page, "confirm");
    await page.waitForFunction(() => { try { return window.__play.frames.companion.contentWindow.__mark === undefined; } catch { return true; } }, null, { timeout: 15000 }).catch(() => assert.fail("✓ after a long wait for the land did not retry (the page did not reload)"));
    await ctx.close();
  });
});
