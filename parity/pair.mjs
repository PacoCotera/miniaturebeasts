// The stills driver: for each still of a scenario, one PAIR picture, the reference (f901589, unpacked by parity/ref-unpack.sh) left and the rewrite (this tree) right,
// both started from THE SAME SAVE and both given the same presses. How to write a scenario and how a pair is checked: docs/stills.md.
// usage: node parity/pair.mjs <scenario file> <out folder> [scene id prefix]       PW_DIR names playwright's folder; REF_TREE the unpacked reference.
// Prints one line per still: `pair ok` or `pair DIFFERENT: ...` (the place, the tile, the Loikas' names), and writes <out>/<scene id>-<shot>.png and <out>/verdicts-<scenario file name>.tsv.
import { createRequire } from 'node:module';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, appendFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve, basename } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { serve } from './serve.mjs';
import { REF_READ, RW_READ, pair_diff } from './pair-state.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
const REF_TREE = process.env.REF_TREE || join(ROOT, '.scratch', 'refx');
const { chromium } = createRequire(import.meta.url)(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const SAVE_KEY = 'mb-save-v8';   // where the reference's page keeps its save
const KEYS = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', confirm: 'Enter', back: 'Escape', call: 'Space' };
const SHOT_LABEL_MAX = 70;

// Opens the reference's page: fresh on `seed`, or on the save text (the page loads it through its own path).
async function open_ref(browser, port, seed, save_text) {
  const ctx = await browser.newContext({ viewport: { width: 450, height: 800 }, reducedMotion: 'reduce' });
  if (save_text !== null) await ctx.addInitScript((text) => { window.localStorage.setItem('mb-save-v8', text); }, save_text);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`http://127.0.0.1:${port}/prototypes/exploration/index.html` + (save_text === null ? `?seed=${seed}` : ''));
  await page.waitForTimeout(2500);
  await page.evaluate(() => { window.__mb.RT.artHold = false; });
  if (save_text !== null) await page.waitForFunction(() => !window.__mb.S.exp || window.__mb.placeHave(String(window.__mb.S.exp.patch.key)), null, { timeout: 30000 }).catch(() => {});
  return { page, ctx, errors };
}

