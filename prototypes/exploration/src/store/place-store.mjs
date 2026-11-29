// The places of a region as the Companion holds them: each cell's IR and baked place (world7.mjs bakedCell) in memory, read from the region's baked package (package-store.mjs), the one
// source. The Station makes the package; where it is not whole this page makes it too, with the same baker (package-baker.mjs) in the places worker (src/worker.mjs). The page's layout(key)
// looks a cell up and fits it to the sides that are shut; a cell that has not landed yet is not aboard (placeAboard), never made on the spot.
// A second worker renders a place's ground (the pixel work of places/src/ground.mjs, which the page did a frame at a time) and paints the maps' land: groundAsk / groundTake, landAsk / landTake.
import { REALM_REV, realm7 } from '../gen7/region.mjs';
import { BAKE_STAGES } from '../logic/waitpips.mjs';
import { decorSites, presetHollowSites, madeBanks, presetBanks } from '../gen7/place.mjs';
import { genWorld7 } from '../gen7/world7.mjs';
import { bakePackage } from './package-baker.mjs';
import * as P from './package-store.mjs';

// TAG: a hash of the files the tile set and the layers are read from (placesTag, set when the page has loaded them), so a changed tile set never meets a place baked from an older one.
let TAG = '';
export function placesTag(...parts) {   // FNV-1a over the bytes of each part (Uint8Arrays), in order
  let h = 0x811c9dc5; for (const p of parts) { for (let i = 0; i < p.length; i++) h = Math.imul(h ^ p[i], 0x01000193) >>> 0; h = Math.imul(h ^ 0xff, 0x01000193) >>> 0; }
  return h.toString(16);
}
export const placesTagSet = t => { TAG = t ? String(t) : ''; };
const memKey = (seed, slot, v, cell) => seed + '|' + slot[0] + ',' + slot[1] + '|' + v + '|' + cell;
const BAKED = new Map(), WAITERS = [], STAGES = new Map();
let EPOCH = 0;   // counts the arrivals (a cell read from the package, a ground or a painting made): what the page works out again when something has come
const wake = () => { for (let i = WAITERS.length - 1; i >= 0; i--) if (WAITERS[i].ok()) WAITERS.splice(i, 1)[0].resolve(); EPOCH++; };
export const placesEpoch = () => EPOCH;
export const stageOf = (seed, slot, v, cell) => BAKED.has(memKey(seed, slot, v, cell)) ? BAKE_STAGES : STAGES.get(memKey(seed, slot, v, cell)) || 0;   // the real stages of a place done (waitpips.mjs placeWaitPips)
export const bakedGet = (seed, slot, v, cell) => BAKED.get(memKey(seed, slot, v, cell)) || null;
export const placeAboard = (seed, slot, v, cell) => BAKED.has(memKey(seed, slot, v, cell));   // the one answer to "is this cell's place here"

