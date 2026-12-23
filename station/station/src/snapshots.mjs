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
//   Read: at boot, only when the save key holds no bytes at all (restoreIfAbsent), or, when the whole localStorage is
//   gone, under the key the newest copy was made for (restoreFromEmpty; the copy keeps who the Companion was, to
//   rebuild the Station's map). A save that is there, unreadable or newer, is never touched. The db gets 2 s: a db that
//   does not answer opens the game as it is, and nothing more is tried that visit.
//   Cleared: the deliberate reset (clearKey) and a committed sleep (dropWorld).
//
// The db adapter (idbAdapter wraps the real IndexedDB; the tests pass a Map that can break any write):
//   async put(rec), list(key) -> records, del(ids), clearKey(key), clearWorld(key, wid).
import { sha256 } from "../../play/src/realm/keys.mjs";
import { hexEncode } from "../../play/src/realm/b64.mjs";

export const DB_NAME = "mb-snapshots", MIRROR_DB = "mb-caddy-card", DAYS = 7, WEEKS = 4, KEPT = 3, WAIT_MS = 2000;
// A sleeping realm (sleeping.mjs) is a record of this kind: the whole save's bytes, never cut by the limits, never restored at boot.
export const SLEEP_KIND = "s";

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
export const hashOf = async (text) => hexEncode(await sha256(text));
export const newestFirst = (left, right) => (right.at - left.at) || (left.id < right.id ? 1 : -1);
// Newest first, but a copy dated after `tm` (a clock that once ran ahead) comes after every copy dated at or before it.
const upTo = (rec, tm) => (rec.at > tm ? -Infinity : rec.at);
export const newestFirstAt = (tm) => (left, right) => (upTo(right, tm) - upTo(left, tm)) || newestFirst(left, right);
// What a copy's bytes say of themselves: { wid, ver, at (the Station's last write) } or null when they are not a save object.
export function headOf(raw) {
  let obj; try { obj = JSON.parse(raw); } catch { return null; }
  if (!obj || typeof obj !== "object") return null;
  const at = obj.st && Number.isFinite(obj.st.at) ? obj.st.at : 0;
  return {
    wid: typeof obj.wid === "string" ? obj.wid : null,
    ver: typeof obj.v === "number" ? obj.v : null, at,
  };
}

