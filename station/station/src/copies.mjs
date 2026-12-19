// The copies of the realm the Station keeps by itself (snapshots.mjs: a day and a week copy; mirror.mjs: the Caddy's copy at each dock;
// the realm as it stood before a copy was brought back), listed for Settings and brought back by hand. No DOM and no game module:
// the host hands in the stores, the clock and the save's store, so Node runs it as it is.
//
//   list      every copy of this realm whose bytes still match their hash and that this page reads, newest first: the Caddy's docks
//             and the realm kept before a bring-back, then the days, then the weeks. A copy that fails its hash is not listed,
//             so it can never come back.
//   bringBack today's realm is written as a copy that reads back whole, the chosen copy is read again and its hash checked, and only
//             then it is put under the save key and read back. A step that fails stops there; the realm stays as it was.
import { hashOf, headOf, SLEEP_KIND } from "./snapshots.mjs";

// What the realm's bytes say of themselves, read without loading them as the realm: { turn, regions, mibis, pods }
// (the turn as the top bar counts it, n + 1).
export function factsOf(bytes) {
  let save; try { save = JSON.parse(bytes); } catch { return null; }
  if (!save || typeof save !== "object") return null;
  const part = save.st && typeof save.st === "object" ? save.st : {};
  const count = (list) => (Array.isArray(list) ? list.length : 0);
  return {
    turn: (Number.isFinite(part.turn) ? part.turn : 0) + 1,
    regions: Array.isArray(save.regions) ? save.regions.length : 1,
    mibis: (Array.isArray(part.mibis) ? part.mibis : []).filter((one) => !one.released).length,
    pods: count(part.tray) + count(part.waiting),
  };
}

// The time a copy stands for: a dock's and a kept copy's own time; a day's and a week's, the time the realm was last saved in it.
const lastSaved = (rec) => { const stamp = headOf(rec.bytes)?.at; return stamp > 1e12 ? stamp : rec.at; };
const ORDER = { dock: 0, kept: 0, day: 1, week: 2 };
const KINDS = new Map([["b", "kept"], ["w", "week"]]);   // the snapshot store's kinds; the others are days
const STAMPED = new Set(["dock", "kept"]);

// The page reads the copy's version and the copy is of the realm asked for (any realm when none is).
const readsAs = (host, head, wid) => !!head && head.ver != null && host.saveVs.includes(head.ver) && (wid == null || head.wid === wid);

// One stored record as { id, kind, at, rec, facts }, or null: it fails its hash, this page does not read its version,
// it is another realm's, or it has no facts.
async function entryOf(host, rec, isMirror, wid) {
  if (rec.kind === SLEEP_KIND) return null;   // a sleeping realm is listed by sleeping.mjs, never as a copy
  if (typeof rec.bytes !== "string" || rec.sha !== await hashOf(rec.bytes)) return null;   // a copy that fails its hash is not listed
  const facts = factsOf(rec.bytes);
  if (!facts || !readsAs(host, headOf(rec.bytes), wid)) return null;
  const kind = isMirror ? "dock" : KINDS.get(rec.kind) ?? "day";
  return { id: (isMirror ? "m:" : "s:") + rec.id, kind, at: STAMPED.has(kind) ? rec.at : lastSaved(rec), rec, facts };
}
async function fromStore(host, store, isMirror, key, wid) {
  let recs = []; try { recs = await store.list(key); } catch { /* a store that does not answer lists nothing */ }
  const out = [];
  for (const rec of recs) {
    try { const found = await entryOf(host, rec, isMirror, wid); if (found) out.push(found); } catch { /* not listed */ }
  }
  return out;
}
const byGroupThenTime = (one, two) => (ORDER[one.kind] - ORDER[two.kind]) || (two.at - one.at) || (one.id < two.id ? 1 : -1);

// Every whole copy of `wid` under `key`: the docks and the kept ones first, then the days, then the weeks, each newest first.
// host: { snap (list(key)), mirror (list(key)), saveVs }.
export async function listCopies(host, key, wid) {
  const out = [];
  for (const [store, isMirror] of [[host.snap, false], [host.mirror, true]]) {
    if (store) out.push(...await fromStore(host, store, isMirror, key, wid));
  }
  return out.sort(byGroupThenTime);
}

const fail = (why) => ({ ok: false, why });
// The chosen copy goes under the save key and is read back; when it does not read back the key gets what it held.
function putIn(host, key, bytes, before) {
  try { host.store.setItem(key, bytes); } catch { return false; }
  if (host.store.getItem(key) === bytes) return true;
  try { if (typeof before === "string") host.store.setItem(key, before); } catch { /* as it was */ }
  return false;
}

// Brings `copy` (an entry of listCopies) back as the realm under the save key. host: { snap (keepRealm), store (getItem, setItem), now() }.
// { ok: true, at (when the realm was last saved in it) } or { ok: false, why }, why one of "not whole" (the copy fails its hash),
// "not kept" (today's realm could not be kept first), "not written" (the copy would not read back under the key).
export async function bringBack(host, key, copy) {
  const bytes = copy.rec.bytes, before = host.store.getItem(key);
  if (typeof bytes !== "string" || copy.rec.sha !== await hashOf(bytes)) return fail("not whole");
  if (typeof before === "string" && before && !await host.snap.keepRealm(key, before, host.now())) return fail("not kept");
  if (copy.rec.sha !== await hashOf(bytes)) return fail("not whole");   // read again just before it is put in
  return putIn(host, key, bytes, before) ? { ok: true, at: lastSaved(copy.rec) } : fail("not written");
}