// The package of the region in hand. State:
//   'none' not opened (packageUse)   'part' another page is baking it: a cell not in it is "not on the Companion yet"   'making' this page is baking it   'whole' every cell is in
// A cell of the package is in memory (BAKED) once it has been read. While the package grows, a poll (and this page's own baker, a cell at a time) reads the cells that landed since.
const PKG = { key: '', state: 'none', kv: null, id: '', timer: 0, got: new Set(), meta: null, making: false, hurry: null, reading: Promise.resolve() };
const pkgKey = (seed, slot, v) => seed + '|' + slot[0] + ',' + slot[1] + '|' + v;
export const packageState = (seed, slot, v) => PKG.key === pkgKey(seed, slot, v) ? PKG.state : 'none';
const packageRead = () => (PKG.reading = PKG.reading.then(readNow));   // one read at a time: the poll and this page's baker both ask
async function readNow() {   // the cells of the header not yet in memory, and the region's sites and banks; the state follows the header
  const { kv, id, meta, key } = PKG, head = await P.readHeader(kv, id);
  if (!head || head.format !== P.PACKAGE_FORMAT || PKG.key !== key) return;   // no header yet (its baker has not started), or another region was opened meanwhile
  const reg = await P.readRegion(kv, id); if (reg) { if (reg.sites && reg.sites.length) presetHollowSites(meta.seed, reg.sites); if (reg.banks && reg.banks.length) presetBanks(meta.seed, reg.banks); }
  const cells = Object.keys(head.sha).map(Number).filter(c => !PKG.got.has(c));
  await Promise.all(cells.map(async c => {
    const rec = await P.readCell(kv, id, c);
    if (!(rec instanceof Uint8Array)) return;   // .mbplace bytes only: an object record (format 1) is never read
    let b;
    try { b = P.cellOfBytes(await P.inflateCell(rec)); } catch (e) { console.warn('a package cell could not be read', c, e); return; }   // kept deflated: inflate, then the one read path
    if (PKG.key === key && b.seed === meta.seed && b.cell === c && b.ir && b.place) { BAKED.set(memKey(meta.seed, meta.slot, meta.v, c), b); PKG.got.add(c); }   // the bytes of another cell are not this cell
  }));
  if (PKG.key !== key) return;
  PKG.state = P.isWhole(head) && PKG.got.size >= head.order.length ? 'whole' : PKG.making ? 'making' : 'part';
  if (cells.length) wake();
}
// Opens the package of this region at these revs (the tag is the page's tile set hash: set placesTagSet first) and reads what is in it. Returns the state: 'whole', or 'part' (not all in, or not begun:
// packageMake then makes it). kv: a test gives its own store.
export async function packageUse(seed, slot, v, kv = null, pollMs = 2000) {
  const key = pkgKey(seed, slot, v);
  if (PKG.key === key) { await PKG.reading; return PKG.state; }   // open already
  packageClose();   // the cells of the region that was open go
  Object.assign(PKG, { key, state: 'part' });   // from here a wait for a cell of this region holds until it lands (bakedWhen)
  kv = kv || await P.idbKv().catch(e => { console.warn('the browser gave no store for the package: it is kept for this visit only', e); return P.memKv(); });
  // the package the Companion holds (taken at a seat) is the one it plays when its revs and tile set are this page's; none held: the one of this page's revs
  const meta = { seed, slot, v, tag: TAG }, held = await P.heldOf(kv, { seed, slot }), hh = held && held.id !== P.packageId(meta) && held.realmRev === REALM_REV && held.placeRev === P.PLACE_REV && (held.tag || '') === TAG ? await P.readHeader(kv, held.id) : null;
  if (PKG.key !== key) return 'none';   // another region was opened meanwhile
  Object.assign(PKG, { kv, id: hh && hh.format === P.PACKAGE_FORMAT ? held.id : P.packageId(meta), meta });
  await packageRead();
  if (PKG.state !== 'whole' && pollMs) { const t = PKG.timer = setInterval(() => { packageRead().then(() => { if (PKG.state === 'whole' && PKG.timer === t) { clearInterval(t); PKG.timer = 0; } }, e => { console.warn('the package was not read this time', e); }); }, pollMs); }
  return PKG.state;
}
// The open region is closed: its cells leave memory (another region is opened, or a test starts clean).
export function packageClose() { clearInterval(PKG.timer); Object.assign(PKG, { key: '', state: 'none', kv: null, id: '', timer: 0, got: new Set(), meta: null, making: false, hurry: null }); BAKED.clear(); STAGES.clear(); wake(); }
// Makes the opened region's package on this page, with the Station's baker (package-baker.mjs), when it is not whole. The cells land in the package's store and are read from there as each lands
// (packageRead): one read path, whoever baked. Another page baking the same package holds its lock; this one waits its turn and finds it made.
// want: package-baker's wantOf(save); kit: { ctx }; opts.onPage: on a page that cannot start workers, a function giving worker.mjs's module (its onPage runs the worker's work on this thread);
// opts.pageWorker: always given by the page, a function giving worker.mjs's module for the fallback when the worker fails (the store may not import it itself);
// opts.limit: a test's floor (the baker's own).
const LOCK_WAIT_MS = 3000;   // how long the baker waits for the bake lock another page may hold
export async function packageMake(want, kit, opts = {}) {
  const key = PKG.key, mine = () => PKG.key === key, { seed, slot, v } = want, page = opts.onPage ? await opts.onPage() : null;
  const attempt = page => bakePackage(want, { store: P, kv: PKG.kv, kit: { ctx: kit.ctx, tag: TAG }, now: () => performance.now(), limit: opts.limit,
    lock: (name, run) => {
      const go = () => { if (mine()) { PKG.making = true; PKG.state = 'making'; } return run().finally(() => { if (mine()) { PKG.making = false; PKG.hurry = null; } }); };
      // Another page (an asleep tab) may hold this lock for good: not granted within LOCK_WAIT_MS, this page stops waiting and bakes on its own (two pages baking twice beats a dead game; owner 2026-11-29 01:16)
      let granted = false, enter; const entered = new Promise(res => { enter = res; });
      const ac = new AbortController();
      const held = navigator.locks.request(name, { signal: ac.signal }, () => { granted = true; enter(true); return go(); });
      held.catch(() => {});
      return Promise.race([entered, new Promise(res => setTimeout(res, opts.lockWaitMs ?? LOCK_WAIT_MS, false))]).then(got => {
        if (got || granted) return held;
        console.warn('the package bake lock is held by another page: this page bakes without it');
        ac.abort();
        return go();
      });
    },
    hurry: ask => { if (mine()) PKG.hurry = ask; },
    makeWorker: () => page ? page.onPage() : new Worker(new URL('../worker.mjs', import.meta.url), { type: 'module' }),
    realm: async () => { realm7(seed); }, world: { genWorld7, realm7, decorSites, madeBanks },
    onStage: (cell, n) => { const k = memKey(seed, slot, v, cell); if (n > (STAGES.get(k) || 0)) { STAGES.set(k, n); wake(); } },
    onProgress: () => { if (mine()) packageRead(); },
    yieldTurn: () => new Promise(res => setTimeout(res, 0)) });   // a turn between cells: the page's frames and keys are read before the next one is written
  let r;
  try { r = await attempt(page); if (!r.whole && !page && !opts.limit) throw new Error('the places worker left the package part made'); }
  catch (e) {   // a worker that cannot start or fails (a slow or dropped chunk, a browser that refuses it) never leaves the player without land: the same baker runs on this page's thread, a turn between cells
    if (page || !mine() || !opts.pageWorker) throw e;
    console.warn('the places worker could not make the package: it is made on the page', e);
    r = await attempt(await opts.pageWorker());
  }
  if (mine()) await packageRead();
  return r;
}
// A promise that resolves once the cell is in memory. While this page bakes the package, a cell somebody waits for goes ahead of its order.
export const bakedWhen = (seed, slot, v, cell) => new Promise(resolve => {
  const k = memKey(seed, slot, v, cell), ok = () => BAKED.has(k);
  if (ok()) { resolve(); return; }
  WAITERS.push({ ok, resolve });
  if (PKG.hurry && PKG.key === pkgKey(seed, slot, v)) hurry(cell);
});
// The cells somebody waits for go to this page's baker once a turn, in the order they were asked (a wait for a reach asks its cells nearest first).
const HURRIED = [];
function hurry(cell) { if (!HURRIED.length) Promise.resolve().then(() => { const cells = HURRIED.splice(0); if (PKG.hurry) PKG.hurry(cells); }); HURRIED.push(cell); }

