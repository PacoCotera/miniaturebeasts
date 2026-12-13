// Snapshots of the shared save (GDD 11.3, "Backup and export, with no account"): whole copies of the save key's bytes, kept in the page's own IndexedDB database `mb-snapshots`,
// beside localStorage, so removing the save key or a full localStorage leaves them. No DOM and no game module: the page hands in the store, the clock and the db adapter, so Node runs it as it is.
//
//   Written: at the first successful save of a local day, the bytes as they stood BEFORE that write (yesterday's last state) go in as that day's copy, and as the week's copy when the
//   week has none. One put per copy (atomic); the ones beyond the newest 7 days and 4 weeks are deleted only after the put succeeded, so a crash between any two writes loses
//   neither the save nor an older copy. Each record carries its world id, save version, time and a hash of its bytes, checked when read.
//   Read: at boot, only when the save key holds no bytes at all (restoreIfAbsent). A save that is there, unreadable or newer, is never touched.
//   Cleared: the deliberate reset (clearKey) and a committed sleep (dropWorld).
//
// The db adapter (idbAdapter wraps the real IndexedDB; the tests pass a Map that can break any write): async put(rec), list(key) -> records, del(ids), clearKey(key), clearWorld(key, wid).
import { sha256 } from "../../play/src/realm/keys.mjs";
import { hexEncode } from "../../play/src/realm/b64.mjs";

export const DB_NAME = "mb-snapshots", DAYS = 7, WEEKS = 4;

const p2 = (n) => String(n).padStart(2, "0");
// The player's local day, and the local Monday that starts its week.
export const dayOf = (ms) => { const d = new Date(ms); return d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate()); };
export const weekOf = (ms) => { const d = new Date(ms); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return dayOf(d.getTime()); };
const hashOf = async (text) => hexEncode(await sha256(text));

export function idbAdapter(idb = globalThis.indexedDB) {
  if (!idb) return null;
  let db = null;
  const open = () => db ??= new Promise((ok, no) => {
    const q = idb.open(DB_NAME, 1);
    q.onupgradeneeded = () => { q.result.createObjectStore("snaps", { keyPath: "id" }).createIndex("key", "key"); };
    q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error || new Error("indexedDB"));
    q.onblocked = () => no(new Error("indexedDB blocked"));
  });
  const run = async (mode, fn) => { const d = await open(); return new Promise((ok, no) => { const t = d.transaction("snaps", mode), s = t.objectStore("snaps"); let out; try { out = fn(s); } catch (e) { no(e); return; } t.oncomplete = () => ok(out && "result" in out ? out.result : undefined); t.onerror = t.onabort = () => no(t.error || new Error("indexedDB write")); }); };
  const list = async (key) => { const d = await open(); return new Promise((ok, no) => { const q = d.transaction("snaps").objectStore("snaps").index("key").getAll(key); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }); };
  return {
    put: (rec) => run("readwrite", (s) => { s.put(rec); }),
    list,
    del: (ids) => run("readwrite", (s) => { for (const id of ids) s.delete(id); }),
    clearKey: async (key) => { const l = await list(key); await run("readwrite", (s) => { for (const r of l) s.delete(r.id); }); },
    clearWorld: async (key, wid) => { const l = await list(key); await run("readwrite", (s) => { for (const r of l) if (r.wid === wid) s.delete(r.id); }); },
  };
}

