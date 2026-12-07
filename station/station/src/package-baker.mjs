// The Station bakes the Companion's region: when the Companion's world is known (its save, same origin) and no current package exists for its
// region and revs, the one baker (exploration/src/store/package-baker.mjs) makes it in the realm's places worker. This file is the Station page's wiring of it: the kit, the worker, the progress the page shows.
import { wantOf, bakePackage } from '../../exploration/src/store/package-baker.mjs';
import { loadBuild } from '../../play/src/footer.mjs';
// The tile set the places are baked with, as the Companion loads it (exploration/index.html loadPlaces): the same files, the same hash. Fetched from the folders the bundle keeps in place (/play/places, /play/exploration/art).
async function loadKit(mods) {
  const here = location.href;
  const b = await loadBuild(new URL('../../build.json', here).href), ver = b && b.version ? String(b.version) : '';   // no stamp: the bytes are read as they are
  const vurl = u => ver ? u + '?v=' + encodeURIComponent(ver) : u, bytes = async u => { const r = await fetch(vurl(u)); if (!r.ok) throw new Error('could not load ' + u); return new Uint8Array(await r.arrayBuffer()); };
  const base = new URL('../places/', here).href, [tsB, terB, layB] = await Promise.all([bytes(base + 'baked/ninja-test.mbtiles'), bytes(base + 'baked/terrain.json'), bytes(new URL('../exploration/art/gen7/layers.json', here).href)]);
  const rd = await import('../../places/src/format/read.mjs');
  return { ctx: { ts: rd.readTileSet(tsB), terrains: JSON.parse(new TextDecoder().decode(terB)).terrains, desc: mods.world7.reviveLayers(JSON.parse(new TextDecoder().decode(layB))) }, tag: mods.places.placesTag(tsB, terB, layB) };
}
let RUNNING = null, DONE_KEY = '';
export const packageState = { phase: 'idle', done: 0, of: 0, floor: 0, whole: false, error: null, header: null, steps: {} };
// The save is known: bake its region if no current package is there. Idempotent: the same world and place are not started twice; a different one waits for the run in hand.
export function startPackage(sv, opts = {}) {
  if (typeof Worker === 'undefined' || typeof indexedDB === 'undefined' || typeof document === 'undefined' || document.querySelector('script[type="importmap"]')) return null;   // as the Companion's workers: only a bundled page
  const key = JSON.stringify([sv && sv.regions && sv.regions[0] && sv.regions[0].seed, sv && sv.here, sv && sv.exp && sv.exp.pos != null ? 1 : 0, sv && sv.biomeV]);
  if (RUNNING || key === DONE_KEY) return RUNNING;
  RUNNING = (async () => {
    try {
      const want = wantOf(sv); if (!want) { packageState.phase = 'none'; DONE_KEY = key; return null; }
      packageState.startedAt = performance.now(); const tI = packageState.startedAt;
      const [world7, realmStore, place, realm, places, store] = await Promise.all([import('../../exploration/src/gen7/world7.mjs'), import('../../exploration/src/store/realm-store.mjs'), import('../../exploration/src/gen7/place.mjs'), import('../../exploration/src/gen7/region.mjs'), import('../../exploration/src/store/place-store.mjs'), import('../../exploration/src/store/package-store.mjs')]);
      const tk = performance.now(), kit = await loadKit({ world7, places }), kv = await store.idbKv(), t0 = performance.now();
      packageState.steps = { imports: Math.round(tk - tI), kit: Math.round(t0 - tk) }; packageState.phase = 'baking';
      const r = await bakePackage(want, {
        store, kv, kit, now: () => performance.now(), limit: opts.limit,
        lock: (name, run) => navigator.locks.request(name, run),   // the Companion makes the same package when it has none: one of the two bakes, the other finds it made
        makeWorker: () => new Worker(new URL('../../exploration/src/worker.mjs', import.meta.url), { type: 'module' }),
        realm: seed => realmStore.readyRealm(seed),
        world: { genWorld7: world7.genWorld7, realm7: realm.realm7, decorSites: place.decorSites, madeBanks: place.madeBanks },
        mark: (name, ms) => { packageState.steps[name] = ms; },
        yieldTurn: () => new Promise(res => setTimeout(res, 0)),   // a turn between cells: the page's frames and keys are read before the next one is written
        onProgress: h => { Object.assign(packageState, { done: h.done, of: h.order.length, floor: h.floor, header: h }); },
      });
      Object.assign(packageState, { phase: r.whole ? 'whole' : 'part', whole: r.whole, header: r.header, ms: Math.round(performance.now() - t0) });
      DONE_KEY = key; return r;
    } catch (e) { packageState.phase = 'failed'; packageState.error = String((e && e.message) || e); DONE_KEY = key; console.warn('the Station could not bake the package', e); return null; }
    finally { RUNNING = null; }
  })();
  return RUNNING;
}