// What the ground worker is asked for, a place's ground and a painting of the map's land: asked once, handed over once; one the worker could not make is refused from then on, so the page makes it itself.
const MADE = { ground: { have: new Map(), asked: new Set(), failed: new Set() }, land: { have: new Map(), asked: new Set(), failed: new Set() } };
let PW_ON = false, GROUND = null, GROUND_CTX = null;   // whether workers run on this page; the ground worker, and the places kit it was given
// The page decides whether the workers run (off for a page served from the source tree).
export function placesOn(on) { PW_ON = !!on && typeof Worker !== 'undefined'; return PW_ON; }
export const placesWorker = () => PW_ON;
function groundWorker(ctx) {
  if (!GROUND) {
    GROUND = new Worker(new URL('../worker.mjs', import.meta.url), { type: 'module' }); GROUND_CTX = null;
    GROUND.onmessage = e => {
      const m = e.data || {}, J = MADE[m.op];
      if (m.error) console.warn('the ground worker could not do what it was asked', m.op, m.error);
      if (!J) return;
      J.asked.delete(m.id);
      if (m.error) J.failed.add(m.id);
      else if (m.op === 'ground') J.have.set(m.id, { frames: m.frames, half: m.half, size: m.size });
      else { J.have.set(m.id, m.u); while (J.have.size > 6) J.have.delete(J.have.keys().next().value); }   // a painting nobody came for (the walk moved on) is dropped, the oldest first
      wake();
    };
    GROUND.onerror = e => { console.warn('the ground worker failed', e && e.message); GROUND.terminate(); GROUND = null; PW_ON = false; MADE.ground.asked.clear(); MADE.land.asked.clear(); wake(); };
  }
  if (GROUND_CTX !== ctx) { GROUND.postMessage({ op: 'init', ctx }); GROUND_CTX = ctx; }
  return GROUND;
}
// A baked place's ground, rendered in the ground worker: its 48 px frames (by clock) and the whole-place picture's. groundTake hands it over once; the page's view holds it from then on. kit: { ctx: the places kit as the page loaded it }.
export const groundAsk = (id, place, kit) => askMade('ground', id, { place }, kit), groundPending = id => MADE.ground.asked.has(id), groundTake = id => takeMade('ground', id);
// A painting of the map's land (src/render/landpaint.mjs), painted in the same worker: landAsk sends the plain inputs, landTake hands the pixels over once.
export const landAsk = (id, inp, kit) => askMade('land', id, { inp }, kit), landPending = id => MADE.land.asked.has(id), landTake = id => takeMade('land', id);
function askMade(kind, id, msg, kit) {
  const J = MADE[kind];
  if (!PW_ON || J.have.has(id) || J.asked.has(id) || J.failed.has(id)) return false;
  J.asked.add(id);
  try { groundWorker(kit.ctx).postMessage({ op: kind, id, ...msg }); return true; } catch (e) { J.asked.delete(id); console.warn('the ground worker did not run', e); return false; }
}
function takeMade(kind, id) { const J = MADE[kind], x = J.have.get(id); if (x) J.have.delete(id); return x || null; }
