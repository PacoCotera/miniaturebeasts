// Bakes a region's package: the realm's places worker (src/worker.mjs) makes the cells in the order of package-store.mjs bakeOrder (the start place, its reach, the ring, the rest
// nearest first) and each is written to the package as it lands. The caller's thread only receives a cell, hashes it and hands it to the store: the bake is the worker's.
// Nothing here changes a place: the cell kept is the cell the worker made, from the same seed, slot and v, as .mbplace bytes (place format 2).
// Everything it works with comes from the caller (its worker, store, kit and realm), so the Station, the Companion and a test bake with the same function.

// What the save names: the region a package is for, and where its order starts. null: no generator 7 world in the save.
const biomeV = (sv) => (sv && sv.biomeV != null ? sv.biomeV : 1);   // the realm's kind version, as the Companion reads it (src/logic/regions.mjs biomeVersion), so this check imports no generator
export function wantOf(sv, biomeVersion = biomeV) {
  const regions = sv && Array.isArray(sv.regions) ? sv.regions : [], R = regions.find(r => r && r.id === sv.here) || regions[0];
  if (!R || R.gen !== 7 || !regions[0] || typeof regions[0].seed !== 'number' || !Array.isArray(R.slot)) return null;
  const ex = sv.exp && Array.isArray(sv.exp.reach) && Number.isInteger(sv.exp.pos) ? sv.exp : null;
  return { seed: regions[0].seed, slot: R.slot, v: biomeVersion(sv), exp: ex ? { pos: ex.pos, reach: ex.reach } : null, tier: sv.tier === 2 ? 2 : 1 };
}

// Bakes one package. deps: { kv, kit: { ctx, tag }, makeWorker(): worker, realm(seed): Promise (the realm is in the generator when it resolves), world: { genWorld7, realm7 (the made realm), decorSites, madeBanks },
// store: package-store's functions, lock(name, run): runs `run` while no other page holds `name` (the browser's Web Locks), onProgress(header), onStage(cell, n): a real stage of a cell finished,
// hurry(ask): given ask(cells) once the worker bakes: the cells go ahead of the order, limit (cells: a test's floor) }. Returns { header, whole }.
// One writer: the Station and the Companion both come here for the same package, and the lock lets one bake at a time; the one that waited finds it whole.
export function bakePackage(want, deps) {
  const P = deps.store, meta = { seed: want.seed, slot: want.slot, v: want.v, tag: deps.kit.tag };
  return deps.lock('mb-package:' + P.packageId(meta), () => bakeLocked(want, deps, meta));
}
async function bakeLocked(want, deps, meta) {
  const P = deps.store, { kv, kit } = deps;
  if (!deps.limit) { const had = await P.findPackage(kv, meta); if (had && P.isWhole(had)) return { header: had, whole: true, how: 'current' }; }
  const T = (name, f) => { const t = deps.now(), r = f(); if (deps.mark) deps.mark(name, Math.round(deps.now() - t)); return r; };   // the caller's own thread work, by step
  { const t = deps.now(); await deps.realm(want.seed); if (deps.mark) deps.mark('realm (wait, worker)', Math.round(deps.now() - t)); }
  const W = deps.world, G = T('genWorld7', () => W.genWorld7(want.seed, want.slot)), from = want.exp ? { pos: want.exp.pos, reach: want.exp.reach } : { start: G.spawns[0], tier: want.tier };
  const order = T('bakeOrder', () => P.bakeOrder(G, from)), h = await P.openPackage(kv, meta, order, deps.now);
  const todo = deps.limit ? h.todo.filter(c => order.cells.indexOf(c) < deps.limit) : h.todo;
  if (todo.length) await new Promise((resolve, reject) => {
    const w = deps.makeWorker(), got = new Set(); let left = todo.length, chain = Promise.resolve();
    const end = () => { try { w.terminate(); } catch { /* gone */ } };
    const fin = () => chain.then(() => { end(); resolve(); }, e => { end(); reject(e); });
    w.onerror = e => { end(); reject(new Error((e && e.message) || 'the places worker failed')); };
    w.onmessage = e => {
      const m = e.data || {};
      if (m.op === 'stage' && deps.onStage) deps.onStage(m.cell, m.n);
      if (m.op !== 'baked' || got.has(m.cell)) return;   // (a cell hurried while it was being made answers twice)
      got.add(m.cell);
      if (!m.ir) { console.warn('a place was not made for the package', m.cell, m.error); if (--left === 0) fin(); return; }
      chain = chain.then(async () => {
        const bytes = P.bytesOfCell(want.seed, m.cell, m.ir, m.place), sha = await P.shaOfBytes(bytes);   // the .mbplace bytes (format 2); the header's sha is theirs
        await P.putCell(h, m.cell, await P.deflateCell(bytes), sha);   // kept deflated; the sha is of the bytes
        await P.putRegion(h, m.sites, m.banks);
        if (deps.onProgress) deps.onProgress(h.header);
        if (deps.yieldTurn) await deps.yieldTurn();
      });
      chain.catch(() => {});
      if (--left === 0) fin();
    };
    w.postMessage({ op: 'init', ctx: kit.ctx });
    w.postMessage(T('seed message', () => ({ op: 'seed', seed: want.seed, realm: W.realm7(want.seed), sites: W.decorSites(want.seed), banks: W.madeBanks(want.seed) })));
    const bake = (cells, first) => w.postMessage({ op: 'bake', seed: want.seed, slot: want.slot, v: want.v, cells, first });
    bake(todo, false);
    if (deps.hurry) deps.hurry(cells => { const c = cells.filter(x => todo.includes(x) && !got.has(x)); if (c.length) bake(c, true); });   // cells somebody waits for go ahead of the order (the worker makes none twice)
  });
  const whole = deps.limit ? false : await P.finishPackage(h);
  return { header: h.header, whole, how: 'baked' };
}