// Opens the rewrite's page: fresh (its random pinned to the first seed, as the reference's ?seed=1), or on the save file through the converter (the page's own Open save).
// Returns { opened: '' } or { opened: <why the page did not take the save> }.
async function open_rw(browser, port, save_file) {
  const ctx = await browser.newContext({ viewport: { width: 450, height: 800 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  if (save_file === null) await page.addInitScript(() => { Math.random = () => 0.0; });
  await page.goto(`http://127.0.0.1:${port}/src/index.html`);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  let opened = '';
  if (save_file !== null) {
    await page.setInputFiles('#open-save', save_file);
    const said = await page.waitForFunction(() => /^(Opened|Could not|Cannot|Not )/.test(document.getElementById('leftout').textContent), null, { timeout: 30000 }).then((h) => h.jsonValue()).catch(() => false);
    const line = await page.evaluate(() => document.getElementById('leftout').textContent);
    if (!said || !line.startsWith('Opened')) opened = line.slice(0, 120) || 'no answer from Open save';
    await page.evaluate(() => document.activeElement && document.activeElement.blur());
    await page.waitForTimeout(500);
    if (opened === '') { await page.keyboard.press('Enter'); await page.waitForTimeout(500); }   // the notice of what was left out is over the game; ✓ ("Explore") shows the game
  }
  return { page, ctx, errors, opened };
}

// One step of a scenario on one side. A step is a key name (up down left right confirm back call), wait:<ms>, until:<js>, eval:<js>, hold:<ms>, or shot:<name>;
// a step may begin ref: or rw: to run on that side only. Returns the shot's name when the step is a shot, else ''.
async function step(page, side, text, shoot) {
  const m = /^(ref|rw):(.*)$/.exec(text);
  if (m) return m[1] === side ? step(page, side, m[2], shoot) : '';
  if (text.startsWith('wait:')) await page.waitForTimeout(Number(text.slice(5)));
  else if (text.startsWith('until:')) {
    for (let t = 0; t < 120; t++) { if (await page.evaluate(text.slice(6)).catch(() => false)) break; await page.waitForTimeout(500); }
    await page.waitForTimeout(1500);
  } else if (text.startsWith('eval:')) { await page.evaluate(text.slice(5)); await page.waitForTimeout(200); }
  else if (text.startsWith('shot:')) { await shoot(text.slice(5)); return text.slice(5); }
  else if (KEYS[text] === undefined) throw new Error('scenario step not known: ' + text);
  else if (side === 'ref') { await page.evaluate((k) => window.__mb.act(k), text); await page.waitForTimeout(150); }
  else { await page.keyboard.press(KEYS[text]); await page.waitForTimeout(450); }
  return '';
}

// Plays one side of a scene; each shot is written under `dir` and its state read. Returns { shots: { name: { file, state } }, errors, opened }.
async function play(env, side, scene, save) {
  const { dir } = env;
  const opened = side === 'ref' ? await open_ref(env.browser, env.ports.ref, scene.seed || 1, save.text) : await open_rw(env.browser, env.ports.rw, save.file);
  const { page } = opened;
  const shots = {};
  const shoot = async (name) => {
    await page.waitForTimeout(350);
    const data = await page.evaluate(() => document.getElementById('screen').toDataURL('image/png'));
    const file = join(dir, `${scene.id}-${name}-${side}.png`);
    writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
    shots[name] = { file, state: await page.evaluate(side === 'ref' ? REF_READ : RW_READ) };
  };
  try { for (const s of scene.keys) await step(page, side, s, shoot); } finally { await opened.ctx.close(); }
  return { shots, errors: opened.errors, opened: opened.opened || '' };
}

// The scene's save text: a file of the reference's save as it is, or a fresh reference game after the presses of `save: { seed, keys }`, saved to a file under `dir`.
async function scene_save(env, scene) {
  const { browser, ports, dir } = env;
  if (!scene.save) return { text: null, file: null };
  if (typeof scene.save === 'string') return { text: readFileSync(resolve(scene.save), 'utf8'), file: resolve(scene.save) };
  const memo = JSON.stringify(scene.save);   // scenes that start the same way share one save
  if (env.saves.has(memo)) return env.saves.get(memo);
  const made = await open_ref(browser, ports.ref, scene.save.seed, null);
  let text = null;
  try {
    for (const s of scene.save.keys) await step(made.page, 'ref', s, async () => {});
    // the page writes its save under its own Companion's key (keyOfCompanion): the one key that holds a save
    text = await made.page.evaluate(() => { const k = Object.keys(window.localStorage).find((n) => n.startsWith('mb-save')); return k ? window.localStorage.getItem(k) : null; });
  } finally { await made.ctx.close(); }
  if (!text) throw new Error(`scene ${scene.id}: the reference left no save after its presses`);
  const file = join(dir, `${scene.id}.save`);
  writeFileSync(file, text);
  env.saves.set(memo, { text, file });
  return { text, file };
}

// The verdict line of one still, and the picture. A side that did not open the save, or a still one side did not take, is a different pair.
function pair_still(scene, name, ref, rw, out) {
  let diff = [];
  if (rw.opened) diff.push(`the rewrite did not open the save: ${rw.opened}`);
  else if (!ref.shots[name] || !rw.shots[name]) diff.push('one side took no still');
  else {
    const r = pair_diff(ref.shots[name].state, rw.shots[name].state);
    diff = r.diff;
    if (!r.names_checked) diff.push('names not checked: no list of this seed\'s Loikas');
  }
  let pixels = '';
  const hard = diff.filter((d) => !d.startsWith('names not checked'));
  const verdict = hard.length === 0 ? 'pair ok' : 'pair DIFFERENT: ' + hard.join('; ');
  if (ref.shots[name] && rw.shots[name]) {
    const label = verdict.length > SHOT_LABEL_MAX ? verdict.slice(0, SHOT_LABEL_MAX - 3) + '...' : verdict;
    pixels = execFileSync('python3', ['-W', 'ignore', join(HERE, 'pair-image.py'), ref.shots[name].file, rw.shots[name].file, join(out, `${scene.id}-${name}.png`), `${scene.id}-${name}`, label]).toString().trim();
  }
  return { verdict, pixels, note: diff.filter((d) => d.startsWith('names not checked')).join('; ') };
}

async function main() {
  const [file, out, only = ''] = process.argv.slice(2);
  if (!file || !out) { console.error('usage: node parity/pair.mjs <scenario file> <out folder> [scene id prefix]'); process.exit(2); }
  if (!existsSync(join(REF_TREE, 'prototypes'))) { console.error('the reference is not unpacked: bash parity/ref-unpack.sh'); process.exit(2); }
  mkdirSync(out, { recursive: true });
  const scratch = mkdtempSync(join(process.env.TMPDIR || tmpdir(), 'pair-'));
  const scenes = (await import(pathToFileURL(resolve(file)).href)).default.filter((s) => s.id.startsWith(only));
  const refSrv = await serve(REF_TREE, 0);
  const rwSrv = await serve(ROOT, 0);
  const ports = { ref: refSrv.address().port, rw: rwSrv.address().port };
  const browser = await chromium.launch();
  const env = { browser, ports, dir: scratch, saves: new Map() };
  const verdicts = join(out, `verdicts-${basename(file, '.mjs')}.tsv`);
  writeFileSync(verdicts, '');
  let different = 0;
  try {
    for (const scene of scenes) {
      // a page that is slow under load can miss a press: the scene is played once more before it is reported as failed
      for (let tries = 1; tries <= 2; tries++) {
        try { different += await take_scene(env, scene, out, verdicts); break; } catch (e) { console.log(`${scene.id}: failed (try ${tries}): ${e.message.split('\n')[0]}`); }
      }
    }
  } finally { await browser.close(); refSrv.close(); rwSrv.close(); }
  if (different > 0) process.exitCode = 1;   // a pair that is not the same game fails the run
}

// One scene: both sides played from the same save, then one verdict line and one picture per still. Returns how many of its pairs are different.
async function take_scene(env, scene, out, verdicts) {
  const save = await scene_save(env, scene);
  const ref = await play(env, 'ref', scene, save);
  const rw = await play(env, 'rw', scene, save);
  let different = 0;
  for (const name of new Set([...Object.keys(ref.shots), ...Object.keys(rw.shots)])) {
    const v = pair_still(scene, name, ref, rw, out);
    if (v.verdict !== 'pair ok') different += 1;
    console.log(`${scene.id}-${name}: ${v.verdict}, ${v.pixels} differing pixels${v.note ? ' (' + v.note + ')' : ''}`);
    appendFileSync(verdicts, `${scene.id}-${name}\t${v.verdict}\t${v.pixels}\n`);
  }
  for (const [side, r] of [['reference', ref], ['rewrite', rw]]) if (r.errors.length) console.log(`${scene.id}: ${side} page errors: ${r.errors.slice(0, 2).join(' | ')}`);
  return different;
}

await main();