// h: { db (an adapter, or null: no snapshots are kept, nothing is shown), store (localStorage-like), now(), saveVs (the save versions this page reads), saveV (this page's own) }
export function makeSnapshots(h) {
  const db = h.db;
  let chain = Promise.resolve();
  const exclusive = (fn) => { const run = chain.then(fn); chain = run.then(() => {}, () => {}); return run; };
  const done = new Map();   // key -> the day whose copy is settled in this page (no check, no read, on later saves)
  const head = (raw) => { try { const o = JSON.parse(raw); return o && typeof o === "object" ? { wid: typeof o.wid === "string" ? o.wid : null, v: typeof o.v === "number" ? o.v : null } : null; } catch { return null; } };
  const newest = (a, b) => (b.at - a.at) || (a.id < b.id ? 1 : -1);

  // Called by save() after a write succeeded, with the bytes that were under the key before it. Never throws; never shown.
  function noteWrite(key, before) {
    if (!db || typeof before !== "string" || !before) return Promise.resolve(false);
    const t = h.now(), day = dayOf(t);
    if (done.get(key) === day) return Promise.resolve(false);
    return exclusive(async () => {
      try {
        const have = await db.list(key), hd = head(before);
        if (!hd || hd.v == null || !h.saveVs.includes(hd.v)) { done.set(key, day); return false; }   // bytes this page does not read are not a realm worth keeping
        const rec = { key, wid: hd.wid, v: hd.v, at: t, sha: await hashOf(before), bytes: before };
        let wrote = false;
        if (!have.some((r) => r.kind === "d" && r.slot === day)) { await db.put({ ...rec, id: key + "|d|" + day, kind: "d", slot: day }); wrote = true; }
        const week = weekOf(t);
        if (!have.some((r) => r.kind === "w" && r.slot === week)) { await db.put({ ...rec, id: key + "|w|" + week, kind: "w", slot: week }); wrote = true; }
        await prune(key);   // always after the puts: a prune that failed is run again at the next save
        done.set(key, day);
        return wrote;
      } catch { return false; }   // a write that failed leaves everything as it was; the next save tries again
    });
  }
  async function prune(key) {
    const all = await db.list(key), drop = [];
    for (const [kind, n] of [["d", DAYS], ["w", WEEKS]]) drop.push(...all.filter((r) => r.kind === kind).sort((a, b) => (a.slot < b.slot ? 1 : -1)).slice(n).map((r) => r.id));
    if (drop.length) await db.del(drop);
  }

  // The copies of a key whose bytes still match their hash, newest first.
  async function good(key) {
    const out = [];
    for (const r of (await db.list(key)).sort(newest)) {
      try { if (typeof r.bytes === "string" && r.sha === await hashOf(r.bytes)) out.push(r); } catch { /* skipped */ }
    }
    return out;
  }

  // At boot, before the save is read: when the key holds no bytes at all and a copy exists, the newest whole one (of a version this page reads) is written back. Returns { day, at } or null.
  function restoreIfAbsent(key) {
    if (!db) return Promise.resolve(null);
    return exclusive(async () => {
      try {
        const now = h.store.getItem(key);
        if (now != null && now !== "") return null;   // a save that is there is never replaced, whatever state it is in
        for (const r of await good(key)) {
          const hd = head(r.bytes);
          if (!hd || hd.v == null || !h.saveVs.includes(hd.v)) continue;   // a copy newer than this page is left alone (an older one is read through the page's own migrations)
          if ((h.store.getItem(key) ?? "") !== "") return null;
          h.store.setItem(key, r.bytes);
          if (h.store.getItem(key) !== r.bytes) return null;
          done.set(key, dayOf(h.now()));
          let at = r.at; try { const w = JSON.parse(r.bytes).st?.at; if (Number.isFinite(w) && w > 1e12) at = w; } catch { /* the copy's own time */ }   // the day the realm was last saved in it, not the day the copy was taken
          return { day: dayOf(at), at, wid: r.wid };
        }
      } catch { /* the game opens as it does without a copy */ }
      return null;
    });
  }

  // The deliberate reset, and the release's reset: that key's copies go. Resolves when they are gone.
  const clearKey = (key) => { done.delete(key); return db ? exclusive(async () => { try { await db.clearKey(key); } catch { /* none */ } }) : Promise.resolve(); };
  // A committed sleep: the old world's copies go; the new world starts its own set.
  const dropWorld = (key, wid) => { done.delete(key); return db ? exclusive(async () => { try { await db.clearWorld(key, wid); } catch { /* none */ } }) : Promise.resolve(); };
  const list = (key) => (db ? exclusive(() => db.list(key)) : Promise.resolve([]));
  return { noteWrite, restoreIfAbsent, clearKey, dropWorld, list, idle: () => chain };
}
