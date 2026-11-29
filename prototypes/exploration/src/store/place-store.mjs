// The places of the reach: each cell's IR and baked place (world7.mjs bakedCell), made in a worker (src/worker.mjs) beside the realm (src/store/realm-store.mjs).
// The Companion asks for them at set-out (the reach is known then); the page's layout(key) only looks one up and adapts it to the sides that are shut. A cell made is kept in memory for the world
// and in IndexedDB (the newest PLACE_KEEP) beside the realm, so a returning player waits for nothing. PLACE_REV names the generator's place output: bump it with any change to src/gen7, src/gen7/bake7.mjs
// or the tile set. Where there is no Worker (the test sandbox, a page served from the source tree) the page bakes the cell itself with the same function (world7.mjs bakedCell).
// A second worker renders a place's ground (the pixel work of places/src/ground.mjs, which the page did a frame at a time): groundAsk, groundTake. It is a second one so that a ground is not queued behind the reach.
import { get, set, del } from 'idb-keyval';
import { REALM_REV, realm7 } from '../gen7/region.mjs';
import { BAKE_STAGES } from '../logic/waitpips.mjs';
import { decorSites, presetHollowSites, madeBanks, presetBanks } from '../gen7/place.mjs';
import { genWorld7 } from '../gen7/world7.mjs';
import { bakePackage } from './package-baker.mjs';

export const PLACE_REV = 6;   // exported for the baked package's id (package-store.mjs); the number and its rule are the same
const PLACE_KEEP = 240, PLACE_INDEX = 'place7:index';
// TAG: a hash of the files the tile set and the layers are read from (placesTag, set when the page has loaded them), so a changed tile set never meets a place baked from an older one.
let TAG = '';
export function placesTag(...parts) {   // FNV-1a over the bytes of each part (Uint8Arrays), in order
  let h = 0x811c9dc5; for (const p of parts) { for (let i = 0; i < p.length; i++) h = Math.imul(h ^ p[i], 0x01000193) >>> 0; h = Math.imul(h ^ 0xff, 0x01000193) >>> 0; }
  return h.toString(16);
}
export const placesTagSet = t => { TAG = t ? String(t) : ''; };
export const storeKey = (seed, slot, v, cell) => `place7:${REALM_REV}.${PLACE_REV}${TAG ? '.' + TAG : ''}:${seed}:${slot[0]},${slot[1]}:${v}:${cell}`;
const memKey = (seed, slot, v, cell) => seed + '|' + slot[0] + ',' + slot[1] + '|' + v + '|' + cell;
const BAKED = new Map(), ASKED = new Set(), WAITERS = [], STAGES = new Map();
// What the ground worker is asked for, a place's ground and a painting of the map's land: asked once, handed over once; one the worker could not make is refused from then on, so the page makes it itself.
const MADE = { ground: { have: new Map(), asked: new Set(), failed: new Set() }, land: { have: new Map(), asked: new Set(), failed: new Set() } };
const W = { bake: null, ground: null }, CTXS = { bake: null, ground: null };   // the workers, and the places kit each was given
let PW_ON = false, PW_SEED = null, WATCH = null;   // WATCH: the page's call when something arrived (its list of cells to warm is made again)
const wake = () => { for (let i = WAITERS.length - 1; i >= 0; i--) if (WAITERS[i].ok()) WAITERS.splice(i, 1)[0].resolve(); if (WATCH) WATCH(); };
export const placesWatch = fn => { WATCH = fn; };

// The page decides whether the workers run (off for a page served from the source tree).
export function placesOn(on) { PW_ON = !!on && typeof Worker !== 'undefined'; return PW_ON; }
export const placesWorker = () => PW_ON;
export function placesReset() { packageDrop(); BAKED.clear(); STAGES.clear(); ASKED.clear(); for (const s of Object.values(MADE.ground)) s.clear(); PW_SEED = null; wake(); }
export const stageOf = (seed, slot, v, cell) => BAKED.has(memKey(seed, slot, v, cell)) ? BAKE_STAGES : STAGES.get(memKey(seed, slot, v, cell)) || 0;   // the real stages of a place done (waitpips.mjs placeWaitPips)
export const bakedGet = (seed, slot, v, cell) => BAKED.get(memKey(seed, slot, v, cell)) || null;
export const placeAboard = (seed, slot, v, cell) => BAKED.has(memKey(seed, slot, v, cell));   // the one answer to "is this cell's place here"

