// The Caddy's mirror (GDD 11.3, "at every dock the Caddy keeps a mirror on its card"): a second whole copy of the shared save,
// kept at every dock, apart from the Station's save key and apart from the snapshots (snapshots.mjs). In the browser there is no
// Caddy service, so the card is a store of the page's own (the IndexedDB database `mb-caddy-card`) written only from here; no byte
// of a realm leaves the device. On the hardware the same calls go to the Caddy's card: sleepClient (caddy.mjs) names the
// service's realm calls, and a client of it stands behind this same interface.
//
//   put(key, bytes, at)  one record per dock: world id, save version, time, SHA-256 of the bytes, the bytes. The new copy is read
//                        back and trusted only when the hash matches; only then the older ones fall away (2 are kept; a copy
//                        dated after the new one goes first).
//   newest(key)          the newest whole copy (hash checked) or null;  whole(key) all whole copies, newest first
//   list(key)            every record, as stored;  keys() the save keys that hold records
//   clearKey(key) / clearWhere(match) / dropWorld(key, wid)   the deliberate reset / a committed sleep;  moveKey(from, to)  the
// household moved to another Companion
// The page hands in the db adapter (snapshots.mjs idbAdapter, with this database's name; the tests pass a Map that can break writes).
// Nothing here throws: a failed write leaves the older copies as they were, and the next dock tries again.
import { hashOf, headOf, newestFirst, newestFirstAt, idbAdapter, MIRROR_DB } from "./snapshots.mjs";

export { MIRROR_DB };
export const KEEP = 2;
export const mirrorAdapter = (idb = globalThis.indexedDB) => idbAdapter(idb, MIRROR_DB);

// The records of a key whose bytes still match their hash, newest first (one dated after `tm` comes after the rest).
async function wholeOf(db, key, tm) {
  const out = [];
  for (const rec of (await db.list(key)).sort(newestFirstAt(tm))) {
    try { if (typeof rec.bytes === "string" && rec.sha === await hashOf(rec.bytes)) out.push(rec); } catch { /* skipped */ }
  }
  return out;
}
// One dock's copy: put, read back, trust it only with the right hash, then trim: the new copy stays, copies dated after it go,
// the newest of the rest fill KEEP.
async function putCopy(host, key, bytes, at) {
  const head = headOf(bytes), db = host.db;
  if (!head) return false;   // bytes that are not a save are not kept
  const id = key + "|m|" + String(at).padStart(15, "0"), sha = await hashOf(bytes);
  const comp = host.who ? host.who(key) : null;
  await db.put({ id, key, kind: "m", slot: String(at), at, sha, bytes, wid: head.wid, ver: head.ver, comp });
  const back = (await db.list(key)).find((rec) => rec.id === id);
  if (!back || back.bytes !== bytes || back.sha !== await hashOf(back.bytes)) {
    await db.del([id]).catch(() => {});   // not trusted: the older copies stand
    return false;
  }
  // the copy just written stays; a copy dated after it (a clock that ran ahead) goes; of the rest the newest fill the cap
  const others = (await db.list(key)).filter((rec) => rec.id !== id);
  const keep = others.filter((rec) => rec.at <= at).sort(newestFirst).slice(0, KEEP - 1);
  const old = others.filter((rec) => !keep.includes(rec)).map((rec) => rec.id);
  if (old.length) await db.del(old);
  return true;
}

export function makeMirror(host) {
  const db = host.db;
  let chain = Promise.resolve();
  const one = (fn) => { const run = chain.then(fn); chain = run.then(() => {}, () => {}); return run; };
  const when = (fn, none) => (db ? one(fn).catch(() => none) : Promise.resolve(none));
  const whole = (key, tm = Infinity) => when(() => wholeOf(db, key, tm), []);
  return {
    // True when the copy is stored, read back with the right hash and the older ones are trimmed.
    put: (key, bytes, at) => (bytes && typeof bytes === "string"
      ? when(() => putCopy(host, key, bytes, at), false)
      : Promise.resolve(false)),
    whole,
    newest: async (key) => (await whole(key))[0] ?? null,
    list: (key) => when(() => db.list(key), []),
    keys: () => when(async () => [...new Set((await db.all()).map((rec) => rec.key))], []),
    clearKey: (key, keepSleeping) => (db ? one(() => db.clearKey(key, keepSleeping)) : Promise.resolve()),
    clearWhere: (match) => (db ? one(() => db.clearWhere(match)) : Promise.resolve()),
    dropWorld: (key, wid) => (db ? one(() => db.clearWorld(key, wid)) : Promise.resolve()),
    moveKey: (from, to, comp) => (db ? one(() => db.moveKey(from, to, comp)) : Promise.resolve()),
  };
}