const openDb = (idb, name) => new Promise((ok, no) => {
  const req = idb.open(name, 1);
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
const idbAll = (conn) => new Promise((ok, no) => {
  const req = conn.transaction("snaps").objectStore("snaps").getAll();
  req.onsuccess = () => ok(req.result); req.onerror = () => no(req.error);
});
// Deletes, in one write, every record of `recs` that `gone` accepts.
const idbDeleteWhere = (write, recs, gone) => write((os) => { for (const rec of recs) if (gone(rec)) os.delete(rec.id); });
export function idbAdapter(idb = globalThis.indexedDB, name = DB_NAME) {
  if (!idb) return null;
  let conn = null;
  const open = () => conn ??= openDb(idb, name);
  const list = async (key) => idbList(await open(), key);
  const all = async () => idbAll(await open());
  const write = async (fn) => idbWrite(await open(), fn);
  const removeWhere = async (key, gone) => idbDeleteWhere(write, await list(key), gone);
  return {
    list, all,
    put: (rec) => write((os) => { os.put(rec); }),
    del: (ids) => write((os) => { for (const id of ids) os.delete(id); }),
    clearKey: (key, keepSleeping) => removeWhere(key, (rec) => !(keepSleeping && rec.kind === SLEEP_KIND)),
    // every copy whose key `match` accepts
    clearWhere: async (match) => idbDeleteWhere(write, await all(), (rec) => match(rec.key)),
    // every record of `from` is now `to`'s (its id starts with the key: the new id does too), and says so of its Companion (`comp`)
    moveKey: async (from, to, comp) => {
      const recs = await list(from);
      await write((os) => {
        for (const rec of recs) {
          os.delete(rec.id);
          os.put({ ...rec, key: to, comp: comp ?? rec.comp, id: rec.id.startsWith(from) ? to + rec.id.slice(from.length) : rec.id });
        }
      });
    },
    clearWorld: (key, wid) => removeWhere(key, (rec) => rec.wid === wid),
  };
}

// The copies a first save of the day makes: the day's, and the week's when the week has none. True when one was put.
async function putCopies(host, key, before, tm) {
  const db = host.db, have = await db.list(key), hd = headOf(before);
  const rec = { key, at: tm, sha: await hashOf(before), bytes: before, wid: hd.wid, ver: hd.ver, comp: host.who ? host.who(key) : null };
  let wrote = false;
  for (const [kind, slot] of [["d", dayOf(tm)], ["w", weekOf(tm)]]) {
    if (have.some((rec) => rec.kind === kind && rec.slot === slot)) continue;
    await db.put({ ...rec, id: key + "|" + kind + "|" + slot, kind, slot }); wrote = true;
  }
  return wrote;
}
// The realm as it stood just before a copy was brought back by hand (copies.mjs): kind "b", put, read back and hash-checked. The 7-day and
// 4-week limits (prune) never touch it; only a later one pushes the oldest of the newest KEPT out, and only after this one read back whole.
// A sleeping realm (kind SLEEP_KIND) is written the same way and nothing ever pushes it out.
// The record's id; a sleeping realm's carries part of its hash, so two realms put to sleep in one millisecond stay two.
const idOf = (key, kind, tm, sha) => (
  key + "|" + kind + "|" + String(tm).padStart(15, "0") + (kind === SLEEP_KIND ? "|" + sha.slice(0, 12) : "")
);
async function keepRealm(host, key, bytes, tm, kind = "b") {
  const db = host.db, hd = headOf(bytes);
  if (!db || !hd || !reads(host, hd)) return null;   // bytes this page does not read are not kept
  const sha = await hashOf(bytes), id = idOf(key, kind, tm, sha);
  const comp = host.who ? host.who(key) : null;
  await db.put({ id, key, at: tm, sha, bytes, wid: hd.wid, ver: hd.ver, comp, kind, slot: String(tm) });
  const back = (await db.list(key)).find((rec) => rec.id === id);
  if (!back || back.bytes !== bytes || back.sha !== await hashOf(back.bytes)) { await db.del([id]).catch(() => {}); return null; }
  if (kind === "b") await dropOldKept(db, key, id);
  return id;
}
// Only the newest KEPT of the realms kept before a bring-back stay: the oldest go, never the copy just written.
async function dropOldKept(db, key, id) {
  const kept = (await db.list(key)).filter((rec) => rec.kind === "b").sort(newestFirst);
  const old = kept.slice(KEPT).map((rec) => rec.id).filter((one) => one !== id);
  if (old.length) await db.del(old);
}
// The copies beyond the newest 7 days and 4 weeks go, by each copy's own time. One dated after now (a clock that once ran
// ahead) ranks last: it never pushes out a copy of today.
async function prune(db, key, tm) {
  const all = await db.list(key), drop = [];
  const rank = (rec) => (rec.at > tm ? -Infinity : rec.at);
  for (const [kind, num] of [["d", DAYS], ["w", WEEKS]]) {
    const mine = all.filter((rec) => rec.kind === kind).sort((left, right) => (rank(right) - rank(left)) || newestFirst(left, right));
    drop.push(...mine.slice(num).map((rec) => rec.id));
  }
  if (drop.length) await db.del(drop);
}
// The copies of a key whose bytes still match their hash, newest first.
async function wholeCopies(db, key, tm) {
  const out = [];
  for (const rec of (await db.list(key)).sort(newestFirstAt(tm))) {
    if (rec.kind === SLEEP_KIND) continue;   // a sleeping realm is woken by hand, never restored at boot
    try { if (typeof rec.bytes === "string" && rec.sha === await hashOf(rec.bytes)) out.push(rec); } catch { /* skipped */ }
  }
  return out;
}

const reads = (host, hd) => !!hd && hd.ver != null && host.saveVs.includes(hd.ver);
const isEmpty = (host, key) => { const now = host.store.getItem(key); return now == null || now === ""; };
// A read of one store gets its own short race: a store that never answers gives null at the time and holds up neither the other
// store nor the game. A late answer is dropped (nothing is written from it).
const within = (host, read) => new Promise((ok) => {
  const timer = setTimeout(() => ok(null), host.waitMs ?? WAIT_MS);
  Promise.resolve().then(read).then((got) => { clearTimeout(timer); ok(got); }, () => { clearTimeout(timer); ok(null); });
});
// The newest whole copy of a version this page reads (a newer one is left alone; an older one reads through the page's migrations).
async function newestSnapshot(host, key, tm) {
  for (const rec of host.db ? await wholeCopies(host.db, key, tm) : []) if (reads(host, headOf(rec.bytes))) return rec;
  return null;
}
async function newestMirrored(host, key, tm) {
  for (const rec of host.mirror ? await host.mirror.whole(key, tm) : []) if (reads(host, headOf(rec.bytes))) return rec;
  return null;
}
// What a copy says of when the realm was last saved in it (its own time when the bytes carry none); one dated after now counts for nothing.
const lastSaved = (rec, tm) => { const at = headOf(rec.bytes)?.at, when = at > 1e12 ? at : rec.at; return when > tm ? -Infinity : when; };
// The Caddy's mirror (mirror.mjs) is looked at first: its newest whole copy wins only when the realm was saved in it later than in the
// newest snapshot; else the snapshot. `from` says which one it was. The two are read at once, each in its own race.
async function newestReadable(host, key) {
  const tm = host.now();
  const [snap, mirror] = await Promise.all([
    within(host, () => newestSnapshot(host, key, tm)), within(host, () => newestMirrored(host, key, tm)),
  ]);
  if (mirror && (!snap || lastSaved(mirror, tm) > lastSaved(snap, tm))) return { ...mirror, from: "mirror" };
  return snap && { ...snap, from: "snapshot" };
}
// One first save of the day, after its write succeeded: the copies, then the prune. True when a copy was put.
async function settle(host, key, before, tm) {
  const wrote = reads(host, headOf(before)) && await putCopies(host, key, before, tm);   // bytes it does not read are not kept
  await prune(host.db, key, tm);   // always after the puts: a prune that failed is run again at the next save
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
  return { day: dayOf(at), at, wid: rec.wid, key, comp: rec.comp ?? null, from: rec.from };
}
// The whole localStorage is gone: the key whose newest whole copy is the newest of all comes back under its own key.
async function bringBackAny(host) {
  const tm = host.now();
  const [fromDb, fromMirror] = await Promise.all([
    host.db ? within(host, async () => (await host.db.all()).map((rec) => rec.key)) : [],
    host.mirror ? within(host, () => host.mirror.keys()) : [],
  ]);
  let best = null;
  for (const key of new Set([...(fromDb ?? []), ...(fromMirror ?? [])])) {
    const rec = await newestReadable(host, key);
    if (rec && (!best || newestFirstAt(tm)(rec, best) < 0)) best = rec;
  }
  return best ? bringBack(host, best.key) : null;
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

// At boot: the bytes come back from the newest whole copy, of `key` or (key null, the whole store empty) of any key.
// Each store gets WAIT_MS, its own; then the game opens as it does without a copy. Never throws.
function restoreKey(host, exclusive, done, key) {
  if (!host.db && !host.mirror) return Promise.resolve(null);
  return exclusive(async () => {
    try {
      const back = await (key == null ? bringBackAny(host) : bringBack(host, key));
      if (back) done.set(back.key, dayOf(host.now()));
      return back;
    } catch { return null; }   // the game opens as it does without a copy
  });
}

// Runs the calls one after the other, each after the one before settled, whether it failed or not.
function oneAtATime() {
  let chain = Promise.resolve();
  return (fn) => { const run = chain.then(fn); chain = run.then(() => {}, () => {}); return run; };
}

// host: { db (an adapter, or null: no snapshots are kept), store (getItem, setItem), now(), saveVs (the versions this page reads),
//   mirror (optional, mirror.mjs: the Caddy's second copy, read at boot, cleared with the snapshots),
//   who(key) (optional: what a copy keeps of the Companion, to rebuild the Station's map), waitMs (optional, the db's time at boot) }
// true when the call went through; false when it failed or the db did not answer within the time (a reset must not wait on it)
function guarded(host, exclusive, fn) {
  if (!host.db && !host.mirror) return Promise.resolve(true);
  const run = exclusive(async () => { try { await fn(); return true; } catch { return false; } });
  return new Promise((ok) => {
    const timer = setTimeout(() => ok(false), host.waitMs ?? WAIT_MS);
    run.then((res) => { clearTimeout(timer); ok(res); });
  });
}
// The one erase: each store is tried, whatever the other did; false when either failed.
function eraseBoth(host, exclusive, onDb, onMirror = onDb) {
  const calls = [[host.db, onDb], [host.mirror, onMirror]].filter(([store]) => store);
  return guarded(host, exclusive, async () => {
    const tried = await Promise.allSettled(calls.map(async ([store, call]) => call(store)));
    if (tried.some((one) => one.status === "rejected")) throw new Error("erase");
  });
}

// A write that answers with a record id, or null when it fails or the store does not answer within the time.
function timed(host, db, run) {
  if (!db) return Promise.resolve(null);
  return new Promise((ok) => {
    const timer = setTimeout(() => ok(null), host.waitMs ?? WAIT_MS);
    run.catch(() => null).then((id) => { clearTimeout(timer); ok(id); });
  });
}

// The household moved to another Companion's key: its copies, the mirror's and the sleeping realms go with it (true when all moved).
function moveKeyBoth(host, exclusive, done, from, to) {
  done.delete(from); done.delete(to);
  const comp = host.who ? host.who(to) : null;   // a restore after the whole storage was lost follows it
  return eraseBoth(host, exclusive, (store) => store.moveKey(from, to, comp));
}

export function makeSnapshots(host) {
  const db = host.db, done = new Map();
  const exclusive = oneAtATime();
  const noteWrite = (key, before) => keepFirst(host, exclusive, done, key, before);
  const restoreIfAbsent = (key) => restoreKey(host, exclusive, done, key);   // at boot, before the save is read
  const restoreFromEmpty = () => restoreKey(host, exclusive, done, null);   // at boot, when the whole localStorage is gone
  return {
    noteWrite, restoreIfAbsent, restoreFromEmpty,
    // the one erase: the snapshots and the Caddy's mirror go together, for every path (a key, several keys, the Station's own reset)
    // the deliberate reset, and the release's reset
    // keepSleeping: the release's reset spares the realms put to sleep (they are the player's kept realms); only the deliberate reset takes them
    clearKey: (key, keepSleeping = false) => {
      done.delete(key);
      return eraseBoth(host, exclusive, (store) => store.clearKey(key, keepSleeping));
    },
    // a reset that erases several keys at once (the pages' own "Reset game" and "Start fresh"): the copies of every key `match` accepts go
    clearWhere: (match) => { done.clear(); return eraseBoth(host, exclusive, (store) => store.clearWhere(match)); },
    // the household moved to another Companion's key: its copies, the mirror's and the sleeping realms go with it (true when all moved)
    moveKey: (from, to) => moveKeyBoth(host, exclusive, done, from, to),
    // a committed sleep: the old world's copies go
    dropWorld: (key, wid) => {
      done.delete(key);
      return eraseBoth(host, exclusive, (store) => store.clearWorld(key, wid), (store) => store.dropWorld(key, wid));
    },
    list: (key) => (db ? exclusive(() => db.list(key)) : Promise.resolve([])),
    // a copy of the realm as it stands, kept before an older one is brought back: the record's id, or null when it did not read back whole
    // (a store that does not answer within the time gives null, as the other calls do)
    keepRealm: (key, bytes, tm) => timed(host, db, exclusive(() => keepRealm(host, key, bytes, tm))),
    // the realm as it stands put to sleep: the same write, its own kind
    sleepRealm: (key, bytes, tm) => timed(host, db, exclusive(() => keepRealm(host, key, bytes, tm, SLEEP_KIND))),
    // the sleeping realm records `ids` go (a woken one, or one a failed wake made); true when they are gone
    dropSleeping: (ids) => {
      if (!db) return Promise.resolve(false);
      const gone = exclusive(() => db.del(ids)).then(() => true, () => false);
      return Promise.race([gone, new Promise((ok) => setTimeout(() => ok(false), host.waitMs ?? WAIT_MS))]);
    },
  };
}

// The one way a page that holds no snapshots of its own (the Companion's Options, the play page's Start fresh) clears the copies of the
// keys it is about to erase: true when they are gone (or there is no db), false when the clear failed or did not answer in time.
// Call it before the erase, so nothing is left to bring a realm back at the next load.
export const clearSnapshotsWhere = (match, { idb, waitMs } = {}) => {
  let db = null, mirror = null;
  try { db = idbAdapter(idb); mirror = idbAdapter(idb, MIRROR_DB); } catch { /* no IndexedDB: no copies */ }
  return makeSnapshots({ db, mirror, waitMs }).clearWhere(match);
};
