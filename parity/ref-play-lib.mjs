// The pin's own play page (the Companion and the Station in one page: prototypes/play, laid out by ref-play-tree.sh) run in headless Chromium and driven by its keys, as a person plays it (step 9e of the step-9
// brief, section 6). Nothing here changes the page: the keys are the keyboard's, and the page's own state is only read, through the hooks the page keeps for its tests (window.__mb for the Companion,
// window.__st for the Station). The one place a fixture touches the game is `fixture()`: the same set-up step 6 and 7's recorders make on the page's harness (the place keeps its bushes and slabs, the
// Loikas named are the only creatures), so what the rewrite's own wild Loikas (who never notice him yet) are told to do comes from the recording.
import { createRequire } from 'node:module';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
const HERE = dirname(fileURLToPath(import.meta.url));
export const REF_PLAY = process.env.REF_PLAY || join(HERE, '..', '.scratch', 'refplay');
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
export const KEYBOARD = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', call: 'c', confirm: 'Enter', back: 'Escape' };

// The page, loaded on a seed with the Companion in view; `errors` collects what the page says is wrong (a 404 of the Caddy service or build.json is not).
export async function ref_open(seed, width = 412, height = 915) {
  const server = await serve(REF_PLAY, 0);
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('console ' + m.text().slice(0, 200)); });
  await page.goto('http://127.0.0.1:' + server.address().port + '/prototypes/play/index.html?test&seed=' + seed);
  await page.waitForFunction(() => window.__play && window.__play.frames.companion.contentWindow.__mb && window.__play.frames.companion.contentWindow.__mb.S, null, { timeout: 60000 });
  await page.waitForFunction(() => window.__play.frames.station.contentWindow.__st, null, { timeout: 60000 });
  await page.evaluate(() => window.__play.frames.station.contentWindow.__st.ready);
  const ref = {
    page, errors,
    // run `fn(arg)` inside the Companion's page or the Station's (the function is sent as text, so it may use that page's own names: window.__mb, window.__st)
    mb: (fn, arg) => page.evaluate(([src, a]) => (0, eval)('(' + src + ')')(a, window.__play.frames.companion.contentWindow), [fn.toString(), arg]),
    st: (fn, arg) => page.evaluate(([src, a]) => (0, eval)('(' + src + ')')(a, window.__play.frames.station.contentWindow), [fn.toString(), arg]),
    // run `fn(arg, window)` inside the Station's own frame (its own realm: what it imports is the Station's own modules, not a second copy)
    stf: (fn, arg) => page.frames().find((f) => f.url().includes('/station/')).evaluate(([src, a]) => (0, eval)('(' + src + ')')(a, window), [fn.toString(), arg]),
    close: async () => { await browser.close(); server.close(); },
  };
  await page.waitForTimeout(800);
  return ref;
}

// One key, as the keyboard sends it; then the game is left to finish what the press started (a crossing's slide, a card's lock) before the next one.
export async function ref_key(ref, name) {
  await ref.page.keyboard.press(KEYBOARD[name]);
  await ref_settle(ref);
}

export async function ref_settle(ref) {
  await ref.page.waitForTimeout(60);
  await ref.mb((a, w) => new Promise((done) => {
    const m = w.__mb, tick = () => (!m.FX.slide && !m.FX.crossWait && w.performance.now() > Math.max(m.FX.lockUntil || 0, (m.STALL && m.STALL.to) || 0) + 40 ? done(1) : w.setTimeout(tick, 30));
    tick();
  }));
}

// Waits until the page says so (fn returns true in the Companion's page); returns false after `ms`.
export async function ref_until(ref, fn, ms = 20000) {
  try { await ref.page.waitForFunction(([src]) => (0, eval)('(' + src + ')')(window.__play.frames.companion.contentWindow), [fn.toString()], { timeout: ms }); return true; } catch (e) { return false; }
}

// The fixture: out of the first-load wait, set out from `cell` on the start map, the places keep only their bushes and slabs, no creature but the Loikas named (in their own place), no pod lying about.
export async function ref_fixture(ref, cell, keep) {
  const ok = await ref_until(ref, (w) => w.__mb.S && w.__mb.S.phase === 'setup' && !!w.__mb.G, 90000);
  if (!ok) throw new Error('the Companion did not come up');
  await ref.mb((a, w) => {
    const m = w.__mb, S = m.S;
    S.pods.length = 0;
    S.phase = 'place'; S.ui.type = 'weather'; S.ui.cur = a.cell;
    m.startExpedition('weather', a.cell);
    S.exp.storm = null; S.exp.hadStorm = false; S.exp.fog = null;
    for (const c of a.chain) { const lay = m.layout(String(c)); lay.feats.splice(0, lay.feats.length, ...lay.feats.filter((f) => f.kind === 'b' || f.kind === 's')); }
    for (const c of S.cr) if (c.c !== a.cell || !a.keep.includes(c.id)) c.cv = 1;
    m.indexCreatures();
    S.day.spent = 0;
    for (const k of Object.keys(m.CARD_ART)) delete m.CARD_ART[k];   // no dusk, night or dawn cards: as in every earlier recording (the harness has no pictures), the line goes to the message box; the rewrite has no cards yet (docs/differences.md)
  }, { cell, keep, chain: [195, 196, 197, 211] });
  await ref.page.waitForTimeout(1500);   // the map's own opening (its lock and the pictures it asks for) is over before the first key
  await ref_settle(ref);
}