// The baked package (package-store.mjs): the Companion reads its region's places from it. The Station makes it; where it is not whole this page makes it too, with the same baker (packageMake). State of the region it is on:
//   'none' not opened yet (packageUse)   'part' another page is baking it: a cell not in it is "not on the Companion yet"   'making' this page is baking it   'whole' every cell is in
// A cell in the package is in memory (BAKED) once it has been read, so placeAboard and layout find it at once. While the package grows, a poll (and this page's own baker, a cell at a time) reads the cells that landed since.
const PKG = { key: '', state: 'none', kv: null, id: '', timer: 0, got: new Set(), meta: null, mod: null, making: false, hurry: null, reading: Promise.resolve() };
const pkgKey = (seed, slot, v) => seed + '|' + slot[0] + ',' + slot[1] + '|' + v;
export const packageState = (seed, slot, v) => PKG.key === pkgKey(seed, slot, v) ? PKG.state : 'none';
export const packageOwes = (seed, slot, v, cell) => { const st = packageState(seed, slot, v); return (st === 'part' || st === 'making') && !BAKED.has(memKey(seed, slot, v, cell)); };   // in a package still being made, not in it yet
const packageRead = () => (PKG.reading = PKG.reading.then(readNow));   // one read at a time: the poll and this page's baker both ask
async function readNow() {   // the cells of the header not yet in memory, and the region's sites and banks; the state follows the header
  const P = PKG.mod, { kv, id, meta, key } = PKG, head = await P.readHeader(kv, id);
  if (!head || head.format !== P.PACKAGE_FORMAT || PKG.key !== key) return;   // no header yet (its baker has not started), or another region was opened meanwhile
  const reg = await P.readRegion(kv, id); if (reg) { if (reg.sites && reg.sites.length) presetHollowSites(meta.seed, reg.sites); if (reg.banks && reg.banks.length) presetBanks(meta.seed, reg.banks); }
  const cells = Object.keys(head.sha).map(Number).filter(c => !PKG.got.has(c));
  await Promise.all(cells.map(async c => {
    const rec = await P.readCell(kv, id, c), k = memKey(meta.seed, meta.slot, meta.v, c);
    if (!(rec instanceof Uint8Array)) return;   // .mbplace bytes only: an object record (format 1) is never read
    let b;
    try { b = P.cellOfBytes(await P.inflateCell(rec)); } catch (e) { console.warn('a package cell could not be read', c, e); return; }   // kept deflated: inflate, then the one read path
    if (b.seed === meta.seed && b.cell === c && b.ir && b.place) { BAKED.set(k, b); PKG.got.add(c); ASKED.delete(k); }   // the bytes of another cell are not this cell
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
  clearInterval(PKG.timer); BAKED.clear(); STAGES.clear();   // the cells of the region that was open go
  Object.assign(PKG, { key, state: 'part', kv: null, id: '', timer: 0, got: new Set(), meta: null, mod: null, making: false, hurry: null });   // from here a cell of this region that is not in memory is owed (bakedWhen waits for it)
  const P = await import('./package-store.mjs');
  kv = kv || await P.idbKv().catch(e => { console.warn('the browser gave no store for the package: it is kept for this visit only', e); return P.memKv(); });
  // the package the Companion holds (taken at a seat) is the one it plays when its revs and tile set are this page's; none held: the one of this page's revs
  const meta = { seed, slot, v, tag: TAG }, held = await P.heldOf(kv, { seed, slot }), hh = held && held.id !== P.packageId(meta) && held.realmRev === REALM_REV && held.placeRev === PLACE_REV && (held.tag || '') === TAG ? await P.readHeader(kv, held.id) : null;
  if (PKG.key !== key) return 'none';   // another region was opened meanwhile
  Object.assign(PKG, { kv, id: hh && hh.format === P.PACKAGE_FORMAT ? held.id : P.packageId(meta), meta, mod: P });
  await packageRead();
  if (PKG.state !== 'whole' && pollMs) { const t = PKG.timer = setInterval(() => { packageRead().then(() => { if (PKG.state === 'whole' && PKG.timer === t) { clearInterval(t); PKG.timer = 0; } }, e => { console.warn('the package was not read this time', e); }); }, pollMs); }
  return PKG.state;
}
// Makes the opened region's package on this page, with the Station's baker (package-baker.mjs), when it is not whole. The cells land in the package's store and are read from there as each lands
// (packageRead): one read path, whoever baked. Another page baking the same package holds its lock; this one waits its turn and finds it made.
// want: package-baker's wantOf(save); kit: { ctx }; opts.onPage: on a page that cannot start workers, a function giving worker.mjs's module (its onPage runs the worker's work on this thread);
// opts.pageWorker: always given by the page, a function giving worker.mjs's module for the fallback when the worker fails (the store may not import it itself);
// opts.limit: a test's floor (the baker's own).
const LOCK_WAIT_MS = 3000;   // how long the baker waits for the bake lock another page may hold
export async function packageMake(want, kit, opts = {}) {
  const P = PKG.mod, key = PKG.key, mine = () => PKG.key === key, { seed, slot, v } = want;
  const page = opts.onPage ? await opts.onPage() : null;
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
function packageDrop() { clearInterval(PKG.timer); PKG.timer = 0; PKG.key = ''; PKG.state = 'none'; PKG.got = new Set(); PKG.making = false; PKG.hurry = null; }
export const bakedPut = (seed, slot, v, cell, b) => { BAKED.set(memKey(seed, slot, v, cell), b); };   // made on the page (no worker)

function worker(name, ctx) {
  let w = W[name];
  if (!w) {
    w = W[name] = new Worker(new URL('../worker.mjs', import.meta.url), { type: 'module' }); CTXS[name] = null; if (name === 'bake') PW_SEED = null;
    w.onmessage = e => {
      const m = e.data || {};
      if (m.sites) presetHollowSites(m.seed, m.sites);   // sites the worker made for a place: now the page's too
      if (m.banks && m.banks.length) presetBanks(m.seed, m.banks);   // the Rupar's bank lists the worker made (a region's, once): now the page's too
      if (m.op === 'stage') { const k = memKey(m.seed, m.slot, m.v, m.cell); if (m.n > (STAGES.get(k) || 0)) STAGES.set(k, m.n); }   // a real stage of the place finished: the wait's pips count it
      else if (m.op === 'baked') {
        const mk = memKey(m.seed, m.slot, m.v, m.cell); ASKED.delete(mk);
        if (m.ir) { const b = { ir: m.ir, place: m.place }; BAKED.set(mk, b); keep(m.seed, m.slot, m.v, m.cell, b); } else console.warn('a place was not made in the worker', m.cell, m.error);
      } else if (m.op === 'land' || m.op === 'ground') {
        const J = MADE[m.op]; J.asked.delete(m.id);
        if (m.error) J.failed.add(m.id);
        else if (m.op === 'ground') J.have.set(m.id, { frames: m.frames, half: m.half, size: m.size });
        else { J.have.set(m.id, m.u); while (J.have.size > 6) J.have.delete(J.have.keys().next().value); }   // a painting nobody came for (the walk moved on) is dropped, the oldest first
      }
      if (m.error && m.op !== 'baked') console.warn('the places worker could not do what it was asked', m.op, m.error);
      wake();
    };
    w.onerror = e => { console.warn('the places worker failed', e && e.message); w.terminate(); W[name] = null; PW_ON = false; ASKED.clear(); MADE.ground.asked.clear(); MADE.land.asked.clear(); wake(); };
  }
  if (CTXS[name] !== ctx) { w.postMessage({ op: 'init', ctx }); CTXS[name] = ctx; }
  return w;
}
const REACH = new Set();   // store keys of the cells asked `first` (the current reach): never the ones evicted
// The index after adding k (newest first): the reach cells stay, the PLACE_KEEP cap applies to the background list.
export function keptIndex(seen, k, reach, cap = PLACE_KEEP) {
  const next = [k, ...seen.filter(s => s !== k)], bg = next.filter(s => !reach.has(s)).slice(0, cap), bgSet = new Set(bg);
  return next.filter(s => reach.has(s) || bgSet.has(s));
}
async function keep(seed, slot, v, cell, b) {
  if (typeof indexedDB === 'undefined') return;
  try {
    const k = storeKey(seed, slot, v, cell); await set(k, b);
    const seen = (await get(PLACE_INDEX)) || [], was = new Set(seen).add(k), next = keptIndex(seen, k, REACH), now = new Set(next);
    for (const old of was) if (!now.has(old)) await del(old);
    await set(PLACE_INDEX, next);
  } catch (e) { console.warn('a place was not kept in the browser: it is here for this visit only', cell, e); }
}
// The bake worker, holding this seed's realm. The realm is the page's; of the Hollow Tree sites and the bank lists the page sends the ones it has made (the worker makes the rest as its places ask, and sends them back with the bake).
function bakeWorker(seed, kit) {
  const w = worker('bake', kit.ctx);
  if (PW_SEED !== seed) { w.postMessage({ op: 'seed', seed, realm: realm7(seed), sites: decorSites(seed), banks: madeBanks(seed) }); PW_SEED = seed; }
  return w;
}

// Makes sure these cells are being made: read back from IndexedDB, else asked of the worker (nearest first, in the order given).
// kit: { ctx: the places kit as the page loaded it ({ ts, terrains, desc }) }; the seed's realm and Hollow Tree sites go to the worker from the page's generator cache.
export async function readyPlaces(seed, slot, v, cells, kit) {
  const first = !!(kit && kit.first);   // the set-out's reach: the player waits for these, so they go ahead of the background list, even a cell already asked there (the worker drops its later copy)
  if (first) for (const c of cells) REACH.add(storeKey(seed, slot, v, c));
  if (packageState(seed, slot, v) !== 'none') { wake(); return; }   // the region's package is open: a cell not in it yet is waited for, never made here
  const want = cells.filter(c => !BAKED.has(memKey(seed, slot, v, c)) && (first || !ASKED.has(memKey(seed, slot, v, c))));
  for (const c of want) ASKED.add(memKey(seed, slot, v, c));   // held while IndexedDB is read, so a second ask does not repeat it
  if (want.length && typeof indexedDB !== 'undefined') {
    await Promise.all(want.map(async c => { try { const hit = await get(storeKey(seed, slot, v, c)); if (hit && hit.ir && hit.place) { BAKED.set(memKey(seed, slot, v, c), hit); ASKED.delete(memKey(seed, slot, v, c)); } } catch (e) { console.warn('a kept place could not be read: it is made again', c, e); } }));
  }
  const todo = want.filter(c => !BAKED.has(memKey(seed, slot, v, c)));
  if (todo.length && PW_ON && kit) {
    try { bakeWorker(seed, kit).postMessage({ op: 'bake', seed, slot, v, cells: todo, first }); }
    catch (e) { for (const c of todo) ASKED.delete(memKey(seed, slot, v, c)); console.warn('the places worker did not run', e); }
  } else for (const c of todo) ASKED.delete(memKey(seed, slot, v, c));
  wake();
}
// A background ask of the bake worker. false: there is no worker to take it (the caller asks again later).
function askBake(seed, kit, msg) {
  if (!PW_ON || !kit) return false;
  try { bakeWorker(seed, kit).postMessage({ ...msg, seed }); return true; } catch (e) { console.warn('the places worker did not run', e); return false; }
}
// Once a seed's realm is here, the worker builds the seed's decor (the one-time part of making any place: the land the props and the Hollow Tree sites are read from, many seconds), so the first
// set-out does not wait for it. Nothing comes back; the worker holds it.
export const warmPlaces = (seed, kit) => askBake(seed, kit, { op: 'warm' });
// The Rupar's earth banks of these regions [[ra, rb], ...], made in the worker before the player reaches them; the lists come back on the page's own levels (presetBanks).
export const readyBanks = (seed, slots, kit) => askBake(seed, kit, { op: 'banks', slots });
// A promise that resolves once the cell is in memory, or is no longer owed (the worker is gone); the caller then asks bakedGet.
export const bakedWhen = (seed, slot, v, cell) => new Promise(resolve => {
  const k = memKey(seed, slot, v, cell), ok = () => BAKED.has(k) || (!ASKED.has(k) && !packageOwes(seed, slot, v, cell));
  if (ok()) { resolve(); return; }
  WAITERS.push({ ok, resolve });
  if (PKG.hurry && PKG.key === pkgKey(seed, slot, v)) hurry(cell);   // this page is baking the package: a cell somebody waits for goes ahead of its order
});
// The cells somebody waits for go to this page's baker once a turn, in the order they were asked (a wait for a reach asks its cells nearest first).
const HURRIED = [];
function hurry(cell) { if (!HURRIED.length) Promise.resolve().then(() => { const cells = HURRIED.splice(0); if (PKG.hurry) PKG.hurry(cells); }); HURRIED.push(cell); }

// A baked place's ground, rendered in the ground worker: its 48 px frames (by clock) and the whole-place picture's. groundTake hands it over once; the page's view holds it from then on.
export const groundAsk = (id, place, kit) => askMade('ground', id, { place }, kit), groundPending = id => MADE.ground.asked.has(id), groundTake = id => takeMade('ground', id);   // kit as readyPlaces'
// A painting of the map's land (src/render/landpaint.mjs), painted in the same worker: landAsk sends the plain inputs, landTake hands the pixels over once.
export const landAsk = (id, inp, kit) => askMade('land', id, { inp }, kit), landPending = id => MADE.land.asked.has(id), landTake = id => takeMade('land', id);
function askMade(kind, id, msg, kit) {
  const J = MADE[kind];
  if (!PW_ON || J.have.has(id) || J.asked.has(id) || J.failed.has(id)) return false;
  J.asked.add(id);
  try { worker('ground', kit.ctx).postMessage({ op: kind, id, ...msg }); return true; } catch (e) { J.asked.delete(id); console.warn('the ground worker did not run', e); return false; }
}
function takeMade(kind, id) { const J = MADE[kind], x = J.have.get(id); if (x) J.have.delete(id); return x || null; }
