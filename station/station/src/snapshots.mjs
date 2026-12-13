// Snapshots of the shared save (GDD 11.3, "Backup and export, with no account"): whole copies of the save key's bytes,
// kept in the page's own IndexedDB database `mb-snapshots`, beside localStorage, so removing the save key or a full
// localStorage leaves them. No DOM and no game module: the page hands in the store, the clock and the db adapter,
// so Node runs it as it is.
//
//   Written: at the first successful save of a local day, the bytes as they stood BEFORE that write (yesterday's last
//   state) go in as that day's copy, and as the week's copy when the week has none. One put per copy (atomic); the ones
//   beyond the newest 7 days and 4 weeks are deleted only after the puts succeeded, so a crash between any two writes
//   loses neither the save nor an older copy. Each record carries its world id, save version, time and a hash of its
//   bytes, checked when read.
//   Read: at boot, only when the save key holds no bytes at all (restoreIfAbsent). A save that is there, unreadable or
//   newer, is never touched.
//   Cleared: the deliberate reset (clearKey) and a committed sleep (dropWorld).
//
// The db adapter (idbAdapter wraps the real IndexedDB; the tests pass a Map that can break any write):
//   async put(rec), list(key) -> records, del(ids), clearKey(key), clearWorld(key, wid).
import { sha256 } from "../../play/src/realm/keys.mjs";
import { hexEncode } from "../../play/src/realm/b64.mjs";

export const DB_NAME = "mb-snapshots", DAYS = 7, WEEKS = 4;

const p2 = (num) => String(num).padStart(2, "0");
// The player's local day, and the local Monday that starts its week.
export const dayOf = (ms) => {
  const day = new Date(ms);
  return day.getFullYear() + "-" + p2(day.getMonth() + 1) + "-" + p2(day.getDate());
};
export const weekOf = (ms) => {
  const day = new Date(ms); day.setHours(12, 0, 0, 0); day.setDate(day.getDate() - ((day.getDay() + 6) % 7));
  return dayOf(day.getTime());
};
const hashOf = async (text) => hexEncode(await sha256(text));
const newestFirst = (left, right) => (right.at - left.at) || (left.id < right.id ? 1 : -1);
// What a copy's bytes say of themselves: { wid, ver, at (the Station's last write) } or null when they are not a save object.
function headOf(raw) {
  let obj; try { obj = JSON.parse(raw); } catch { return null; }
  if (!obj || typeof obj !== "object") return null;
  const at = obj.st && Number.isFinite(obj.st.at) ? obj.st.at : 0;
  return {
    wid: typeof obj.wid === "string" ? obj.wid : null,
    ver: typeof obj.v === "number" ? obj.v : null, at,
  };
}

const openDb = (idb) => new Promise((ok, no) => {
  const req = idb.open(DB_NAME, 1);
  req.onupgradeneeded = () => { req.result.createObjectStore("snaps", { keyPath: "id" }).createIndex("key", "key"); };
  req.onsuccess = () => ok(req.result); req.onerror = () => no(req.error || new Error("indexedDB"));
  req.onblocked = () => no(new Error("indexedDB blocked"));
});
const idbWrite = (conn, fn) => new Promise((ok, no) => {
  const tx = conn.transaction("snaps", "readwrite"); fn(tx.objectStore("snaps"));
  tx.oncomplete = () => ok(); tx.onerror = tx.onabort = () => no(tx.error || new Error("indexedDB write"));
});
const idbList = (conn, key) => new Promise((ok, no) => {
  const req = conn.transaction("snaps").objectStore("snaps").index("key").getAll(key);
  req.onsuccess = () => ok(req.result); req.onerror = () => no(req.error);
});
export function idbAdapter(idb = globalThis.indexedDB) {
  if (!idb) return null;
  let conn = null;
  const open = () => conn ??= openDb(idb);
  const list = async (key) => idbList(await open(), key);
  const write = async (fn) => idbWrite(await open(), fn);
  const removeWhere = async (key, gone) => {
    const recs = await list(key);
    await write((os) => { for (const rec of recs) if (gone(rec)) os.delete(rec.id); });
  };
  return {
    list,
    put: (rec) => write((os) => { os.put(rec); }),
    del: (ids) => write((os) => { for (const id of ids) os.delete(id); }),
    clearKey: (key) => removeWhere(key, () => true),
    clearWorld: (key, wid) => removeWhere(key, (rec) => rec.wid === wid),
  };
}

// The copies a first save of the day makes: the day's, and the week's when the week has none. True when one was put.
async function putCopies(db, key, before, tm) {
  const have = await db.list(key), hd = headOf(before);
  const rec = { key, at: tm, sha: await hashOf(before), bytes: before, wid: hd.wid, ver: hd.ver };
  let wrote = false;
  for (const [kind, slot] of [["d", dayOf(tm)], ["w", weekOf(tm)]]) {
    if (have.some((rec) => rec.kind === kind && rec.slot === slot)) continue;
    await db.put({ ...rec, id: key + "|" + kind + "|" + slot, kind, slot }); wrote = true;
  }
  return wrote;
}
// The copies beyond the newest 7 days and 4 weeks go.
async function prune(db, key) {
  const all = await db.list(key), drop = [];
  for (const [kind, num] of [["d", DAYS], ["w", WEEKS]]) {
    const mine = all.filter((rec) => rec.kind === kind).sort((left, right) => (left.slot < right.slot ? 1 : -1));
    drop.push(...mine.slice(num).map((rec) => rec.id));
  }
  if (drop.length) await db.del(drop);
}
// The copies of a key whose bytes still match their hash, newest first.
async function wholeCopies(db, key) {
  const out = [];
  for (const rec of (await db.list(key)).sort(newestFirst)) {
    try { if (typeof rec.bytes === "string" && rec.sha === await hashOf(rec.bytes)) out.push(rec); } catch { /* skipped */ }
  }
  return out;
}

const reads = (host, hd) => !!hd && hd.ver != null && host.saveVs.includes(hd.ver);
const isEmpty = (host, key) => { const now = host.store.getItem(key); return now == null || now === ""; };
// The newest whole copy of a version this page reads (a newer one is left alone; an older one reads through the page's migrations).
async function newestReadable(host, key) {
  for (const rec of await wholeCopies(host.db, key)) if (reads(host, headOf(rec.bytes))) return rec;
  return null;
}
// One first save of the day, after its write succeeded: the copies, then the prune. True when a copy was put.
async function settle(host, key, before, tm) {
  const wrote = reads(host, headOf(before)) && await putCopies(host.db, key, before, tm);   // bytes it does not read are not kept
  await prune(host.db, key);   // always after the puts: a prune that failed is run again at the next save
  return wrote;
}
// The key holds no bytes at all and a copy exists: it is written back. { day, at, wid } or null.
async function bringBack(host, key) {
  if (!isEmpty(host, key)) return null;   // a save that is there is never replaced, whatever state it is in
  const rec = await newestReadable(host, key);
  if (!rec || !isEmpty(host, key)) return null;
  host.store.setItem(key, rec.bytes);
  if (host.store.getItem(key) !== rec.bytes) return null;
  // the day the realm was last saved in it, not the day the copy was taken
  const last = headOf(rec.bytes).at, at = last > 1e12 ? last : rec.at;
  return { day: dayOf(at), at, wid: rec.wid };
}

// Called by save() after a write succeeded, with the bytes that were under the key before it. Never throws; never shown.
// `done` (key -> the day settled in this page) makes the day's later saves do nothing.
function keepFirst(host, exclusive, done, key, before) {
  if (!host.db || typeof before !== "string" || !before) return Promise.resolve(false);
  const tm = host.now(), day = dayOf(tm);
  if (done.get(key) === day) return Promise.resolve(false);
  return exclusive(async () => {
    try {
      const wrote = await settle(host, key, before, tm);
      done.set(key, day);
      return wrote;
    } catch { return false; }   // a failed write leaves everything as it was; the next save tries again
  });
}

// At boot: the key's bytes come back from the newest whole copy when it holds none. Never throws.
function restoreKey(host, exclusive, done, key) {
  if (!host.db) return Promise.resolve(null);
  return exclusive(async () => {
    try {
      const back = await bringBack(host, key);
      if (back) done.set(key, dayOf(host.now()));
      return back;
    } catch { return null; }   // the game opens as it does without a copy
  });
}

// Runs the calls one after the other, each after the one before settled, whether it failed or not.
function oneAtATime() {
  let chain = Promise.resolve();
  return (fn) => { const run = chain.then(fn); chain = run.then(() => {}, () => {}); return run; };
}

// host: { db (an adapter, or null: no snapshots are kept), store (getItem, setItem), now(), saveVs (the versions this page reads) }
export function makeSnapshots(host) {
  const db = host.db, done = new Map();
  const exclusive = oneAtATime();
  const guarded = (fn) => (db ? exclusive(async () => { try { await fn(); } catch { /* none */ } }) : Promise.resolve());
  const noteWrite = (key, before) => keepFirst(host, exclusive, done, key, before);
  const restoreIfAbsent = (key) => restoreKey(host, exclusive, done, key);   // at boot, before the save is read
  return {
    noteWrite, restoreIfAbsent,
    clearKey: (key) => { done.delete(key); return guarded(() => db.clearKey(key)); },   // the deliberate reset, and the release's reset
    // a committed sleep: the old world's copies go
    dropWorld: (key, wid) => { done.delete(key); return guarded(() => db.clearWorld(key, wid)); },
    list: (key) => (db ? exclusive(() => db.list(key)) : Promise.resolve([])),
  };
}
